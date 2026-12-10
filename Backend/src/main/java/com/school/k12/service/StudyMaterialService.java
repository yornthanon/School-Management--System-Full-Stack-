package com.school.k12.service;

import com.school.k12.entity.StudyMaterial;

import java.util.List;
import java.util.Optional;

public interface StudyMaterialService {

    List<StudyMaterial> findAll();

    Optional<StudyMaterial> findById(Long id);

    StudyMaterial save(StudyMaterial studyMaterial);

    void deleteById(Long id);
}
