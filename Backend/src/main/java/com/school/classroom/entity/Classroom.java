package com.school.classroom.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.AttendanceMode;
import com.school.common.enums.EducationLevel;
import com.school.common.enums.Stream;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "classrooms")
@Data
@EqualsAndHashCode(callSuper = true)
public class Classroom extends BaseEntity {

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String grade;

    @Column(name = "education_level", nullable = false)
    @Enumerated(EnumType.STRING)
    private EducationLevel educationLevel = EducationLevel.UPPER_SECONDARY;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private Stream stream = Stream.GENERAL;

    @Column(name = "attendance_mode", nullable = false)
    @Enumerated(EnumType.STRING)
    private AttendanceMode attendanceMode = AttendanceMode.DAILY;

    @Column(name = "academic_year", nullable = false)
    private String academicYear;

    @Column(name = "room_number")
    private String roomNumber;

    @Column(nullable = false)
    private Integer capacity = 30;

    @Column(name = "homeroom_teacher_id")
    private Long homeroomTeacherId;

    @Column(name = "image_url")
    private String imageUrl;
}
