package com.school.enrollment.controller;

import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.service.EnrollmentService;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping({"/api/enrollments", "/api/student-classes", "/api/admin/enrollments"})
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    public EnrollmentController(EnrollmentService enrollmentService) {
        this.enrollmentService = enrollmentService;
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", enrollmentService.count()));
    }

    @GetMapping("/student/{studentId}")
    public ResponseEntity<List<Map<String, Object>>> byStudent(@PathVariable Long studentId) {
        return ResponseEntity.ok(enrollmentService.findByStudentId(studentId).stream()
                .map(enrollmentService::enrich)
                .toList());
    }

    @GetMapping("/classroom/{classroomId}")
    public ResponseEntity<List<Map<String, Object>>> byClassroom(@PathVariable Long classroomId) {
        return ResponseEntity.ok(enrollmentService.findByClassroomId(classroomId).stream()
                .map(enrollmentService::enrich)
                .toList());
    }

    @GetMapping
    public ResponseEntity<PageResponse<Map<String, Object>>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search
    ) {
        String cleanStatus = status != null ? status.trim().toUpperCase() : "";
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> rows = enrollmentService.findAll().stream()
                .map(enrollmentService::enrich)
                .filter(dto -> classroomId == null || classroomId.equals(dto.get("classroomId")))
                .filter(dto -> cleanStatus.isEmpty() || cleanStatus.equalsIgnoreCase(String.valueOf(dto.get("status"))))
                .filter(dto -> cleanSearch.isEmpty()
                        || String.valueOf(dto.get("studentName")).toLowerCase().contains(cleanSearch)
                        || String.valueOf(dto.get("studentCode")).toLowerCase().contains(cleanSearch)
                        || String.valueOf(dto.get("classroomName")).toLowerCase().contains(cleanSearch))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                rows,
                page,
                size,
                sort,
                Map.<String, Function<Map<String, Object>, Comparable<?>>>of(
                        "id", m -> (Long) m.get("id"),
                        "studentName", m -> String.valueOf(m.get("studentName")),
                        "studentCode", m -> String.valueOf(m.get("studentCode")),
                        "classroomName", m -> String.valueOf(m.get("classroomName")),
                        "enrolledDate", m -> String.valueOf(m.get("enrolledDate")),
                        "status", m -> String.valueOf(m.get("status"))
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> findById(@PathVariable Long id) {
        return enrollmentService.findById(id)
                .map(enrollmentService::enrich)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> create(@RequestBody Enrollment enrollment) {
        Enrollment created = enrollmentService.create(enrollment);
        return ResponseEntity.status(HttpStatus.CREATED).body(enrollmentService.enrich(created));
    }

    @PostMapping("/batch")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> createBatch(@RequestBody BatchEnrollmentRequest request) {
        List<Enrollment> created = enrollmentService.createBatch(
                request.getStudentIds(),
                request.getClassroomId(),
                request.getEnrolledDate()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(created.stream().map(enrollmentService::enrich).toList());
    }

    @PutMapping("/{id}/move")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> move(
            @PathVariable Long id,
            @RequestBody MoveEnrollmentRequest request
    ) {
        Enrollment updated = enrollmentService.move(id, request.getClassroomId());
        return ResponseEntity.ok(enrollmentService.enrich(updated));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        enrollmentService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Enrollment removed"));
    }

    @Data
    public static class BatchEnrollmentRequest {
        private List<Long> studentIds;
        private Long classroomId;
        private String enrolledDate;
    }

    @Data
    public static class MoveEnrollmentRequest {
        private Long classroomId;
    }
}
