package com.school.teacher.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.TeacherStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Entity
@Table(name = "teachers")
@Data
@EqualsAndHashCode(callSuper = true)
public class Teacher extends BaseEntity {

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "teacher_code", nullable = false, unique = true)
    private String teacherCode;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String subject;

    @Column(name = "qualifications")
    private String qualifications;

    @Column(name = "department")
    private String department;

    @Column(name = "specialization")
    private String specialization;

    private String phone;

    @Column(name = "avatar_index")
    private Integer avatarIndex;

    @Column(name = "hire_date")
    private String hireDate;

    @Column(name = "date_of_birth")
    private String dateOfBirth;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private TeacherStatus status = TeacherStatus.ACTIVE;
    @Column(name = "deleted_at")
    private String deletedAt;
}
