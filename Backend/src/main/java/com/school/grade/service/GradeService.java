package com.school.grade.service;

import com.school.common.enums.CompetencyRating;
import com.school.common.enums.ConductRating;
import com.school.grade.entity.Grade;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface GradeService {

    static String computeLetterGrade(double score, double maxScore) {
        double pct = maxScore > 0 ? (score / maxScore) * 100.0 : 0.0;
        if (pct >= 90.0) return "A";
        if (pct >= 80.0) return "B";
        if (pct >= 70.0) return "C";
        if (pct >= 60.0) return "D";
        if (pct >= 50.0) return "E";
        return "F";
    }

    Map<String, Object> enrich(Grade g);

    List<Grade> findAll();

    Optional<Grade> findById(Long id);

    List<Grade> findByStudentId(Long studentId);

    List<Grade> findStudentGrades(Long studentId);

    List<Map<String, Object>> findStudentGradesEnriched(Long studentId);

    Grade create(GradePayload payload, Long teacherIdOverride);

    Grade update(Long id, GradePayload details);

    void delete(Long id);

    @lombok.Data
    class GradePayload {
        private Long studentId;
        private Long classroomId;
        private Long subjectId;
        private Long teacherId;
        private Long periodId;
        private String term;
        private String assessmentName;
        private Double score;
        private Double maxScore;
        private CompetencyRating competencyRating;
        private ConductRating conductRating;
        private String remarks;
        private String gradedDate;
    }
}
