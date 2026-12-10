package com.school.grade.service;

import com.school.grade.entity.Score;

import java.util.List;
import java.util.Optional;

public interface ScoreService {

    List<Score> findAll();

    Optional<Score> findById(Long id);

    Score save(Score score);

    void deleteById(Long id);
}
