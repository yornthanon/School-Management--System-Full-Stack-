package com.school.k12.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "grading_rules")
@Data
@EqualsAndHashCode(callSuper = true)
public class GradingRule extends BaseEntity {

    @Column(name = "scale_json", columnDefinition = "TEXT", nullable = false)
    private String scaleJson;

    @Column(name = "passing_percent", nullable = false)
    private Double passingPercent = 50.0;

    @Column(name = "competency_labels_json", columnDefinition = "TEXT", nullable = false)
    private String competencyLabelsJson;
}
