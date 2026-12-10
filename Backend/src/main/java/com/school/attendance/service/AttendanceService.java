package com.school.attendance.service;

import com.school.attendance.entity.Attendance;
import lombok.Data;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

public interface AttendanceService {

    Set<String> VALID_STATUSES = Set.of("PRESENT", "ABSENT", "LATE", "EXCUSED");

    List<Attendance> findAll();

    Optional<Attendance> findById(Long id);

    Attendance save(Attendance attendance);

    void deleteById(Long id);

    UpsertResult upsert(AttendancePayload payload);

    Map<String, Object> enrich(Attendance a);

    List<Map<String, Object>> findStudentAttendanceEnriched(Long studentId, String month, String period);

    Map<String, Object> summarizeStudentAttendance(Long studentId, String month, String period);

    @Data
    class AttendancePayload {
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
    class UpsertResult {
        private final Attendance attendance;
        private final boolean created;

        public boolean created() {
            return created;
        }

        public Attendance attendance() {
            return attendance;
        }
    }
}
