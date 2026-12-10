package com.school.k12.controller;

import com.school.k12.entity.Term;
import com.school.k12.service.TermService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/k12/terms")
public class TermController {

    private final TermService service;

    @Autowired
    public TermController(TermService service) {
        this.service = service;
    }

    @GetMapping
    public List<Term> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Term> findById(@PathVariable Long id) {
        Optional<Term> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public Term create(@RequestBody Term term) {
        return service.save(term);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
