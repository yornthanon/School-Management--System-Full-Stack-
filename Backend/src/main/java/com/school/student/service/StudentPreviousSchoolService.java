package com.school.student.service;

import com.school.student.entity.StudentPreviousSchool;

import java.util.List;
import java.util.Optional;

public interface StudentPreviousSchoolService {

    List<StudentPreviousSchool> findAll();

    Optional<StudentPreviousSchool> findById(Long id);

    StudentPreviousSchool save(StudentPreviousSchool studentPreviousSchool);

    void deleteById(Long id);
}
