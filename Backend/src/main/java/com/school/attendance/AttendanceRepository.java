package com.school.attendance;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AttendanceRepository extends JpaRepository<Attendance, Long> {
    List<Attendance> findByStudentIdAndClassroomIdInOrderByDateDesc(Long studentId, List<Long> classroomIds);
    List<Attendance> findByStudentIdAndClassroomIdInAndDateStartingWithOrderByDateDesc(
            Long studentId, List<Long> classroomIds, String monthPrefix);
    List<Attendance> findByStudentId(Long studentId);
    List<Attendance> findByClassroomId(Long classroomId);
    Optional<Attendance> findByStudentIdAndClassroomIdAndDate(Long studentId, Long classroomId, String date);
    List<Attendance> findAllByStudentIdAndClassroomIdAndDate(Long studentId, Long classroomId, String date);
    void deleteByStudentId(Long studentId);
}
