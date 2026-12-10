package com.school.k12.controller;

import com.school.common.enums.GradingPeriodType;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.k12.entity.AcademicYear;
import com.school.k12.entity.GradingPeriod;
import com.school.k12.repo.AcademicYearRepository;
import com.school.k12.repo.GradingPeriodRepository;
import com.school.k12.service.K12AcademicService;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/academic")
public class AcademicConfigController {

    private final AcademicYearRepository academicYearRepository;
    private final GradingPeriodRepository gradingPeriodRepository;
    private final K12AcademicService k12AcademicService;

    public AcademicConfigController(
            AcademicYearRepository academicYearRepository,
            GradingPeriodRepository gradingPeriodRepository,
            K12AcademicService k12AcademicService
    ) {
        this.academicYearRepository = academicYearRepository;
        this.gradingPeriodRepository = gradingPeriodRepository;
        this.k12AcademicService = k12AcademicService;
    }

    @GetMapping("/years")
    public ResponseEntity<List<AcademicYear>> listYears() {
        List<AcademicYear> years = academicYearRepository.findAll().stream()
                .sorted(Comparator.comparing(AcademicYear::getName).reversed())
                .toList();
        return ResponseEntity.ok(years);
    }

    @PostMapping("/years")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<AcademicYear> createYear(@RequestBody AcademicYearPayload req) {
        if (req.getName() == null || req.getName().isBlank()) {
            throw new IllegalArgumentException("Academic year name is required");
        }
        if (req.getStartDate() == null || req.getEndDate() == null) {
            throw new IllegalArgumentException("Start date and end date are required");
        }
        String cleanName = req.getName().trim();
        if (academicYearRepository.existsByNameIgnoreCase(cleanName)) {
            throw new IllegalArgumentException("Academic year already exists");
        }
        if (Boolean.TRUE.equals(req.getActive())) {
            for (AcademicYear y : academicYearRepository.findAll()) {
                y.setActive(false);
                academicYearRepository.save(y);
            }
        }
        AcademicYear year = new AcademicYear();
        year.setName(cleanName);
        year.setStartDate(req.getStartDate().trim());
        year.setEndDate(req.getEndDate().trim());
        year.setActive(Boolean.TRUE.equals(req.getActive()));
        AcademicYear saved = academicYearRepository.save(year);
        k12AcademicService.recordAudit("ACADEMIC_YEAR_CREATED", "AcademicYear", saved.getId(),
                "Created academic year " + saved.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/years/{id}/activate")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<AcademicYear> activateYear(@PathVariable Long id) {
        AcademicYear target = academicYearRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Academic year not found"));
        for (AcademicYear y : academicYearRepository.findAll()) {
            y.setActive(y.getId().equals(id));
            academicYearRepository.save(y);
        }
        k12AcademicService.recordAudit("ACADEMIC_YEAR_ACTIVATED", "AcademicYear", target.getId(),
                "Activated academic year " + target.getName());
        return ResponseEntity.ok(target);
    }

    @GetMapping("/periods")
    public ResponseEntity<List<GradingPeriod>> listPeriods(
            @RequestParam(required = false) String academicYear
    ) {
        if (academicYear != null && !academicYear.isBlank()) {
            return ResponseEntity.ok(gradingPeriodRepository.findByAcademicYearOrderByStartDateAsc(academicYear.trim()));
        }
        return ResponseEntity.ok(gradingPeriodRepository.findAllByOrderByStartDateAsc());
    }

    @PostMapping("/periods")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<GradingPeriod> createPeriod(@RequestBody GradingPeriodPayload req) {
        if (req.getName() == null || req.getName().isBlank()) {
            throw new IllegalArgumentException("Grading period name is required");
        }
        if (req.getStartDate() == null || req.getEndDate() == null) {
            throw new IllegalArgumentException("Start date and end date are required");
        }
        String yearName = req.getAcademicYear() != null && !req.getAcademicYear().isBlank()
                ? req.getAcademicYear().trim()
                : k12AcademicService.getActiveAcademicYearName();
        GradingPeriod period = new GradingPeriod();
        period.setAcademicYear(yearName);
        period.setName(req.getName().trim());
        period.setType(GradingPeriodType.fromString(req.getType() != null && !req.getType().isBlank()
                ? req.getType().trim()
                : "MONTHLY"));
        period.setMonthPrefix(req.getMonthPrefix());
        period.setStartDate(req.getStartDate().trim());
        period.setEndDate(req.getEndDate().trim());
        period.setAttendanceLocked(false);
        period.setGradesLocked(false);
        GradingPeriod saved = gradingPeriodRepository.save(period);
        k12AcademicService.recordAudit("GRADING_PERIOD_CREATED", "GradingPeriod", saved.getId(),
                "Created period \"" + saved.getName() + "\" (" + saved.getAcademicYear() + ")");
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PutMapping("/periods/{id}/lock")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<GradingPeriod> setPeriodLock(
            @PathVariable Long id,
            @RequestBody PeriodLockPayload req
    ) {
        GradingPeriod period = gradingPeriodRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Grading period not found"));
        if (req.getAttendanceLocked() != null) {
            period.setAttendanceLocked(req.getAttendanceLocked());
        }
        if (req.getGradesLocked() != null) {
            period.setGradesLocked(req.getGradesLocked());
        }
        GradingPeriod saved = gradingPeriodRepository.save(period);
        k12AcademicService.recordAudit(
                Boolean.TRUE.equals(saved.getAttendanceLocked()) || Boolean.TRUE.equals(saved.getGradesLocked())
                        ? "PERIOD_LOCKED"
                        : "PERIOD_UNLOCKED",
                "GradingPeriod",
                saved.getId(),
                saved.getName() + " (" + saved.getAcademicYear() + ") — Attendance: "
                        + (Boolean.TRUE.equals(saved.getAttendanceLocked()) ? "Locked" : "Open")
                        + ", Grades: " + (Boolean.TRUE.equals(saved.getGradesLocked()) ? "Locked" : "Open"));
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/grading-rules")
    public ResponseEntity<Map<String, Object>> getGradingRules() {
        return ResponseEntity.ok(k12AcademicService.getGradingRulesConfig());
    }

    @PutMapping("/grading-rules")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> updateGradingRules(@RequestBody GradingRulesPayload req) {
        return ResponseEntity.ok(k12AcademicService.updateGradingRules(
                req.getScale(), req.getPassingPercent(), req.getPrimaryCompetencyLabels()));
    }

    @Data
    public static class AcademicYearPayload {
        private String name;
        private String startDate;
        private String endDate;
        private Boolean active;
    }

    @Data
    public static class GradingPeriodPayload {
        private String academicYear;
        private String name;
        private String type;
        private String monthPrefix;
        private String startDate;
        private String endDate;
    }

    @Data
    public static class PeriodLockPayload {
        private Boolean attendanceLocked;
        private Boolean gradesLocked;
    }

    @Data
    public static class GradingRulesPayload {
        private List<Map<String, Object>> scale;
        private Double passingPercent;
        private List<String> primaryCompetencyLabels;
    }
}
