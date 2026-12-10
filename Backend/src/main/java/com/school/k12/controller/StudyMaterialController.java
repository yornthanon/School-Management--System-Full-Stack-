package com.school.k12.controller;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroomsubject.entity.ClassroomSubject;
import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.CurrentUser;
import com.school.common.enums.ResourceType;
import com.school.common.enums.Role;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.k12.entity.StudyMaterial;
import com.school.k12.repo.StudyMaterialRepository;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.service.StudentService;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/materials")
public class StudyMaterialController {

    private final StudyMaterialRepository studyMaterialRepository;
    private final ClassroomRepository classroomRepository;
    private final SubjectRepository subjectRepository;
    private final ClassroomSubjectRepository classroomSubjectRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final TeacherRepository teacherRepository;
    private final UserRepository userRepository;
    private final StudentService studentService;
    private final K12AcademicService k12AcademicService;

    public StudyMaterialController(
            StudyMaterialRepository studyMaterialRepository,
            ClassroomRepository classroomRepository,
            SubjectRepository subjectRepository,
            ClassroomSubjectRepository classroomSubjectRepository,
            EnrollmentRepository enrollmentRepository,
            TeacherRepository teacherRepository,
            UserRepository userRepository,
            StudentService studentService,
            K12AcademicService k12AcademicService
    ) {
        this.studyMaterialRepository = studyMaterialRepository;
        this.classroomRepository = classroomRepository;
        this.subjectRepository = subjectRepository;
        this.classroomSubjectRepository = classroomSubjectRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.teacherRepository = teacherRepository;
        this.userRepository = userRepository;
        this.studentService = studentService;
        this.k12AcademicService = k12AcademicService;
    }

    private Map<String, Object> enrich(StudyMaterial m) {
        Classroom cls = classroomRepository.findById(m.getClassroomId()).orElse(null);
        Subject subj = m.getSubjectId() != null ? subjectRepository.findById(m.getSubjectId()).orElse(null) : null;
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", m.getId());
        dto.put("classroomId", m.getClassroomId());
        dto.put("subjectId", m.getSubjectId());
        dto.put("teacherId", m.getTeacherId());
        dto.put("teacherName", m.getTeacherName());
        dto.put("title", m.getTitle());
        dto.put("description", m.getDescription() != null ? m.getDescription() : "");
        dto.put("resourceType", m.getResourceType());
        dto.put("resourceUrl", m.getResourceUrl());
        dto.put("publishedDate", m.getPublishedDate());
        dto.put("classroomName", cls != null ? cls.getName() : "Classroom #" + m.getClassroomId());
        dto.put("subjectName", subj != null ? subj.getName() : "General Class Resource");
        dto.put("subjectCode", subj != null ? subj.getCode() : "");
        return dto;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> list(@RequestParam(required = false) Long classroomId) {
        User current = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        List<StudyMaterial> items = studyMaterialRepository.findAllByOrderByPublishedDateDesc();

        if (current.getRole() == Role.STUDENT) {
            Student student = studentService.resolveForUser(current);
            Set<Long> enrolledIds = enrollmentRepository.findByStudentId(student.getId()).stream()
                    .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .map(e -> e.getClassroomId())
                    .collect(java.util.stream.Collectors.toSet());
            items = items.stream().filter(m -> enrolledIds.contains(m.getClassroomId())).toList();
        } else if (current.getRole() == Role.TEACHER) {
            Teacher teacher = teacherRepository.findByUserId(current.getId())
                    .or(() -> teacherRepository.findByUsername(current.getUsername()))
                    .or(() -> teacherRepository.findByEmail(current.getEmail()))
                    .orElse(null);
            Set<Long> roomIds = new HashSet<>();
            if (teacher != null) {
                for (ClassroomSubject cs : classroomSubjectRepository.findByTeacherId(teacher.getId())) {
                    roomIds.add(cs.getClassroomId());
                }
                for (Classroom c : classroomRepository.findAll()) {
                    if (teacher.getId().equals(c.getHomeroomTeacherId())) {
                        roomIds.add(c.getId());
                    }
                }
            }
            items = items.stream().filter(m -> roomIds.contains(m.getClassroomId())).toList();
        }

        if (classroomId != null) {
            items = items.stream().filter(m -> m.getClassroomId().equals(classroomId)).toList();
        }
        return ResponseEntity.ok(items.stream().map(this::enrich).toList());
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    @Transactional
    public ResponseEntity<Map<String, Object>> create(@RequestBody StudyMaterialPayload req) {
        User current = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        Classroom classroom = req.getClassroomId() != null
                ? classroomRepository.findById(req.getClassroomId()).orElse(null)
                : null;
        if (classroom == null || req.getTitle() == null || req.getTitle().isBlank()
                || req.getResourceUrl() == null || req.getResourceUrl().isBlank()) {
            throw new IllegalArgumentException("Classroom, title, and resource URL are required");
        }

        Teacher teacher = current.getRole() == Role.TEACHER
                ? teacherRepository.findByUserId(current.getId())
                        .or(() -> teacherRepository.findByUsername(current.getUsername()))
                        .or(() -> teacherRepository.findByEmail(current.getEmail()))
                        .orElse(null)
                : null;

        if (current.getRole() == Role.TEACHER) {
            boolean assigned = teacher != null && (
                    classroomSubjectRepository.existsByClassroomIdAndTeacherId(classroom.getId(), teacher.getId())
                            || teacher.getId().equals(classroom.getHomeroomTeacherId()));
            if (!assigned) {
                throw new AccessDeniedException("You can only share study materials with classes you teach.");
            }
        }

        StudyMaterial material = new StudyMaterial();
        material.setClassroomId(classroom.getId());
        material.setSubjectId(req.getSubjectId());
        material.setTeacherId(teacher != null ? teacher.getId() : 0L);
        material.setTeacherName(teacher != null ? teacher.getFullName() : current.getFullName());
        material.setTitle(req.getTitle().trim());
        material.setDescription(req.getDescription() != null ? req.getDescription().trim() : "");
        material.setResourceType(ResourceType.fromString(req.getResourceType() != null && !req.getResourceType().isBlank()
                ? req.getResourceType().trim()
                : "LINK"));
        material.setResourceUrl(req.getResourceUrl().trim());
        material.setPublishedDate(LocalDate.now().toString());
        StudyMaterial saved = studyMaterialRepository.save(material);

        k12AcademicService.recordAudit("STUDY_MATERIAL_ADDED", "StudyMaterial", saved.getId(),
                "Published \"" + saved.getTitle() + "\" to " + classroom.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(enrich(saved));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    @Transactional
    public ResponseEntity<Map<String, String>> remove(@PathVariable Long id) {
        StudyMaterial item = studyMaterialRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Study material not found"));
        User current = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        if (current.getRole() == Role.TEACHER) {
            Teacher teacher = teacherRepository.findByUserId(current.getId())
                    .or(() -> teacherRepository.findByUsername(current.getUsername()))
                    .or(() -> teacherRepository.findByEmail(current.getEmail()))
                    .orElse(null);
            if (teacher == null || !teacher.getId().equals(item.getTeacherId())) {
                throw new AccessDeniedException("You can only delete materials you published.");
            }
        }
        studyMaterialRepository.delete(item);
        return ResponseEntity.ok(Map.of("message", "Study material deleted"));
    }

    @Data
    public static class StudyMaterialPayload {
        private Long classroomId;
        private Long subjectId;
        private String title;
        private String description;
        private String resourceType;
        private String resourceUrl;
    }
}
