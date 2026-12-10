package com.school.teacher.controller;

import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.teacher.entity.Teacher;
import com.school.teacher.service.TeacherService;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping({"/api/teachers", "/api/admin/teachers"})
public class TeacherController {

    private final TeacherService teacherService;

    public TeacherController(TeacherService teacherService) {
        this.teacherService = teacherService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<Teacher>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String subject
    ) {
        String cleanSubject = subject != null ? subject.trim().toLowerCase() : "";
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";

        List<Teacher> filtered = teacherService.findAll().stream()
                .filter(t -> cleanSubject.isEmpty() || t.getSubject().toLowerCase().contains(cleanSubject))
                .filter(t -> cleanSearch.isEmpty()
                        || t.getFullName().toLowerCase().contains(cleanSearch)
                        || t.getEmail().toLowerCase().contains(cleanSearch)
                        || t.getSubject().toLowerCase().contains(cleanSearch)
                        || t.getTeacherCode().toLowerCase().contains(cleanSearch))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                filtered,
                page,
                size,
                sort,
                Map.<String, Function<Teacher, Comparable<?>>>of(
                        "id", Teacher::getId,
                        "teacherCode", Teacher::getTeacherCode,
                        "fullName", Teacher::getFullName,
                        "email", Teacher::getEmail,
                        "subject", Teacher::getSubject,
                        "department", Teacher::getDepartment,
                        "status", Teacher::getStatus
                )
        ));
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", teacherService.count()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Teacher> findById(@PathVariable Long id) {
        return teacherService.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Teacher> create(@RequestBody TeacherService.TeacherPayload payload) {
        return ResponseEntity.status(HttpStatus.CREATED).body(teacherService.create(payload));
    }

    @PostMapping("/import")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> bulkImport(@RequestBody ImportTeachersRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(teacherService.bulkImport(request.getRows()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Teacher> update(
            @PathVariable Long id,
            @RequestBody TeacherService.TeacherPayload payload
    ) {
        return ResponseEntity.ok(teacherService.update(id, payload));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        teacherService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Teacher archived"));
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Teacher> updateStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        String status = body != null ? body.get("status") : "ACTIVE";
        return ResponseEntity.ok(teacherService.toggleStatus(id, status));
    }

    @PutMapping("/{id}/reset-password")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> resetPassword(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        String newPassword = body != null ? body.get("newPassword") : null;
        teacherService.resetPassword(id, newPassword);
        return ResponseEntity.ok(Map.of("message", "Teacher password reset successfully"));
    }

    @Data
    public static class ImportTeachersRequest {
        private List<TeacherService.TeacherPayload> rows;
    }
}
