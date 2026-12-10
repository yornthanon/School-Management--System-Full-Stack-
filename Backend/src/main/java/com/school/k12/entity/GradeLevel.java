package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.SchoolStage;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "grade_levels")
@Data
@EqualsAndHashCode(callSuper = true)
public class GradeLevel extends BaseEntity {

    @Column(name = "grade_code", nullable = false, unique = true)
    private String gradeCode;

    @Column(name = "grade_name", nullable = false)
    private String gradeName;

    @Column(name = "school_stage")
    @Enumerated(EnumType.STRING)
    private SchoolStage schoolStage;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(nullable = false)
    private Boolean isActive = true;
}
