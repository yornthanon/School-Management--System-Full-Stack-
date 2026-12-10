package com.school.k12.impl;

import com.school.k12.entity.GradeLevel;
import com.school.k12.repo.GradeLevelRepository;
import com.school.k12.service.GradeLevelService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class GradeLevelServiceImpl implements GradeLevelService {

    private final GradeLevelRepository repository;

    @Override
    public List<GradeLevel> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<GradeLevel> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public GradeLevel save(GradeLevel gradeLevel) {
        return repository.save(gradeLevel);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
