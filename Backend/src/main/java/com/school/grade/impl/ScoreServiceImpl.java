package com.school.grade.impl;

import com.school.grade.entity.Score;
import com.school.grade.repo.ScoreRepository;
import com.school.grade.service.ScoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class ScoreServiceImpl implements ScoreService {

    private final ScoreRepository repository;

    @Override
    public List<Score> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<Score> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public Score save(Score score) {
        return repository.save(score);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
