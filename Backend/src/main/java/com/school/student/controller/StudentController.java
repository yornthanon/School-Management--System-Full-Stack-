package com.school.student.controller;

import com.school.common.CurrentUser;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.enums.Role;
import com.school.common.enums.Gender;
import com.school.common.enums.StudentStatus;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.student.entity.Student;
import com.school.student.service.StudentService;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@RestController
@RequestMapping({"/api/students", "/api/admin/students"})
public class StudentController {

    private final StudentService studentService;
    private final UserRepository userRepository;
    private final EnrollmentRepository enrollmentRepository;

    public StudentController(
            StudentService studentService,
            UserRepository userRepository,
            EnrollmentRepository enrollmentRepository
    ) {
        this.studentService = studentService;
        this.userRepository = userRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", studentService.count()));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me() {
        User current = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));
        return ResponseEntity.ok(studentService.enrich(studentService.resolveForUser(current)));
    }

    @GetMapping
    public ResponseEntity<PageResponse<Map<String, Object>>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) StudentStatus status,
            @RequestParam(required = false) Gender gender,
            @RequestParam(required = false) String educationLevel
    ) {
        User current = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));

        List<Student> baseList = current.getRole() == Role.STUDENT
                ? List.of(studentService.resolveForUser(current))
                : studentService.findAll();

        Set<Long> enrolledInRoom = classroomId != null
                ? enrollmentRepository.findByClassroomId(classroomId).stream()
                        .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                        .map(Enrollment::getStudentId)
                        .collect(Collectors.toSet())
                : null;

        String cleanLevel = educationLevel != null ? educationLevel.trim().toUpperCase() : "";
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> filtered = baseList.stream()
                .filter(s -> enrolledInRoom == null || enrolledInRoom.contains(s.getId()))
                .filter(s -> status == null || status == s.getStatus())
                .filter(s -> gender == null || gender == s.getGender())
                .filter(s -> cleanSearch.isEmpty()
                        || s.getFullName().toLowerCase().contains(cleanSearch)
                        || s.getEmail().toLowerCase().contains(cleanSearch)
                        || s.getStudentCode().toLowerCase().contains(cleanSearch)
                        || s.getUsername().toLowerCase().contains(cleanSearch))
                .map(studentService::enrich)
                .filter(dto -> cleanLevel.isEmpty()
                        || cleanLevel.equalsIgnoreCase(String.valueOf(dto.get("educationLevel"))))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                filtered,
                page,
                size,
                sort,
                Map.<String, Function<Map<String, Object>, Comparable<?>>>of(
                        "id", m -> (Long) m.get("id"),
                        "studentCode", m -> String.valueOf(m.get("studentCode")),
                        "fullName", m -> String.valueOf(m.get("fullName")),
                        "email", m -> String.valueOf(m.get("email")),
                        "gradeLevel", m -> String.valueOf(m.get("gradeLevel")),
                        "status", m -> String.valueOf(m.get("status"))
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> findById(@PathVariable Long id) {
        return studentService.findById(id)
                .map(studentService::enrich)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> create(@RequestBody StudentService.StudentPayload payload) {
        Student created = studentService.create(payload);
        return ResponseEntity.status(HttpStatus.CREATED).body(studentService.enrich(created));
    }

    @PostMapping("/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> bulkImport(@RequestBody ImportStudentsRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(studentService.bulkImport(request.getRows()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> update(
            @PathVariable Long id,
            @RequestBody StudentService.StudentPayload payload
    ) {
        return ResponseEntity.ok(studentService.enrich(studentService.update(id, payload)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        studentService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Student archived"));
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        StudentStatus status = StudentStatus.fromString(body != null && body.get("status") != null
                ? body.get("status") : "ACTIVE");
        Student updated = studentService.toggleStatus(id, status.getValue());
        return ResponseEntity.ok(studentService.enrich(updated));
    }

    @PutMapping("/{id}/reset-password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> resetPassword(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        String newPassword = body != null ? body.get("newPassword") : null;
        studentService.resetPassword(id, newPassword);
        return ResponseEntity.ok(Map.of("message", "Student password reset successfully"));
    }

    @Data
    public static class ImportStudentsRequest {
        private List<StudentService.StudentPayload> rows;
    }
}
