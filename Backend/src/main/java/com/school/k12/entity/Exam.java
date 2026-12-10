package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.ExamType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

@Entity
@Table(name = "exams")
@Data
@EqualsAndHashCode(callSuper = true)
public class Exam extends BaseEntity {

    @Column(name = "term_id", nullable = false)
    private Long termId;

    @Column(name = "grade_level_id", nullable = false)
    private Long gradeLevelId;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(name = "exam_name", nullable = false)
    private String examName;

    @Column(name = "exam_type", nullable = false)
    @Enumerated(EnumType.STRING)
    private ExamType examType = ExamType.QUIZ;

    @Column(name = "exam_date")
    private LocalDate examDate;

    @Column(name = "max_score", nullable = false, precision = 6, scale = 2)
    private java.math.BigDecimal maxScore = new java.math.BigDecimal("100.00");

    @Column(nullable = false)
    private Boolean isActive = true;
}
