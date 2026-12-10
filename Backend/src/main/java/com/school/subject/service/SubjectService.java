package com.school.subject.service;

import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

public interface SubjectService {

    List<Subject> findAll();

    Optional<Subject> findById(Long id);

    long count();

    Subject create(Subject subject);

    Subject update(Long id, Subject subjectDetails);

    void delete(Long id);
}
