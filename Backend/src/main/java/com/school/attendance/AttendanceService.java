package com.school.attendance;

import com.school.classroom.Classroom;
import com.school.classroom.ClassroomRepository;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.Enrollment;
import com.school.enrollment.EnrollmentRepository;
import com.school.k12.GradingPeriod;
import com.school.k12.GradingPeriodRepository;
import com.school.student.Student;
import com.school.student.StudentRepository;
import com.school.subject.Subject;
import com.school.subject.SubjectRepository;
import lombok.Data;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class AttendanceService {

    public static final Set<String> VALID_STATUSES = Set.of("PRESENT", "LATE", "ABSENT", "EXCUSED");

    private final AttendanceRepository attendanceRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final ClassroomRepository classroomRepository;
    private final SubjectRepository subjectRepository;
    private final GradingPeriodRepository gradingPeriodRepository;

    public AttendanceService(
            AttendanceRepository attendanceRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            ClassroomRepository classroomRepository,
            SubjectRepository subjectRepository,
            GradingPeriodRepository gradingPeriodRepository
    ) {
        this.attendanceRepository = attendanceRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.classroomRepository = classroomRepository;
        this.subjectRepository = subjectRepository;
        this.gradingPeriodRepository = gradingPeriodRepository;
    }

    public Map<String, Object> enrich(Attendance a) {
        Student student = studentRepository.findById(a.getStudentId()).orElse(null);
        Classroom classroom = classroomRepository.findById(a.getClassroomId()).orElse(null);
        Subject subject = a.getSubjectId() != null ? subjectRepository.findById(a.getSubjectId()).orElse(null) : null;

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", a.getId());
        dto.put("studentId", a.getStudentId());
        dto.put("classroomId", a.getClassroomId());
        dto.put("subjectId", a.getSubjectId());
        dto.put("subjectName", subject != null ? subject.getName() : null);
        dto.put("periodNumber", a.getPeriodNumber());
        dto.put("date", a.getDate());
        dto.put("checkInTime", a.getCheckInTime() != null ? a.getCheckInTime() : "");
        dto.put("checkOutTime", a.getCheckOutTime() != null ? a.getCheckOutTime() : "");
        dto.put("status", a.getStatus());
        dto.put("notes", a.getNotes() != null ? a.getNotes() : "");
        dto.put("recordedById", a.getRecordedById());
        dto.put("studentName", student != null ? student.getFullName() : "Unknown Student");
        dto.put("studentCode", student != null ? student.getStudentCode() : "");
        dto.put("avatarIndex", student != null && student.getAvatarIndex() != null ? student.getAvatarIndex() : 2);
        dto.put("classroomName", classroom != null ? classroom.getName() : "Unknown Classroom");
        return dto;
    }

    public List<Attendance> findAll() {
        return attendanceRepository.findAll();
    }

    public Optional<Attendance> findById(Long id) {
        return attendanceRepository.findById(id);
    }

    public List<Attendance> findByStudentId(Long studentId) {
        return attendanceRepository.findByStudentId(studentId);
    }

    public List<Attendance> findStudentAttendance(Long studentId, String month) {
        return findStudentAttendance(studentId, month, null);
    }

    public List<Attendance> findStudentAttendance(Long studentId, String month, String period) {
        if (month != null && !month.isBlank() && !month.trim().matches("^\\d{4}-\\d{2}$")) {
            throw new IllegalArgumentException("Month must use YYYY-MM format");
        }
        List<Long> enrolledClassroomIds = enrollmentRepository.findByStudentId(studentId).stream()
                .filter(e -> "ENROLLED".equalsIgnoreCase(e.getStatus())
                        || "ACTIVE".equalsIgnoreCase(e.getStatus())
                        || "COMPLETED".equalsIgnoreCase(e.getStatus()))
                .map(Enrollment::getClassroomId)
                .distinct()
                .toList();
        if (enrolledClassroomIds.isEmpty()) {
            return List.of();
        }
        List<Attendance> base = (month != null && !month.isBlank())
                ? attendanceRepository.findByStudentIdAndClassroomIdInAndDateStartingWithOrderByDateDesc(
                        studentId, enrolledClassroomIds, month.trim())
                : attendanceRepository.findByStudentIdAndClassroomIdInOrderByDateDesc(
                        studentId, enrolledClassroomIds);

        String cleanPeriod = period != null ? period.trim().toUpperCase() : "";
        if ("SEMESTER_1".equals(cleanPeriod) || "SEMESTER_2".equals(cleanPeriod)) {
            GradingPeriod gp = gradingPeriodRepository.findAllByOrderByStartDateAsc().stream()
                    .filter(p -> cleanPeriod.equalsIgnoreCase(p.getType()))
                    .findFirst().orElse(null);
            if (gp != null) {
                return base.stream()
                        .filter(a -> a.getDate().compareTo(gp.getStartDate()) >= 0
                                && a.getDate().compareTo(gp.getEndDate()) <= 0)
                        .toList();
            }
        }
        return base;
    }

    public List<Map<String, Object>> findStudentAttendanceEnriched(Long studentId, String month) {
        return findStudentAttendance(studentId, month, null).stream()
                .map(this::enrich)
                .toList();
    }

    public List<Map<String, Object>> findStudentAttendanceEnriched(Long studentId, String month, String period) {
        return findStudentAttendance(studentId, month, period).stream()
                .map(this::enrich)
                .toList();
    }

    public Map<String, Object> summarizeStudentAttendance(Long studentId, String month) {
        return summarizeStudentAttendance(studentId, month, null);
    }

    public Map<String, Object> summarizeStudentAttendance(Long studentId, String month, String period) {
        List<Attendance> records = findStudentAttendance(studentId, month, period);
        long present = records.stream().filter(a -> "PRESENT".equalsIgnoreCase(a.getStatus())).count();
        long late = records.stream().filter(a -> "LATE".equalsIgnoreCase(a.getStatus())).count();
        long absent = records.stream().filter(a -> "ABSENT".equalsIgnoreCase(a.getStatus())).count();
        long excused = records.stream().filter(a -> "EXCUSED".equalsIgnoreCase(a.getStatus())).count();
        long total = records.size();
        long attended = present + late;
        double rate = total > 0 ? Math.round(((double) attended / total) * 1000.0) / 10.0 : 0.0;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("month", month != null && !month.isBlank() ? month.trim() : null);
        summary.put("period", period != null && !period.isBlank() ? period.trim().toUpperCase() : null);
        summary.put("total", total);
        summary.put("present", present);
        summary.put("late", late);
        summary.put("absent", absent);
        summary.put("excused", excused);
        summary.put("attended", attended);
        summary.put("attendanceRate", rate);
        return summary;
    }

    @Transactional
    public UpsertResult upsert(AttendancePayload payload) {
        if (payload.getStudentId() == null || !studentRepository.existsById(payload.getStudentId())) {
            throw new IllegalArgumentException("Valid student is required");
        }
        if (payload.getClassroomId() == null || !classroomRepository.existsById(payload.getClassroomId())) {
            throw new IllegalArgumentException("Valid classroom is required");
        }
        if (payload.getDate() == null || payload.getDate().isBlank()) {
            throw new IllegalArgumentException("Date (YYYY-MM-DD) is required");
        }
        String cleanDate = payload.getDate().trim();
        String status = payload.getStatus() != null && !payload.getStatus().isBlank()
                ? payload.getStatus().trim().toUpperCase()
                : "PRESENT";
        if (!VALID_STATUSES.contains(status)) {
            throw new IllegalArgumentException("Invalid attendance status");
        }
        boolean noClock = "ABSENT".equals(status) || "EXCUSED".equals(status);

        Optional<Attendance> existingOpt = attendanceRepository
                .findAllByStudentIdAndClassroomIdAndDate(payload.getStudentId(), payload.getClassroomId(), cleanDate)
                .stream()
                .filter(a -> Objects.equals(a.getPeriodNumber(), payload.getPeriodNumber()))
                .findFirst();

        if (existingOpt.isPresent()) {
            Attendance existing = existingOpt.get();
            existing.setStatus(status);
            existing.setNotes(payload.getNotes() != null ? payload.getNotes().trim() : "");
            if (payload.getSubjectId() != null) {
                existing.setSubjectId(payload.getSubjectId());
            }
            if (payload.getRecordedById() != null) {
                existing.setRecordedById(payload.getRecordedById());
            }
            existing.setCheckInTime(noClock
                    ? "-"
                    : (payload.getCheckInTime() != null && !payload.getCheckInTime().isBlank()
                            ? payload.getCheckInTime().trim()
                            : ("LATE".equals(status) ? "08:35 AM" : "08:15 AM")));
            existing.setCheckOutTime(noClock
                    ? "-"
                    : (payload.getCheckOutTime() != null && !payload.getCheckOutTime().isBlank()
                            ? payload.getCheckOutTime().trim()
                            : "03:15 PM"));
            return new UpsertResult(attendanceRepository.save(existing), false);
        }

        Attendance record = new Attendance();
        record.setStudentId(payload.getStudentId());
        record.setClassroomId(payload.getClassroomId());
        record.setSubjectId(payload.getSubjectId());
        record.setPeriodNumber(payload.getPeriodNumber());
        record.setRecordedById(payload.getRecordedById());
        record.setDate(cleanDate);
        record.setStatus(status);
        record.setNotes(payload.getNotes() != null ? payload.getNotes().trim() : "");
        record.setCheckInTime(noClock
                ? "-"
                : (payload.getCheckInTime() != null && !payload.getCheckInTime().isBlank()
                        ? payload.getCheckInTime().trim()
                        : ("LATE".equals(status) ? "08:35 AM" : "08:15 AM")));
        record.setCheckOutTime(noClock
                ? "-"
                : (payload.getCheckOutTime() != null && !payload.getCheckOutTime().isBlank()
                        ? payload.getCheckOutTime().trim()
                        : "03:15 PM"));
        return new UpsertResult(attendanceRepository.save(record), true);
    }

    @Transactional
    public Attendance update(Long id, AttendancePayload details) {
        Attendance record = attendanceRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found"));

        if (details.getDate() != null && !details.getDate().isBlank()) {
            record.setDate(details.getDate().trim());
        }
        if (details.getStatus() != null && !details.getStatus().isBlank()) {
            String upper = details.getStatus().trim().toUpperCase();
            if (!VALID_STATUSES.contains(upper)) {
                throw new IllegalArgumentException("Invalid attendance status");
            }
            record.setStatus(upper);
        }
        if (details.getCheckInTime() != null) {
            record.setCheckInTime(details.getCheckInTime().trim());
        }
        if (details.getCheckOutTime() != null) {
            record.setCheckOutTime(details.getCheckOutTime().trim());
        }
        if (details.getNotes() != null) {
            record.setNotes(details.getNotes().trim());
        }
        if (details.getPeriodNumber() != null) {
            record.setPeriodNumber(details.getPeriodNumber());
        }
        if (details.getSubjectId() != null) {
            record.setSubjectId(details.getSubjectId());
        }
        return attendanceRepository.save(record);
    }

    @Transactional
    public void delete(Long id) {
        if (!attendanceRepository.existsById(id)) {
            throw new ResourceNotFoundException("Attendance record not found");
        }
        attendanceRepository.deleteById(id);
    }

    public record UpsertResult(Attendance attendance, boolean created) {
    }

    @Data
    public static class AttendancePayload {
        private Long studentId;
        private Long classroomId;
        private Long subjectId;
        private Integer periodNumber;
        private Long recordedById;
        private String date;
        private String checkInTime;
        private String checkOutTime;
        private String status;
        private String notes;
    }
}
