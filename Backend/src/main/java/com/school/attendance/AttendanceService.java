package com.school.attendance;

import com.school.student.Student;
import com.school.student.StudentRepository;
import lombok.Data;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class AttendanceService {

    public static final Set<String> VALID_STATUSES = Set.of("PRESENT", "ABSENT", "LATE", "EXCUSED");

    private final AttendanceRepository repository;
    private final StudentRepository studentRepository;

    @Autowired
    public AttendanceService(AttendanceRepository repository, StudentRepository studentRepository) {
        this.repository = repository;
        this.studentRepository = studentRepository;
    }

    public List<Attendance> findAll() {
        return repository.findAll();
    }

    public Optional<Attendance> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public Attendance save(Attendance attendance) {
        return repository.save(attendance);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }

    @Data
    public static class AttendancePayload {
        private Long studentId;
        private Long classroomId;
        private Long subjectId;
        private Integer periodNumber;
        private Long recordedById;
        private String date;
        private String status;
        private String notes;
    }

    @Data
    public static class UpsertResult {
        private final Attendance attendance;
        private final boolean created;

        public boolean created() {
            return created;
        }

        public Attendance attendance() {
            return attendance;
        }
    }

    @Transactional
    public UpsertResult upsert(AttendancePayload payload) {
        if (payload.getStudentId() == null || payload.getClassroomId() == null || payload.getDate() == null) {
            throw new IllegalArgumentException("studentId, classroomId, and date are required");
        }
        String status = payload.getStatus() != null ? payload.getStatus().trim().toUpperCase() : "PRESENT";
        if (!VALID_STATUSES.contains(status)) {
            throw new IllegalArgumentException("Invalid status: " + status);
        }

        Optional<Attendance> existing = repository.findAll().stream()
                .filter(a -> Objects.equals(a.getStudentId(), payload.getStudentId()))
                .filter(a -> Objects.equals(a.getClassroomId(), payload.getClassroomId()))
                .filter(a -> Objects.equals(a.getDate(), payload.getDate()))
                .filter(a -> Objects.equals(a.getPeriodNumber() != null ? a.getPeriodNumber() : -1,
                        payload.getPeriodNumber() != null ? payload.getPeriodNumber() : -1))
                .findFirst();

        Attendance attendance;
        boolean created;
        if (existing.isPresent()) {
            attendance = existing.get();
            attendance.setSubjectId(payload.getSubjectId());
            attendance.setStatus(status);
            attendance.setNotes(payload.getNotes());
            attendance.setRecordedById(payload.getRecordedById());
            created = false;
        } else {
            attendance = new Attendance();
            attendance.setStudentId(payload.getStudentId());
            attendance.setClassroomId(payload.getClassroomId());
            attendance.setSubjectId(payload.getSubjectId());
            attendance.setPeriodNumber(payload.getPeriodNumber());
            attendance.setDate(LocalDate.parse(payload.getDate()));
            attendance.setStatus(status);
            attendance.setNotes(payload.getNotes());
            attendance.setRecordedById(payload.getRecordedById());
            attendance.setIsActive(true);
            created = true;
        }
        return new UpsertResult(repository.save(attendance), created);
    }

    public Map<String, Object> enrich(Attendance a) {
        Student st = studentRepository.findById(a.getStudentId()).orElse(null);
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", a.getId());
        dto.put("studentId", a.getStudentId());
        dto.put("studentName", st != null ? st.getFullName() : "Unknown");
        dto.put("studentCode", st != null ? st.getStudentCode() : "");
        dto.put("classroomId", a.getClassroomId());
        dto.put("subjectId", a.getSubjectId());
        dto.put("periodNumber", a.getPeriodNumber());
        dto.put("date", a.getDate());
        dto.put("status", a.getStatus());
        dto.put("notes", a.getNotes());
        dto.put("recordedById", a.getRecordedById());
        return dto;
    }

    public List<Map<String, Object>> findStudentAttendanceEnriched(Long studentId, String month, String period) {
        List<Attendance> all = repository.findAll().stream()
                .filter(a -> Objects.equals(a.getStudentId(), studentId))
                .filter(a -> a.getIsActive() != null && a.getIsActive())
                .toList();

        if (month != null && !month.isBlank()) {
            String cleanMonth = month.trim();
            all = all.stream()
                    .filter(a -> a.getDate() != null && a.getDate().toString().startsWith(cleanMonth))
                    .toList();
        }

        return all.stream().map(this::enrich).collect(Collectors.toList());
    }

    public Map<String, Object> summarizeStudentAttendance(Long studentId, String month, String period) {
        List<Attendance> all = repository.findAll().stream()
                .filter(a -> Objects.equals(a.getStudentId(), studentId))
                .filter(a -> a.getIsActive() != null && a.getIsActive())
                .toList();

        if (month != null && !month.isBlank()) {
            String cleanMonth = month.trim();
            all = all.stream()
                    .filter(a -> a.getDate() != null && a.getDate().toString().startsWith(cleanMonth))
                    .toList();
        }

        long present = all.stream().filter(a -> "PRESENT".equalsIgnoreCase(a.getStatus())).count();
        long absent = all.stream().filter(a -> "ABSENT".equalsIgnoreCase(a.getStatus())).count();
        long late = all.stream().filter(a -> "LATE".equalsIgnoreCase(a.getStatus())).count();
        long excused = all.stream().filter(a -> "EXCUSED".equalsIgnoreCase(a.getStatus())).count();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("studentId", studentId);
        summary.put("month", month);
        summary.put("period", period);
        summary.put("present", present);
        summary.put("absent", absent);
        summary.put("late", late);
        summary.put("excused", excused);
        summary.put("total", all.size());
        return summary;
    }
}
