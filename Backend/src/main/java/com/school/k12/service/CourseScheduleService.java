package com.school.k12.service;

import com.school.k12.entity.CourseSchedule;

import java.util.List;
import java.util.Optional;

public interface CourseScheduleService {

    List<CourseSchedule> findAll();

    Optional<CourseSchedule> findById(Long id);

    CourseSchedule save(CourseSchedule courseSchedule);

    void deleteById(Long id);
}
