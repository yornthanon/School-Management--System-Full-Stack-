package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.GradingPeriodType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "grading_periods")
@Data
@EqualsAndHashCode(callSuper = true)
public class GradingPeriod extends BaseEntity {

    @Column(name = "academic_year_id")
    private Long academicYearId;

    @Column(name = "academic_year", nullable = false)
    private String academicYear;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private GradingPeriodType type = GradingPeriodType.MONTHLY;

    @Column(name = "month_prefix")
    private String monthPrefix;

    @Column(name = "start_date", nullable = false)
    private String startDate;

    @Column(name = "end_date", nullable = false)
    private String endDate;

    @Column(name = "attendance_locked", nullable = false)
    private Boolean attendanceLocked = false;

    @Column(name = "grades_locked", nullable = false)
    private Boolean gradesLocked = false;
}
