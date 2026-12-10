package com.school.k12.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.DayOfWeek;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "timetable_slots")
@Data
@EqualsAndHashCode(callSuper = true)
public class TimetableSlot extends BaseEntity {

    @Column(name = "academic_year", nullable = false)
    private String academicYear;

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "day_of_week", nullable = false)
    @Enumerated(EnumType.STRING)
    private DayOfWeek dayOfWeek;

    @Column(name = "period_number", nullable = false)
    private Integer periodNumber;

    @Column(name = "start_time", nullable = false)
    private String startTime;

    @Column(name = "end_time", nullable = false)
    private String endTime;

    @Column(name = "subject_id", nullable = false)
    private Long subjectId;

    @Column(name = "teacher_id", nullable = false)
    private Long teacherId;

    @Column(name = "room_number", nullable = false)
    private String roomNumber;
}
