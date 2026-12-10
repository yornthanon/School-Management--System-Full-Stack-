package com.school.grade.repo;

import com.school.grade.entity.Grade;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface GradeRepository extends JpaRepository<Grade, Long> {
    List<Grade> findByStudentIdAndClassroomIdInOrderByGradedDateDesc(Long studentId, List<Long> classroomIds);
    List<Grade> findByStudentId(Long studentId);
    List<Grade> findByClassroomId(Long classroomId);
    List<Grade> findBySubjectId(Long subjectId);
    List<Grade> findByClassroomIdAndSubjectId(Long classroomId, Long subjectId);
    Optional<Grade> findFirstByStudentIdAndClassroomIdAndSubjectIdAndAssessmentNameIgnoreCase(
            Long studentId, Long classroomId, Long subjectId, String assessmentName);
    Optional<Grade> findFirstByStudentIdAndClassroomIdAndSubjectIdAndAssessmentNameIgnoreCaseAndTermIgnoreCase(
            Long studentId, Long classroomId, Long subjectId, String assessmentName, String term);
    void deleteByStudentId(Long studentId);
}
