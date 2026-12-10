package com.school.k12;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class CourseScheduleService {

    private final CourseScheduleRepository repository;

    @Autowired
    public CourseScheduleService(CourseScheduleRepository repository) {
        this.repository = repository;
    }

    public List<CourseSchedule> findAll() {
        return repository.findAll();
    }

    public Optional<CourseSchedule> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public CourseSchedule save(CourseSchedule courseSchedule) {
        return repository.save(courseSchedule);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
