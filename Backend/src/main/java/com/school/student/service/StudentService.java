package com.school.student.service;

import com.school.common.enums.Gender;
import com.school.common.enums.StudentStatus;
import com.school.student.entity.Student;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

public interface StudentService {

    Set<StudentStatus> VALID_STATUSES = Set.of(
            StudentStatus.ACTIVE, StudentStatus.INACTIVE, StudentStatus.SUSPENDED,
            StudentStatus.TRANSFERRED, StudentStatus.DROPPED, StudentStatus.GRADUATED
    );

    List<Student> findAll();

    Optional<Student> findById(Long id);

    Long findIdByUserId(Long userId);

    Student findByUserId(Long userId);

    Student resolveForUser(com.school.user.entity.User user);

    long count();

    Map<String, Object> enrich(Student s);

    Student create(StudentPayload payload);

    Student update(Long id, StudentPayload details);

    Student toggleStatus(Long id, String newStatus);

    void resetPassword(Long id, String newPassword);

    void delete(Long id);

    Map<String, Object> bulkImport(List<StudentPayload> rows);

    @lombok.Data
    class StudentPayload {
        private String studentCode;
        private String username;
        private String fullName;
        private String email;
        private Gender gender;
        private String gradeLevel;
        private String guardianName;
        private String guardianPhone;
        private String dateOfBirth;
        private String address;
        private String previousSchool;
        private String admissionDate;
        private StudentStatus status;
        private Integer avatarIndex;
        private Boolean createLogin;
        private String password;
    }
}
