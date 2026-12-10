package com.school.classroom.service;

import com.school.classroom.entity.Classroom;

import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface ClassroomService {

    List<Classroom> findAll();

    Optional<Classroom> findById(Long id);

    long count();

    Map<String, Object> enrich(Classroom c);

    Classroom create(Classroom classroom);

    Classroom update(Long id, Classroom details);

    void delete(Long id);
}
