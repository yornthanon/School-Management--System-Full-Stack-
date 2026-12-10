package com.school.k12.service;

import com.school.grade.entity.Grade;
import com.school.k12.entity.GradingPeriod;

import java.util.List;
import java.util.Map;

public interface K12AcademicService {

    static String inferEducationLevel(String gradeStr) {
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

    static String inferStreamFromName(String name, String gradeStr) {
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

    String getActiveAcademicYearName();

    void recordAudit(String action, String entityType, Object entityId, String details);

    GradingPeriod checkPeriodLockOrThrow(boolean isAdmin, String target, String date, String term, Long periodId);

    Map<String, Object> getGradingRulesConfig();

    Map<String, Object> updateGradingRules(List<Map<String, Object>> scale, Double passingPercent, List<String> labels);

    String computeLetterFromRules(double score, double maxScore);

    WeightedSummary computeWeightedSummary(List<Grade> grades);

    record WeightedSummary(double totalScore, Double weightedAverage, String letterGrade) {
    }
}
