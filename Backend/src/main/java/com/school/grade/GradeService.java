package com.school.grade;

import com.school.enrollment.Enrollment;
import com.school.enrollment.EnrollmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class GradeService {

    private final GradeRepository gradeRepository;
    private final EnrollmentRepository enrollmentRepository;

    public GradeService(GradeRepository gradeRepository, EnrollmentRepository enrollmentRepository) {
        this.gradeRepository = gradeRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    public List<Grade> findStudentGrades(Long studentId) {
        List<Long> enrolledClassroomIds = enrollmentRepository.findByStudentId(studentId).stream()
                .map(Enrollment::getClassroomId)
                .distinct()
                .toList();
        if (enrolledClassroomIds.isEmpty()) {
            return List.of();
        }
        return gradeRepository.findByStudentIdAndClassroomIdInOrderByGradedDateDesc(
                studentId, enrolledClassroomIds);
    }
}
