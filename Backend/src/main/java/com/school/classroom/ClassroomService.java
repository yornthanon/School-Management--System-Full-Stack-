package com.school.classroom;

import com.school.classroomsubject.ClassroomSubjectRepository;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.EnrollmentRepository;
import com.school.k12.K12AcademicService;
import com.school.teacher.Teacher;
import com.school.teacher.TeacherRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class ClassroomService {

    private final ClassroomRepository classroomRepository;
    private final TeacherRepository teacherRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ClassroomSubjectRepository classroomSubjectRepository;

    public ClassroomService(
            ClassroomRepository classroomRepository,
            TeacherRepository teacherRepository,
            EnrollmentRepository enrollmentRepository,
            ClassroomSubjectRepository classroomSubjectRepository
    ) {
        this.classroomRepository = classroomRepository;
        this.teacherRepository = teacherRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classroomSubjectRepository = classroomSubjectRepository;
    }

    public List<Classroom> findAll() {
        return classroomRepository.findAll();
    }

    public Optional<Classroom> findById(Long id) {
        return classroomRepository.findById(id);
    }

    public long count() {
        return classroomRepository.count();
    }

    public Map<String, Object> enrich(Classroom c) {
        long studentCount = enrollmentRepository.findByClassroomId(c.getId()).stream()
                .filter(e -> "ENROLLED".equalsIgnoreCase(e.getStatus()) || "ACTIVE".equalsIgnoreCase(e.getStatus()))
                .count();
        String homeroomTeacherName = c.getHomeroomTeacherId() != null
                ? teacherRepository.findById(c.getHomeroomTeacherId())
                        .filter(t -> t.getDeletedAt() == null)
                        .map(Teacher::getFullName)
                        .orElse("Unassigned")
                : "Unassigned";

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", c.getId());
        dto.put("name", c.getName());
        dto.put("grade", c.getGrade());
        dto.put("educationLevel", c.getEducationLevel() != null && !c.getEducationLevel().isBlank()
                ? c.getEducationLevel()
                : K12AcademicService.inferEducationLevel(c.getGrade()));
        dto.put("stream", c.getStream() != null && !c.getStream().isBlank()
                ? c.getStream()
                : K12AcademicService.inferStreamFromName(c.getName(), c.getGrade()));
        dto.put("attendanceMode", c.getAttendanceMode() != null && !c.getAttendanceMode().isBlank()
                ? c.getAttendanceMode()
                : ("PRIMARY".equalsIgnoreCase(c.getEducationLevel()) ? "DAILY" : "PER_PERIOD"));
        dto.put("academicYear", c.getAcademicYear());
        dto.put("roomNumber", c.getRoomNumber() != null ? c.getRoomNumber() : "");
        dto.put("capacity", c.getCapacity());
        dto.put("homeroomTeacherId", c.getHomeroomTeacherId());
        dto.put("homeroomTeacherName", homeroomTeacherName);
        dto.put("studentCount", studentCount);
        dto.put("imageUrl", c.getImageUrl());
        dto.put("createdAt", c.getCreatedAt() != null ? c.getCreatedAt().toString() : null);
        return dto;
    }

    @Transactional
    public Classroom create(Classroom classroom) {
        if (classroom.getName() == null || classroom.getName().isBlank()) {
            throw new IllegalArgumentException("Classroom name is required");
        }
        String cleanName = classroom.getName().trim();
        String cleanGrade = classroom.getGrade() != null && !classroom.getGrade().isBlank()
                ? classroom.getGrade().trim()
                : "10";
        String level = classroom.getEducationLevel() != null && !classroom.getEducationLevel().isBlank()
                ? classroom.getEducationLevel().trim().toUpperCase()
                : K12AcademicService.inferEducationLevel(cleanGrade);
        String stream = classroom.getStream() != null && !classroom.getStream().isBlank()
                ? classroom.getStream().trim().toUpperCase()
                : K12AcademicService.inferStreamFromName(cleanName, cleanGrade);
        String attMode = classroom.getAttendanceMode() != null && !classroom.getAttendanceMode().isBlank()
                ? classroom.getAttendanceMode().trim().toUpperCase()
                : ("PRIMARY".equals(level) ? "DAILY" : "PER_PERIOD");

        String year = classroom.getAcademicYear() != null && !classroom.getAcademicYear().isBlank()
                ? classroom.getAcademicYear().trim()
                : "2026-2027";
        if (classroomRepository.existsByNameIgnoreCaseAndAcademicYear(cleanName, year)) {
            throw new IllegalArgumentException("Classroom '" + cleanName + "' already exists in academic year " + year);
        }

        classroom.setName(cleanName);
        classroom.setGrade(cleanGrade);
        classroom.setEducationLevel(level);
        classroom.setStream(stream);
        classroom.setAttendanceMode(attMode);
        classroom.setAcademicYear(year);
        classroom.setRoomNumber(classroom.getRoomNumber() != null ? classroom.getRoomNumber().trim() : "Room 101");
        if (classroom.getCapacity() == null || classroom.getCapacity() <= 0) {
            classroom.setCapacity(30);
        }
        if (classroom.getImageUrl() != null && !classroom.getImageUrl().isBlank()) {
            classroom.setImageUrl(classroom.getImageUrl().trim());
        }
        return classroomRepository.save(classroom);
    }

    @Transactional
    public Classroom update(Long id, Classroom details) {
        Classroom classroom = classroomRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Classroom not found: " + id));

        String updatedName = details.getName() != null && !details.getName().isBlank()
                ? details.getName().trim()
                : classroom.getName();
        String updatedYear = details.getAcademicYear() != null && !details.getAcademicYear().isBlank()
                ? details.getAcademicYear().trim()
                : classroom.getAcademicYear();

        classroomRepository.findByNameIgnoreCaseAndAcademicYear(updatedName, updatedYear)
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new IllegalArgumentException("Classroom '" + updatedName + "' already exists in academic year " + updatedYear);
                });

        if (details.getName() != null && !details.getName().isBlank()) {
            classroom.setName(updatedName);
        }
        if (details.getGrade() != null && !details.getGrade().isBlank()) {
            classroom.setGrade(details.getGrade().trim());
        }
        if (details.getEducationLevel() != null && !details.getEducationLevel().isBlank()) {
            classroom.setEducationLevel(details.getEducationLevel().trim().toUpperCase());
        }
        if (details.getStream() != null && !details.getStream().isBlank()) {
            classroom.setStream(details.getStream().trim().toUpperCase());
        }
        if (details.getAttendanceMode() != null && !details.getAttendanceMode().isBlank()) {
            classroom.setAttendanceMode(details.getAttendanceMode().trim().toUpperCase());
        }
        if (details.getAcademicYear() != null && !details.getAcademicYear().isBlank()) {
            classroom.setAcademicYear(updatedYear);
        }
        if (details.getRoomNumber() != null) {
            classroom.setRoomNumber(details.getRoomNumber().trim());
        }
        if (details.getCapacity() != null && details.getCapacity() > 0) {
            classroom.setCapacity(details.getCapacity());
        }
        classroom.setHomeroomTeacherId(details.getHomeroomTeacherId());
        if (details.getImageUrl() != null) {
            classroom.setImageUrl(details.getImageUrl().trim());
        }
        return classroomRepository.save(classroom);
    }

    @Transactional
    public void delete(Long id) {
        if (!classroomRepository.existsById(id)) {
            throw new ResourceNotFoundException("Classroom not found: " + id);
        }
        enrollmentRepository.deleteByClassroomId(id);
        classroomSubjectRepository.deleteByClassroomId(id);
        classroomRepository.deleteById(id);
    }
}
