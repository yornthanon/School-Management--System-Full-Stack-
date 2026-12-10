package com.school.grade.controller;

import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.common.CurrentUser;
import com.school.common.PageResponse;
import com.school.common.PaginationUtils;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.common.enums.Role;
import com.school.grade.entity.Grade;
import com.school.grade.repo.GradeRepository;
import com.school.grade.service.GradeService;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.service.StudentService;
import com.school.teacher.entity.Teacher;
import com.school.teacher.service.TeacherService;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

@RestController
@RequestMapping("/api/grades")
public class GradeController {

    private final GradeService gradeService;
    private final GradeRepository gradeRepository;
    private final StudentService studentService;
    private final TeacherService teacherService;
    private final ClassroomSubjectRepository classroomSubjectRepository;
    private final UserRepository userRepository;
    private final K12AcademicService k12AcademicService;

    public GradeController(
            GradeService gradeService,
            GradeRepository gradeRepository,
            StudentService studentService,
            TeacherService teacherService,
            ClassroomSubjectRepository classroomSubjectRepository,
            UserRepository userRepository,
            K12AcademicService k12AcademicService
    ) {
        this.gradeService = gradeService;
        this.gradeRepository = gradeRepository;
        this.studentService = studentService;
        this.teacherService = teacherService;
        this.classroomSubjectRepository = classroomSubjectRepository;
        this.userRepository = userRepository;
        this.k12AcademicService = k12AcademicService;
    }

    private User requireCurrentUser() {
        String username = CurrentUser.getUsername();
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
    }

    private void assertStudentOwnAccess(User user, Long targetStudentId) {
        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            if (!own.getId().equals(targetStudentId)) {
                throw new AccessDeniedException("You can only view your own grades.");
            }
        }
    }

    private Long assertTeacherAssignment(User user, Long classroomId, Long subjectId, String message) {
        if (user.getRole() != Role.TEACHER) {
            return null;
        }
        Teacher teacher = teacherService.resolveForUser(user);
        boolean assigned = classroomSubjectRepository.existsByClassroomIdAndSubjectIdAndTeacherId(
                classroomId, subjectId, teacher.getId());
        if (!assigned) {
            throw new AccessDeniedException(message);
        }
        return teacher.getId();
    }

    private double computeAveragePercentage(List<Grade> rows) {
        if (rows.isEmpty()) {
            return 0.0;
        }
        double sum = rows.stream()
                .mapToDouble(g -> g.getMaxScore() > 0 ? (g.getScore() / g.getMaxScore()) * 100.0 : 0.0)
                .sum();
        return Math.round((sum / rows.size()) * 10.0) / 10.0;
    }

    @GetMapping("/me")
    @PreAuthorize("hasRole('STUDENT')")
    public ResponseEntity<List<Map<String, Object>>> getMe() {
        User user = requireCurrentUser();
        Student own = studentService.resolveForUser(user);
        return ResponseEntity.ok(gradeService.findStudentGradesEnriched(own.getId()));
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getStatus() {
        User user = requireCurrentUser();
        List<Grade> grades;
        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            grades = gradeService.findByStudentId(own.getId());
        } else {
            grades = gradeService.findAll();
        }
        long total = grades.size();
        double avg = computeAveragePercentage(grades);
        long passing = grades.stream()
                .filter(g -> g.getMaxScore() > 0 && (g.getScore() / g.getMaxScore()) * 100.0 >= 60.0)
                .count();

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("total", total);
        body.put("averagePercentage", avg);
        body.put("passingCount", passing);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/student/{studentId}/average")
    public ResponseEntity<Map<String, Object>> getStudentAverage(@PathVariable Long studentId) {
        assertStudentOwnAccess(requireCurrentUser(), studentId);
        List<Grade> rows = gradeService.findByStudentId(studentId);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("studentId", studentId);
        body.put("average", computeAveragePercentage(rows));
        body.put("count", rows.size());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/subject/{subjectId}/average")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, Object>> getSubjectAverage(@PathVariable Long subjectId) {
        List<Grade> rows = gradeRepository.findBySubjectId(subjectId);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("subjectId", subjectId);
        body.put("average", computeAveragePercentage(rows));
        body.put("count", rows.size());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/student/{studentId}/subject/{subjectId}")
    public ResponseEntity<List<Map<String, Object>>> getByStudentAndSubject(
            @PathVariable Long studentId,
            @PathVariable Long subjectId
    ) {
        assertStudentOwnAccess(requireCurrentUser(), studentId);
        return ResponseEntity.ok(gradeRepository.findByStudentId(studentId).stream()
                .filter(g -> g.getSubjectId().equals(subjectId))
                .map(gradeService::enrich)
                .toList());
    }

    @GetMapping("/student/{studentId}/classroom/{classroomId}")
    public ResponseEntity<List<Map<String, Object>>> getByStudentAndClassroom(
            @PathVariable Long studentId,
            @PathVariable Long classroomId
    ) {
        assertStudentOwnAccess(requireCurrentUser(), studentId);
        return ResponseEntity.ok(gradeRepository.findByStudentId(studentId).stream()
                .filter(g -> g.getClassroomId().equals(classroomId))
                .map(gradeService::enrich)
                .toList());
    }

    @GetMapping("/student/{studentId}")
    public ResponseEntity<List<Map<String, Object>>> getByStudent(@PathVariable Long studentId) {
        assertStudentOwnAccess(requireCurrentUser(), studentId);
        return ResponseEntity.ok(gradeRepository.findByStudentId(studentId).stream()
                .map(gradeService::enrich)
                .toList());
    }

    @GetMapping("/subject/{subjectId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<Map<String, Object>>> getBySubject(@PathVariable Long subjectId) {
        return ResponseEntity.ok(gradeRepository.findBySubjectId(subjectId).stream()
                .map(gradeService::enrich)
                .toList());
    }

    @GetMapping("/classroom/{classroomId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<Map<String, Object>>> getByClassroom(@PathVariable Long classroomId) {
        return ResponseEntity.ok(gradeRepository.findByClassroomId(classroomId).stream()
                .map(gradeService::enrich)
                .toList());
    }

    @GetMapping
    public ResponseEntity<PageResponse<Map<String, Object>>> findAll(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) Long classroomId,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) Long studentId,
            @RequestParam(required = false) String search
    ) {
        User user = requireCurrentUser();
        List<Grade> rows = gradeService.findAll();

        if (user.getRole() == Role.STUDENT) {
            Student own = studentService.resolveForUser(user);
            rows = rows.stream().filter(g -> g.getStudentId().equals(own.getId())).toList();
        }
        if (classroomId != null) {
            rows = rows.stream().filter(g -> g.getClassroomId().equals(classroomId)).toList();
        }
        if (subjectId != null) {
            rows = rows.stream().filter(g -> g.getSubjectId().equals(subjectId)).toList();
        }
        if (studentId != null) {
            rows = rows.stream().filter(g -> g.getStudentId().equals(studentId)).toList();
        }

        List<Map<String, Object>> enriched = rows.stream()
                .map(gradeService::enrich)
                .toList();

        if (search != null && !search.isBlank()) {
            String q = search.trim().toLowerCase();
            enriched = enriched.stream()
                    .filter(g -> String.valueOf(g.get("studentName")).toLowerCase().contains(q)
                            || String.valueOf(g.get("subjectName")).toLowerCase().contains(q)
                            || String.valueOf(g.get("assessmentName")).toLowerCase().contains(q))
                    .toList();
        }

        return ResponseEntity.ok(PaginationUtils.paginateAndSort(
                enriched,
                page,
                size,
                sort,
                Map.<String, Function<Map<String, Object>, Comparable<?>>>of(
                        "id", m -> (Long) m.get("id"),
                        "score", m -> (Double) m.get("score"),
                        "studentName", m -> String.valueOf(m.get("studentName")),
                        "subjectName", m -> String.valueOf(m.get("subjectName")),
                        "gradedDate", m -> String.valueOf(m.get("gradedDate"))
                )
        ));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> findById(@PathVariable Long id) {
        Grade grade = gradeService.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Grade record not found"));
        assertStudentOwnAccess(requireCurrentUser(), grade.getStudentId());
        return ResponseEntity.ok(gradeService.enrich(grade));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, Object>> create(@RequestBody GradeService.GradePayload payload) {
        User user = requireCurrentUser();
        Long teacherId = assertTeacherAssignment(
                user,
                payload.getClassroomId(),
                payload.getSubjectId(),
                "You can only grade subjects assigned to you in this classroom."
        );
        k12AcademicService.checkPeriodLockOrThrow(user.getRole() == Role.ADMIN, "grades",
                payload.getGradedDate(), payload.getTerm(), payload.getPeriodId());
        Grade created = gradeService.create(payload, teacherId);
        return ResponseEntity.status(HttpStatus.CREATED).body(gradeService.enrich(created));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, Object>> update(
            @PathVariable Long id,
            @RequestBody GradeService.GradePayload payload
    ) {
        User user = requireCurrentUser();
        Grade existing = gradeService.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Grade record not found"));
        assertTeacherAssignment(
                user,
                existing.getClassroomId(),
                existing.getSubjectId(),
                "You can only update grades for classes and subjects you teach."
        );
        k12AcademicService.checkPeriodLockOrThrow(user.getRole() == Role.ADMIN, "grades",
                payload.getGradedDate() != null ? payload.getGradedDate() : existing.getGradedDate(),
                payload.getTerm() != null ? payload.getTerm() : existing.getTerm(),
                payload.getPeriodId() != null ? payload.getPeriodId() : existing.getPeriodId());
        return ResponseEntity.ok(gradeService.enrich(gradeService.update(id, payload)));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        User user = requireCurrentUser();
        Grade existing = gradeService.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Grade record not found"));
        assertTeacherAssignment(
                user,
                existing.getClassroomId(),
                existing.getSubjectId(),
                "You can only delete grades for classes and subjects you teach."
        );
        k12AcademicService.checkPeriodLockOrThrow(user.getRole() == Role.ADMIN, "grades",
                existing.getGradedDate(), existing.getTerm(), existing.getPeriodId());
        gradeService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Grade deleted"));
    }
}
