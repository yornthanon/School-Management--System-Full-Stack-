package com.school.k12;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.common.CurrentUser;
import com.school.common.exceptions.BusinessException;
import com.school.grade.Grade;
import com.school.subject.Subject;
import com.school.subject.SubjectRepository;
import com.school.user.User;
import com.school.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class K12AcademicService {

    private static final List<Map<String, Object>> DEFAULT_SCALE = List.of(
            Map.of("letter", "A", "minPercent", 90, "label", "Outstanding"),
            Map.of("letter", "B", "minPercent", 80, "label", "Very Good"),
            Map.of("letter", "C", "minPercent", 70, "label", "Good"),
            Map.of("letter", "D", "minPercent", 60, "label", "Satisfactory"),
            Map.of("letter", "E", "minPercent", 50, "label", "Pass"),
            Map.of("letter", "F", "minPercent", 0, "label", "Needs Improvement")
    );

    private static final List<String> DEFAULT_COMPETENCY_LABELS = List.of(
            "Exceeding", "Meeting", "Developing", "Beginning"
    );

    private final AcademicYearRepository academicYearRepository;
    private final GradingPeriodRepository gradingPeriodRepository;
    private final GradingRuleRepository gradingRuleRepository;
    private final AuditLogRepository auditLogRepository;
    private final UserRepository userRepository;
    private final SubjectRepository subjectRepository;
    private final ObjectMapper objectMapper;

    public K12AcademicService(
            AcademicYearRepository academicYearRepository,
            GradingPeriodRepository gradingPeriodRepository,
            GradingRuleRepository gradingRuleRepository,
            AuditLogRepository auditLogRepository,
            UserRepository userRepository,
            SubjectRepository subjectRepository,
            ObjectMapper objectMapper
    ) {
        this.academicYearRepository = academicYearRepository;
        this.gradingPeriodRepository = gradingPeriodRepository;
        this.gradingRuleRepository = gradingRuleRepository;
        this.auditLogRepository = auditLogRepository;
        this.userRepository = userRepository;
        this.subjectRepository = subjectRepository;
        this.objectMapper = objectMapper;
    }

    public static String inferEducationLevel(String gradeStr) {
        if (gradeStr == null) return "UPPER_SECONDARY";
        int num;
        try {
            num = Integer.parseInt(gradeStr.replaceAll("[^0-9]", ""));
        } catch (NumberFormatException ex) {
            return "UPPER_SECONDARY";
        }
        if (num >= 1 && num <= 6) return "PRIMARY";
        if (num >= 7 && num <= 9) return "LOWER_SECONDARY";
        return "UPPER_SECONDARY";
    }

    public static String inferStreamFromName(String name, String gradeStr) {
        String level = inferEducationLevel(gradeStr);
        if (!"UPPER_SECONDARY".equals(level)) return "GENERAL";
        String lower = name != null ? name.toLowerCase() : "";
        if (lower.contains("social") || lower.contains("humanities") || lower.contains("arts")) {
            return "SOCIAL_SCIENCE";
        }
        if (lower.contains("sci")) {
            return "SCIENCE";
        }
        return "GENERAL";
    }

    public String getActiveAcademicYearName() {
        return academicYearRepository.findFirstByActiveTrue()
                .map(AcademicYear::getName)
                .orElse("2026-2027");
    }

    @Transactional
    public void recordAudit(String action, String entityType, Object entityId, String details) {
        User actor = null;
        try {
            String username = CurrentUser.getUsername();
            if (username != null && !username.isBlank()) {
                actor = userRepository.findByUsernameIgnoreCase(username).orElse(null);
            }
        } catch (Exception ignored) {
        }
        AuditLog log = new AuditLog();
        log.setTimestamp(Instant.now().toString());
        log.setActorId(actor != null ? actor.getId() : null);
        log.setActorName(actor != null && actor.getFullName() != null ? actor.getFullName() : "System");
        log.setActorRole(actor != null ? actor.getRole().name() : "ADMIN");
        log.setAction(action);
        log.setEntityType(entityType);
        log.setEntityId(String.valueOf(entityId));
        log.setDetails(details);
        auditLogRepository.save(log);
    }

    public GradingPeriod checkPeriodLockOrThrow(boolean isAdmin, String target, String date, String term, Long periodId) {
        List<GradingPeriod> periods = gradingPeriodRepository.findAllByOrderByStartDateAsc();
        GradingPeriod matched = null;
        if (periodId != null) {
            matched = periods.stream().filter(p -> p.getId().equals(periodId)).findFirst().orElse(null);
        }
        if (matched == null && term != null && !term.isBlank()) {
            String t = term.trim().toLowerCase();
            matched = periods.stream().filter(p ->
                    p.getName().equalsIgnoreCase(t)
                            || ("semester 1".equals(t) && "SEMESTER_1".equalsIgnoreCase(p.getType()))
                            || ("semester 2".equals(t) && "SEMESTER_2".equalsIgnoreCase(p.getType()))
                            || ("annual".equals(t) && "ANNUAL".equalsIgnoreCase(p.getType()))
            ).findFirst().orElse(null);
        }
        if (matched == null && date != null && !date.isBlank()) {
            matched = periods.stream()
                    .filter(p -> date.compareTo(p.getStartDate()) >= 0 && date.compareTo(p.getEndDate()) <= 0)
                    .findFirst().orElse(null);
        }
        if (matched == null || isAdmin) {
            return matched;
        }
        if ("attendance".equals(target) && Boolean.TRUE.equals(matched.getAttendanceLocked())) {
            throw new BusinessException(HttpStatus.LOCKED,
                    "Attendance for " + matched.getName() + " is locked by administration.");
        }
        if ("grades".equals(target) && Boolean.TRUE.equals(matched.getGradesLocked())) {
            throw new BusinessException(HttpStatus.LOCKED,
                    "Grades for " + matched.getName() + " are locked by administration.");
        }
        return matched;
    }

    public Map<String, Object> getGradingRulesConfig() {
        Optional<GradingRule> opt = gradingRuleRepository.findAll().stream().findFirst();
        if (opt.isEmpty()) {
            Map<String, Object> def = new LinkedHashMap<>();
            def.put("scale", DEFAULT_SCALE);
            def.put("passingPercent", 50.0);
            def.put("primaryCompetencyLabels", DEFAULT_COMPETENCY_LABELS);
            return def;
        }
        GradingRule r = opt.get();
        List<Map<String, Object>> scale = DEFAULT_SCALE;
        List<String> labels = DEFAULT_COMPETENCY_LABELS;
        try {
            scale = objectMapper.readValue(r.getScaleJson(), new TypeReference<>() {});
        } catch (Exception ignored) {
        }
        try {
            labels = objectMapper.readValue(r.getCompetencyLabelsJson(), new TypeReference<>() {});
        } catch (Exception ignored) {
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("scale", scale);
        res.put("passingPercent", r.getPassingPercent());
        res.put("primaryCompetencyLabels", labels);
        return res;
    }

    @Transactional
    public Map<String, Object> updateGradingRules(List<Map<String, Object>> scale, Double passingPercent, List<String> labels) {
        GradingRule rule = gradingRuleRepository.findAll().stream().findFirst().orElseGet(GradingRule::new);
        try {
            if (scale != null && !scale.isEmpty()) {
                rule.setScaleJson(objectMapper.writeValueAsString(scale));
            } else if (rule.getScaleJson() == null) {
                rule.setScaleJson(objectMapper.writeValueAsString(DEFAULT_SCALE));
            }
            if (labels != null && !labels.isEmpty()) {
                rule.setCompetencyLabelsJson(objectMapper.writeValueAsString(labels));
            } else if (rule.getCompetencyLabelsJson() == null) {
                rule.setCompetencyLabelsJson(objectMapper.writeValueAsString(DEFAULT_COMPETENCY_LABELS));
            }
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid grading rule format");
        }
        if (passingPercent != null && !Double.isNaN(passingPercent)) {
            rule.setPassingPercent(passingPercent);
        }
        gradingRuleRepository.save(rule);
        recordAudit("GRADING_RULES_UPDATED", "GradingRules", "config",
                "Updated grading scale & passing threshold (" + rule.getPassingPercent() + "%)");
        return getGradingRulesConfig();
    }

    public String computeLetterFromRules(double score, double maxScore) {
        double pct = maxScore > 0 ? (score / maxScore) * 100.0 : 0.0;
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> scale = (List<Map<String, Object>>) getGradingRulesConfig().get("scale");
        if (scale != null && !scale.isEmpty()) {
            List<Map<String, Object>> sorted = new ArrayList<>(scale);
            sorted.sort((a, b) -> Double.compare(
                    ((Number) b.get("minPercent")).doubleValue(),
                    ((Number) a.get("minPercent")).doubleValue()
            ));
            for (Map<String, Object> band : sorted) {
                double min = ((Number) band.get("minPercent")).doubleValue();
                if (pct >= min) {
                    return String.valueOf(band.get("letter"));
                }
            }
            return String.valueOf(sorted.get(sorted.size() - 1).getOrDefault("letter", "F"));
        }
        if (pct >= 90) return "A";
        if (pct >= 80) return "B";
        if (pct >= 70) return "C";
        if (pct >= 60) return "D";
        if (pct >= 50) return "E";
        return "F";
    }

    public WeightedSummary computeWeightedSummary(List<Grade> grades) {
        if (grades == null || grades.isEmpty()) {
            return new WeightedSummary(0.0, null, "-");
        }
        Map<Long, List<Double>> bySubject = new LinkedHashMap<>();
        double rawTotal = 0.0;
        for (Grade g : grades) {
            double pct = g.getMaxScore() != null && g.getMaxScore() > 0
                    ? (g.getScore() / g.getMaxScore()) * 100.0
                    : g.getScore();
            bySubject.computeIfAbsent(g.getSubjectId(), k -> new ArrayList<>()).add(pct);
            rawTotal += g.getScore() != null ? g.getScore() : 0.0;
        }
        double weightedSum = 0.0;
        double totalWeight = 0.0;
        for (Map.Entry<Long, List<Double>> entry : bySubject.entrySet()) {
            Subject subj = subjectRepository.findById(entry.getKey()).orElse(null);
            double weight = subj != null && subj.getWeight() != null && subj.getWeight() > 0
                    ? subj.getWeight()
                    : 1.0;
            double avg = entry.getValue().stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
            weightedSum += avg * weight;
            totalWeight += weight;
        }
        double weightedAvg = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10.0) / 10.0 : 0.0;
        double roundedTotal = Math.round(rawTotal * 10.0) / 10.0;
        return new WeightedSummary(roundedTotal, weightedAvg, computeLetterFromRules(weightedAvg, 100.0));
    }

    public record WeightedSummary(double totalScore, Double weightedAverage, String letterGrade) {
    }
}
