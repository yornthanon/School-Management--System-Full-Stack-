package com.school.teacher;

import com.school.common.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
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

    @Column(nullable = false)
    private String department;

    private String qualifications;

    private String specialization;

    private String phone;

    @Column(name = "hire_date")
    private String hireDate;

    @Column(name = "date_of_birth")
    private String dateOfBirth;

    @Column(nullable = false)
    private String status = "ACTIVE";

    @Column(name = "avatar_index")
    private Integer avatarIndex = 1;

    @Column(name = "deleted_at")
    private String deletedAt;
}
