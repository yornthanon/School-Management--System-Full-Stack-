package com.school.student.entity;

import com.school.common.BaseEntity;
import com.school.common.enums.Gender;
import com.school.common.enums.StudentStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.EqualsAndHashCode;

import java.time.LocalDate;

@Entity
@Table(name = "students")
@Data
@EqualsAndHashCode(callSuper = true)
public class Student extends BaseEntity {

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "student_code", nullable = false, unique = true)
    private String studentCode;

    @Column(nullable = false, unique = true)
    private String username;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private Gender gender = Gender.MALE;

    @Column(name = "grade_level", nullable = false)
    private String gradeLevel = "10";

    @Column(name = "date_of_birth")
    private String dateOfBirth;

    @Column(name = "guardian_name")
    private String guardianName;

    @Column(name = "guardian_phone")
    private String guardianPhone;

    @Column(columnDefinition = "TEXT")
    private String address;

    @Column(name = "previous_school")
    private String previousSchool;

    @Column(name = "admission_date")
    private LocalDate admissionDate;

    @Column(name = "current_status")
    private String currentStatus;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private StudentStatus status = StudentStatus.ACTIVE;

    @Column(name = "deleted_at")
    private String deletedAt;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "updated_by")
    private Long updatedBy;

    @Column(name = "avatar_index")
    private Integer avatarIndex;
}
