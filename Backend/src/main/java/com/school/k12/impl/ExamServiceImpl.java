package com.school.k12.impl;

import com.school.k12.entity.Exam;
import com.school.k12.repo.ExamRepository;
import com.school.k12.service.ExamService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ExamServiceImpl implements ExamService {

    private final ExamRepository repository;

    @Override
    public List<Exam> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<Exam> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public Exam save(Exam exam) {
        return repository.save(exam);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
