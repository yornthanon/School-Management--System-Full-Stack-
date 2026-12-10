package com.school.student.controller;

import com.school.student.entity.StudentPreviousSchool;
import com.school.student.service.StudentPreviousSchoolService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/students/previous-schools")
public class StudentPreviousSchoolController {

    private final StudentPreviousSchoolService service;

    @Autowired
    public StudentPreviousSchoolController(StudentPreviousSchoolService service) {
        this.service = service;
    }

    @GetMapping
    public List<StudentPreviousSchool> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<StudentPreviousSchool> findById(@PathVariable Long id) {
        Optional<StudentPreviousSchool> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public StudentPreviousSchool create(@RequestBody StudentPreviousSchool studentPreviousSchool) {
        return service.save(studentPreviousSchool);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
