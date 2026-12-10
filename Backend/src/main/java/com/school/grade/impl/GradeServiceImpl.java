package com.school.grade.service;

import com.school.grade.entity.Grade;
import com.school.grade.repo.GradeRepository;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class GradeServiceImpl implements GradeService {

    private final GradeRepository gradeRepository;
    private final StudentRepository studentRepository;
    private final SubjectRepository subjectRepository;
    private final K12AcademicService k12AcademicService;

    public static String computeLetterGrade(double score, double maxScore) {
        double pct = maxScore > 0 ? (score / maxScore) * 100.0 : 0.0;
        if (pct >= 90.0) return "A";
        if (pct >= 80.0) return "B";
        if (pct >= 70.0) return "C";
        if (pct >= 60.0) return "D";
        if (pct >= 50.0) return "E";
        return "F";
    }

    @Override
    public Map<String, Object> enrich(Grade g) {
        Student student = studentRepository.findById(g.getStudentId()).orElse(null);
        Subject subject = subjectRepository.findById(g.getSubjectId()).orElse(null);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", g.getId());
        dto.put("studentId", g.getStudentId());
        dto.put("classroomId", g.getClassroomId());
        dto.put("subjectId", g.getSubjectId());
        dto.put("teacherId", g.getTeacherId());
        dto.put("periodId", g.getPeriodId());
        dto.put("term", g.getTerm());
        dto.put("assessmentName", g.getAssessmentName());
        dto.put("score", g.getScore());
        dto.put("maxScore", g.getMaxScore());
        dto.put("letterGrade", g.getLetterGrade());
        dto.put("competencyRating", g.getCompetencyRating());
        dto.put("conductRating", g.getConductRating());
        dto.put("remarks", g.getRemarks() != null ? g.getRemarks() : "");
        dto.put("gradedDate", g.getGradedDate() != null ? g.getGradedDate() : "");
        dto.put("studentName", student != null ? student.getFullName() : "Unknown Student");
        dto.put("studentCode", student != null ? student.getStudentCode() : "");
        dto.put("subjectName", subject != null ? subject.getName() : "Unknown Subject");
        dto.put("subjectCode", subject != null ? subject.getCode() : "");
        dto.put("weight", subject != null && subject.getWeight() != null ? subject.getWeight() : 1.0);
        return dto;
    }

    @Override
    public List<Grade> findAll() {
        return gradeRepository.findAll();
    }

    @Override
    public Optional<Grade> findById(Long id) {
        return gradeRepository.findById(id);
    }

    @Override
    public List<Grade> findByStudentId(Long studentId) {
        return gradeRepository.findByStudentId(studentId);
    }

    @Override
    public List<Grade> findStudentGrades(Long studentId) {
        return gradeRepository.findByStudentId(studentId);
    }

    @Override
    public List<Map<String, Object>> findStudentGradesEnriched(Long studentId) {
        return findStudentGrades(studentId).stream()
                .map(this::enrich)
                .toList();
    }

    @Transactional
    @Override
    public Grade create(GradePayload payload, Long teacherIdOverride) {
        if (payload.getStudentId() == null || !studentRepository.existsById(payload.getStudentId())) {
            throw new IllegalArgumentException("Valid student is required");
        }
        if (payload.getClassroomId() == null) {
            throw new IllegalArgumentException("Valid classroom is required");
        }
        Subject subject = payload.getSubjectId() != null
                ? subjectRepository.findById(payload.getSubjectId()).orElse(null)
                : null;
        if (subject == null) {
            throw new IllegalArgumentException("Valid subject is required");
        }
        if (payload.getAssessmentName() == null || payload.getAssessmentName().isBlank()) {
            throw new IllegalArgumentException("Assessment name is required");
        }

        double subjectDefaultMax = subject.getMaxScore() != null && subject.getMaxScore() > 0
                ? subject.getMaxScore()
                : 100.0;
        double maxScore = payload.getMaxScore() != null && payload.getMaxScore() > 0
                ? payload.getMaxScore()
                : subjectDefaultMax;
        if (payload.getScore() == null || Double.isNaN(payload.getScore())
                || payload.getScore() < 0 || payload.getScore() > maxScore) {
            throw new IllegalArgumentException("Score must be between 0 and " + maxScore);
        }

        Grade grade = new Grade();
        grade.setStudentId(payload.getStudentId());
        grade.setClassroomId(payload.getClassroomId());
        grade.setSubjectId(payload.getSubjectId());
        grade.setTeacherId(teacherIdOverride != null ? teacherIdOverride : payload.getTeacherId());
        grade.setPeriodId(payload.getPeriodId());
        grade.setTerm(payload.getTerm() != null && !payload.getTerm().isBlank()
                ? payload.getTerm().trim()
                : "Semester 1");
        grade.setAssessmentName(payload.getAssessmentName().trim());
        grade.setScore(payload.getScore());
        grade.setMaxScore(maxScore);
        grade.setLetterGrade(k12AcademicService.computeLetterFromRules(payload.getScore(), maxScore));
        grade.setCompetencyRating(payload.getCompetencyRating());
        grade.setConductRating(payload.getConductRating());
        grade.setRemarks(payload.getRemarks() != null ? payload.getRemarks().trim() : "");
        grade.setGradedDate(payload.getGradedDate() != null && !payload.getGradedDate().isBlank()
                ? payload.getGradedDate().trim()
                : LocalDate.now().toString());
        return gradeRepository.save(grade);
    }

    @Transactional
    @Override
    public Grade update(Long id, GradePayload details) {
        Grade grade = gradeRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Grade record not found"));

        double nextMax = details.getMaxScore() != null && details.getMaxScore() > 0
                ? details.getMaxScore()
                : grade.getMaxScore();
        if (details.getScore() != null) {
            if (Double.isNaN(details.getScore()) || details.getScore() < 0 || details.getScore() > nextMax) {
                throw new IllegalArgumentException("Score must be between 0 and " + nextMax);
            }
            grade.setScore(details.getScore());
        }
        if (details.getTerm() != null && !details.getTerm().isBlank()) {
            grade.setTerm(details.getTerm().trim());
        }
        if (details.getPeriodId() != null) {
            grade.setPeriodId(details.getPeriodId());
        }
        if (details.getAssessmentName() != null && !details.getAssessmentName().isBlank()) {
            grade.setAssessmentName(details.getAssessmentName().trim());
        }
        grade.setMaxScore(nextMax);
        grade.setLetterGrade(k12AcademicService.computeLetterFromRules(grade.getScore(), grade.getMaxScore()));
        if (details.getCompetencyRating() != null) {
            grade.setCompetencyRating(details.getCompetencyRating());
        }
        if (details.getConductRating() != null) {
            grade.setConductRating(details.getConductRating());
        }
        if (details.getRemarks() != null) {
            grade.setRemarks(details.getRemarks().trim());
        }
        if (details.getGradedDate() != null && !details.getGradedDate().isBlank()) {
            grade.setGradedDate(details.getGradedDate().trim());
        }
        return gradeRepository.save(grade);
    }

    @Transactional
    @Override
    public void delete(Long id) {
        if (!gradeRepository.existsById(id)) {
            throw new IllegalArgumentException("Grade record not found");
        }
        gradeRepository.deleteById(id);
    }
}
