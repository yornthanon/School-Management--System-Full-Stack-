package com.school.enrollment.repo;

import com.school.enrollment.entity.Enrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {
    List<Enrollment> findByStudentId(Long studentId);
    List<Enrollment> findByClassroomId(Long classroomId);
    void deleteByStudentId(Long studentId);
    void deleteByClassroomId(Long classroomId);
}
