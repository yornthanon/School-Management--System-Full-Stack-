package com.school.teacher;

import com.school.common.exceptions.ResourceNotFoundException;
import com.school.k12.K12AcademicService;
import com.school.user.Role;
import com.school.user.User;
import com.school.user.UserRepository;
import lombok.Data;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class TeacherService {

    private final TeacherRepository teacherRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final K12AcademicService k12AcademicService;

    public TeacherService(
            TeacherRepository teacherRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            K12AcademicService k12AcademicService
    ) {
        this.teacherRepository = teacherRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.k12AcademicService = k12AcademicService;
    }

    public List<Teacher> findAll() {
        return teacherRepository.findAll().stream()
                .filter(t -> t.getDeletedAt() == null)
                .toList();
    }

    public Optional<Teacher> findById(Long id) {
        return teacherRepository.findById(id)
                .filter(t -> t.getDeletedAt() == null);
    }

    public Teacher resolveForUser(User user) {
        return teacherRepository.findByUserId(user.getId())
                .filter(t -> t.getDeletedAt() == null)
                .or(() -> teacherRepository.findByUsername(user.getUsername()).filter(t -> t.getDeletedAt() == null))
                .or(() -> teacherRepository.findByEmail(user.getEmail()).filter(t -> t.getDeletedAt() == null))
                .orElseThrow(() -> new ResourceNotFoundException("Teacher profile is not linked to this account."));
    }

    public long count() {
        return teacherRepository.findAll().stream()
                .filter(t -> t.getDeletedAt() == null)
                .count();
    }

    @Transactional
    public Teacher create(TeacherPayload payload) {
        if (payload.getFullName() == null || payload.getFullName().isBlank()) {
            throw new IllegalArgumentException("Full name is required");
        }
        if (payload.getEmail() == null || !payload.getEmail().contains("@")) {
            throw new IllegalArgumentException("Valid email is required");
        }
        if (payload.getUsername() == null || payload.getUsername().trim().length() < 3) {
            throw new IllegalArgumentException("Username must be at least 3 characters");
        }
        if (payload.getSubject() == null || payload.getSubject().isBlank()) {
            throw new IllegalArgumentException("Primary subject is required");
        }

        String cleanEmail = payload.getEmail().trim().toLowerCase();
        String cleanUsername = payload.getUsername().trim().toLowerCase();
        if (teacherRepository.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("Teacher email already exists");
        }
        if (teacherRepository.existsByUsername(cleanUsername)) {
            throw new IllegalArgumentException("Teacher username already exists");
        }

        Long linkedUserId = null;
        if (Boolean.TRUE.equals(payload.getCreateLogin())) {
            if (payload.getPassword() == null || payload.getPassword().length() < 6) {
                throw new IllegalArgumentException("Password must be at least 6 characters");
            }
            if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
                throw new IllegalArgumentException("A user login with this email already exists");
            }
            if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
                throw new IllegalArgumentException("A user login with this username already exists");
            }
            User user = new User();
            user.setUsername(cleanUsername);
            user.setFullName(payload.getFullName().trim());
            user.setEmail(cleanEmail);
            user.setRole(Role.TEACHER);
            user.setPassword(passwordEncoder.encode(payload.getPassword()));
            user.setActive(true);
            linkedUserId = userRepository.save(user).getId();
        }

        Teacher teacher = new Teacher();
        teacher.setUserId(linkedUserId);
        teacher.setTeacherCode(payload.getTeacherCode() != null && !payload.getTeacherCode().isBlank()
                ? payload.getTeacherCode().trim()
                : "T-" + (100 + teacherRepository.count() + 1));
        teacher.setUsername(cleanUsername);
        teacher.setFullName(payload.getFullName().trim());
        teacher.setEmail(cleanEmail);
        teacher.setSubject(payload.getSubject().trim());
        teacher.setDepartment(payload.getDepartment() != null && !payload.getDepartment().isBlank()
                ? payload.getDepartment().trim()
                : "Academic");
        teacher.setQualifications(payload.getQualifications() != null ? payload.getQualifications().trim() : "B.Ed.");
        teacher.setSpecialization(payload.getSpecialization() != null && !payload.getSpecialization().isBlank()
                ? payload.getSpecialization().trim()
                : teacher.getSubject());
        teacher.setPhone(payload.getPhone() != null ? payload.getPhone().trim() : "");
        teacher.setHireDate(payload.getHireDate() != null && !payload.getHireDate().isBlank()
                ? payload.getHireDate().trim()
                : LocalDate.now().toString());
        teacher.setDateOfBirth(payload.getDateOfBirth() != null ? payload.getDateOfBirth().trim() : "");
        teacher.setStatus("ON_LEAVE".equalsIgnoreCase(payload.getStatus()) ? "ON_LEAVE" : "ACTIVE");
        teacher.setAvatarIndex(payload.getAvatarIndex() != null ? payload.getAvatarIndex() : 1);
        teacher.setDeletedAt(null);

        Teacher saved = teacherRepository.save(teacher);
        k12AcademicService.recordAudit("TEACHER_CREATED", "Teacher", saved.getId(),
                "Created teacher " + saved.getFullName() + " (" + saved.getTeacherCode() + ")");
        return saved;
    }

    @Transactional
    public Teacher update(Long id, TeacherPayload details) {
        Teacher teacher = teacherRepository.findById(id)
                .filter(t -> t.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Teacher not found: " + id));

        if (Boolean.TRUE.equals(details.getCreateLogin()) && teacher.getUserId() == null) {
            if (details.getPassword() == null || details.getPassword().length() < 6) {
                throw new IllegalArgumentException("Password must be at least 6 characters");
            }
            String loginEmail = (details.getEmail() != null && !details.getEmail().isBlank()
                    ? details.getEmail()
                    : teacher.getEmail()).trim().toLowerCase();
            if (userRepository.existsByEmailIgnoreCase(loginEmail)) {
                throw new IllegalArgumentException("A user login with this email already exists");
            }
            if (userRepository.existsByUsernameIgnoreCase(teacher.getUsername())) {
                throw new IllegalArgumentException("A user login with this username already exists");
            }
            User user = new User();
            user.setUsername(teacher.getUsername());
            user.setFullName((details.getFullName() != null && !details.getFullName().isBlank()
                    ? details.getFullName()
                    : teacher.getFullName()).trim());
            user.setEmail(loginEmail);
            user.setRole(Role.TEACHER);
            user.setPassword(passwordEncoder.encode(details.getPassword()));
            user.setActive(true);
            teacher.setUserId(userRepository.save(user).getId());
        }

        if (details.getFullName() != null && !details.getFullName().isBlank()) {
            teacher.setFullName(details.getFullName().trim());
        }
        if (details.getEmail() != null && !details.getEmail().isBlank()) {
            teacher.setEmail(details.getEmail().trim().toLowerCase());
        }
        if (details.getSubject() != null && !details.getSubject().isBlank()) {
            teacher.setSubject(details.getSubject().trim());
        }
        if (details.getDepartment() != null && !details.getDepartment().isBlank()) {
            teacher.setDepartment(details.getDepartment().trim());
        }
        if (details.getQualifications() != null) {
            teacher.setQualifications(details.getQualifications().trim());
        }
        if (details.getSpecialization() != null) {
            teacher.setSpecialization(details.getSpecialization().trim());
        }
        if (details.getPhone() != null) {
            teacher.setPhone(details.getPhone().trim());
        }
        if (details.getHireDate() != null && !details.getHireDate().isBlank()) {
            teacher.setHireDate(details.getHireDate().trim());
        }
        if (details.getDateOfBirth() != null) {
            teacher.setDateOfBirth(details.getDateOfBirth().trim());
        }
        if ("ACTIVE".equalsIgnoreCase(details.getStatus()) || "ON_LEAVE".equalsIgnoreCase(details.getStatus())) {
            teacher.setStatus(details.getStatus().toUpperCase());
        }
        Teacher saved = teacherRepository.save(teacher);
        k12AcademicService.recordAudit("TEACHER_UPDATED", "Teacher", saved.getId(),
                "Updated teacher " + saved.getFullName());
        return saved;
    }

    @Transactional
    public Teacher toggleStatus(Long id, String newStatus) {
        Teacher teacher = teacherRepository.findById(id)
                .filter(t -> t.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Teacher not found: " + id));
        String status = (newStatus != null && !newStatus.isBlank()) ? newStatus.trim().toUpperCase() : "ACTIVE";
        teacher.setStatus(status);
        if (teacher.getUserId() != null) {
            userRepository.findById(teacher.getUserId()).ifPresent(user -> {
                user.setActive("ACTIVE".equalsIgnoreCase(status));
                userRepository.save(user);
            });
        }
        return teacherRepository.save(teacher);
    }

    @Transactional
    public void resetPassword(Long id, String newPassword) {
        if (newPassword == null || newPassword.trim().length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters");
        }
        Teacher teacher = teacherRepository.findById(id)
                .filter(t -> t.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Teacher not found: " + id));
        if (teacher.getUserId() == null) {
            User user = new User();
            user.setUsername(teacher.getUsername());
            user.setFullName(teacher.getFullName());
            user.setEmail(teacher.getEmail());
            user.setRole(Role.TEACHER);
            user.setPassword(passwordEncoder.encode(newPassword.trim()));
            user.setActive(true);
            teacher.setUserId(userRepository.save(user).getId());
            teacherRepository.save(teacher);
        } else {
            User user = userRepository.findById(teacher.getUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Linked user account not found"));
            user.setPassword(passwordEncoder.encode(newPassword.trim()));
            userRepository.save(user);
        }
    }

    @Transactional
    public void delete(Long id) {
        Teacher teacher = teacherRepository.findById(id)
                .filter(t -> t.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Teacher not found: " + id));
        teacher.setDeletedAt(Instant.now().toString());
        teacher.setStatus("ON_LEAVE");
        teacherRepository.save(teacher);
        if (teacher.getUserId() != null) {
            userRepository.findById(teacher.getUserId()).ifPresent(user -> {
                user.setActive(false);
                userRepository.save(user);
            });
        }
        k12AcademicService.recordAudit("TEACHER_ARCHIVED", "Teacher", id,
                "Soft-deleted teacher " + teacher.getFullName() + " (" + teacher.getTeacherCode() + ")");
    }

    @Transactional
    public Map<String, Object> bulkImport(List<TeacherPayload> rows) {
        if (rows == null || rows.isEmpty()) {
            throw new IllegalArgumentException("Provide at least one teacher row to import");
        }
        List<Teacher> created = new ArrayList<>();
        List<Map<String, Object>> errors = new ArrayList<>();

        for (int i = 0; i < rows.size(); i++) {
            int rowNum = i + 1;
            TeacherPayload raw = rows.get(i);
            String fullName = raw.getFullName() != null ? raw.getFullName().trim() : "";
            String email = raw.getEmail() != null ? raw.getEmail().trim().toLowerCase() : "";
            String username = raw.getUsername() != null && !raw.getUsername().isBlank()
                    ? raw.getUsername().trim().toLowerCase()
                    : (email.contains("@") ? email.substring(0, email.indexOf('@')) : "");

            if (fullName.isEmpty() || !email.contains("@") || username.length() < 3) {
                errors.add(Map.of("row", rowNum, "message", "Missing valid fullName, email, or username"));
                continue;
            }
            if (teacherRepository.existsByEmail(email)) {
                errors.add(Map.of("row", rowNum, "message", "Duplicate email: " + email));
                continue;
            }
            if (teacherRepository.existsByUsername(username)) {
                errors.add(Map.of("row", rowNum, "message", "Duplicate username: " + username));
                continue;
            }

            raw.setFullName(fullName);
            raw.setEmail(email);
            raw.setUsername(username);
            if (raw.getSubject() == null || raw.getSubject().isBlank()) {
                raw.setSubject("General Studies");
            }
            raw.setCreateLogin(raw.getPassword() != null && raw.getPassword().length() >= 6);
            try {
                created.add(create(raw));
            } catch (Exception ex) {
                errors.add(Map.of("row", rowNum, "message", ex.getMessage() != null ? ex.getMessage() : "Invalid row"));
            }
        }

        k12AcademicService.recordAudit("TEACHERS_BULK_IMPORT", "Teacher", "batch",
                "Imported " + created.size() + " teacher(s) (" + errors.size() + " error(s))");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("createdCount", created.size());
        result.put("errors", errors);
        result.put("created", created);
        return result;
    }

    @Data
    public static class TeacherPayload {
        private String teacherCode;
        private String username;
        private String fullName;
        private String email;
        private String subject;
        private String department;
        private String qualifications;
        private String specialization;
        private String phone;
        private String hireDate;
        private String dateOfBirth;
        private String status;
        private Integer avatarIndex;
        private Boolean createLogin;
        private String password;
    }
}
