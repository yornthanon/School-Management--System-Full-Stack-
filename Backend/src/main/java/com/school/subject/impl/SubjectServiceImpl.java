package com.school.subject.service;

import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.enums.EducationLevel;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
public class SubjectServiceImpl implements SubjectService {

    private final SubjectRepository subjectRepository;
    private final ClassroomSubjectRepository classroomSubjectRepository;

    public SubjectServiceImpl(
            SubjectRepository subjectRepository,
            ClassroomSubjectRepository classroomSubjectRepository
    ) {
        this.subjectRepository = subjectRepository;
        this.classroomSubjectRepository = classroomSubjectRepository;
    }

    @Override
    public List<Subject> findAll() {
        return subjectRepository.findAll();
    }

    @Override
    public Optional<Subject> findById(Long id) {
        return subjectRepository.findById(id);
    }

    @Override
    public long count() {
        return subjectRepository.count();
    }

    @Transactional
    @Override
    public Subject create(Subject subject) {
        if (subject.getCode() == null || subject.getCode().isBlank()) {
            throw new IllegalArgumentException("Subject code is required");
        }
        if (subject.getName() == null || subject.getName().isBlank()) {
            throw new IllegalArgumentException("Subject name is required");
        }
        String cleanCode = subject.getCode().trim().toUpperCase();
        if (subjectRepository.existsByCodeIgnoreCase(cleanCode)) {
            throw new IllegalArgumentException("Subject code already exists");
        }
        String cleanName = subject.getName().trim();
        if (subjectRepository.existsByNameIgnoreCase(cleanName)) {
            throw new IllegalArgumentException("Subject name already exists");
        }

        subject.setCode(cleanCode);
        subject.setName(cleanName);
        subject.setDepartment(subject.getDepartment() != null && !subject.getDepartment().isBlank()
                ? subject.getDepartment().trim()
                : "General");
        subject.setEducationLevel(subject.getEducationLevel() != null
                ? subject.getEducationLevel()
                : EducationLevel.ALL);
        subject.setGradeRange(subject.getGradeRange() != null && !subject.getGradeRange().isBlank()
                ? subject.getGradeRange().trim()
                : "1-12");
        if (subject.getCredits() == null || subject.getCredits() <= 0) {
            subject.setCredits(3);
        }
        if (subject.getMaxScore() == null || subject.getMaxScore() <= 0) {
            subject.setMaxScore(100.0);
        }
        if (subject.getPassingThreshold() == null || subject.getPassingThreshold() < 0) {
            subject.setPassingThreshold(50.0);
        }
        if (subject.getWeight() == null || subject.getWeight() <= 0) {
            subject.setWeight(1.0);
        }
        if (subject.getDescription() == null) {
            subject.setDescription("");
        }
        return subjectRepository.save(subject);
    }

    @Transactional
    @Override
    public Subject update(Long id, Subject subjectDetails) {
        Subject subject = subjectRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found: " + id));
        if (subjectDetails.getCode() != null && !subjectDetails.getCode().isBlank()) {
            String cleanCode = subjectDetails.getCode().trim().toUpperCase();
            subjectRepository.findByCodeIgnoreCase(cleanCode)
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new IllegalArgumentException("Subject code already exists");
                    });
            subject.setCode(cleanCode);
        }
        if (subjectDetails.getName() != null && !subjectDetails.getName().isBlank()) {
            String cleanName = subjectDetails.getName().trim();
            subjectRepository.findByNameIgnoreCase(cleanName)
                    .filter(other -> !other.getId().equals(id))
                    .ifPresent(other -> {
                        throw new IllegalArgumentException("Subject name already exists");
                    });
            subject.setName(cleanName);
        }
        if (subjectDetails.getDepartment() != null && !subjectDetails.getDepartment().isBlank()) {
            subject.setDepartment(subjectDetails.getDepartment().trim());
        }
        if (subjectDetails.getEducationLevel() != null) {
            subject.setEducationLevel(subjectDetails.getEducationLevel());
        }
        if (subjectDetails.getGradeRange() != null && !subjectDetails.getGradeRange().isBlank()) {
            subject.setGradeRange(subjectDetails.getGradeRange().trim());
        }
        if (subjectDetails.getCredits() != null && subjectDetails.getCredits() > 0) {
            subject.setCredits(subjectDetails.getCredits());
        }
        if (subjectDetails.getMaxScore() != null && subjectDetails.getMaxScore() > 0) {
            subject.setMaxScore(subjectDetails.getMaxScore());
        }
        if (subjectDetails.getPassingThreshold() != null && subjectDetails.getPassingThreshold() >= 0) {
            subject.setPassingThreshold(subjectDetails.getPassingThreshold());
        }
        if (subjectDetails.getWeight() != null && subjectDetails.getWeight() > 0) {
            subject.setWeight(subjectDetails.getWeight());
        }
        if (subjectDetails.getDescription() != null) {
            subject.setDescription(subjectDetails.getDescription().trim());
        }
        return subjectRepository.save(subject);
    }

    @Transactional
    @Override
    public void delete(Long id) {
        if (!subjectRepository.existsById(id)) {
            throw new ResourceNotFoundException("Subject not found: " + id);
        }
        if (classroomSubjectRepository.existsBySubjectId(id)) {
            throw new IllegalStateException("Cannot delete subject because it is currently assigned to one or more classrooms");
        }
        subjectRepository.deleteById(id);
    }
}
