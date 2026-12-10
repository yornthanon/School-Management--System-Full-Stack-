package com.school.k12.impl;

import com.school.k12.entity.CourseSchedule;
import com.school.k12.repo.CourseScheduleRepository;
import com.school.k12.service.CourseScheduleService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class CourseScheduleServiceImpl implements CourseScheduleService {

    private final CourseScheduleRepository repository;

    @Override
    public List<CourseSchedule> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<CourseSchedule> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public CourseSchedule save(CourseSchedule courseSchedule) {
        return repository.save(courseSchedule);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
