package com.school.k12.impl;

import com.school.k12.entity.StudyMaterial;
import com.school.k12.repo.StudyMaterialRepository;
import com.school.k12.service.StudyMaterialService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class StudyMaterialServiceImpl implements StudyMaterialService {

    private final StudyMaterialRepository repository;

    @Override
    public List<StudyMaterial> findAll() {
        return repository.findAll();
    }

    @Override
    public Optional<StudyMaterial> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    @Override
    public StudyMaterial save(StudyMaterial studyMaterial) {
        return repository.save(studyMaterial);
    }

    @Transactional
    @Override
    public void deleteById(Long id) {
        repository.deleteById(id);
    }
}
