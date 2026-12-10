package com.school.k12.controller;

import com.school.k12.entity.GradeLevel;
import com.school.k12.service.GradeLevelService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/k12/grade-levels")
public class GradeLevelController {

    private final GradeLevelService service;

    @Autowired
    public GradeLevelController(GradeLevelService service) {
        this.service = service;
    }

    @GetMapping
    public List<GradeLevel> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<GradeLevel> findById(@PathVariable Long id) {
        Optional<GradeLevel> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public GradeLevel create(@RequestBody GradeLevel gradeLevel) {
        return service.save(gradeLevel);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
