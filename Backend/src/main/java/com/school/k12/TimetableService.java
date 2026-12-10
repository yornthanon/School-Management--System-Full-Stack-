package com.school.k12;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class TimetableService {

    private final TimetableRepository repository;

    @Autowired
    public TimetableService(TimetableRepository repository) {
        this.repository = repository;
    }

    public List<Timetable> findAll() {
        return repository.findAll();
    }

    public Optional<Timetable> findById(Long id) {
        return repository.findById(id);
    }

    public List<Timetable> findByClassroomId(Long classroomId) {
        return repository.findAll().stream()
                .filter(t -> classroomId.equals(t.getClassroomId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
    }

    public List<Timetable> findByTeacherId(Long teacherId) {
        return repository.findAll().stream()
                .filter(t -> teacherId.equals(t.getTeacherId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
    }

    public List<Timetable> findBySubjectId(Long subjectId) {
        return repository.findAll().stream()
                .filter(t -> subjectId.equals(t.getSubjectId()) && Boolean.TRUE.equals(t.getIsActive()))
                .toList();
    }

    @Transactional
    public Timetable save(Timetable timetable) {
        return repository.save(timetable);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
