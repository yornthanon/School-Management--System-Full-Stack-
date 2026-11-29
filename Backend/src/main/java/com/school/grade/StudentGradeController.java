package com.school.grade;

import com.school.common.CurrentUser;
import com.school.student.StudentService;
import com.school.user.User;
import com.school.user.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/student/me/grades")
@PreAuthorize("hasRole('STUDENT')")
public class StudentGradeController {

    private final GradeService gradeService;
    private final StudentService studentService;
    private final UserRepository userRepository;

    public StudentGradeController(GradeService gradeService,
                                  StudentService studentService,
                                  UserRepository userRepository) {
        this.gradeService = gradeService;
        this.studentService = studentService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<Grade>> getMyGrades() {
        String username = CurrentUser.getUsername();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));
        Long studentId = studentService.findIdByUserId(user.getId());
        return ResponseEntity.ok(gradeService.findStudentGrades(studentId));
    }
}
