package com.school.k12;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class GradeLevelService {

    private final GradeLevelRepository repository;

    @Autowired
    public GradeLevelService(GradeLevelRepository repository) {
        this.repository = repository;
    }

    public List<GradeLevel> findAll() {
        return repository.findAll();
    }

    public Optional<GradeLevel> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public GradeLevel save(GradeLevel gradeLevel) {
        return repository.save(gradeLevel);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
