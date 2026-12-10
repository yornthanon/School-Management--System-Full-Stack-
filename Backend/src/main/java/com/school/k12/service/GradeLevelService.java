package com.school.k12.service;

import com.school.k12.entity.Term;

import java.util.List;
import java.util.Optional;

public interface GradeLevelService {

    List<com.school.k12.entity.GradeLevel> findAll();

    Optional<com.school.k12.entity.GradeLevel> findById(Long id);

    com.school.k12.entity.GradeLevel save(com.school.k12.entity.GradeLevel gradeLevel);

    void deleteById(Long id);
}
