package com.school.teacher;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class TeacherSubjectService {

    private final TeacherSubjectRepository repository;

    @Autowired
    public TeacherSubjectService(TeacherSubjectRepository repository) {
        this.repository = repository;
    }

    public List<TeacherSubject> findAll() {
        return repository.findAll();
    }

    public Optional<TeacherSubject> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public TeacherSubject save(TeacherSubject teacherSubject) {
        return repository.save(teacherSubject);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
