package com.school.student.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "student_previous_schools")
@Data
@EqualsAndHashCode(callSuper = true)
public class StudentPreviousSchool extends BaseEntity {

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "school_name", nullable = false)
    private String schoolName;

    @Column(name = "school_location")
    private String schoolLocation;

    @Column(name = "last_grade_completed")
    private String lastGradeCompleted;

    @Column(name = "academic_year_label")
    private String academicYearLabel;

    @Column(name = "transfer_reason")
    private String transferReason;

    @Column(name = "document_ref")
    private String documentRef;

    @Column(nullable = false)
    private Boolean isActive = true;
}
