package com.school.attendance;

import com.school.classroomsubject.ClassroomSubjectRepository;
import com.school.common.CurrentUser;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.k12.K12AcademicService;
import com.school.student.Student;
import com.school.student.StudentService;
import com.school.teacher.Teacher;
import com.school.teacher.TeacherService;
import com.school.user.Role;
import com.school.user.User;
import com.school.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping("/api/attendance")
public class AttendanceController {

    private final AttendanceService attendanceService;
    private final AttendanceRepository attendanceRepository;
    private final StudentService studentService;
    private final TeacherService teacherService;
    private final ClassroomSubjectRepository classroomSubjectRepository;
    private final UserRepository userRepository;
    private final K12AcademicService k12AcademicService;

    public AttendanceController(
            AttendanceService attendanceService,
            AttendanceRepository attendanceRepository,
            StudentService studentService,
            TeacherService teacherService,
            ClassroomSubjectRepository classroomSubjectRepository,
            UserRepository userRepository,
            K12AcademicService k12AcademicService
    ) {
        this.attendanceService = attendanceService;
        this.attendanceRepository = attendanceRepository;
        this.studentService = studentService;
        this.teacherService = teacherService;
        this.classroomSubjectRepository = classroomSubjectRepository;
        this.userRepository = userRepository;
        this.k12AcademicService = k12AcademicService;
    }

    private User requireCurrentUser() {
        String username = CurrentUser.getUsername();
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    private void assertStudentOwnAccess(User user, Long targetStudentId) {
        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            if (!own.getId().equals(targetStudentId)) {
                throw new AccessDeniedException("You can only view your own attendance.");
            }
        }
    }

    private void assertTeacherClassroomAccess(User user, Long classroomId, String message) {
        if (user.getRole() != Role.TEACHER) {
            return;
        }
        Teacher teacher = teacherService.resolveForUser(user);
        boolean teaches = classroomSubjectRepository.existsByClassroomIdAndTeacherId(classroomId, teacher.getId());
        if (!teaches) {
            throw new AccessDeniedException(message);
        }
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<Map<String, Object>>> getMe() {
        User user = requireCurrentUser();
        Student own = studentService.resolveForUser(user);
        return ResponseEntity.ok(attendanceService.findByStudentId(own.getId()).stream()
                .map(attendanceService::enrich)
                .toList());
    }

    @GetMapping("/percentage")
    public ResponseEntity<Map<String, Object>> getPercentage(
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) Long classroomId
    ) {
        User user = requireCurrentUser();
        List<Attendance> list;
        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            list = attendanceService.findByStudentId(own.getId());
        } else {
            list = attendanceService.findAll();
            if (studentId != null) {
                list = list.stream().filter(a -> a.getStudentId().equals(studentId)).toList();
            }
            if (classroomId != null) {
                list = list.stream().filter(a -> a.getClassroomId().equals(classroomId)).toList();
            }
        }
        long total = list.size();
        long attended = list.stream()
                .filter(a -> "PRESENT".equalsIgnoreCase(a.getStatus()) || "LATE".equalsIgnoreCase(a.getStatus()))
                .count();
        double percentage = total > 0 ? Math.round(((double) attended / total) * 1000.0) / 10.0 : 100.0;

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("total", total);
        body.put("attended", attended);
        body.put("percentage", percentage);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/range")
    public ResponseEntity<List<Map<String, Object>>> getByRange(
            @RequestParam(required = false) String startDate,
            @RequestParam(required = false) String endDate,
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) Long studentId
    ) {
        User user = requireCurrentUser();
        List<Attendance> list;
        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            list = attendanceService.findByStudentId(own.getId());
        } else {
            list = attendanceService.findAll();
            if (classroomId != null) {
                list = list.stream().filter(a -> a.getClassroomId().equals(classroomId)).toList();
            }
            if (studentId != null) {
                list = list.stream().filter(a -> a.getStudentId().equals(studentId)).toList();
            }
        }
        if (startDate != null && !startDate.isBlank()) {
            String start = startDate.trim();
            list = list.stream().filter(a -> a.getDate().compareTo(start) >= 0).toList();
        }
        if (endDate != null && !endDate.isBlank()) {
            String end = endDate.trim();
            list = list.stream().filter(a -> a.getDate().compareTo(end) <= 0).toList();
        }
        return ResponseEntity.ok(list.stream().map(attendanceService::enrich).toList());
    }

    @GetMapping("/student/{studentId}/date/{date}")
    public ResponseEntity<List<Map<String, Object>>> getByStudentAndDate(
            @PathVariable Long studentId,
            @PathVariable String date
    ) {
        assertStudentOwnAccess(requireCurrentUser(), studentId);
        return ResponseEntity.ok(attendanceRepository.findByStudentId(studentId).stream()
                .filter(a -> a.getDate().equals(date))
                .map(attendanceService::enrich)
                .toList());
    }

    @GetMapping("/classroom/{classroomId}/date/{date}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<Map<String, Object>>> getByClassroomAndDate(
            @PathVariable Long classroomId,
            @PathVariable String date
    ) {
        return ResponseEntity.ok(attendanceRepository.findByClassroomId(classroomId).stream()
                .filter(a -> a.getDate().equals(date))
                .map(attendanceService::enrich)
                .toList());
    }

    @GetMapping("/student/{studentId}")
    public ResponseEntity<List<Map<String, Object>>> getByStudent(@PathVariable Long studentId) {
        assertStudentOwnAccess(requireCurrentUser(), studentId);
        return ResponseEntity.ok(attendanceRepository.findByStudentId(studentId).stream()
                .map(attendanceService::enrich)
                .toList());
    }

    @GetMapping("/classroom/{classroomId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<Map<String, Object>>> getByClassroom(@PathVariable Long classroomId) {
        return ResponseEntity.ok(attendanceRepository.findByClassroomId(classroomId).stream()
                .map(attendanceService::enrich)
                .toList());
    }

    @GetMapping
    public ResponseEntity<PageResponse<Map<String, Object>>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) String date,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search
    ) {
        User user = requireCurrentUser();
        List<Attendance> list = attendanceService.findAll();

        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            list = list.stream().filter(a -> a.getStudentId().equals(own.getId())).toList();
        }
        if (classroomId != null) {
            list = list.stream().filter(a -> a.getClassroomId().equals(classroomId)).toList();
        }
        if (date != null && !date.isBlank()) {
            String cleanDate = date.trim();
            list = list.stream().filter(a -> a.getDate().equals(cleanDate)).toList();
        }
        if (status != null && !status.isBlank()) {
            String upperStatus = status.trim().toUpperCase();
            list = list.stream().filter(a -> a.getStatus().equalsIgnoreCase(upperStatus)).toList();
        }

        List<Map<String, Object>> enriched = list.stream()
                .map(attendanceService::enrich)
                .toList();

        if (search != null && !search.isBlank()) {
            String q = search.trim().toLowerCase();
            enriched = enriched.stream()
                    .filter(a -> String.valueOf(a.get("studentName")).toLowerCase().contains(q)
                            || String.valueOf(a.get("studentCode")).toLowerCase().contains(q)
                            || String.valueOf(a.get("classroomName")).toLowerCase().contains(q))
                    .toList();
        }

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                enriched,
                page,
                size,
                sort,
                Map.<String, Function<Map<String, Object>, Comparable<?>>>of(
                        "id", m -> (Long) m.get("id"),
                        "date", m -> String.valueOf(m.get("date")),
                        "status", m -> String.valueOf(m.get("status")),
                        "studentName", m -> String.valueOf(m.get("studentName")),
                        "classroomName", m -> String.valueOf(m.get("classroomName"))
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> findById(@PathVariable Long id) {
        Attendance record = attendanceService.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found"));
        assertStudentOwnAccess(requireCurrentUser(), record.getStudentId());
        return ResponseEntity.ok(attendanceService.enrich(record));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, Object>> create(@RequestBody AttendanceService.AttendancePayload payload) {
        User user = requireCurrentUser();
        assertTeacherClassroomAccess(
                user,
                payload.getClassroomId(),
                "You can only record attendance for classrooms you teach."
        );
        k12AcademicService.checkPeriodLockOrThrow(user.getRole() == Role.ADMIN, "attendance", payload.getDate(), null, null);
        AttendanceService.UpsertResult result = attendanceService.upsert(payload);
        HttpStatus status = result.created() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status).body(attendanceService.enrich(result.attendance()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, Object>> update(
            @PathVariable Long id,
            @RequestBody AttendanceService.AttendancePayload payload
    ) {
        User user = requireCurrentUser();
        Attendance existing = attendanceService.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found"));
        assertTeacherClassroomAccess(
                user,
                existing.getClassroomId(),
                "You can only update attendance for classrooms you teach."
        );
        k12AcademicService.checkPeriodLockOrThrow(user.getRole() == Role.ADMIN, "attendance",
                payload.getDate() != null ? payload.getDate() : existing.getDate(), null, null);
        return ResponseEntity.ok(attendanceService.enrich(attendanceService.update(id, payload)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        User user = requireCurrentUser();
        Attendance existing = attendanceService.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Attendance record not found"));
        assertTeacherClassroomAccess(
                user,
                existing.getClassroomId(),
                "You can only delete attendance for classrooms you teach."
        );
        k12AcademicService.checkPeriodLockOrThrow(user.getRole() == Role.ADMIN, "attendance", existing.getDate(), null, null);
        attendanceService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Attendance record deleted"));
    }
}
