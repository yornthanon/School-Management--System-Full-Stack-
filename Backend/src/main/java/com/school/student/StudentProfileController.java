package com.school.student;

import com.school.common.CurrentUser;
import com.school.user.User;
import com.school.user.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/student/me")
@PreAuthorize("hasRole('STUDENT')")
public class StudentProfileController {

    private final StudentService studentService;
    private final UserRepository userRepository;

    public StudentProfileController(StudentService studentService, UserRepository userRepository) {
        this.studentService = studentService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<Student> getMyProfile() {
        String username = CurrentUser.getUsername();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));
        return ResponseEntity.ok(studentService.findByUserId(user.getId()));
    }
}
