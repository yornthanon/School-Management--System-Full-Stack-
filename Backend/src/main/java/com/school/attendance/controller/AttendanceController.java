package com.school.attendance.controller;

import com.school.attendance.entity.Attendance;
import com.school.attendance.repo.AttendanceRepository;
import com.school.attendance.service.AttendanceService;
import com.school.common.CurrentUser;
import com.school.common.enums.AttendanceStatus;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.student.service.StudentService;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping({"/api/attendance", "/api/attendances"})
public class AttendanceController {

    private final AttendanceService service;
    private final AttendanceRepository repository;
    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final StudentService studentService;

    public AttendanceController(AttendanceService service,
                                AttendanceRepository repository,
                                StudentRepository studentRepository,
                                UserRepository userRepository,
                                StudentService studentService) {
        this.service = service;
        this.repository = repository;
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.studentService = studentService;
    }

    @GetMapping
    public List<Attendance> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Attendance> findById(@PathVariable Long id) {
        Optional<Attendance> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public Attendance create(@RequestBody Attendance attendance) {
        return service.save(attendance);
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<Attendance> update(@PathVariable Long id, @RequestBody Attendance attendance) {
        if (!service.findById(id).isPresent()) {
            return ResponseEntity.notFound().build();
        }
        attendance.setId(id);
        return ResponseEntity.ok(service.save(attendance));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<Map<String, Object>>> getMyAttendance(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String period) {
        User user = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        Student student = studentService.resolveForUser(user);
        return ResponseEntity.ok(service.findStudentAttendanceEnriched(student.getId(), month, period));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<Map<String, Object>> getMyAttendanceSummary(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String period) {
        User user = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        Student student = studentService.resolveForUser(user);
        return ResponseEntity.ok(service.summarizeStudentAttendance(student.getId(), month, period));
    }

    @GetMapping("/percentage")
    public ResponseEntity<Map<String, Object>> getPercentage(
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) Long classroomId) {
        List<Attendance> all = repository.findAll().stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()))
                .filter(a -> studentId == null || a.getStudentId().equals(studentId))
                .filter(a -> classroomId == null || a.getClassroomId().equals(classroomId))
                .toList();

        long total = all.size();
        long attended = all.stream()
                .filter(a -> a.getStatus() == AttendanceStatus.PRESENT || a.getStatus() == AttendanceStatus.LATE)
                .count();
        double percentage = total > 0 ? Math.round(((double) attended / total) * 1000.0) / 10.0 : 0.0;

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("total", total);
        body.put("attended", attended);
        body.put("percentage", percentage);
        return ResponseEntity.ok(body);
    }

    private User resolveCurrentUser() {
        return userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }
}
