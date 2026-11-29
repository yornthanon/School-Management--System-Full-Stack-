package com.school.grade;

import com.school.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "grades")
@Data
@EqualsAndHashCode(callSuper = true)
public class Grade extends BaseEntity {

    @Column(name = "student_id", nullable = false)
    private Long studentId;

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(name = "teacher_id")
    private Long teacherId;

    @Column(nullable = false)
    private String term;

    @Column(name = "assessment_name", nullable = false)
    private String assessmentName;

    @Column(nullable = false)
    private Double score;

    @Column(name = "max_score", nullable = false)
    private Double maxScore = 100.0;

    @Column(name = "letter_grade")
    private String letterGrade;

    private String remarks;

    @Column(name = "graded_date")
    private String gradedDate;
}
