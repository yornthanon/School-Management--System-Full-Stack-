package com.school.student;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class StudentHistoryService {

    private final StudentHistoryRepository repository;

    @Autowired
    public StudentHistoryService(StudentHistoryRepository repository) {
        this.repository = repository;
    }

    public List<StudentHistory> findAll() {
        return repository.findAll();
    }

    public Optional<StudentHistory> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public StudentHistory save(StudentHistory studentHistory) {
        return repository.save(studentHistory);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
