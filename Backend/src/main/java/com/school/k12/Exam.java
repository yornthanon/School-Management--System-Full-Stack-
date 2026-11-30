package com.school.k12;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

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
    private String examType;

    @Column(name = "exam_date")
    private java.time.LocalDate examDate;

    @Column(name = "max_score", nullable = false, precision = 6, scale = 2)
    private java.math.BigDecimal maxScore = new java.math.BigDecimal("100.00");

    @Column(nullable = false)
    private Boolean isActive = true;
}
