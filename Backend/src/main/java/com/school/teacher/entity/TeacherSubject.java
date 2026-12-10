package com.school.teacher.entity;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "teacher_subjects")
@Data
@EqualsAndHashCode(callSuper = true)
public class TeacherSubject extends BaseEntity {

    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(nullable = false)
    private Boolean isActive = true;
}
