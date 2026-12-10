package com.school.grade.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.ExamType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "scores")
@Data
@EqualsAndHashCode(callSuper = true)
public class Score extends BaseEntity {

    @Column(name = "enrollment_id", nullable = false)
    private Long enrollmentId;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(name = "term_id", nullable = false)
    private Long termId;

    @Column(name = "exam_id")
    private Long examId;

    @Column(name = "score_type", nullable = false)
    @Enumerated(EnumType.STRING)
    private ExamType scoreType = ExamType.ASSIGNMENT;

    @Column(name = "score_value", nullable = false, precision = 6, scale = 2)
    private java.math.BigDecimal scoreValue;

    @Column(nullable = false)
    private Boolean isActive = true;
}
