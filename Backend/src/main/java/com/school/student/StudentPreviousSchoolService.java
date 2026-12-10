package com.school.student;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class StudentPreviousSchoolService {

    private final StudentPreviousSchoolRepository repository;

    @Autowired
    public StudentPreviousSchoolService(StudentPreviousSchoolRepository repository) {
        this.repository = repository;
    }

    public List<StudentPreviousSchool> findAll() {
        return repository.findAll();
    }

    public Optional<StudentPreviousSchool> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public StudentPreviousSchool save(StudentPreviousSchool studentPreviousSchool) {
        return repository.save(studentPreviousSchool);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
