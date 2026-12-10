package com.school.student.impl;

import com.school.student.entity.StudentPreviousSchool;
import com.school.student.repo.StudentPreviousSchoolRepository;
import com.school.student.service.StudentPreviousSchoolService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class StudentPreviousSchoolServiceImpl implements StudentPreviousSchoolService {

    private final StudentPreviousSchoolRepository repository;

    @Override
    public List<StudentPreviousSchool> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<StudentPreviousSchool> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public StudentPreviousSchool save(StudentPreviousSchool studentPreviousSchool) {
        return repository.save(studentPreviousSchool);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
