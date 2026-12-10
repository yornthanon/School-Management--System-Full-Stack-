package com.school.enrollment.impl;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.common.enums.EnrollmentStatus;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class EnrollmentServiceImpl implements EnrollmentService {

    private final EnrollmentRepository enrollmentRepository;
    private final StudentRepository studentRepository;
    private final ClassroomRepository classroomRepository;

    @Override
    public List<Enrollment> findAll() {
        return enrollmentRepository.findAll();
    }

    @Override
    public Optional<Enrollment> findById(Long id) {
        return enrollmentRepository.findById(id);
    }

    @Override
    public List<Enrollment> findByStudentId(Long studentId) {
        return enrollmentRepository.findByStudentId(studentId);
    }

    @Override
    public List<Enrollment> findByClassroomId(Long classroomId) {
        return enrollmentRepository.findByClassroomId(classroomId);
    }

    @Override
    public long count() {
        return enrollmentRepository.count();
    }

    @Override
    public Map<String, Object> enrich(Enrollment sc) {
        Student student = studentRepository.findById(sc.getStudentId()).orElse(null);
        Classroom classroom = classroomRepository.findById(sc.getClassroomId()).orElse(null);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", sc.getId());
        dto.put("studentId", sc.getStudentId());
        dto.put("classroomId", sc.getClassroomId());
        dto.put("enrolledDate", sc.getEnrolledDate() != null ? sc.getEnrolledDate() : "");
        dto.put("status", sc.getStatus());
        dto.put("studentName", student != null ? student.getFullName() : "Unknown Student");
        dto.put("studentCode", student != null ? student.getStudentCode() : "");
        dto.put("classroomName", classroom != null ? classroom.getName() : "Unknown Classroom");
        dto.put("grade", classroom != null ? classroom.getGrade() : "");
        dto.put("academicYear", classroom != null ? classroom.getAcademicYear() : "");
        return dto;
    }

    private boolean isEnrolledStatus(EnrollmentStatus status) {
        return status == EnrollmentStatus.ENROLLED || status == EnrollmentStatus.ACTIVE;
    }

    private void assertNoSameAcademicYearConflict(Long studentId, Classroom targetClassroom, Long excludeEnrollmentId) {
        boolean conflict = enrollmentRepository.findByStudentId(studentId).stream()
                .filter(e -> isEnrolledStatus(e.getStatus()))
                .filter(e -> excludeEnrollmentId == null || !e.getId().equals(excludeEnrollmentId))
                .anyMatch(e -> classroomRepository.findById(e.getClassroomId())
                        .map(c -> targetClassroom.getAcademicYear().equalsIgnoreCase(c.getAcademicYear()))
                        .orElse(false));
        if (conflict) {
            throw new IllegalArgumentException(
                    "Student already has an active enrollment in academic year " + targetClassroom.getAcademicYear());
        }
    }

    @Transactional
    @Override
    public Enrollment create(Enrollment enrollment) {
        Student student = enrollment.getStudentId() != null
                ? studentRepository.findById(enrollment.getStudentId()).filter(s -> s.getDeletedAt() == null).orElse(null)
                : null;
        if (student == null) {
            throw new IllegalArgumentException("Valid active student is required");
        }
        Classroom classroom = enrollment.getClassroomId() != null
                ? classroomRepository.findById(enrollment.getClassroomId()).orElse(null)
                : null;
        if (classroom == null) {
            throw new IllegalArgumentException("Valid classroom is required");
        }

        List<Enrollment> roomEnrollments = enrollmentRepository.findByClassroomId(classroom.getId()).stream()
                .filter(e -> isEnrolledStatus(e.getStatus()))
                .toList();

        boolean alreadyEnrolled = roomEnrollments.stream()
                .anyMatch(e -> e.getStudentId().equals(enrollment.getStudentId()));
        if (alreadyEnrolled) {
            throw new IllegalArgumentException("Student is already enrolled in this classroom");
        }
        assertNoSameAcademicYearConflict(enrollment.getStudentId(), classroom, null);
        if (roomEnrollments.size() >= classroom.getCapacity()) {
            throw new IllegalArgumentException(
                    "Classroom " + classroom.getName() + " is at full capacity (" + classroom.getCapacity() + ")");
        }

        if (enrollment.getEnrolledDate() == null) {
            enrollment.setEnrolledDate(LocalDate.now());
        }
        if (enrollment.getStatus() == null) {
            enrollment.setStatus(EnrollmentStatus.ENROLLED);
        }
        return enrollmentRepository.save(enrollment);
    }

    @Transactional
    @Override
    public List<Enrollment> createBatch(List<Long> studentIds, Long classroomId, String enrolledDate) {
        Classroom classroom = classroomId != null
                ? classroomRepository.findById(classroomId).orElse(null)
                : null;
        if (classroom == null) {
            throw new IllegalArgumentException("Valid classroom is required");
        }
        if (studentIds == null || studentIds.isEmpty()) {
            throw new IllegalArgumentException("Select at least one student to enroll");
        }

        Set<Long> uniqueIds = new LinkedHashSet<>(studentIds);
        List<Enrollment> roomEnrollments = enrollmentRepository.findByClassroomId(classroomId).stream()
                .filter(e -> isEnrolledStatus(e.getStatus()))
                .toList();

        List<String> alreadyEnrolledNames = new ArrayList<>();
        for (Long sid : uniqueIds) {
            Student student = studentRepository.findById(sid)
                    .filter(s -> s.getDeletedAt() == null)
                    .orElseThrow(() -> new IllegalArgumentException("One or more selected students do not exist"));
            boolean exists = roomEnrollments.stream().anyMatch(e -> e.getStudentId().equals(sid));
            if (exists) {
                alreadyEnrolledNames.add(student.getFullName());
            } else {
                assertNoSameAcademicYearConflict(sid, classroom, null);
            }
        }
        if (!alreadyEnrolledNames.isEmpty()) {
            throw new IllegalArgumentException(
                    String.join(", ", alreadyEnrolledNames) + " already enrolled in " + classroom.getName());
        }

        if (roomEnrollments.size() + uniqueIds.size() > classroom.getCapacity()) {
            int remaining = Math.max(0, classroom.getCapacity() - roomEnrollments.size());
            throw new IllegalArgumentException(classroom.getName() + " only has " + remaining + " seat(s) left");
        }

        LocalDate dateStr = enrolledDate != null && !enrolledDate.isBlank()
                ? LocalDate.parse(enrolledDate.trim())
                : LocalDate.now();

        List<Enrollment> created = new ArrayList<>();
        for (Long sid : uniqueIds) {
            Enrollment record = new Enrollment();
            record.setStudentId(sid);
            record.setClassroomId(classroomId);
            record.setEnrolledDate(dateStr);
            record.setStatus(EnrollmentStatus.ENROLLED);
            created.add(enrollmentRepository.save(record));
        }
        return created;
    }

    @Transactional
    @Override
    public Enrollment move(Long id, Long targetClassroomId) {
        Enrollment record = enrollmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found"));
        Classroom targetClassroom = targetClassroomId != null
                ? classroomRepository.findById(targetClassroomId).orElse(null)
                : null;
        if (targetClassroom == null) {
            throw new IllegalArgumentException("Select a valid target classroom");
        }
        if (record.getClassroomId().equals(targetClassroomId)) {
            throw new IllegalArgumentException("Student is already enrolled in this classroom");
        }

        List<Enrollment> targetEnrollments = enrollmentRepository.findByClassroomId(targetClassroomId).stream()
                .filter(e -> isEnrolledStatus(e.getStatus()))
                .toList();

        boolean alreadyInTarget = targetEnrollments.stream()
                .anyMatch(e -> !e.getId().equals(id) && e.getStudentId().equals(record.getStudentId()));
        if (alreadyInTarget) {
            throw new IllegalArgumentException("Student is already enrolled in " + targetClassroom.getName());
        }
        assertNoSameAcademicYearConflict(record.getStudentId(), targetClassroom, id);
        if (targetEnrollments.size() >= targetClassroom.getCapacity()) {
            throw new IllegalArgumentException(
                    "Classroom " + targetClassroom.getName() + " is at full capacity (" + targetClassroom.getCapacity() + ")");
        }

        record.setClassroomId(targetClassroomId);
        return enrollmentRepository.save(record);
    }

    @Transactional
    @Override
    public void delete(Long id) {
        if (!enrollmentRepository.existsById(id)) {
            throw new ResourceNotFoundException("Enrollment not found");
        }
        enrollmentRepository.deleteById(id);
    }
}
