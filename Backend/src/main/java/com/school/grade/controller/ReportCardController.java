package com.school.grade.controller;

import com.school.grade.entity.ReportCard;
import com.school.grade.service.ReportCardService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/grades/report-cards")
public class ReportCardController {

    private final ReportCardService service;

    @Autowired
    public ReportCardController(ReportCardService service) {
        this.service = service;
    }

    @GetMapping
    public List<ReportCard> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<ReportCard> findById(@PathVariable Long id) {
        Optional<ReportCard> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public ReportCard create(@RequestBody ReportCard reportCard) {
        return service.save(reportCard);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
