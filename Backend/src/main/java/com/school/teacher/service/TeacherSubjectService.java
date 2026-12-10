package com.school.teacher.service;

import com.school.teacher.entity.TeacherSubject;

import java.util.List;
import java.util.Optional;

public interface TeacherSubjectService {

    List<TeacherSubject> findAll();

    Optional<TeacherSubject> findById(Long id);

    TeacherSubject save(TeacherSubject teacherSubject);

    void deleteById(Long id);
}
