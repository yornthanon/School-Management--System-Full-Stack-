package com.school.subject.controller;

import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.subject.entity.Subject;
import com.school.subject.service.SubjectService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping({"/api/subjects", "/api/admin/subjects"})
public class SubjectController {

    private final SubjectService subjectService;

    public SubjectController(SubjectService subjectService) {
        this.subjectService = subjectService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<Subject>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String search
    ) {
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";
        List<Subject> filtered = subjectService.findAll().stream()
                .filter(s -> cleanSearch.isEmpty()
                        || s.getName().toLowerCase().contains(cleanSearch)
                        || s.getCode().toLowerCase().contains(cleanSearch)
                        || s.getDepartment().toLowerCase().contains(cleanSearch))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                filtered,
                page,
                size,
                sort,
                Map.<String, Function<Subject, Comparable<?>>>of(
                        "id", Subject::getId,
                        "code", Subject::getCode,
                        "name", Subject::getName,
                        "department", Subject::getDepartment,
                        "credits", Subject::getCredits
                )
        ));
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> count() {
        return ResponseEntity.ok(Map.of("count", subjectService.count()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Subject> findById(@PathVariable Long id) {
        return subjectService.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Subject> create(@RequestBody Subject subject) {
        return ResponseEntity.status(HttpStatus.CREATED).body(subjectService.create(subject));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Subject> update(@PathVariable Long id, @RequestBody Subject subject) {
        return ResponseEntity.ok(subjectService.update(id, subject));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        subjectService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Subject deleted"));
    }
}
