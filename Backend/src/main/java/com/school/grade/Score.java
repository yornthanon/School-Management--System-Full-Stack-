package com.school.grade;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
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
    private String scoreType;

    @Column(name = "score_value", nullable = false, precision = 6, scale = 2)
    private java.math.BigDecimal scoreValue;

    @Column(nullable = false)
    private Boolean isActive = true;
}
