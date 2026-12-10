package com.school.k12;

import com.school.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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
    private String type = "MONTHLY";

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
