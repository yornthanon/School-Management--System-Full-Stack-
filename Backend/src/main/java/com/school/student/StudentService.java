package com.school.student;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class StudentService {

    private final StudentRepository studentRepository;

    public StudentService(StudentRepository studentRepository) {
        this.studentRepository = studentRepository;
    }

    public List<Student> findAll() {
        return studentRepository.findAll();
    }

    public Optional<Student> findById(Long id) {
        return studentRepository.findById(id);
    }

    public Long findIdByUserId(Long userId) {
        return studentRepository.findByUserId(userId)
                .map(Student::getId)
                .orElseThrow(() -> new IllegalArgumentException("Student not found for userId: " + userId));
    }

    public Student findByUserId(Long userId) {
        return studentRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Student not found for userId: " + userId));
    }

    public long count() {
        return studentRepository.count();
    }

    @Transactional
    public Student create(Student student) {
        if (student.getStudentCode() == null || student.getStudentCode().isBlank()) {
            student.setStudentCode("S" + (120 + studentRepository.count() + 1));
        }
        return studentRepository.save(student);
    }

    @Transactional
    public Student update(Long id, Student details) {
        Student student = studentRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Student not found: " + id));
        student.setFullName(details.getFullName());
        student.setEmail(details.getEmail());
        student.setGradeLevel(details.getGradeLevel());
        student.setGuardianName(details.getGuardianName());
        student.setGuardianPhone(details.getGuardianPhone());
        student.setDateOfBirth(details.getDateOfBirth());
        if (details.getStatus() != null) {
            student.setStatus(details.getStatus());
        }
        return studentRepository.save(student);
    }

    @Transactional
    public void delete(Long id) {
        studentRepository.deleteById(id);
    }
}
