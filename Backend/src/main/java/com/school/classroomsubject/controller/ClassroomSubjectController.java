package com.school.classroomsubject.controller;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroomsubject.entity.ClassroomSubject;
import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping("/api/classroom-subjects")
public class ClassroomSubjectController {

    private final ClassroomSubjectRepository classroomSubjectRepository;
    private final ClassroomRepository classroomRepository;
    private final SubjectRepository subjectRepository;
    private final TeacherRepository teacherRepository;

    public ClassroomSubjectController(
            ClassroomSubjectRepository classroomSubjectRepository,
            ClassroomRepository classroomRepository,
            SubjectRepository subjectRepository,
            TeacherRepository teacherRepository
    ) {
        this.classroomSubjectRepository = classroomSubjectRepository;
        this.classroomRepository = classroomRepository;
        this.subjectRepository = subjectRepository;
        this.teacherRepository = teacherRepository;
    }

    private Map<String, Object> enrich(ClassroomSubject cs) {
        Classroom classroom = classroomRepository.findById(cs.getClassroomId()).orElse(null);
        Subject subject = subjectRepository.findById(cs.getSubjectId()).orElse(null);
        Teacher teacher = cs.getTeacherId() != null
                ? teacherRepository.findById(cs.getTeacherId()).orElse(null)
                : null;

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", cs.getId());
        dto.put("classroomId", cs.getClassroomId());
        dto.put("subjectId", cs.getSubjectId());
        dto.put("teacherId", cs.getTeacherId());
        dto.put("schedule", cs.getSchedule());
        dto.put("classroomName", classroom != null ? classroom.getName() : "Unknown Classroom");
        dto.put("subjectName", subject != null ? subject.getName() : "Unknown Subject");
        dto.put("subjectCode", subject != null ? subject.getCode() : "");
        dto.put("teacherName", teacher != null ? teacher.getFullName() : "Unassigned");
        return dto;
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", classroomSubjectRepository.count()));
    }

    @GetMapping("/classroom/{classroomId}")
    public ResponseEntity<List<Map<String, Object>>> byClassroom(@PathVariable Long classroomId) {
        return ResponseEntity.ok(classroomSubjectRepository.findByClassroomId(classroomId).stream()
                .map(this::enrich)
                .toList());
    }

    @GetMapping("/teacher/{teacherId}")
    public ResponseEntity<List<Map<String, Object>>> byTeacher(@PathVariable Long teacherId) {
        return ResponseEntity.ok(classroomSubjectRepository.findByTeacherId(teacherId).stream()
                .map(this::enrich)
                .toList());
    }

    @GetMapping("/subject/{subjectId}")
    public ResponseEntity<List<Map<String, Object>>> bySubject(@PathVariable Long subjectId) {
        return ResponseEntity.ok(classroomSubjectRepository.findBySubjectId(subjectId).stream()
                .map(this::enrich)
                .toList());
    }

    @GetMapping
    public ResponseEntity<PageResponse<Map<String, Object>>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort
    ) {
        List<Map<String, Object>> rows = classroomSubjectRepository.findAll().stream()
                .map(this::enrich)
                .toList();
        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                rows,
                page,
                size,
                sort,
                Map.<String, Function<Map<String, Object>, Comparable<?>>>of(
                        "id", m -> (Long) m.get("id"),
                        "classroomName", m -> String.valueOf(m.get("classroomName")),
                        "subjectName", m -> String.valueOf(m.get("subjectName"))
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> findById(@PathVariable Long id) {
        return classroomSubjectRepository.findById(id)
                .map(this::enrich)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<Map<String, Object>> create(@RequestBody AssignSubjectRequest req) {
        if (req.getClassroomId() == null || !classroomRepository.existsById(req.getClassroomId())) {
            throw new IllegalArgumentException("Valid classroom is required");
        }
        if (req.getSubjectId() == null || !subjectRepository.existsById(req.getSubjectId())) {
            throw new IllegalArgumentException("Valid subject is required");
        }
        if (classroomSubjectRepository.existsByClassroomIdAndSubjectId(req.getClassroomId(), req.getSubjectId())) {
            throw new IllegalArgumentException("This subject is already assigned to the classroom");
        }

        ClassroomSubject record = new ClassroomSubject();
        record.setClassroomId(req.getClassroomId());
        record.setSubjectId(req.getSubjectId());
        record.setTeacherId(req.getTeacherId());
        record.setSchedule(req.getSchedule() != null && !req.getSchedule().isBlank()
                ? req.getSchedule().trim()
                : "Mon/Wed/Fri 09:00 AM");
        ClassroomSubject saved = classroomSubjectRepository.save(record);
        return ResponseEntity.status(HttpStatus.CREATED).body(enrich(saved));
    }

    @PutMapping("/{classroomSubjectId}/teacher/{teacherId}")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<Map<String, Object>> assignTeacher(
            @PathVariable Long classroomSubjectId,
            @PathVariable Long teacherId
    ) {
        ClassroomSubject cs = classroomSubjectRepository.findById(classroomSubjectId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        if (!teacherRepository.existsById(teacherId)) {
            throw new ResourceNotFoundException("Teacher not found");
        }
        cs.setTeacherId(teacherId);
        return ResponseEntity.ok(enrich(classroomSubjectRepository.save(cs)));
    }

    @DeleteMapping("/{classroomSubjectId}/teacher")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<Map<String, Object>> unassignTeacher(@PathVariable Long classroomSubjectId) {
        ClassroomSubject cs = classroomSubjectRepository.findById(classroomSubjectId)
                .orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        cs.setTeacherId(null);
        return ResponseEntity.ok(enrich(classroomSubjectRepository.save(cs)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        if (!classroomSubjectRepository.existsById(id)) {
            throw new ResourceNotFoundException("Assignment not found");
        }
        classroomSubjectRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Classroom subject assignment removed"));
    }

    @Data
    public static class AssignSubjectRequest {
        private Long classroomId;
        private Long subjectId;
        private Long teacherId;
        private String schedule;
    }
}
