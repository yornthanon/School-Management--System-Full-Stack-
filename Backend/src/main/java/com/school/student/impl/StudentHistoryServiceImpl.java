package com.school.student.impl;

import com.school.student.entity.StudentHistory;
import com.school.student.repo.StudentHistoryRepository;
import com.school.student.service.StudentHistoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class StudentHistoryServiceImpl implements StudentHistoryService {

    private final StudentHistoryRepository repository;

    @Override
    public List<StudentHistory> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<StudentHistory> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public StudentHistory save(StudentHistory studentHistory) {
        return repository.save(studentHistory);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
