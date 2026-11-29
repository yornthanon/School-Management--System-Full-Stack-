package com.school.attendance;

import com.school.enrollment.Enrollment;
import com.school.enrollment.EnrollmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class AttendanceService {

    private final AttendanceRepository attendanceRepository;
    private final EnrollmentRepository enrollmentRepository;

    public AttendanceService(AttendanceRepository attendanceRepository,
                             EnrollmentRepository enrollmentRepository) {
        this.attendanceRepository = attendanceRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    public List<Attendance> findStudentAttendance(Long studentId, String month) {
        List<Long> enrolledClassroomIds = enrollmentRepository.findByStudentId(studentId).stream()
                .map(Enrollment::getClassroomId)
                .distinct()
                .toList();
        if (enrolledClassroomIds.isEmpty()) {
            return List.of();
        }
        if (month != null && !month.isBlank()) {
            return attendanceRepository.findByStudentIdAndClassroomIdInAndDateStartingWithOrderByDateDesc(
                    studentId, enrolledClassroomIds, month.trim());
        }
        return attendanceRepository.findByStudentIdAndClassroomIdInOrderByDateDesc(
                studentId, enrolledClassroomIds);
    }

    public Map<String, Object> summarizeStudentAttendance(Long studentId, String month) {
        List<Attendance> records = findStudentAttendance(studentId, month);
        long present = records.stream().filter(a -> "PRESENT".equalsIgnoreCase(a.getStatus())).count();
        long late = records.stream().filter(a -> "LATE".equalsIgnoreCase(a.getStatus())).count();
        long absent = records.stream().filter(a -> "ABSENT".equalsIgnoreCase(a.getStatus())).count();
        long excused = records.stream().filter(a -> "EXCUSED".equalsIgnoreCase(a.getStatus())).count();
        long total = records.size();
        long attended = present + late;
        double rate = total > 0 ? Math.round(((double) attended / total) * 1000.0) / 10.0 : 0.0;

        return Map.of(
                "month", month != null && !month.isBlank() ? month.trim() : "",
                "total", total,
                "present", present,
                "late", late,
                "absent", absent,
                "excused", excused,
                "attended", attended,
                "attendanceRate", rate
        );
    }
}
