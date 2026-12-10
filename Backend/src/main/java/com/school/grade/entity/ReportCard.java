package com.school.grade.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "report_cards")
@Data
@EqualsAndHashCode(callSuper = true)
public class ReportCard extends BaseEntity {

    @Column(name = "enrollment_id", nullable = false)
    private Long enrollmentId;

    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;

    @Column(name = "term_id", nullable = false)
    private Long termId;

    @Column(name = "total_score", precision = 6, scale = 2)
    private java.math.BigDecimal totalScore;

    @Column(name = "average_score", precision = 6, scale = 2)
    private java.math.BigDecimal averageScore;

    @Column(name = "grade_letter")
    private String gradeLetter;

    @Column(name = "rank_in_class")
    private Integer rankInClass;

    @Column(columnDefinition = "TEXT")
    private String remarks;

    @Column(nullable = false)
    private Boolean isActive = true;
}
