package com.school.k12.repo;

import com.school.k12.entity.TimetableSlot;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface TimetableSlotRepository extends JpaRepository<TimetableSlot, Long> {
    List<TimetableSlot> findByClassroomId(Long classroomId);
    List<TimetableSlot> findByTeacherId(Long teacherId);
    boolean existsByAcademicYearAndClassroomIdAndDayOfWeekAndPeriodNumber(
            String academicYear, Long classroomId, String dayOfWeek, Integer periodNumber);
    boolean existsByAcademicYearAndTeacherIdAndDayOfWeekAndPeriodNumber(
            String academicYear, Long teacherId, String dayOfWeek, Integer periodNumber);
    boolean existsByAcademicYearAndRoomNumberIgnoreCaseAndDayOfWeekAndPeriodNumber(
            String academicYear, String roomNumber, String dayOfWeek, Integer periodNumber);
}
