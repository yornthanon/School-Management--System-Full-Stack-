package com.school.attendance.controller;

import com.school.attendance.service.AttendanceService;
import com.school.common.CurrentUser;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.student.entity.Student;
import com.school.student.service.StudentService;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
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

    public StudentAttendanceController(
            AttendanceService attendanceService,
            StudentService studentService,
            UserRepository userRepository
    ) {
        this.attendanceService = attendanceService;
        this.studentService = studentService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<Map<String, Object>>> getMyAttendance(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String period
    ) {
        Student student = resolveStudent();
        return ResponseEntity.ok(attendanceService.findStudentAttendanceEnriched(student.getId(), month, period));
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getMyAttendanceSummary(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String period
    ) {
        Student student = resolveStudent();
        return ResponseEntity.ok(attendanceService.summarizeStudentAttendance(student.getId(), month, period));
    }

    private Student resolveStudent() {
        String username = CurrentUser.getUsername();
        User user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        return studentService.resolveForUser(user);
    }
}
