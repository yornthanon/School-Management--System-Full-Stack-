package com.school.student.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "student_histories")
@Data
@EqualsAndHashCode(callSuper = true)
public class StudentHistory extends BaseEntity {

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "event_type", nullable = false)
    private String eventType;

    @Column(name = "event_date")
    private java.time.LocalDate eventDate;

    @Column(name = "reference_year")
    private String referenceYear;

    @Column(name = "reference_grade")
    private String referenceGrade;

    @Column(columnDefinition = "TEXT")
    private String summary;

    @Column(nullable = false)
    private Boolean isActive = true;
}
