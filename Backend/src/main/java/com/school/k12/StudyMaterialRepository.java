package com.school.k12;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StudyMaterialRepository extends JpaRepository<StudyMaterial, Long> {
    List<StudyMaterial> findByClassroomIdInOrderByPublishedDateDesc(List<Long> classroomIds);
    List<StudyMaterial> findAllByOrderByPublishedDateDesc();
}
