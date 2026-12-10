package com.school.classroomsubject.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "classroom_subjects")
@Data
@EqualsAndHashCode(callSuper = true)
public class ClassroomSubject extends BaseEntity {

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(name = "teacher_id")
    private Long teacherId;

    @Column(nullable = false)
    private String schedule = "Mon/Wed/Fri 09:00 AM";
}
