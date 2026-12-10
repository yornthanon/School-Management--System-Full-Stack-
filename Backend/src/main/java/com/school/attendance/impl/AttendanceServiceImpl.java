package com.school.attendance.impl;

import com.school.attendance.entity.Attendance;
import com.school.attendance.repo.AttendanceRepository;
import com.school.attendance.service.AttendanceService;
import com.school.common.CurrentUser;
import com.school.common.enums.AttendanceStatus;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class AttendanceServiceImpl implements AttendanceService {

    private final AttendanceRepository repository;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;

    @Override
    public List<Attendance> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<Attendance> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public Attendance save(Attendance attendance) {
        return repository.save(attendance);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }

    @Transactional
    @Override
    public UpsertResult upsert(AttendancePayload payload) {
        if (payload.getStudentId() == null || payload.getClassroomId() == null || payload.getDate() == null) {
            throw new IllegalArgumentException("studentId, classroomId, and date are required");
        }
        AttendanceStatus status = AttendanceStatus.fromString(payload.getStatus());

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

    @Override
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

    @Override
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

    @Override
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

        long present = all.stream().filter(a -> a.getStatus() == AttendanceStatus.PRESENT).count();
        long absent = all.stream().filter(a -> a.getStatus() == AttendanceStatus.ABSENT).count();
        long late = all.stream().filter(a -> a.getStatus() == AttendanceStatus.LATE).count();
        long excused = all.stream().filter(a -> a.getStatus() == AttendanceStatus.EXCUSED).count();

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
