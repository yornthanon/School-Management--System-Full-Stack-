package com.school.k12.controller;

import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.enums.AuditAction;
import com.school.common.enums.EnrollmentStatus;
import com.school.common.enums.StudentStatus;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.k12.entity.AuditLog;
import com.school.k12.repo.AuditLogRepository;
import com.school.k12.service.K12AcademicService;
import com.school.student.repo.StudentRepository;
import com.school.grade.repo.GradeRepository;
import lombok.Data;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminOperationsController {

    private final ClassroomRepository classroomRepository;
    private final StudentRepository studentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AuditLogRepository auditLogRepository;
    private final K12AcademicService k12AcademicService;
    private final GradeRepository gradeRepository;

    public AdminOperationsController(
            ClassroomRepository classroomRepository,
            StudentRepository studentRepository,
            EnrollmentRepository enrollmentRepository,
            AuditLogRepository auditLogRepository,
            K12AcademicService k12AcademicService,
            GradeRepository gradeRepository
    ) {
        this.classroomRepository = classroomRepository;
        this.studentRepository = studentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.auditLogRepository = auditLogRepository;
        this.k12AcademicService = k12AcademicService;
        this.gradeRepository = gradeRepository;
    }

    @PostMapping("/promotions")
    @Transactional
    public ResponseEntity<Map<String, Object>> promoteStudents(@RequestBody PromotionPayload req) {
        if (req.getSourceClassroomId() == null) {
            throw new IllegalArgumentException("Source classroom is required");
        }
        Classroom sourceRoom = classroomRepository.findById(req.getSourceClassroomId())
                .orElseThrow(() -> new IllegalArgumentException("Source classroom not found"));
        if (req.getStudentIds() == null || req.getStudentIds().isEmpty()) {
            throw new IllegalArgumentException("Select at least one student to promote");
        }

        boolean graduate = Boolean.TRUE.equals(req.getGraduate());
        Classroom targetRoom = null;
        if (!graduate) {
            if (req.getTargetClassroomId() == null) {
                throw new IllegalArgumentException("Target classroom is required");
            }
            targetRoom = classroomRepository.findById(req.getTargetClassroomId())
                    .orElseThrow(() -> new IllegalArgumentException("Target classroom not found"));
            if (targetRoom.getId().equals(sourceRoom.getId())) {
                throw new IllegalArgumentException("Target classroom must differ from source classroom");
            }
        }

        List<String> promoted = new ArrayList<>();
        List<String> errors = new ArrayList<>();
        String today = LocalDate.now().toString();

        for (Long sid : new LinkedHashSet<>(req.getStudentIds())) {
            com.school.student.entity.Student student = studentRepository.findById(sid).filter(s -> s.getDeletedAt() == null).orElse(null);
            if (student == null) {
                errors.add("Student #" + sid + " not found");
                continue;
            }
            Enrollment currentEnroll = enrollmentRepository.findByStudentId(sid).stream()
                    .filter(e -> e.getClassroomId().equals(sourceRoom.getId()) && EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .findFirst().orElse(null);

            if (graduate) {
                if (currentEnroll != null) {
                    currentEnroll.setStatus(EnrollmentStatus.COMPLETED);
                    enrollmentRepository.save(currentEnroll);
                }
                student.setStatus(StudentStatus.GRADUATED);
                studentRepository.save(student);
                promoted.add(student.getFullName());
            } else if (targetRoom != null) {
                Classroom finalTarget = targetRoom;
                boolean duplicateSameYear = enrollmentRepository.findByStudentId(sid).stream()
                        .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                        .filter(e -> currentEnroll == null || !e.getId().equals(currentEnroll.getId()))
                        .anyMatch(e -> classroomRepository.findById(e.getClassroomId())
                                .map(c -> finalTarget.getAcademicYear().equals(c.getAcademicYear()))
                                .orElse(false));
                if (duplicateSameYear) {
                    errors.add(student.getFullName() + " already has an active enrollment in " + targetRoom.getAcademicYear());
                    continue;
                }
                long seatsUsed = enrollmentRepository.findByClassroomId(targetRoom.getId()).stream()
                        .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                        .count();
                if (seatsUsed >= targetRoom.getCapacity()) {
                    errors.add(targetRoom.getName() + " reached capacity (" + targetRoom.getCapacity() + ")");
                    continue;
                }
                if (currentEnroll != null) {
                    currentEnroll.setStatus(EnrollmentStatus.COMPLETED);
                    enrollmentRepository.save(currentEnroll);
                }
                Enrollment nextEnroll = new Enrollment();
                nextEnroll.setStudentId(sid);
                nextEnroll.setClassroomId(targetRoom.getId());
                nextEnroll.setEnrolledDate(LocalDate.parse(today));
                nextEnroll.setStatus(EnrollmentStatus.ENROLLED);
                enrollmentRepository.save(nextEnroll);
                student.setGradeLevel(targetRoom.getGrade());
                studentRepository.save(student);
                promoted.add(student.getFullName());
            }
        }

        k12AcademicService.recordAudit(
                graduate ? "STUDENTS_GRADUATED" : "STUDENTS_PROMOTED",
                "Promotion",
                sourceRoom.getId(),
                graduate
                        ? "Graduated " + promoted.size() + " student(s) from " + sourceRoom.getName()
                        : "Promoted " + promoted.size() + " student(s) from " + sourceRoom.getName() + " to " + targetRoom.getName());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("promotedCount", promoted.size());
        res.put("promotedStudents", promoted);
        res.put("errors", errors);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<PageResponse<AuditLog>> getAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String action
    ) {
        String cleanAction = action != null ? action.trim().toUpperCase() : "";
        String cleanSearch = search != null ? search.trim().toLowerCase() : "";

        List<AuditLog> filtered = auditLogRepository.findAllByOrderByIdDesc().stream()
                .filter(l -> cleanAction.isEmpty() || (l.getAction() != null && l.getAction().getValue().equalsIgnoreCase(cleanAction)))
                .filter(l -> cleanSearch.isEmpty()
                        || l.getActorName().toLowerCase().contains(cleanSearch)
                        || (l.getAction() != null && l.getAction().getValue().toLowerCase().contains(cleanSearch))
                        || l.getDetails().toLowerCase().contains(cleanSearch)
                        || l.getEntityType().toLowerCase().contains(cleanSearch))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(filtered, page, size, sort, Map.of()));
    }

    @GetMapping("/designation/top-students")
    public ResponseEntity<Map<String, Object>> getTopStudents(
            @RequestParam(required = false) String grade,
            @RequestParam(required = false) String term) {
        String termFilter = term != null && !term.isBlank() ? term.trim() : "ALL";
        List<com.school.grade.entity.Grade> allGrades = gradeRepository.findAll().stream()
                .filter(g -> termFilter.equals("ALL") || g.getTerm().equalsIgnoreCase(termFilter))
                .toList();

        Map<Long, List<com.school.grade.entity.Grade>> byStudent = new LinkedHashMap<>();
        for (com.school.grade.entity.Grade g : allGrades) {
            byStudent.computeIfAbsent(g.getStudentId(), k -> new ArrayList<>()).add(g);
        }

        List<Map<String, Object>> ranked = new ArrayList<>();
        for (Map.Entry<Long, List<com.school.grade.entity.Grade>> entry : byStudent.entrySet()) {
            Long sid = entry.getKey();
            com.school.student.entity.Student student = studentRepository.findById(sid).orElse(null);
            if (student == null) continue;
            if (grade != null && !grade.isBlank() && !grade.equals(student.getGradeLevel())) continue;

            double avg = entry.getValue().stream()
                    .mapToDouble(g -> g.getMaxScore() > 0 ? (g.getScore() / g.getMaxScore()) * 100.0 : 0.0)
                    .average().orElse(0.0);
            avg = Math.round(avg * 10.0) / 10.0;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", sid);
            row.put("studentCode", student.getStudentCode());
            row.put("fullName", student.getFullName());
            row.put("gradeLevel", student.getGradeLevel());
            row.put("averageScore", avg);
            row.put("letterGrade", com.school.grade.service.GradeService.computeLetterGrade(avg, 100.0));
            ranked.add(row);
        }

        ranked.sort((a, b) -> Double.compare(
                (Double) b.get("averageScore"), (Double) a.get("averageScore")));

        int rank = 1;
        for (Map<String, Object> row : ranked) {
            row.put("rank", rank++);
        }

        List<Map<String, Object>> top5 = ranked.stream().limit(5).toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("term", termFilter);
        response.put("academicYear", "2026-2027");
        response.put("availableGrades", List.of("10", "11", "12"));
        response.put("overallTop5", top5);
        response.put("byLevel", Map.of(
                "PRIMARY", List.of(),
                "LOWER_SECONDARY", List.of(),
                "UPPER_SECONDARY", top5
        ));
        Map<String, List<Map<String, Object>>> byGrade = new LinkedHashMap<>();
        for (Map<String, Object> row : ranked) {
            String gl = (String) row.get("gradeLevel");
            byGrade.computeIfAbsent(gl, k -> new ArrayList<>()).add(row);
        }
        response.put("byGrade", byGrade);
        response.put("topAttendance5", List.of());
        response.put("honorRoll", top5);

        return ResponseEntity.ok(response);
    }

    @Data
    public static class PromotionPayload {
        private Long sourceClassroomId;
        private Long targetClassroomId;
        private Boolean graduate;
        private List<Long> studentIds;
    }
}
