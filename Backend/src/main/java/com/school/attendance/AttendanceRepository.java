package com.school.attendance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AttendanceRepository extends JpaRepository<Attendance, Long> {
    List<Attendance> findByStudentIdAndClassroomIdInOrderByDateDesc(Long studentId, List<Long> classroomIds);
    List<Attendance> findByStudentIdAndClassroomIdInAndDateStartingWithOrderByDateDesc(
            Long studentId, List<Long> classroomIds, String monthPrefix);
}
