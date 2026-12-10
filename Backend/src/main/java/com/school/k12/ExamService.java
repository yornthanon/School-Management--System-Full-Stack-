package com.school.k12;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class ExamService {

    private final ExamRepository repository;

    @Autowired
    public ExamService(ExamRepository repository) {
        this.repository = repository;
    }

    public List<Exam> findAll() {
        return repository.findAll();
    }

    public Optional<Exam> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public Exam save(Exam exam) {
        return repository.save(exam);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
