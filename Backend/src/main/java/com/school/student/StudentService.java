package com.school.student;

import com.school.classroom.Classroom;
import com.school.classroom.ClassroomRepository;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.Enrollment;
import com.school.enrollment.EnrollmentRepository;
import com.school.enrollment.EnrollmentService;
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
public class StudentService {

    public static final Set<String> VALID_STATUSES = Set.of(
            "ACTIVE", "INACTIVE", "SUSPENDED", "TRANSFERRED", "DROPPED", "GRADUATED"
    );

    private final StudentRepository studentRepository;
    private final UserRepository userRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ClassroomRepository classroomRepository;
    private final PasswordEncoder passwordEncoder;
    private final K12AcademicService k12AcademicService;

    public StudentService(
            StudentRepository studentRepository,
            UserRepository userRepository,
            EnrollmentRepository enrollmentRepository,
            ClassroomRepository classroomRepository,
            PasswordEncoder passwordEncoder,
            K12AcademicService k12AcademicService
    ) {
        this.studentRepository = studentRepository;
        this.userRepository = userRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classroomRepository = classroomRepository;
        this.passwordEncoder = passwordEncoder;
        this.k12AcademicService = k12AcademicService;
    }

    public List<Student> findAll() {
        return studentRepository.findAll().stream()
                .filter(s -> s.getDeletedAt() == null)
                .toList();
    }

    public Optional<Student> findById(Long id) {
        return studentRepository.findById(id)
                .filter(s -> s.getDeletedAt() == null);
    }

    public Long findIdByUserId(Long userId) {
        return studentRepository.findByUserId(userId)
                .filter(s -> s.getDeletedAt() == null)
                .map(Student::getId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found for userId: " + userId));
    }

    public Student findByUserId(Long userId) {
        return studentRepository.findByUserId(userId)
                .filter(s -> s.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found for userId: " + userId));
    }

    public Student resolveForUser(User user) {
        return studentRepository.findByUserId(user.getId())
                .filter(s -> s.getDeletedAt() == null)
                .or(() -> studentRepository.findByUsername(user.getUsername()).filter(s -> s.getDeletedAt() == null))
                .or(() -> studentRepository.findByEmail(user.getEmail()).filter(s -> s.getDeletedAt() == null))
                .orElseThrow(() -> new ResourceNotFoundException("Student profile is not linked to this account."));
    }

    public long count() {
        return studentRepository.findAll().stream()
                .filter(s -> s.getDeletedAt() == null)
                .count();
    }

    private String normalizeGender(String raw) {
        if (raw == null) return "MALE";
        String upper = raw.trim().toUpperCase();
        return ("FEMALE".equals(upper) || "F".equals(upper)) ? "FEMALE" : "MALE";
    }

    private String normalizeStatus(String raw) {
        if (raw == null || raw.isBlank()) return "ACTIVE";
        String upper = raw.trim().toUpperCase();
        return VALID_STATUSES.contains(upper) ? upper : "ACTIVE";
    }

    public Map<String, Object> enrich(Student s) {
        Enrollment activeEnrollment = enrollmentRepository.findByStudentId(s.getId()).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .findFirst()
                .orElse(null);
        Classroom classroom = activeEnrollment != null
                ? classroomRepository.findById(activeEnrollment.getClassroomId()).orElse(null)
                : null;

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", s.getId());
        dto.put("userId", s.getUserId());
        dto.put("studentCode", s.getStudentCode());
        dto.put("username", s.getUsername());
        dto.put("fullName", s.getFullName());
        dto.put("email", s.getEmail());
        dto.put("gender", s.getGender() != null ? s.getGender() : "MALE");
        dto.put("gradeLevel", s.getGradeLevel());
        dto.put("educationLevel", classroom != null
                ? classroom.getEducationLevel()
                : K12AcademicService.inferEducationLevel(s.getGradeLevel()));
        dto.put("guardianName", s.getGuardianName() != null ? s.getGuardianName() : "");
        dto.put("guardianPhone", s.getGuardianPhone() != null ? s.getGuardianPhone() : "");
        dto.put("dateOfBirth", s.getDateOfBirth() != null ? s.getDateOfBirth() : "");
        dto.put("address", s.getAddress() != null ? s.getAddress() : "");
        dto.put("admissionDate", s.getAdmissionDate() != null ? s.getAdmissionDate() : "");
        dto.put("status", s.getStatus());
        dto.put("avatarIndex", s.getAvatarIndex() != null ? s.getAvatarIndex() : 2);
        dto.put("classroomId", classroom != null ? classroom.getId() : null);
        dto.put("classroomName", classroom != null ? classroom.getName() : "Unassigned");
        dto.put("deletedAt", s.getDeletedAt());
        dto.put("createdAt", s.getCreatedAt() != null ? s.getCreatedAt().toString() : null);
        return dto;
    }

    @Transactional
    public Student create(StudentPayload payload) {
        if (payload.getFullName() == null || payload.getFullName().isBlank()) {
            throw new IllegalArgumentException("Full name is required");
        }
        if (payload.getEmail() == null || !payload.getEmail().contains("@")) {
            throw new IllegalArgumentException("Valid email is required");
        }
        if (payload.getUsername() == null || payload.getUsername().trim().length() < 3) {
            throw new IllegalArgumentException("Username must be at least 3 characters");
        }

        String cleanEmail = payload.getEmail().trim().toLowerCase();
        String cleanUsername = payload.getUsername().trim().toLowerCase();
        if (studentRepository.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("Student email already exists");
        }
        if (studentRepository.existsByUsername(cleanUsername)) {
            throw new IllegalArgumentException("Student username already exists");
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
            user.setRole(Role.STUDENT);
            user.setPassword(passwordEncoder.encode(payload.getPassword()));
            user.setActive(true);
            linkedUserId = userRepository.save(user).getId();
        }

        String gender = normalizeGender(payload.getGender());
        Student student = new Student();
        student.setUserId(linkedUserId);
        student.setStudentCode(payload.getStudentCode() != null && !payload.getStudentCode().isBlank()
                ? payload.getStudentCode().trim()
                : "S" + (120 + studentRepository.count() + 1));
        student.setUsername(cleanUsername);
        student.setFullName(payload.getFullName().trim());
        student.setEmail(cleanEmail);
        student.setGender(gender);
        student.setGradeLevel(payload.getGradeLevel() != null && !payload.getGradeLevel().isBlank()
                ? payload.getGradeLevel().trim()
                : "10");
        student.setGuardianName(payload.getGuardianName() != null ? payload.getGuardianName().trim() : "");
        student.setGuardianPhone(payload.getGuardianPhone() != null ? payload.getGuardianPhone().trim() : "");
        student.setDateOfBirth(payload.getDateOfBirth() != null && !payload.getDateOfBirth().isBlank()
                ? payload.getDateOfBirth().trim()
                : "2010-01-01");
        student.setAddress(payload.getAddress() != null ? payload.getAddress().trim() : "");
        student.setAdmissionDate(payload.getAdmissionDate() != null && !payload.getAdmissionDate().isBlank()
                ? LocalDate.parse(payload.getAdmissionDate().trim())
                : LocalDate.now());
        student.setStatus(normalizeStatus(payload.getStatus()));
        student.setAvatarIndex(payload.getAvatarIndex() != null
                ? payload.getAvatarIndex()
                : ("FEMALE".equals(gender) ? 3 : 2));
        student.setDeletedAt(null);

        Student saved = studentRepository.save(student);
        k12AcademicService.recordAudit("STUDENT_CREATED", "Student", saved.getId(),
                "Created student " + saved.getFullName() + " (" + saved.getStudentCode() + ")");
        return saved;
    }

    @Transactional
    public Student update(Long id, StudentPayload details) {
        Student student = studentRepository.findById(id)
                .filter(s -> s.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));

        if (Boolean.TRUE.equals(details.getCreateLogin()) && student.getUserId() == null) {
            if (details.getPassword() == null || details.getPassword().length() < 6) {
                throw new IllegalArgumentException("Password must be at least 6 characters");
            }
            String loginEmail = (details.getEmail() != null && !details.getEmail().isBlank()
                    ? details.getEmail()
                    : student.getEmail()).trim().toLowerCase();
            if (userRepository.existsByEmailIgnoreCase(loginEmail)) {
                throw new IllegalArgumentException("A user login with this email already exists");
            }
            if (userRepository.existsByUsernameIgnoreCase(student.getUsername())) {
                throw new IllegalArgumentException("A user login with this username already exists");
            }
            User user = new User();
            user.setUsername(student.getUsername());
            user.setFullName((details.getFullName() != null && !details.getFullName().isBlank()
                    ? details.getFullName()
                    : student.getFullName()).trim());
            user.setEmail(loginEmail);
            user.setRole(Role.STUDENT);
            user.setPassword(passwordEncoder.encode(details.getPassword()));
            user.setActive(true);
            student.setUserId(userRepository.save(user).getId());
        }

        if (details.getFullName() != null && !details.getFullName().isBlank()) {
            student.setFullName(details.getFullName().trim());
        }
        if (details.getEmail() != null && !details.getEmail().isBlank()) {
            student.setEmail(details.getEmail().trim().toLowerCase());
        }
        if (details.getGender() != null && !details.getGender().isBlank()) {
            student.setGender(normalizeGender(details.getGender()));
        }
        if (details.getGradeLevel() != null && !details.getGradeLevel().isBlank()) {
            student.setGradeLevel(details.getGradeLevel().trim());
        }
        if (details.getGuardianName() != null) {
            student.setGuardianName(details.getGuardianName().trim());
        }
        if (details.getGuardianPhone() != null) {
            student.setGuardianPhone(details.getGuardianPhone().trim());
        }
        if (details.getDateOfBirth() != null && !details.getDateOfBirth().isBlank()) {
            student.setDateOfBirth(details.getDateOfBirth().trim());
        }
        if (details.getAddress() != null) {
            student.setAddress(details.getAddress().trim());
        }
        if (details.getAdmissionDate() != null && !details.getAdmissionDate().isBlank()) {
            student.setAdmissionDate(LocalDate.parse(details.getAdmissionDate().trim()));
        }
        if (details.getStatus() != null && !details.getStatus().isBlank()) {
            String upper = details.getStatus().trim().toUpperCase();
            if (VALID_STATUSES.contains(upper)) {
                student.setStatus(upper);
            }
        }
        Student saved = studentRepository.save(student);
        k12AcademicService.recordAudit("STUDENT_UPDATED", "Student", saved.getId(),
                "Updated student " + saved.getFullName() + " (status: " + saved.getStatus() + ")");
        return saved;
    }

    @Transactional
    public Student toggleStatus(Long id, String newStatus) {
        Student student = studentRepository.findById(id)
                .filter(s -> s.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));
        String status = normalizeStatus(newStatus);
        student.setStatus(status);
        if (student.getUserId() != null) {
            userRepository.findById(student.getUserId()).ifPresent(u -> {
                u.setActive("ACTIVE".equalsIgnoreCase(status));
                userRepository.save(u);
            });
        }
        return studentRepository.save(student);
    }

    @Transactional
    public void resetPassword(Long id, String newPassword) {
        if (newPassword == null || newPassword.trim().length() < 6) {
            throw new IllegalArgumentException("Password must be at least 6 characters");
        }
        Student student = studentRepository.findById(id)
                .filter(s -> s.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));
        if (student.getUserId() == null) {
            User user = new User();
            user.setUsername(student.getUsername());
            user.setFullName(student.getFullName());
            user.setEmail(student.getEmail());
            user.setRole(Role.STUDENT);
            user.setPassword(passwordEncoder.encode(newPassword.trim()));
            user.setActive(true);
            student.setUserId(userRepository.save(user).getId());
            studentRepository.save(student);
        } else {
            User user = userRepository.findById(student.getUserId())
                    .orElseThrow(() -> new ResourceNotFoundException("Linked user account not found"));
            user.setPassword(passwordEncoder.encode(newPassword.trim()));
            userRepository.save(user);
        }
    }

    @Transactional
    public void delete(Long id) {
        Student student = studentRepository.findById(id)
                .filter(s -> s.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + id));
        student.setDeletedAt(Instant.now().toString());
        student.setStatus("INACTIVE");
        studentRepository.save(student);

        if (student.getUserId() != null) {
            userRepository.findById(student.getUserId()).ifPresent(user -> {
                user.setActive(false);
                userRepository.save(user);
            });
        }
        for (Enrollment e : enrollmentRepository.findByStudentId(id)) {
            if (EnrollmentService.isEnrolledStatus(e.getStatus())) {
                e.setStatus("WITHDRAWN");
                enrollmentRepository.save(e);
            }
        }
        k12AcademicService.recordAudit("STUDENT_ARCHIVED", "Student", id,
                "Soft-deleted student " + student.getFullName() + " (" + student.getStudentCode() + ")");
    }

    @Transactional
    public Map<String, Object> bulkImport(List<StudentPayload> rows) {
        if (rows == null || rows.isEmpty()) {
            throw new IllegalArgumentException("Provide at least one student row to import");
        }
        List<Map<String, Object>> created = new ArrayList<>();
        List<Map<String, Object>> errors = new ArrayList<>();

        for (int i = 0; i < rows.size(); i++) {
            int rowNum = i + 1;
            StudentPayload raw = rows.get(i);
            String fullName = raw.getFullName() != null ? raw.getFullName().trim() : "";
            String email = raw.getEmail() != null ? raw.getEmail().trim().toLowerCase() : "";
            String username = raw.getUsername() != null && !raw.getUsername().isBlank()
                    ? raw.getUsername().trim().toLowerCase()
                    : (email.contains("@") ? email.substring(0, email.indexOf('@')) : "");

            if (fullName.isEmpty() || !email.contains("@") || username.length() < 3) {
                errors.add(Map.of("row", rowNum, "message", "Missing valid fullName, email, or username"));
                continue;
            }
            if (studentRepository.existsByEmail(email)) {
                errors.add(Map.of("row", rowNum, "message", "Duplicate email: " + email));
                continue;
            }
            if (studentRepository.existsByUsername(username)) {
                errors.add(Map.of("row", rowNum, "message", "Duplicate username: " + username));
                continue;
            }

            raw.setFullName(fullName);
            raw.setEmail(email);
            raw.setUsername(username);
            if (raw.getPassword() != null && raw.getPassword().length() >= 6) {
                raw.setCreateLogin(true);
            } else {
                raw.setCreateLogin(false);
            }
            try {
                Student saved = create(raw);
                created.add(enrich(saved));
            } catch (Exception ex) {
                errors.add(Map.of("row", rowNum, "message", ex.getMessage() != null ? ex.getMessage() : "Invalid row"));
            }
        }

        k12AcademicService.recordAudit("STUDENTS_BULK_IMPORT", "Student", "batch",
                "Imported " + created.size() + " student(s) (" + errors.size() + " error(s))");

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("createdCount", created.size());
        result.put("errors", errors);
        result.put("created", created);
        return result;
    }

    @Data
    public static class StudentPayload {
        private String studentCode;
        private String username;
        private String fullName;
        private String email;
        private String gender;
        private String gradeLevel;
        private String guardianName;
        private String guardianPhone;
        private String dateOfBirth;
        private String address;
        private String admissionDate;
        private String status;
        private Integer avatarIndex;
        private Boolean createLogin;
        private String password;
    }
}
