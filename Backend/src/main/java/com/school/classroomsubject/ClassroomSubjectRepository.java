package com.school.classroomsubject;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClassroomSubjectRepository extends JpaRepository<ClassroomSubject, Long> {
    List<ClassroomSubject> findByClassroomId(Long classroomId);
    List<ClassroomSubject> findByTeacherId(Long teacherId);
    List<ClassroomSubject> findBySubjectId(Long subjectId);
    boolean existsBySubjectId(Long subjectId);
    boolean existsByClassroomIdAndSubjectId(Long classroomId, Long subjectId);
    boolean existsByClassroomIdAndTeacherId(Long classroomId, Long teacherId);
    boolean existsByClassroomIdAndSubjectIdAndTeacherId(Long classroomId, Long subjectId, Long teacherId);
    void deleteByClassroomId(Long classroomId);
}
