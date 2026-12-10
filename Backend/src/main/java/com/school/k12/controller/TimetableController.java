package com.school.k12.controller;

import com.school.common.CurrentUser;
import com.school.common.enums.EnrollmentStatus;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.k12.entity.Timetable;
import com.school.k12.service.TimetableService;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping({"/api/timetable", "/api/k12/timetables"})
public class TimetableController {

    private final TimetableService service;
    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final EnrollmentRepository enrollmentRepository;

    @Autowired
    public TimetableController(TimetableService service,
                               UserRepository userRepository,
                               TeacherRepository teacherRepository,
                               StudentRepository studentRepository,
                               EnrollmentRepository enrollmentRepository) {
        this.service = service;
        this.userRepository = userRepository;
        this.teacherRepository = teacherRepository;
        this.studentRepository = studentRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    @GetMapping
    public List<Timetable> findAll() {
        return service.findAll();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Timetable> findById(@PathVariable Long id) {
        Optional<Timetable> entity = service.findById(id);
        return entity.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/classroom/{classroomId}")
    public List<Timetable> findByClassroomId(@PathVariable Long classroomId) {
        return service.findByClassroomId(classroomId);
    }

    @GetMapping("/teacher/{teacherId}")
    public List<Timetable> findByTeacherId(@PathVariable Long teacherId) {
        return service.findByTeacherId(teacherId);
    }

    @GetMapping("/subject/{subjectId}")
    public List<Timetable> findBySubjectId(@PathVariable Long subjectId) {
        return service.findBySubjectId(subjectId);
    }

    @GetMapping("/teacher/timetable")
    @PreAuthorize("hasRole('TEACHER')")
    public ResponseEntity<List<Timetable>> getTeacherTimetable() {
        User user = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        Teacher teacher = teacherRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Teacher record not found"));
        List<Timetable> rows = service.findAll().stream()
                .filter(t -> teacher.getId().equals(t.getTeacherId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
        return ResponseEntity.ok(rows);
    }

    @GetMapping("/student/me/timetable")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<Timetable>> getStudentTimetable() {
        User user = userRepository.findByUsernameIgnoreCase(CurrentUser.getUsername())
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        Student student = studentRepository.findByUserId(user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Student record not found"));
        Long classroomId = enrollmentRepository.findByStudentId(student.getId()).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .map(Enrollment::getClassroomId)
                .findFirst().orElse(null);
        if (classroomId == null) {
            return ResponseEntity.ok(List.of());
        }
        List<Timetable> rows = service.findByClassroomId(classroomId);
        return ResponseEntity.ok(rows);
    }

    @PostMapping
    public Timetable create(@RequestBody Timetable timetable) {
        return service.save(timetable);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
