package com.school.classroom.impl;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroom.service.ClassroomService;
import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.CurrentUser;
import com.school.common.enums.AttendanceMode;
import com.school.common.enums.EducationLevel;
import com.school.common.enums.EnrollmentStatus;
import com.school.common.enums.Stream;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.k12.service.K12AcademicService;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class ClassroomServiceImpl implements ClassroomService {

    private final ClassroomRepository classroomRepository;
    private final TeacherRepository teacherRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ClassroomSubjectRepository classroomSubjectRepository;

    public ClassroomServiceImpl(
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

    @Override
    public List<Classroom> findAll() {
        return classroomRepository.findAll();
    }

    @Override
    public Optional<Classroom> findById(Long id) {
        return classroomRepository.findById(id);
    }

    @Override
    public long count() {
        return classroomRepository.count();
    }

    @Override
    public Map<String, Object> enrich(Classroom c) {
        long studentCount = enrollmentRepository.findByClassroomId(c.getId()).stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.ENROLLED || e.getStatus() == EnrollmentStatus.ACTIVE)
                .count();
        String homeroomTeacherName = c.getHomeroomTeacherId() != null
                ? teacherRepository.findById(c.getHomeroomTeacherId())
                        .filter(t -> t.getDeletedAt() == null)
                        .map(Teacher::getFullName)
                        .orElse("Unassigned")
                : "Unassigned";

        EducationLevel level = c.getEducationLevel() != null ? c.getEducationLevel()
                : EducationLevel.fromString(K12AcademicService.inferEducationLevel(c.getGrade()));
        Stream stream = c.getStream() != null ? c.getStream()
                : Stream.fromString(K12AcademicService.inferStreamFromName(c.getName(), c.getGrade()));
        AttendanceMode attMode = c.getAttendanceMode() != null ? c.getAttendanceMode()
                : (level == EducationLevel.PRIMARY ? AttendanceMode.DAILY : AttendanceMode.PER_PERIOD);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", c.getId());
        dto.put("name", c.getName());
        dto.put("grade", c.getGrade());
        dto.put("educationLevel", level);
        dto.put("stream", stream);
        dto.put("attendanceMode", attMode);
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
    @Override
    public Classroom create(Classroom classroom) {
        if (classroom.getName() == null || classroom.getName().isBlank()) {
            throw new IllegalArgumentException("Classroom name is required");
        }
        String cleanName = classroom.getName().trim();
        String cleanGrade = classroom.getGrade() != null && !classroom.getGrade().isBlank()
                ? classroom.getGrade().trim()
                : "10";
        EducationLevel level = classroom.getEducationLevel() != null
                ? classroom.getEducationLevel()
                : EducationLevel.fromString(K12AcademicService.inferEducationLevel(cleanGrade));
        Stream stream = classroom.getStream() != null
                ? classroom.getStream()
                : Stream.fromString(K12AcademicService.inferStreamFromName(cleanName, cleanGrade));
        AttendanceMode attMode = classroom.getAttendanceMode() != null
                ? classroom.getAttendanceMode()
                : (level == EducationLevel.PRIMARY ? AttendanceMode.DAILY : AttendanceMode.PER_PERIOD);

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
    @Override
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
        if (details.getEducationLevel() != null) {
            classroom.setEducationLevel(details.getEducationLevel());
        }
        if (details.getStream() != null) {
            classroom.setStream(details.getStream());
        }
        if (details.getAttendanceMode() != null) {
            classroom.setAttendanceMode(details.getAttendanceMode());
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
    @Override
    public void delete(Long id) {
        if (!classroomRepository.existsById(id)) {
            throw new ResourceNotFoundException("Classroom not found: " + id);
        }
        enrollmentRepository.deleteByClassroomId(id);
        classroomSubjectRepository.deleteByClassroomId(id);
        classroomRepository.deleteById(id);
    }
}
