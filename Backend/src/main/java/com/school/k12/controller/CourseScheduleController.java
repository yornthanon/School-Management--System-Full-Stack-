package com.school.k12.controller;

import com.school.k12.entity.CourseSchedule;
import com.school.k12.service.CourseScheduleService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/k12/course-schedules")
public class CourseScheduleController {

    private final CourseScheduleService service;

    @Autowired
    public CourseScheduleController(CourseScheduleService service) {
        this.service = service;
    }

    @GetMapping
    public List<CourseSchedule> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<CourseSchedule> findById(@PathVariable Long id) {
        Optional<CourseSchedule> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public CourseSchedule create(@RequestBody CourseSchedule courseSchedule) {
        return service.save(courseSchedule);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
