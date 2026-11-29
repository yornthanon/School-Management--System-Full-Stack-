package com.school.k12;

import com.school.classroom.Classroom;
import com.school.classroom.ClassroomRepository;
import com.school.common.CurrentUser;
import com.school.common.exceptions.BusinessException;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.Enrollment;
import com.school.enrollment.EnrollmentRepository;
import com.school.enrollment.EnrollmentService;
import com.school.student.Student;
import com.school.student.StudentService;
import com.school.subject.Subject;
import com.school.subject.SubjectRepository;
import com.school.teacher.Teacher;
import com.school.teacher.TeacherRepository;
import com.school.user.User;
import com.school.user.UserRepository;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api")
public class TimetableController {

    private static final List<String> VALID_DAYS = List.of("MON", "TUE", "WED", "THU", "FRI", "SAT");

    private final TimetableSlotRepository timetableSlotRepository;
    private final ClassroomRepository classroomRepository;
    private final SubjectRepository subjectRepository;
    private final TeacherRepository teacherRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final StudentService studentService;
    private final K12AcademicService k12AcademicService;

    public TimetableController(
            TimetableSlotRepository timetableSlotRepository,
            ClassroomRepository classroomRepository,
            SubjectRepository subjectRepository,
            TeacherRepository teacherRepository,
            EnrollmentRepository enrollmentRepository,
            UserRepository userRepository,
            StudentService studentService,
            K12AcademicService k12AcademicService
    ) {
        this.timetableSlotRepository = timetableSlotRepository;
        this.classroomRepository = classroomRepository;
        this.subjectRepository = subjectRepository;
        this.teacherRepository = teacherRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.studentService = studentService;
        this.k12AcademicService = k12AcademicService;
    }

    private Map<String, Object> enrich(TimetableSlot slot) {
        Classroom classroom = classroomRepository.findById(slot.getClassroomId()).orElse(null);
        Subject subject = subjectRepository.findById(slot.getSubjectId()).orElse(null);
        Teacher teacher = teacherRepository.findById(slot.getTeacherId()).orElse(null);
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
        dto.put("teacherName", teacher != null ? teacher.getFullName() : "Teacher #" + slot.getTeacherId());
        return dto;
    }

    private List<Map<String, Object>> sortAndEnrich(List<TimetableSlot> slots) {
        return slots.stream()
                .sorted(Comparator
                        .comparingInt((TimetableSlot s) -> VALID_DAYS.indexOf(s.getDayOfWeek()))
                        .thenComparingInt(TimetableSlot::getPeriodNumber))
                .map(this::enrich)
                .toList();
    }

    @GetMapping("/timetable")
    public ResponseEntity<List<Map<String, Object>>> list(
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) Long teacherId,
            @RequestParam(required = false) String academicYear
    ) {
        List<TimetableSlot> slots = timetableSlotRepository.findAll().stream()
                .filter(s -> classroomId == null || s.getClassroomId().equals(classroomId))
                .filter(s -> teacherId == null || s.getTeacherId().equals(teacherId))
                .filter(s -> academicYear == null || academicYear.isBlank() || s.getAcademicYear().equals(academicYear.trim()))
                .toList();
        return ResponseEntity.ok(sortAndEnrich(slots));
    }

    @PostMapping("/timetable")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<Map<String, Object>> create(@RequestBody TimetableSlotPayload req) {
        Classroom classroom = req.getClassroomId() != null
                ? classroomRepository.findById(req.getClassroomId()).orElse(null)
                : null;
        Subject subject = req.getSubjectId() != null
                ? subjectRepository.findById(req.getSubjectId()).orElse(null)
                : null;
        Teacher teacher = req.getTeacherId() != null
                ? teacherRepository.findById(req.getTeacherId()).filter(t -> t.getDeletedAt() == null).orElse(null)
                : null;
        String day = req.getDayOfWeek() != null ? req.getDayOfWeek().trim().toUpperCase() : "";
        Integer periodNum = req.getPeriodNumber();

        if (classroom == null || subject == null || teacher == null || !VALID_DAYS.contains(day)
                || periodNum == null || periodNum < 1 || periodNum > 8) {
            throw new IllegalArgumentException("Valid classroom, subject, teacher, day (MON-SAT), and period (1-8) are required");
        }

        String yearName = req.getAcademicYear() != null && !req.getAcademicYear().isBlank()
                ? req.getAcademicYear().trim()
                : classroom.getAcademicYear();
        String room = req.getRoomNumber() != null && !req.getRoomNumber().isBlank()
                ? req.getRoomNumber().trim()
                : (classroom.getRoomNumber() != null ? classroom.getRoomNumber() : "Room 101");

        if (timetableSlotRepository.existsByAcademicYearAndClassroomIdAndDayOfWeekAndPeriodNumber(
                yearName, classroom.getId(), day, periodNum)) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    classroom.getName() + " already has a class scheduled on " + day + " Period " + periodNum);
        }
        if (timetableSlotRepository.existsByAcademicYearAndTeacherIdAndDayOfWeekAndPeriodNumber(
                yearName, teacher.getId(), day, periodNum)) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Teacher conflict: " + teacher.getFullName() + " is already teaching on " + day + " Period " + periodNum);
        }
        if (timetableSlotRepository.existsByAcademicYearAndRoomNumberIgnoreCaseAndDayOfWeekAndPeriodNumber(
                yearName, room, day, periodNum)) {
            throw new BusinessException(HttpStatus.CONFLICT,
                    "Room conflict: " + room + " is already occupied on " + day + " Period " + periodNum);
        }

        TimetableSlot slot = new TimetableSlot();
        slot.setAcademicYear(yearName);
        slot.setClassroomId(classroom.getId());
        slot.setDayOfWeek(day);
        slot.setPeriodNumber(periodNum);
        slot.setStartTime(req.getStartTime() != null && !req.getStartTime().isBlank()
                ? req.getStartTime().trim()
                : String.format("%02d:00", 7 + periodNum));
        slot.setEndTime(req.getEndTime() != null && !req.getEndTime().isBlank()
                ? req.getEndTime().trim()
                : String.format("%02d:50", 7 + periodNum));
        slot.setSubjectId(subject.getId());
        slot.setTeacherId(teacher.getId());
        slot.setRoomNumber(room);

        TimetableSlot saved = timetableSlotRepository.save(slot);
        k12AcademicService.recordAudit("TIMETABLE_SLOT_CREATED", "TimetableSlot", saved.getId(),
                "Scheduled " + classroom.getName() + " · " + subject.getName() + " with " + teacher.getFullName() + " on " + day + " P" + periodNum);
        return ResponseEntity.status(HttpStatus.CREATED).body(enrich(saved));
    }

    @DeleteMapping("/timetable/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ResponseEntity<Map<String, String>> remove(@PathVariable Long id) {
        TimetableSlot slot = timetableSlotRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Timetable slot not found"));
        timetableSlotRepository.delete(slot);
        k12AcademicService.recordAudit("TIMETABLE_SLOT_DELETED", "TimetableSlot", id,
                "Removed slot on " + slot.getDayOfWeek() + " P" + slot.getPeriodNumber());
        return ResponseEntity.ok(Map.of("message", "Timetable slot deleted"));
    }

    @GetMapping("/student/me/timetable")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<Map<String, Object>>> getStudentTimetable() {
        User user = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        Student student = studentService.resolveForUser(user);
        Optional<Enrollment> active = enrollmentRepository.findByStudentId(student.getId()).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .findFirst();
        if (active.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(sortAndEnrich(timetableSlotRepository.findByClassroomId(active.get().getClassroomId())));
    }

    @Data
    public static class TimetableSlotPayload {
        private String academicYear;
        private Long classroomId;
        private String dayOfWeek;
        private Integer periodNumber;
        private String startTime;
        private String endTime;
        private Long subjectId;
        private Long teacherId;
        private String roomNumber;
    }
}
