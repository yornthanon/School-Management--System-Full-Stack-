package com.school.k12.service;

import com.school.k12.entity.Timetable;

import java.util.List;
import java.util.Optional;

public interface TimetableService {

    List<Timetable> findAll();

    Optional<Timetable> findById(Long id);

    List<Timetable> findByClassroomId(Long classroomId);

    List<Timetable> findByTeacherId(Long teacherId);

    List<Timetable> findBySubjectId(Long subjectId);

    Timetable save(Timetable timetable);

    void deleteById(Long id);
}
