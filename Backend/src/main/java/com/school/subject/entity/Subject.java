package com.school.subject.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.EducationLevel;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "subjects")
@Data
@EqualsAndHashCode(callSuper = true)
public class Subject extends BaseEntity {

    @Column(nullable = false, unique = true)
    private String code;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String department;

    @Column(name = "education_level", nullable = false)
    @Enumerated(EnumType.STRING)
    private EducationLevel educationLevel = EducationLevel.ALL;

    @Column(name = "grade_range", nullable = false)
    private String gradeRange = "1-12";

    @Column(nullable = false)
    private Integer credits = 3;

    @Column(name = "max_score", nullable = false)
    private Double maxScore = 100.0;

    @Column(name = "passing_threshold", nullable = false)
    private Double passingThreshold = 50.0;

    @Column(nullable = false)
    private Double weight = 1.0;

    @Column(columnDefinition = "TEXT")
    private String description = "";
}
