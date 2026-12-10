package com.school.k12.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "terms")
@Data
@EqualsAndHashCode(callSuper = true)
public class Term extends BaseEntity {

    @Column(name = "academic_year_id", nullable = false)
    private Long academicYearId;

    @Column(name = "term_name", nullable = false)
    private String termName;

    @Column(name = "start_date", nullable = false)
    private java.time.LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private java.time.LocalDate endDate;

    @Column(nullable = false)
    private Boolean isActive = true;
}
