package com.school.auth.controller;

import com.school.auth.dto.request.LoginRequest;
import com.school.auth.dto.request.RegisterAdminRequest;
import com.school.auth.dto.response.LoginResponse;
import com.school.auth.service.AuthService;
import com.school.auth.service.JwtService;
import com.school.common.CurrentUser;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import com.school.user.dto.response.UserDTO;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;

    public AuthController(
            AuthService authService,
            UserRepository userRepository,
            JwtService jwtService,
            UserDetailsService userDetailsService
    ) {
        this.authService = authService;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.userDetailsService = userDetailsService;
    }

    @GetMapping("/bootstrap-status")
    public ResponseEntity<Map<String, Boolean>> bootstrapStatus() {
        return ResponseEntity.ok(Map.of("needsAdminSetup", authService.needsAdminSetup()));
    }

    @PostMapping("/setup-admin")
    public ResponseEntity<LoginResponse> setupAdmin(@Valid @RequestBody SetupAdminRequest request) {
        User admin = authService.setupInitialAdmin(
                request.getUsername(),
                request.getEmail(),
                request.getPassword(),
                request.getFullName()
        );
        String token = jwtService.generateToken(admin.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(new LoginResponse(token, UserDTO.fromEntity(admin)));
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        User user = authService.authenticate(request.resolveIdentifier(), request.getPassword());
        String token = jwtService.generateToken(user.getUsername());
        return ResponseEntity.ok(new LoginResponse(token, UserDTO.fromEntity(user)));
    }

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@Valid @RequestBody RegisterStudentRequest request) {
        User student = authService.registerStudent(
                request.getUsername(),
                request.getEmail(),
                request.getPassword(),
                request.getFullName()
        );
        String token = jwtService.generateToken(student.getUsername());
        return ResponseEntity.status(HttpStatus.CREATED).body(new LoginResponse(token, UserDTO.fromEntity(student)));
    }

    @PostMapping("/register-admin")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<UserDTO> registerAdmin(@Valid @RequestBody RegisterAdminRequest request) {
        User admin = authService.registerAdmin(
                request.getUsername(),
                request.getEmail(),
                request.getPassword()
        );
        return ResponseEntity.ok(UserDTO.fromEntity(admin));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, String>> logout() {
        return ResponseEntity.ok(Map.of("message", "Logged out successfully"));
    }

    @GetMapping("/me")
    public ResponseEntity<UserDTO> me() {
        String username = CurrentUser.getUsername();
        if (username == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        User user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new IllegalArgumentException("Authenticated user not found"));
        return ResponseEntity.ok(UserDTO.fromEntity(user));
    }

    @GetMapping("/validate-token")
    public ResponseEntity<Map<String, Object>> validateToken(
            @RequestHeader(value = "Authorization", required = false) String authHeader
    ) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("valid", false));
        }
        String token = authHeader.substring(7).trim();
        try {
            String username = jwtService.extractUsername(token);
            UserDetails details = userDetailsService.loadUserByUsername(username);
            if (!jwtService.isTokenValid(token, details)) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("valid", false));
            }
            User user = userRepository.findByUsernameIgnoreCase(username).orElse(null);
            if (user == null) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("valid", false));
            }
            return ResponseEntity.ok(Map.of("valid", true, "user", UserDTO.fromEntity(user)));
        } catch (Exception ex) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("valid", false));
        }
    }

    @Data
    public static class SetupAdminRequest {
        private String username;
        @NotBlank(message = "Full name is required")
        private String fullName;
        @NotBlank(message = "Valid email address is required")
        @Email(message = "Valid email address is required")
        private String email;
        @NotBlank(message = "Password is required")
        @Size(min = 6, message = "Password must be at least 6 characters")
        private String password;
    }

    @Data
    public static class RegisterStudentRequest {
        @NotBlank(message = "Username is required")
        @Size(min = 3, message = "Username must be at least 3 characters")
        private String username;
        @NotBlank(message = "Full name must not be blank")
        private String fullName;
        @NotBlank(message = "Must be a valid email address")
        @Email(message = "Must be a valid email address")
        private String email;
        @NotBlank(message = "Password is required")
        @Size(min = 6, message = "Password must be at least 6 characters")
        private String password;
    }
}
