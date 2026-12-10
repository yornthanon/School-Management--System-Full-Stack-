package com.school.k12.controller;

import com.school.k12.entity.Exam;
import com.school.k12.service.ExamService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/k12/exams")
public class ExamController {

    private final ExamService service;

    @Autowired
    public ExamController(ExamService service) {
        this.service = service;
    }

    @GetMapping
    public List<Exam> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Exam> findById(@PathVariable Long id) {
        Optional<Exam> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public Exam create(@RequestBody Exam exam) {
        return service.save(exam);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
