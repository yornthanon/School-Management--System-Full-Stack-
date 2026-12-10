package com.school.student.controller;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.common.CurrentUser;
import com.school.common.enums.EnrollmentStatus;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.service.StudentService;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/student/me")
@PreAuthorize("hasRole('STUDENT')")
public class StudentProfileController {

    private final StudentService studentService;
    private final UserRepository userRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ClassroomRepository classroomRepository;
    private final TeacherRepository teacherRepository;

    public StudentProfileController(
            StudentService studentService,
            UserRepository userRepository,
            EnrollmentRepository enrollmentRepository,
            ClassroomRepository classroomRepository,
            TeacherRepository teacherRepository
    ) {
        this.studentService = studentService;
        this.userRepository = userRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classroomRepository = classroomRepository;
        this.teacherRepository = teacherRepository;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getMyProfile() {
        User user = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));
        Student student = studentService.resolveForUser(user);

        List<Enrollment> enrollments = enrollmentRepository.findByStudentId(student.getId()).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus())
                        || e.getStatus() == EnrollmentStatus.COMPLETED)
                .toList();

        List<Map<String, Object>> enrolledClassrooms = enrollments.stream().map(sc -> {
            Classroom cls = classroomRepository.findById(sc.getClassroomId()).orElse(null);
            Teacher homeroom = cls != null && cls.getHomeroomTeacherId() != null
                    ? teacherRepository.findById(cls.getHomeroomTeacherId())
                            .filter(t -> t.getDeletedAt() == null)
                            .orElse(null)
                    : null;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("enrollmentId", sc.getId());
            item.put("classroomId", sc.getClassroomId());
            item.put("classroomName", cls != null ? cls.getName() : "Classroom #" + sc.getClassroomId());
            item.put("grade", cls != null ? cls.getGrade() : "");
            item.put("educationLevel", cls != null && cls.getEducationLevel() != null
                    ? cls.getEducationLevel()
                    : K12AcademicService.inferEducationLevel(student.getGradeLevel()));
            item.put("stream", cls != null && cls.getStream() != null ? cls.getStream() : "GENERAL");
            item.put("academicYear", cls != null ? cls.getAcademicYear() : "");
            item.put("homeroomTeacherName", homeroom != null ? homeroom.getFullName() : "Unassigned");
            item.put("enrolledDate", sc.getEnrolledDate() != null ? sc.getEnrolledDate() : "");
            item.put("status", sc.getStatus().getValue());
            return item;
        })
        .sorted(Comparator.comparing((Map<String, Object> m) -> String.valueOf(m.get("academicYear"))).reversed())
        .toList();

        Map<String, Object> response = studentService.enrich(student);
        if (!enrolledClassrooms.isEmpty()) {
            Map<String, Object> primary = enrolledClassrooms.stream()
                    .filter(e -> "ENROLLED".equals(e.get("status")))
                    .findFirst()
                    .orElse(enrolledClassrooms.get(0));
            response.put("classroomId", primary.get("classroomId"));
            response.put("classroomName", primary.get("classroomName"));
            response.put("homeroomTeacherName", primary.get("homeroomTeacherName"));
            response.put("educationLevel", primary.get("educationLevel"));
            response.put("stream", primary.get("stream"));
        } else {
            response.put("classroomName", "Not enrolled");
            response.put("homeroomTeacherName", "Unassigned");
            response.put("educationLevel", K12AcademicService.inferEducationLevel(student.getGradeLevel()));
            response.put("stream", "GENERAL");
        }
        response.put("enrolledClassrooms", enrolledClassrooms);
        return ResponseEntity.ok(response);
    }
}
