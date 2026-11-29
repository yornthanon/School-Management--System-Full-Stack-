package com.school.teacher;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class TeacherService {

    private final TeacherRepository teacherRepository;

    public TeacherService(TeacherRepository teacherRepository) {
        this.teacherRepository = teacherRepository;
    }

    public List<Teacher> findAll() {
        return teacherRepository.findAll();
    }

    public Optional<Teacher> findById(Long id) {
        return teacherRepository.findById(id);
    }

    public long count() {
        return teacherRepository.count();
    }

    @Transactional
    public Teacher create(Teacher teacher) {
        if (teacher.getTeacherCode() == null || teacher.getTeacherCode().isBlank()) {
            teacher.setTeacherCode("T-" + (100 + teacherRepository.count() + 1));
        }
        return teacherRepository.save(teacher);
    }

    @Transactional
    public Teacher update(Long id, Teacher details) {
        Teacher teacher = teacherRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Teacher not found: " + id));
        teacher.setFullName(details.getFullName());
        teacher.setEmail(details.getEmail());
        teacher.setSubject(details.getSubject());
        teacher.setDepartment(details.getDepartment());
        teacher.setPhone(details.getPhone());
        teacher.setHireDate(details.getHireDate());
        if (details.getStatus() != null) {
            teacher.setStatus(details.getStatus());
        }
        return teacherRepository.save(teacher);
    }

    @Transactional
    public void delete(Long id) {
        teacherRepository.deleteById(id);
    }
}
