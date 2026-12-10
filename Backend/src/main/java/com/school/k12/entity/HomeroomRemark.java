package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.ConductRating;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "homeroom_remarks")
@Data
@EqualsAndHashCode(callSuper = true)
public class HomeroomRemark extends BaseEntity {

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(nullable = false)
    private String term;

    @Column(name = "academic_year", nullable = false)
    private String academicYear;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private ConductRating conduct = ConductRating.GOOD;

    @Column(columnDefinition = "TEXT")
    private String remark = "";

    @Column(name = "updated_by_id")
    private Long updatedById;

    @Column(name = "updated_by_name")
    private String updatedByName;

    @Column(name = "updated_at_date")
    private String updatedAtDate;
}
