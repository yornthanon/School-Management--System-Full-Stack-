package com.school.student.controller;

import com.school.student.entity.StudentHistory;
import com.school.student.service.StudentHistoryService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/students/histories")
public class StudentHistoryController {

    private final StudentHistoryService service;

    @Autowired
    public StudentHistoryController(StudentHistoryService service) {
        this.service = service;
    }

    @GetMapping
    public List<StudentHistory> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<StudentHistory> findById(@PathVariable Long id) {
        Optional<StudentHistory> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public StudentHistory create(@RequestBody StudentHistory studentHistory) {
        return service.save(studentHistory);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
