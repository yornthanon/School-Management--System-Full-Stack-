package com.school.k12;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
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
    private String schoolStage;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder = 0;

    @Column(nullable = false)
    private Boolean isActive = true;
}
