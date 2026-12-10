package com.school.user.impl;

import com.school.common.enums.Role;
import com.school.common.enums.StudentStatus;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.dto.request.CreateUserRequest;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import com.school.user.service.UserService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final PasswordEncoder passwordEncoder;

    public UserServiceImpl(
            UserRepository userRepository,
            StudentRepository studentRepository,
            TeacherRepository teacherRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.studentRepository = studentRepository;
        this.teacherRepository = teacherRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public List<User> findAll() {
        return userRepository.findAll();
    }

    @Override
    public Optional<User> findById(Long id) {
        return userRepository.findById(id);
    }

    @Override
    public User getByUsername(String username) {
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    @Transactional
    @Override
    public User createFromRequest(CreateUserRequest req) {
        String cleanUsername = req.getUsername().trim().toLowerCase();
        String cleanEmail = req.getEmail().trim().toLowerCase();
        Role role = Role.fromString(req.getRole());

        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new IllegalArgumentException("Username already exists: " + cleanUsername);
        }
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email already exists: " + cleanEmail);
        }

        User user = new User();
        user.setUsername(cleanUsername);
        user.setFullName(req.getFullName().trim());
        user.setEmail(cleanEmail);
        user.setRole(role);
        user.setPassword(passwordEncoder.encode(req.getPassword()));
        user.setActive(true);
        User saved = userRepository.save(user);

        if (role == Role.STUDENT) {
            Student existing = studentRepository.findByEmail(cleanEmail)
                    .or(() -> studentRepository.findByUsername(cleanUsername))
                    .orElse(null);
            if (existing != null) {
                existing.setUserId(saved.getId());
                studentRepository.save(existing);
            } else {
                Student s = new Student();
                s.setUserId(saved.getId());
                s.setStudentCode("S" + (120 + studentRepository.count() + 1));
                s.setUsername(cleanUsername);
                s.setFullName(saved.getFullName());
                s.setEmail(cleanEmail);
                s.setGradeLevel("10");
                s.setGuardianName("");
                s.setGuardianPhone("");
                s.setDateOfBirth("2010-01-01");
                s.setStatus(StudentStatus.ACTIVE);
                s.setAvatarIndex(2);
                studentRepository.save(s);
            }
        } else if (role == Role.TEACHER) {
            Teacher existing = teacherRepository.findByEmail(cleanEmail)
                    .or(() -> teacherRepository.findByUsername(cleanUsername))
                    .orElse(null);
            if (existing != null) {
                existing.setUserId(saved.getId());
                teacherRepository.save(existing);
            } else {
                Teacher t = new Teacher();
                t.setUserId(saved.getId());
                t.setTeacherCode("T-" + (100 + teacherRepository.count() + 1));
                t.setUsername(cleanUsername);
                t.setFullName(saved.getFullName());
                t.setEmail(cleanEmail);
                t.setSubject("General Studies");
                t.setDepartment("Academic");
                t.setPhone("");
                t.setHireDate(LocalDate.now().toString());
                t.setStatus(com.school.common.enums.TeacherStatus.ACTIVE);
                t.setAvatarIndex(1);
                teacherRepository.save(t);
            }
        }

        return saved;
    }

    @Transactional
    @Override
    public User create(User user) {
        if (userRepository.existsByUsernameIgnoreCase(user.getUsername())) {
            throw new IllegalArgumentException("Username already exists: " + user.getUsername());
        }
        if (userRepository.existsByEmailIgnoreCase(user.getEmail())) {
            throw new IllegalArgumentException("Email already exists: " + user.getEmail());
        }
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        return userRepository.save(user);
    }

    @Transactional
    @Override
    public User update(Long id, String fullName, String email, Role role, Boolean active) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
        }
        if (email != null && !email.isBlank()) {
            String cleanEmail = email.trim().toLowerCase();
            userRepository.findByEmailIgnoreCase(cleanEmail)
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new IllegalArgumentException("Email is already in use");
                    });
            user.setEmail(cleanEmail);
        }
        if (role != null) {
            user.setRole(role);
        }
        if (active != null) {
            user.setActive(active);
        }
        return userRepository.save(user);
    }

    @Transactional
    @Override
    public User updateProfile(String username, String fullName, String email) {
        User user = getByUsername(username);
        if (fullName != null && !fullName.isBlank()) {
            user.setFullName(fullName.trim());
        }
        if (email != null && !email.isBlank()) {
            String cleanEmail = email.trim().toLowerCase();
            userRepository.findByEmailIgnoreCase(cleanEmail)
                    .filter(other -> !other.getId().equals(user.getId()))
                    .ifPresent(other -> {
                        throw new IllegalArgumentException("Email is already in use");
                    });
            user.setEmail(cleanEmail);
        }
        User saved = userRepository.save(user);

        if (saved.getRole() == Role.TEACHER) {
            teacherRepository.findByUserId(saved.getId())
                    .or(() -> teacherRepository.findByUsername(saved.getUsername()))
                    .ifPresent(teacher -> {
                        teacher.setFullName(saved.getFullName());
                        teacher.setEmail(saved.getEmail());
                        teacherRepository.save(teacher);
                    });
        } else if (saved.getRole() == Role.STUDENT) {
            studentRepository.findByUserId(saved.getId())
                    .or(() -> studentRepository.findByUsername(saved.getUsername()))
                    .ifPresent(student -> {
                        student.setFullName(saved.getFullName());
                        student.setEmail(saved.getEmail());
                        studentRepository.save(student);
                    });
        }
        return saved;
    }

    @Transactional
    @Override
    public void changeOwnPassword(String username, String currentPassword, String newPassword) {
        User user = getByUsername(username);
        if (currentPassword == null || !passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        if (newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("New password must be at least 6 characters");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    @Transactional
    @Override
    public void adminResetPassword(Long id, String newPassword) {
        if (newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters");
        }
        User user = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + id));
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }

    @Transactional
    @Override
    public void delete(Long id) {
        if (!userRepository.existsById(id)) {
            throw new ResourceNotFoundException("User not found: " + id);
        }
        userRepository.deleteById(id);
    }
}
