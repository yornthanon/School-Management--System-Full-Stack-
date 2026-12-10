package com.school.teacher.service;

import com.school.common.enums.TeacherStatus;
import com.school.teacher.entity.Teacher;
import com.school.user.entity.User;
import lombok.Data;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface TeacherService {

    List<Teacher> findAll();

    Optional<Teacher> findById(Long id);

    Teacher resolveForUser(User user);

    long count();

    Teacher create(TeacherPayload payload);

    Teacher update(Long id, TeacherPayload details);

    Teacher toggleStatus(Long id, String newStatus);

    void resetPassword(Long id, String newPassword);

    void delete(Long id);

    Map<String, Object> bulkImport(List<TeacherPayload> rows);

    @Data
    class TeacherPayload {
        private String teacherCode;
        private String username;
        private String fullName;
        private String email;
        private String subject;
        private String department;
        private String qualifications;
        private String specialization;
        private String phone;
        private String hireDate;
        private String dateOfBirth;
        private String status;
        private Integer avatarIndex;
        private Boolean createLogin;
        private String password;
    }
}
