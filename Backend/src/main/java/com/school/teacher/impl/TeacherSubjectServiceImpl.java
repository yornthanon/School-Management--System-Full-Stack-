package com.school.teacher.impl;

import com.school.teacher.entity.TeacherSubject;
import com.school.teacher.repo.TeacherSubjectRepository;
import com.school.teacher.service.TeacherSubjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class TeacherSubjectServiceImpl implements TeacherSubjectService {

    private final TeacherSubjectRepository repository;

    @Override
    public List<TeacherSubject> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<TeacherSubject> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public TeacherSubject save(TeacherSubject teacherSubject) {
        return repository.save(teacherSubject);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
