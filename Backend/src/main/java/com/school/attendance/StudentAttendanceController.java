package com.school.attendance;

import com.school.common.CurrentUser;
import com.school.student.StudentService;
import com.school.user.User;
import com.school.user.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/student/me/attendance")
@PreAuthorize("hasRole('STUDENT')")
public class StudentAttendanceController {

    private final AttendanceService attendanceService;
    private final StudentService studentService;
    private final UserRepository userRepository;

    public StudentAttendanceController(AttendanceService attendanceService,
                                       StudentService studentService,
                                       UserRepository userRepository) {
        this.attendanceService = attendanceService;
        this.studentService = studentService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<Attendance>> getMyAttendance(
            @RequestParam(required = false) String month) {
        Long studentId = resolveStudentId();
        return ResponseEntity.ok(attendanceService.findStudentAttendance(studentId, month));
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getMyAttendanceSummary(
            @RequestParam(required = false) String month) {
        Long studentId = resolveStudentId();
        return ResponseEntity.ok(attendanceService.summarizeStudentAttendance(studentId, month));
    }

    private Long resolveStudentId() {
        String username = CurrentUser.getUsername();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));
        return studentService.findIdByUserId(user.getId());
    }
}
