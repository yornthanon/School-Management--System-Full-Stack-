package com.school.k12;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface HomeroomRemarkRepository extends JpaRepository<HomeroomRemark, Long> {
    Optional<HomeroomRemark> findFirstByClassroomIdAndStudentIdAndTermIgnoreCase(
            Long classroomId, Long studentId, String term);
}
