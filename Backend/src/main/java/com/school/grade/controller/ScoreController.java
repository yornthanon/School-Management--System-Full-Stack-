package com.school.grade.controller;

import com.school.grade.entity.Score;
import com.school.grade.service.ScoreService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/grades/scores")
public class ScoreController {

    private final ScoreService service;

    @Autowired
    public ScoreController(ScoreService service) {
        this.service = service;
    }

    @GetMapping
    public List<Score> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Score> findById(@PathVariable Long id) {
        Optional<Score> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public Score create(@RequestBody Score score) {
        return service.save(score);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
