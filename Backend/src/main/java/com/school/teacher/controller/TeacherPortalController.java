package com.school.teacher.controller;

import com.school.attendance.entity.Attendance;
import com.school.attendance.repo.AttendanceRepository;
import com.school.attendance.service.AttendanceService;
import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroomsubject.entity.ClassroomSubject;
import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.CurrentUser;
import com.school.common.enums.AttendanceStatus;
import com.school.common.enums.ConductRating;
import com.school.common.enums.CompetencyRating;
import com.school.common.enums.StudentStatus;
import com.school.common.enums.TeacherStatus;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.grade.entity.Grade;
import com.school.grade.repo.GradeRepository;
import com.school.grade.service.GradeService;
import com.school.k12.entity.GradingPeriod;
import com.school.k12.entity.HomeroomRemark;
import com.school.k12.entity.TimetableSlot;
import com.school.k12.repo.HomeroomRemarkRepository;
import com.school.k12.repo.TimetableSlotRepository;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import lombok.Data;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/teacher")
@PreAuthorize("hasRole('TEACHER')")
public class TeacherPortalController {

    private static final List<String> VALID_DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT");
    private static final Set<String> VALID_CONDUCTS = Set.of("EXCELLENT", "GOOD", "SATISFACTORY", "NEEDS_IMPROVEMENT");

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final ClassroomRepository classroomRepository;
    private final SubjectRepository subjectRepository;
    private final ClassroomSubjectRepository classroomSubjectRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final AttendanceRepository attendanceRepository;
    private final AttendanceService attendanceService;
    private final GradeRepository gradeRepository;
    private final GradeService gradeService;
    private final TimetableSlotRepository timetableSlotRepository;
    private final HomeroomRemarkRepository homeroomRemarkRepository;
    private final K12AcademicService k12AcademicService;

    public TeacherPortalController(
            UserRepository userRepository,
            TeacherRepository teacherRepository,
            ClassroomRepository classroomRepository,
            SubjectRepository subjectRepository,
            ClassroomSubjectRepository classroomSubjectRepository,
            EnrollmentRepository enrollmentRepository,
            StudentRepository studentRepository,
            AttendanceRepository attendanceRepository,
            AttendanceService attendanceService,
            GradeRepository gradeRepository,
            GradeService gradeService,
            TimetableSlotRepository timetableSlotRepository,
            HomeroomRemarkRepository homeroomRemarkRepository,
            K12AcademicService k12AcademicService
    ) {
        this.userRepository = userRepository;
        this.teacherRepository = teacherRepository;
        this.classroomRepository = classroomRepository;
        this.subjectRepository = subjectRepository;
        this.classroomSubjectRepository = classroomSubjectRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.studentRepository = studentRepository;
        this.attendanceRepository = attendanceRepository;
        this.attendanceService = attendanceService;
        this.gradeRepository = gradeRepository;
        this.gradeService = gradeService;
        this.timetableSlotRepository = timetableSlotRepository;
        this.homeroomRemarkRepository = homeroomRemarkRepository;
        this.k12AcademicService = k12AcademicService;
    }

    private User requireCurrentUserEntity() {
        String username = CurrentUser.getUsername();
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    private Teacher requireCurrentTeacher() {
        User user = requireCurrentUserEntity();
        return teacherRepository.findByUserId(user.getId())
                .filter(t -> t.getDeletedAt() == null)
                .or(() -> teacherRepository.findByUsername(user.getUsername()).filter(t -> t.getDeletedAt() == null))
                .or(() -> teacherRepository.findByEmail(user.getEmail()).filter(t -> t.getDeletedAt() == null))
                .orElseThrow(() -> new AccessDeniedException("Teacher profile is not linked to this account."));
    }

    private boolean isAssignedOrHomeroom(Long classroomId, Long teacherId) {
        if (classroomSubjectRepository.existsByClassroomIdAndTeacherId(classroomId, teacherId)) {
            return true;
        }
        return classroomRepository.findById(classroomId)
                .map(c -> Objects.equals(c.getHomeroomTeacherId(), teacherId))
                .orElse(false);
    }

    @GetMapping("/classes")
    public ResponseEntity<List<Map<String, Object>>> getClasses() {
        Teacher teacher = requireCurrentTeacher();
        List<ClassroomSubject> assigned = classroomSubjectRepository.findByTeacherId(teacher.getId());

        Map<Long, Map<String, Object>> byClassroom = new LinkedHashMap<>();
        Map<Long, List<Map<String, Object>>> subjectsByClassroom = new LinkedHashMap<>();

        for (ClassroomSubject cs : assigned) {
            Classroom classroom = classroomRepository.findById(cs.getClassroomId()).orElse(null);
            Subject subject = subjectRepository.findById(cs.getSubjectId()).orElse(null);
            if (classroom == null || subject == null) {
                continue;
            }
            if (!byClassroom.containsKey(classroom.getId())) {
                Map<String, Object> summary = buildTeacherClassSummary(classroom, teacher.getId());
                byClassroom.put(classroom.getId(), summary);
                @SuppressWarnings("unchecked")
                List<Map<String, Object>> list = (List<Map<String, Object>>) summary.get("subjects");
                subjectsByClassroom.put(classroom.getId(), list);
            }

            Map<String, Object> subjDto = new LinkedHashMap<>();
            subjDto.put("classroomSubjectId", cs.getId());
            subjDto.put("subjectId", subject.getId());
            subjDto.put("subjectCode", subject.getCode());
            subjDto.put("subjectName", subject.getName());
            subjDto.put("maxScore", subject.getMaxScore() != null ? subject.getMaxScore() : 100.0);
            subjDto.put("schedule", cs.getSchedule());
            subjectsByClassroom.get(classroom.getId()).add(subjDto);
        }

        for (Classroom classroom : classroomRepository.findAll()) {
            if (Objects.equals(classroom.getHomeroomTeacherId(), teacher.getId())
                    && !byClassroom.containsKey(classroom.getId())) {
                byClassroom.put(classroom.getId(), buildTeacherClassSummary(classroom, teacher.getId()));
            }
        }

        List<Map<String, Object>> result = new ArrayList<>(byClassroom.values());
        result.sort(Comparator.comparing(m -> String.valueOf(m.get("classroomName"))));
        return ResponseEntity.ok(result);
    }

    private Map<String, Object> buildTeacherClassSummary(Classroom classroom, Long teacherId) {
        long studentCount = enrollmentRepository.findByClassroomId(classroom.getId()).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .count();
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("classroomId", classroom.getId());
        summary.put("classroomName", classroom.getName());
        summary.put("grade", classroom.getGrade());
        summary.put("educationLevel", classroom.getEducationLevel() != null
                ? classroom.getEducationLevel()
                : K12AcademicService.inferEducationLevel(classroom.getGrade()));
        summary.put("stream", classroom.getStream() != null ? classroom.getStream() : "GENERAL");
        summary.put("attendanceMode", classroom.getAttendanceMode() != null ? classroom.getAttendanceMode() : "DAILY");
        summary.put("isHomeroom", Objects.equals(classroom.getHomeroomTeacherId(), teacherId));
        summary.put("academicYear", classroom.getAcademicYear());
        summary.put("roomNumber", classroom.getRoomNumber() != null ? classroom.getRoomNumber() : "");
        summary.put("capacity", classroom.getCapacity());
        summary.put("studentCount", studentCount);
        summary.put("subjects", new ArrayList<Map<String, Object>>());
        return summary;
    }

    @GetMapping("/classes/{id}/students")
    public ResponseEntity<List<Map<String, Object>>> getClassStudents(@PathVariable Long id) {
        Teacher teacher = requireCurrentTeacher();
        if (!isAssignedOrHomeroom(id, teacher.getId())) {
            throw new AccessDeniedException("You are not assigned to teach in this classroom.");
        }

        List<Enrollment> enrolled = enrollmentRepository.findByClassroomId(id).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .toList();

        List<Map<String, Object>> roster = new ArrayList<>();
        for (Enrollment sc : enrolled) {
            Student st = studentRepository.findById(sc.getStudentId())
                    .filter(s -> s.getDeletedAt() == null)
                    .orElse(null);
            if (st == null) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", st.getId());
            item.put("studentCode", st.getStudentCode());
            item.put("fullName", st.getFullName());
            item.put("email", st.getEmail());
            item.put("gender", st.getGender());
            item.put("status", st.getStatus());
            item.put("gradeLevel", st.getGradeLevel());
            item.put("guardianName", st.getGuardianName() != null ? st.getGuardianName() : "");
            item.put("guardianPhone", st.getGuardianPhone() != null ? st.getGuardianPhone() : "");
            item.put("avatarIndex", st.getAvatarIndex() != null ? st.getAvatarIndex() : 2);
            item.put("enrolledDate", sc.getEnrolledDate() != null ? sc.getEnrolledDate() : "");
            roster.add(item);
        }

        roster.sort(Comparator.comparing(m -> String.valueOf(m.get("fullName"))));
        return ResponseEntity.ok(roster);
    }

    @GetMapping("/attendance")
    public ResponseEntity<List<Map<String, Object>>> getAttendance(
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) String date
    ) {
        Teacher teacher = requireCurrentTeacher();
        Set<Long> allowedClassroomIds = new HashSet<>();
        for (ClassroomSubject cs : classroomSubjectRepository.findByTeacherId(teacher.getId())) {
            allowedClassroomIds.add(cs.getClassroomId());
        }
        for (Classroom c : classroomRepository.findAll()) {
            if (Objects.equals(c.getHomeroomTeacherId(), teacher.getId())) {
                allowedClassroomIds.add(c.getId());
            }
        }

        if (classroomId != null && !allowedClassroomIds.contains(classroomId)) {
            throw new AccessDeniedException("You can only view attendance for classes you teach.");
        }

        String cleanDate = date != null ? date.trim() : "";
        List<Map<String, Object>> rows = attendanceRepository.findAll().stream()
                .filter(a -> allowedClassroomIds.contains(a.getClassroomId()))
                .filter(a -> classroomId == null || a.getClassroomId().equals(classroomId))
                .filter(a -> cleanDate.isEmpty() || a.getDate().equals(cleanDate))
                .map(attendanceService::enrich)
                .sorted(Comparator
                        .comparing((Map<String, Object> m) -> String.valueOf(m.get("date"))).reversed()
                        .thenComparing(m -> String.valueOf(m.get("studentName"))))
                .toList();
        return ResponseEntity.ok(rows);
    }

    @PutMapping("/attendance")
    @Transactional
    public ResponseEntity<Map<String, Object>> saveAttendance(@RequestBody TeacherAttendanceSavePayload req) {
        User user = requireCurrentUserEntity();
        Teacher teacher = requireCurrentTeacher();
        Classroom classroom = req.getClassroomId() != null
                ? classroomRepository.findById(req.getClassroomId()).orElse(null)
                : null;
        if (classroom == null) {
            throw new IllegalArgumentException("Valid classroom is required");
        }
        if (!isAssignedOrHomeroom(req.getClassroomId(), teacher.getId())) {
            throw new AccessDeniedException("You are not assigned to take attendance for this classroom.");
        }

        boolean hasExcused = req.getRecords() != null && req.getRecords().stream()
                .anyMatch(r -> r.getStatus() != null && r.getStatus().trim().toUpperCase()
                        .equals(AttendanceStatus.EXCUSED.getValue()));
        if (hasExcused && !Objects.equals(classroom.getHomeroomTeacherId(), teacher.getId())) {
            throw new AccessDeniedException("Only the homeroom teacher can mark students as EXCUSED.");
        }

        String cleanDate = req.getDate() != null ? req.getDate().trim() : "";
        if (!cleanDate.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
            throw new IllegalArgumentException("Valid date (YYYY-MM-DD) is required");
        }

        k12AcademicService.checkPeriodLockOrThrow(false, "attendance", cleanDate, null, null);

        if (req.getRecords() == null || req.getRecords().isEmpty()) {
            throw new IllegalArgumentException("At least one student attendance entry is required");
        }

        Set<Long> enrolledStudentIds = new HashSet<>();
        for (Enrollment sc : enrollmentRepository.findByClassroomId(req.getClassroomId())) {
            if (EnrollmentService.isEnrolledStatus(sc.getStatus())) {
                enrolledStudentIds.add(sc.getStudentId());
            }
        }

        for (AttendanceRecordItem item : req.getRecords()) {
            if (item.getStudentId() == null || !enrolledStudentIds.contains(item.getStudentId())) {
                throw new IllegalArgumentException("Student #" + item.getStudentId() + " is not enrolled in this classroom");
            }
            String st = item.getStatus() != null ? item.getStatus().trim().toUpperCase() : "";
            if (!AttendanceService.VALID_STATUSES.contains(st)) {
                throw new IllegalArgumentException("Status must be PRESENT, ABSENT, LATE, or EXCUSED");
            }
        }

        int updatedCount = 0;
        int createdCount = 0;
        List<Map<String, Object>> savedRecords = new ArrayList<>();

        for (AttendanceRecordItem item : req.getRecords()) {
            AttendanceService.AttendancePayload payload = new AttendanceService.AttendancePayload();
            payload.setStudentId(item.getStudentId());
            payload.setClassroomId(req.getClassroomId());
            payload.setSubjectId(req.getSubjectId());
            payload.setPeriodNumber(req.getPeriodNumber());
            payload.setRecordedById(user.getId());
            payload.setDate(cleanDate);
            payload.setStatus(item.getStatus().trim().toUpperCase());
            payload.setNotes(item.getNotes());

            AttendanceService.UpsertResult res = attendanceService.upsert(payload);
            if (res.created()) {
                createdCount++;
            } else {
                updatedCount++;
            }
            savedRecords.add(attendanceService.enrich(res.attendance()));
        }

        k12AcademicService.recordAudit("ATTENDANCE_SAVED", "Attendance", classroom.getId(),
                "Saved roll call for " + classroom.getName() + " on " + cleanDate
                        + (req.getPeriodNumber() != null ? " (P" + req.getPeriodNumber() + ")" : "")
                        + " — " + createdCount + " created, " + updatedCount + " updated");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("updatedCount", updatedCount);
        response.put("createdCount", createdCount);
        response.put("records", savedRecords);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/grades")
    public ResponseEntity<List<Map<String, Object>>> getGrades(
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) String assessmentName
    ) {
        Teacher teacher = requireCurrentTeacher();
        List<ClassroomSubject> assigned = classroomSubjectRepository.findByTeacherId(teacher.getId());

        Set<String> allowedPairs = new HashSet<>();
        Set<Long> allowedClasses = new HashSet<>();
        for (ClassroomSubject cs : assigned) {
            allowedPairs.add(cs.getClassroomId() + ":" + cs.getSubjectId());
            allowedClasses.add(cs.getClassroomId());
        }

        if (classroomId != null && subjectId != null) {
            if (!allowedPairs.contains(classroomId + ":" + subjectId)) {
                throw new AccessDeniedException("You can only view grades for subjects you teach in this classroom.");
            }
        } else if (classroomId != null && !allowedClasses.contains(classroomId)) {
            throw new AccessDeniedException("You are not assigned to this classroom.");
        }

        String cleanAssessment = assessmentName != null ? assessmentName.trim() : "";
        List<Map<String, Object>> rows = gradeRepository.findAll().stream()
                .filter(g -> allowedPairs.contains(g.getClassroomId() + ":" + g.getSubjectId()))
                .filter(g -> classroomId == null || g.getClassroomId().equals(classroomId))
                .filter(g -> subjectId == null || g.getSubjectId().equals(subjectId))
                .filter(g -> cleanAssessment.isEmpty() || g.getAssessmentName().equalsIgnoreCase(cleanAssessment))
                .map(gradeService::enrich)
                .toList();
        return ResponseEntity.ok(rows);
    }

    @PutMapping("/grades")
    @Transactional
    public ResponseEntity<Map<String, Object>> saveGrades(@RequestBody TeacherGradesSavePayload req) {
        Teacher teacher = requireCurrentTeacher();
        if (req.getClassroomId() == null || req.getSubjectId() == null
                || !classroomSubjectRepository.existsByClassroomIdAndSubjectIdAndTeacherId(
                        req.getClassroomId(), req.getSubjectId(), teacher.getId())) {
            throw new AccessDeniedException("You can only enter grades for classes and subjects assigned to you.");
        }

        Subject subject = subjectRepository.findById(req.getSubjectId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found"));
        double subjectMax = subject.getMaxScore() != null && subject.getMaxScore() > 0
                ? subject.getMaxScore()
                : 100.0;

        String cleanTerm = req.getTerm() != null && !req.getTerm().isBlank()
                ? req.getTerm().trim()
                : "Semester 1";
        String cleanDate = req.getGradedDate() != null && !req.getGradedDate().isBlank()
                ? req.getGradedDate().trim()
                : LocalDate.now().toString();

        GradingPeriod matchedPeriod = k12AcademicService.checkPeriodLockOrThrow(
                false, "grades", cleanDate, cleanTerm, req.getPeriodId());
        Long resolvedPeriodId = req.getPeriodId() != null
                ? req.getPeriodId()
                : (matchedPeriod != null ? matchedPeriod.getId() : null);

        String cleanAssessment = req.getAssessmentName() != null ? req.getAssessmentName().trim() : "";
        if (cleanAssessment.isEmpty()) {
            throw new IllegalArgumentException("Exam type / assessment name is required");
        }
        if (req.getRecords() == null || req.getRecords().isEmpty()) {
            throw new IllegalArgumentException("Enter at least one student score to save");
        }

        Set<Long> enrolledStudentIds = new HashSet<>();
        for (Enrollment sc : enrollmentRepository.findByClassroomId(req.getClassroomId())) {
            if (EnrollmentService.isEnrolledStatus(sc.getStatus())) {
                enrolledStudentIds.add(sc.getStudentId());
            }
        }

        for (GradeRecordItem item : req.getRecords()) {
            if (item.getStudentId() == null || !enrolledStudentIds.contains(item.getStudentId())) {
                throw new IllegalArgumentException("Student #" + item.getStudentId() + " is not enrolled in this classroom");
            }
            if (item.getScore() == null || Double.isNaN(item.getScore())
                    || item.getScore() < 0 || item.getScore() > subjectMax) {
                throw new IllegalArgumentException("Every score must be between 0 and " + subjectMax);
            }
        }

        int updatedCount = 0;
        int createdCount = 0;
        List<Map<String, Object>> savedRecords = new ArrayList<>();

        for (GradeRecordItem item : req.getRecords()) {
            double roundedScore = Math.round(item.getScore() * 10.0) / 10.0;
            String remarks = item.getRemarks() != null ? item.getRemarks().trim() : "";

            Optional<Grade> existingOpt = gradeRepository
                    .findFirstByStudentIdAndClassroomIdAndSubjectIdAndAssessmentNameIgnoreCaseAndTermIgnoreCase(
                            item.getStudentId(), req.getClassroomId(), req.getSubjectId(), cleanAssessment, cleanTerm);

            if (existingOpt.isPresent()) {
                Grade existing = existingOpt.get();
                existing.setScore(roundedScore);
                existing.setMaxScore(subjectMax);
                existing.setLetterGrade(k12AcademicService.computeLetterFromRules(roundedScore, subjectMax));
                existing.setTeacherId(teacher.getId());
                existing.setTerm(cleanTerm);
                existing.setPeriodId(resolvedPeriodId);
                existing.setGradedDate(cleanDate);
                if (item.getCompetencyRating() != null) {
                    existing.setCompetencyRating(item.getCompetencyRating());
                }
                if (item.getConductRating() != null) {
                    existing.setConductRating(item.getConductRating());
                }
                if (item.getRemarks() != null) {
                    existing.setRemarks(remarks);
                }
                updatedCount++;
                savedRecords.add(gradeService.enrich(gradeRepository.save(existing)));
            } else {
                Grade rec = new Grade();
                rec.setStudentId(item.getStudentId());
                rec.setClassroomId(req.getClassroomId());
                rec.setSubjectId(req.getSubjectId());
                rec.setTeacherId(teacher.getId());
                rec.setPeriodId(resolvedPeriodId);
                rec.setTerm(cleanTerm);
                rec.setAssessmentName(cleanAssessment);
                rec.setScore(roundedScore);
                rec.setMaxScore(subjectMax);
                rec.setLetterGrade(k12AcademicService.computeLetterFromRules(roundedScore, subjectMax));
                rec.setCompetencyRating(item.getCompetencyRating() != null ? item.getCompetencyRating() : null);
                rec.setConductRating(item.getConductRating() != null ? item.getConductRating() : null);
                rec.setRemarks(remarks);
                rec.setGradedDate(cleanDate);
                createdCount++;
                savedRecords.add(gradeService.enrich(gradeRepository.save(rec)));
            }
        }

        k12AcademicService.recordAudit("GRADE_SAVED", "Grade", req.getClassroomId() + ":" + req.getSubjectId(),
                "Saved " + cleanAssessment + " (" + cleanTerm + ") for " + subject.getName()
                        + " — " + createdCount + " created, " + updatedCount + " updated");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("updatedCount", updatedCount);
        response.put("createdCount", createdCount);
        response.put("records", savedRecords);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/timetable")
    public ResponseEntity<List<Map<String, Object>>> getMyTimetable() {
        Teacher teacher = requireCurrentTeacher();
        List<Map<String, Object>> slots = timetableSlotRepository.findByTeacherId(teacher.getId()).stream()
                .sorted(Comparator
                        .comparingInt((TimetableSlot s) -> VALID_DAYS.indexOf(s.getDayOfWeek()))
                        .thenComparingInt(TimetableSlot::getPeriodNumber))
                .map(slot -> {
                    Classroom classroom = classroomRepository.findById(slot.getClassroomId()).orElse(null);
                    Subject subject = subjectRepository.findById(slot.getSubjectId()).orElse(null);
                    Map<String, Object> dto = new LinkedHashMap<>();
                    dto.put("id", slot.getId());
                    dto.put("academicYear", slot.getAcademicYear());
                    dto.put("classroomId", slot.getClassroomId());
                    dto.put("dayOfWeek", slot.getDayOfWeek());
                    dto.put("periodNumber", slot.getPeriodNumber());
                    dto.put("startTime", slot.getStartTime());
                    dto.put("endTime", slot.getEndTime());
                    dto.put("subjectId", slot.getSubjectId());
                    dto.put("teacherId", slot.getTeacherId());
                    dto.put("roomNumber", slot.getRoomNumber());
                    dto.put("classroomName", classroom != null ? classroom.getName() : "Classroom #" + slot.getClassroomId());
                    dto.put("grade", classroom != null ? classroom.getGrade() : "");
                    dto.put("educationLevel", classroom != null ? classroom.getEducationLevel() : "UPPER_SECONDARY");
                    dto.put("subjectName", subject != null ? subject.getName() : "Subject #" + slot.getSubjectId());
                    dto.put("subjectCode", subject != null ? subject.getCode() : "");
                    dto.put("teacherName", teacher.getFullName());
                    return dto;
                })
                .toList();
        return ResponseEntity.ok(slots);
    }

    @GetMapping("/homeroom/classes")
    public ResponseEntity<List<Map<String, Object>>> getHomeroomClasses() {
        Teacher teacher = requireCurrentTeacher();
        List<Map<String, Object>> homerooms = classroomRepository.findAll().stream()
                .filter(c -> Objects.equals(c.getHomeroomTeacherId(), teacher.getId()))
                .map(c -> {
                    long studentCount = enrollmentRepository.findByClassroomId(c.getId()).stream()
                            .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                            .count();
                    Map<String, Object> dto = new LinkedHashMap<>();
                    dto.put("id", c.getId());
                    dto.put("name", c.getName());
                    dto.put("grade", c.getGrade());
                    dto.put("educationLevel", c.getEducationLevel());
                    dto.put("stream", c.getStream());
                    dto.put("attendanceMode", c.getAttendanceMode());
                    dto.put("academicYear", c.getAcademicYear());
                    dto.put("roomNumber", c.getRoomNumber());
                    dto.put("capacity", c.getCapacity());
                    dto.put("homeroomTeacherId", c.getHomeroomTeacherId());
                    dto.put("studentCount", studentCount);
                    return dto;
                })
                .toList();
        return ResponseEntity.ok(homerooms);
    }

    @GetMapping("/homeroom/composite")
    public ResponseEntity<Map<String, Object>> getHomeroomComposite(
            @RequestParam Long classroomId,
            @RequestParam(required = false, defaultValue = "Semester 1") String term
    ) {
        Teacher teacher = requireCurrentTeacher();
        Classroom classroom = classroomRepository.findById(classroomId)
                .orElseThrow(() -> new ResourceNotFoundException("Classroom not found"));
        if (!Objects.equals(classroom.getHomeroomTeacherId(), teacher.getId())) {
            throw new AccessDeniedException("You are not the assigned homeroom teacher for this class.");
        }
        String cleanTerm = term != null && !term.isBlank() ? term.trim() : "Semester 1";

        List<Map<String, Object>> classSubjects = classroomSubjectRepository.findByClassroomId(classroomId).stream()
                .map(cs -> {
                    Subject s = subjectRepository.findById(cs.getSubjectId()).orElse(null);
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("subjectId", cs.getSubjectId());
                    item.put("subjectCode", s != null ? s.getCode() : "");
                    item.put("subjectName", s != null ? s.getName() : "Subject #" + cs.getSubjectId());
                    item.put("weight", s != null && s.getWeight() != null ? s.getWeight() : 1.0);
                    item.put("maxScore", s != null && s.getMaxScore() != null ? s.getMaxScore() : 100.0);
                    return item;
                })
                .toList();

        List<Long> enrolledIds = enrollmentRepository.findByClassroomId(classroomId).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .map(Enrollment::getStudentId)
                .distinct()
                .toList();

        List<Grade> allClassGrades = gradeRepository.findByClassroomId(classroomId);
        List<Attendance> allClassAttendance = attendanceRepository.findByClassroomId(classroomId);

        List<Map<String, Object>> rows = new ArrayList<>();
        for (Long sid : enrolledIds) {
            Student st = studentRepository.findById(sid).filter(s -> s.getDeletedAt() == null).orElse(null);
            if (st == null) continue;

            List<Grade> stGrades = allClassGrades.stream()
                    .filter(g -> g.getStudentId().equals(sid))
                    .filter(g -> "ALL".equalsIgnoreCase(cleanTerm) || g.getTerm().equalsIgnoreCase(cleanTerm))
                    .toList();

            Map<Long, Map<String, Object>> subjectScores = new LinkedHashMap<>();
            for (Map<String, Object> sub : classSubjects) {
                Long subId = (Long) sub.get("subjectId");
                List<Grade> entries = stGrades.stream().filter(g -> g.getSubjectId().equals(subId)).toList();
                Map<String, Object> scoreEntry = new LinkedHashMap<>();
                if (entries.isEmpty()) {
                    scoreEntry.put("average", null);
                    scoreEntry.put("letter", "-");
                } else {
                    double pctAvg = entries.stream()
                            .mapToDouble(g -> g.getMaxScore() != null && g.getMaxScore() > 0
                                    ? (g.getScore() / g.getMaxScore()) * 100.0
                                    : g.getScore())
                            .average().orElse(0.0);
                    double rounded = Math.round(pctAvg * 10.0) / 10.0;
                    scoreEntry.put("average", rounded);
                    scoreEntry.put("letter", k12AcademicService.computeLetterFromRules(rounded, 100.0));
                }
                subjectScores.put(subId, scoreEntry);
            }

            K12AcademicService.WeightedSummary summary = k12AcademicService.computeWeightedSummary(stGrades);
            List<Attendance> stAtt = allClassAttendance.stream().filter(a -> a.getStudentId().equals(sid)).toList();
            Map<String, Object> attSummary = new LinkedHashMap<>();
            attSummary.put("present", stAtt.stream().filter(a -> a.getStatus() == AttendanceStatus.PRESENT).count());
            attSummary.put("late", stAtt.stream().filter(a -> a.getStatus() == AttendanceStatus.LATE).count());
            attSummary.put("absent", stAtt.stream().filter(a -> a.getStatus() == AttendanceStatus.ABSENT).count());
            attSummary.put("excused", stAtt.stream().filter(a -> a.getStatus() == AttendanceStatus.EXCUSED).count());
            attSummary.put("total", stAtt.size());

            HomeroomRemark remarkRec = homeroomRemarkRepository
                    .findFirstByClassroomIdAndStudentIdAndTermIgnoreCase(classroomId, sid, cleanTerm)
                    .orElse(null);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", st.getId());
            row.put("studentCode", st.getStudentCode());
            row.put("studentName", st.getFullName());
            row.put("gender", st.getGender());
            row.put("subjectScores", subjectScores);
            row.put("totalScore", summary.totalScore());
            row.put("weightedAverage", summary.weightedAverage());
            row.put("letterGrade", summary.letterGrade());
            row.put("rank", null);
            row.put("attendance", attSummary);
            row.put("conduct", remarkRec != null ? remarkRec.getConduct() : "GOOD");
            row.put("homeroomRemark", remarkRec != null ? remarkRec.getRemark() : "");
            rows.add(row);
        }

        List<Map<String, Object>> rankedSorted = rows.stream()
                .filter(r -> r.get("weightedAverage") != null)
                .sorted(Comparator.comparingDouble((Map<String, Object> r) -> (Double) r.get("weightedAverage")).reversed())
                .toList();
        Double lastAvg = null;
        int lastRank = 0;
        for (int i = 0; i < rankedSorted.size(); i++) {
            Map<String, Object> row = rankedSorted.get(i);
            Double avg = (Double) row.get("weightedAverage");
            if (!Objects.equals(avg, lastAvg)) {
                lastRank = i + 1;
                lastAvg = avg;
            }
            row.put("rank", lastRank);
        }

        rows.sort(Comparator
                .comparingInt((Map<String, Object> r) -> r.get("rank") != null ? (Integer) r.get("rank") : 999)
                .thenComparing(r -> String.valueOf(r.get("studentName"))));

        Map<String, Object> classroomDto = new LinkedHashMap<>();
        classroomDto.put("id", classroom.getId());
        classroomDto.put("name", classroom.getName());
        classroomDto.put("grade", classroom.getGrade());
        classroomDto.put("educationLevel", classroom.getEducationLevel());
        classroomDto.put("stream", classroom.getStream());
        classroomDto.put("academicYear", classroom.getAcademicYear());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("classroom", classroomDto);
        res.put("term", cleanTerm);
        res.put("subjects", classSubjects);
        res.put("rows", rows);
        return ResponseEntity.ok(res);
    }

    @PutMapping("/homeroom/remarks")
    @Transactional
    public ResponseEntity<HomeroomRemark> saveHomeroomRemark(@RequestBody HomeroomRemarkPayload req) {
        User user = requireCurrentUserEntity();
        Teacher teacher = requireCurrentTeacher();
        Classroom classroom = req.getClassroomId() != null
                ? classroomRepository.findById(req.getClassroomId()).orElse(null)
                : null;
        if (classroom == null) {
            throw new ResourceNotFoundException("Classroom not found");
        }
        if (!Objects.equals(classroom.getHomeroomTeacherId(), teacher.getId())) {
            throw new AccessDeniedException("Only the assigned homeroom teacher can edit homeroom remarks.");
        }
        if (req.getStudentId() == null) {
            throw new IllegalArgumentException("Student ID is required");
        }

        String cleanTerm = req.getTerm() != null && !req.getTerm().isBlank() ? req.getTerm().trim() : "Semester 1";
        String conduct = req.getConduct() != null && VALID_CONDUCTS.contains(req.getConduct().trim().toUpperCase())
                ? req.getConduct().trim().toUpperCase()
                : "GOOD";
        String today = LocalDate.now().toString();

        HomeroomRemark rec = homeroomRemarkRepository
                .findFirstByClassroomIdAndStudentIdAndTermIgnoreCase(classroom.getId(), req.getStudentId(), cleanTerm)
                .orElseGet(HomeroomRemark::new);

        rec.setClassroomId(classroom.getId());
        rec.setStudentId(req.getStudentId());
        rec.setTerm(cleanTerm);
        rec.setAcademicYear(classroom.getAcademicYear());
        rec.setConduct(ConductRating.fromString(conduct));
        rec.setRemark(req.getRemark() != null ? req.getRemark().trim() : "");
        rec.setUpdatedById(user.getId());
        rec.setUpdatedByName(user.getFullName());
        rec.setUpdatedAt(Instant.parse(today));

        HomeroomRemark saved = homeroomRemarkRepository.save(rec);
        k12AcademicService.recordAudit("HOMEROOM_REMARK_SAVED", "HomeroomRemark", saved.getId(),
                "Updated homeroom remark for student #" + req.getStudentId() + " in " + classroom.getName() + " (" + cleanTerm + ")");
        return ResponseEntity.ok(saved);
    }

    @Data
    public static class AttendanceRecordItem {
        private Long studentId;
        private String status;
        private String notes;
    }

    @Data
    public static class TeacherAttendanceSavePayload {
        private Long classroomId;
        private String date;
        private Integer periodNumber;
        private Long subjectId;
        private List<AttendanceRecordItem> records;
    }

    @Data
    public static class GradeRecordItem {
        private Long studentId;
        private Double score;
        private CompetencyRating competencyRating;
        private ConductRating conductRating;
        private String remarks;
    }

    @Data
    public static class TeacherGradesSavePayload {
        private Long classroomId;
        private Long subjectId;
        private Long periodId;
        private String assessmentName;
        private String term;
        private String gradedDate;
        private List<GradeRecordItem> records;
    }

    @Data
    public static class HomeroomRemarkPayload {
        private Long classroomId;
        private Long studentId;
        private String term;
        private String conduct;
        private String remark;
    }
}
