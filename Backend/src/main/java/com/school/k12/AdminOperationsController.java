package com.school.k12;

import com.school.classroom.Classroom;
import com.school.classroom.ClassroomRepository;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.enrollment.Enrollment;
import com.school.enrollment.EnrollmentRepository;
import com.school.enrollment.EnrollmentService;
import com.school.student.Student;
import com.school.student.StudentRepository;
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

    public AdminOperationsController(
            ClassroomRepository classroomRepository,
            StudentRepository studentRepository,
            EnrollmentRepository enrollmentRepository,
            AuditLogRepository auditLogRepository,
            K12AcademicService k12AcademicService
    ) {
        this.classroomRepository = classroomRepository;
        this.studentRepository = studentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.auditLogRepository = auditLogRepository;
        this.k12AcademicService = k12AcademicService;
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
            Student student = studentRepository.findById(sid).filter(s -> s.getDeletedAt() == null).orElse(null);
            if (student == null) {
                errors.add("Student #" + sid + " not found");
                continue;
            }
            Enrollment currentEnroll = enrollmentRepository.findByStudentId(sid).stream()
                    .filter(e -> e.getClassroomId().equals(sourceRoom.getId()) && EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .findFirst().orElse(null);

            if (graduate) {
                if (currentEnroll != null) {
                    currentEnroll.setStatus("COMPLETED");
                    enrollmentRepository.save(currentEnroll);
                }
                student.setStatus("GRADUATED");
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
                    currentEnroll.setStatus("COMPLETED");
                    enrollmentRepository.save(currentEnroll);
                }
                Enrollment nextEnroll = new Enrollment();
                nextEnroll.setStudentId(sid);
                nextEnroll.setClassroomId(targetRoom.getId());
                nextEnroll.setEnrolledDate(LocalDate.parse(today));
                nextEnroll.setStatus("ENROLLED");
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
                .filter(l -> cleanAction.isEmpty() || cleanAction.equalsIgnoreCase(l.getAction()))
                .filter(l -> cleanSearch.isEmpty()
                        || l.getActorName().toLowerCase().contains(cleanSearch)
                        || l.getAction().toLowerCase().contains(cleanSearch)
                        || l.getDetails().toLowerCase().contains(cleanSearch)
                        || l.getEntityType().toLowerCase().contains(cleanSearch))
                .toList();

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(filtered, page, size, sort, Map.of()));
    }

    @Data
    public static class PromotionPayload {
        private Long sourceClassroomId;
        private Long targetClassroomId;
        private Boolean graduate;
        private List<Long> studentIds;
    }
}
