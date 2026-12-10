package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.CourseScheduleStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalTime;

@Entity
@Table(name = "course_schedules")
@Data
@EqualsAndHashCode(callSuper = true)
public class CourseSchedule extends BaseEntity {

    @Column(name = "term_id", nullable = false)
    private Long termId;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "day_of_week", nullable = false)
    private String dayOfWeek;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    @Column(name = "status", nullable = false)
    @Enumerated(EnumType.STRING)
    private CourseScheduleStatus status = CourseScheduleStatus.ACTIVE;

    @Column(nullable = false)
    private Boolean isActive = true;
}
