package com.school.student.service;

import com.school.student.entity.StudentHistory;

import java.util.List;
import java.util.Optional;

public interface StudentHistoryService {

    List<StudentHistory> findAll();

    Optional<StudentHistory> findById(Long id);

    StudentHistory save(StudentHistory studentHistory);

    void deleteById(Long id);
}
