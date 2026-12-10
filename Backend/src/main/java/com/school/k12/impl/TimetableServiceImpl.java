package com.school.k12.impl;

import com.school.k12.entity.Timetable;
import com.school.k12.repo.TimetableRepository;
import com.school.k12.service.TimetableService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class TimetableServiceImpl implements TimetableService {

    private final TimetableRepository repository;

    @Override
    public List<Timetable> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<Timetable> findById(Long id) {
        return repository.findById(id);
    }

    @Override
    public List<Timetable> findByClassroomId(Long classroomId) {
        return repository.findAll().stream()
                .filter(t -> classroomId.equals(t.getClassroomId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
    }

    @Override
    public List<Timetable> findByTeacherId(Long teacherId) {
        return repository.findAll().stream()
                .filter(t -> teacherId.equals(t.getTeacherId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
    }

    @Override
    public List<Timetable> findBySubjectId(Long subjectId) {
        return repository.findAll().stream()
                .filter(t -> subjectId.equals(t.getSubjectId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
    }

    @Transactional
    @Override
    public Timetable save(Timetable timetable) {
        return repository.save(timetable);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
