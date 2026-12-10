package com.school.grade;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class ScoreService {

    private final ScoreRepository repository;

    @Autowired
    public ScoreService(ScoreRepository repository) {
        this.repository = repository;
    }

    public List<Score> findAll() {
        return repository.findAll();
    }

    public Optional<Score> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public Score save(Score score) {
        return repository.save(score);
    }

    @Transactional
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
