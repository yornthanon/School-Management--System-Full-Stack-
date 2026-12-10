package com.school.k12;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/k12/timetables")
public class TimetableController {

    private final TimetableService service;

    @Autowired
    public TimetableController(TimetableService service) {
        this.service = service;
    }

    @GetMapping
    public List<Timetable> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Timetable> findById(@PathVariable Long id) {
        Optional<Timetable> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/classroom/{classroomId}")
    public List<Timetable> findByClassroomId(@PathVariable Long classroomId) {
        return service.findByClassroomId(classroomId);
    }

    @GetMapping("/teacher/{teacherId}")
    public List<Timetable> findByTeacherId(@PathVariable Long teacherId) {
        return service.findByTeacherId(teacherId);
    }

    @GetMapping("/subject/{subjectId}")
    public List<Timetable> findBySubjectId(@PathVariable Long subjectId) {
        return service.findBySubjectId(subjectId);
    }

    @PostMapping
    public Timetable create(@RequestBody Timetable timetable) {
        return service.save(timetable);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
