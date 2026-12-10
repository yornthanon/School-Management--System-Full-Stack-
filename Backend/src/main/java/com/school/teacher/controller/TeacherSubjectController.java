package com.school.teacher.controller;

import com.school.teacher.entity.TeacherSubject;
import com.school.teacher.service.TeacherSubjectService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/teachers/subjects")
public class TeacherSubjectController {

    private final TeacherSubjectService service;

    @Autowired
    public TeacherSubjectController(TeacherSubjectService service) {
        this.service = service;
    }

    @GetMapping
    public List<TeacherSubject> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<TeacherSubject> findById(@PathVariable Long id) {
        Optional<TeacherSubject> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public TeacherSubject create(@RequestBody TeacherSubject teacherSubject) {
        return service.save(teacherSubject);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
