package com.school.enrollment.service;

import com.school.common.enums.EnrollmentStatus;
import com.school.enrollment.entity.Enrollment;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface EnrollmentService {

    static boolean isEnrolledStatus(EnrollmentStatus status) {
        return status == EnrollmentStatus.ENROLLED || status == EnrollmentStatus.ACTIVE;
    }

    List<Enrollment> findAll();

    Optional<Enrollment> findById(Long id);

    List<Enrollment> findByStudentId(Long studentId);

    List<Enrollment> findByClassroomId(Long classroomId);

    long count();

    Map<String, Object> enrich(Enrollment sc);

    Enrollment create(Enrollment enrollment);

    List<Enrollment> createBatch(List<Long> studentIds, Long classroomId, String enrolledDate);

    Enrollment move(Long id, Long targetClassroomId);

    void delete(Long id);
}
