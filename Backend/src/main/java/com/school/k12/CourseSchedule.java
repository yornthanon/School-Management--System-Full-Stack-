package com.school.k12;

import com.school.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;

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
    private java.time.LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private java.time.LocalTime endTime;

    @Column(name = "status", nullable = false)
    private String status = "ACTIVE";

    @Column(nullable = false)
    private Boolean isActive = true;
}
