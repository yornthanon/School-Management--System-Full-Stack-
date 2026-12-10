package com.school.k12.service;

import com.school.k12.entity.Exam;

import java.util.List;
import java.util.Optional;

public interface ExamService {

    List<Exam> findAll();

    Optional<Exam> findById(Long id);

    Exam save(Exam exam);

    void deleteById(Long id);
}
