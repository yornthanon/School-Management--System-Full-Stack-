package com.school.auth;

import com.school.common.exceptions.BusinessException;
import com.school.student.Student;
import com.school.student.StudentRepository;
import com.school.user.Role;
import com.school.user.User;
import com.school.user.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            AuthenticationManager authenticationManager,
            UserRepository userRepository,
            StudentRepository studentRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.studentRepository = studentRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public User authenticate(String identifier, String password) {
        String clean = identifier == null ? "" : identifier.trim();
        if (clean.isEmpty() || password == null || password.isEmpty()) {
            throw new BadCredentialsException("Invalid username or password");
        }
        User user = userRepository.findByUsernameIgnoreCase(clean)
                .or(() -> userRepository.findByEmailIgnoreCase(clean))
                .orElseThrow(() -> new BadCredentialsException("Invalid username or password"));

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(user.getUsername(), password));
        return user;
    }

    public String login(String identifier, String password) {
        User user = authenticate(identifier, password);
        return jwtService.generateToken(user.getUsername());
    }

    public boolean needsAdminSetup() {
        return !userRepository.existsByRoleAndActiveTrue(Role.ADMIN);
    }

    @Transactional
    public User setupInitialAdmin(String username, String email, String password, String fullName) {
        if (!needsAdminSetup()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "Initial administrator setup has already been completed.");
        }
        String cleanEmail = email.trim().toLowerCase();
        String cleanUsername = (username != null && !username.isBlank())
                ? username.trim().toLowerCase()
                : cleanEmail.split("@")[0];

        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new IllegalArgumentException("Username already exists");
        }
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email already exists");
        }

        User user = new User();
        user.setUsername(cleanUsername);
        user.setEmail(cleanEmail);
        user.setFullName(fullName != null && !fullName.isBlank() ? fullName.trim() : "System Administrator");
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.ADMIN);
        user.setActive(true);
        return userRepository.save(user);
    }

    @Transactional
    public User registerAdmin(String username, String email, String password) {
        String cleanUsername = username.trim().toLowerCase();
        String cleanEmail = email.trim().toLowerCase();
        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new IllegalArgumentException("Username already exists");
        }
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email already exists");
        }
        User user = new User();
        user.setUsername(cleanUsername);
        user.setEmail(cleanEmail);
        user.setFullName(cleanUsername);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.ADMIN);
        user.setActive(true);
        return userRepository.save(user);
    }

    @Transactional
    public User registerStudent(String username, String email, String password, String fullName) {
        String cleanUsername = username.trim().toLowerCase();
        String cleanEmail = email.trim().toLowerCase();
        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new IllegalArgumentException("Username is already taken");
        }
        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new IllegalArgumentException("Email is already registered");
        }

        User user = new User();
        user.setUsername(cleanUsername);
        user.setEmail(cleanEmail);
        user.setFullName(fullName.trim());
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.STUDENT);
        user.setActive(true);
        User savedUser = userRepository.save(user);

        Student linked = studentRepository.findByEmail(cleanEmail)
                .or(() -> studentRepository.findByUsername(cleanUsername))
                .orElse(null);
        if (linked != null) {
            linked.setUserId(savedUser.getId());
            studentRepository.save(linked);
        } else {
            Student student = new Student();
            student.setUserId(savedUser.getId());
            student.setStudentCode("S" + (120 + studentRepository.count() + 1));
            student.setUsername(cleanUsername);
            student.setFullName(fullName.trim());
            student.setEmail(cleanEmail);
            student.setGradeLevel("10");
            student.setGuardianName("");
            student.setGuardianPhone("");
            student.setDateOfBirth("2010-01-01");
            student.setStatus("ACTIVE");
            student.setAvatarIndex(2);
            studentRepository.save(student);
        }

        return savedUser;
    }

    public Optional<User> findByUsername(String username) {
        return userRepository.findByUsernameIgnoreCase(username);
    }
}
