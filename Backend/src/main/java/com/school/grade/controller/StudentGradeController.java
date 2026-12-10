package com.school.grade.controller;

import com.school.attendance.entity.Attendance;
import com.school.attendance.repo.AttendanceRepository;
import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.common.CurrentUser;
import com.school.common.enums.AttendanceStatus;
import com.school.common.enums.CompetencyRating;
import com.school.common.enums.ConductRating;
import com.school.common.enums.EnrollmentStatus;
import com.school.common.exceptions.ResourceNotFoundException;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.grade.entity.Grade;
import com.school.grade.repo.GradeRepository;
import com.school.grade.service.GradeService;
import com.school.k12.entity.HomeroomRemark;
import com.school.k12.repo.HomeroomRemarkRepository;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.service.StudentService;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/student/me")
@PreAuthorize("hasRole('STUDENT')")
public class StudentGradeController {

    private final GradeService gradeService;
    private final GradeRepository gradeRepository;
    private final StudentService studentService;
    private final UserRepository userRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ClassroomRepository classroomRepository;
    private final TeacherRepository teacherRepository;
    private final SubjectRepository subjectRepository;
    private final AttendanceRepository attendanceRepository;
    private final HomeroomRemarkRepository homeroomRemarkRepository;
    private final K12AcademicService k12AcademicService;

    public StudentGradeController(
            GradeService gradeService,
            GradeRepository gradeRepository,
            StudentService studentService,
            UserRepository userRepository,
            EnrollmentRepository enrollmentRepository,
            ClassroomRepository classroomRepository,
            TeacherRepository teacherRepository,
            SubjectRepository subjectRepository,
            AttendanceRepository attendanceRepository,
            HomeroomRemarkRepository homeroomRemarkRepository,
            K12AcademicService k12AcademicService
    ) {
        this.gradeService = gradeService;
        this.gradeRepository = gradeRepository;
        this.studentService = studentService;
        this.userRepository = userRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classroomRepository = classroomRepository;
        this.teacherRepository = teacherRepository;
        this.subjectRepository = subjectRepository;
        this.attendanceRepository = attendanceRepository;
        this.homeroomRemarkRepository = homeroomRemarkRepository;
        this.k12AcademicService = k12AcademicService;
    }

    private Student resolveCurrentStudent() {
        String username = CurrentUser.getUsername();
        User user = userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated user not found"));
        return studentService.resolveForUser(user);
    }

    @GetMapping("/grades")
    public ResponseEntity<List<Map<String, Object>>> getMyGrades() {
        Student student = resolveCurrentStudent();
        return ResponseEntity.ok(gradeService.findStudentGradesEnriched(student.getId()));
    }

    @GetMapping("/report-card")
    public ResponseEntity<Map<String, Object>> getMyReportCard(
            @RequestParam(required = false, defaultValue = "ALL") String term,
            @RequestParam(required = false) String month
    ) {
        Student student = resolveCurrentStudent();
        String termFilter = term != null && !term.isBlank() ? term.trim() : "ALL";
        String monthFilter = month != null && !month.isBlank() ? month.trim() : "";

        List<Enrollment> enrollments = enrollmentRepository.findByStudentId(student.getId()).stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus())
                        || e.getStatus() == EnrollmentStatus.COMPLETED)
                .toList();
        Enrollment primaryEnroll = enrollments.stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .findFirst()
                .orElse(enrollments.isEmpty() ? null : enrollments.get(0));
        Classroom classroom = primaryEnroll != null
                ? classroomRepository.findById(primaryEnroll.getClassroomId()).orElse(null)
                : null;
        Teacher homeroom = classroom != null && classroom.getHomeroomTeacherId() != null
                ? teacherRepository.findById(classroom.getHomeroomTeacherId()).orElse(null)
                : null;

        List<Grade> allClassGrades = classroom != null
                ? gradeRepository.findByClassroomId(classroom.getId())
                : List.of();

        List<Grade> myGrades = filterGrades(allClassGrades, student.getId(), termFilter, monthFilter);

        Map<Long, List<Grade>> bySubject = new LinkedHashMap<>();
        for (Grade g : myGrades) {
            bySubject.computeIfAbsent(g.getSubjectId(), k -> new ArrayList<>()).add(g);
        }

        List<Map<String, Object>> subjectRows = new ArrayList<>();
        for (Map.Entry<Long, List<Grade>> entry : bySubject.entrySet()) {
            Subject subj = subjectRepository.findById(entry.getKey()).orElse(null);
            double weight = subj != null && subj.getWeight() != null ? subj.getWeight() : 1.0;
            double passing = subj != null && subj.getPassingThreshold() != null ? subj.getPassingThreshold() : 50.0;
            double avgPct = entry.getValue().stream()
                    .mapToDouble(g -> g.getMaxScore() != null && g.getMaxScore() > 0
                            ? (g.getScore() / g.getMaxScore()) * 100.0
                            : g.getScore())
                    .average().orElse(0.0);
            double avg = Math.round(avgPct * 10.0) / 10.0;
            CompetencyRating comp = entry.getValue().stream().map(Grade::getCompetencyRating).filter(Objects::nonNull)
                    .reduce((a, b) -> b).orElse(null);
            ConductRating cond = entry.getValue().stream().map(Grade::getConductRating).filter(Objects::nonNull)
                    .reduce((a, b) -> b).orElse(null);
            String remark = entry.getValue().stream().map(Grade::getRemarks)
                    .filter(r -> r != null && !r.isBlank()).findFirst().orElse("");

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("subjectId", entry.getKey());
            row.put("subjectCode", subj != null ? subj.getCode() : "");
            row.put("subjectName", subj != null ? subj.getName() : "Subject #" + entry.getKey());
            row.put("weight", weight);
            row.put("average", avg);
            row.put("weightedPoints", Math.round(avg * weight * 10.0) / 10.0);
            row.put("letterGrade", k12AcademicService.computeLetterFromRules(avg, 100.0));
            row.put("passed", avg >= passing);
            row.put("competencyRating", comp);
            row.put("conductRating", cond);
            row.put("teacherRemark", remark);
            subjectRows.add(row);
        }

        K12AcademicService.WeightedSummary summary = k12AcademicService.computeWeightedSummary(myGrades);

        Integer classRank = null;
        int classSize = 0;
        if (classroom != null) {
            List<Long> classmateIds = enrollmentRepository.findByClassroomId(classroom.getId()).stream()
                    .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .map(Enrollment::getStudentId)
                    .distinct()
                    .toList();
            classSize = classmateIds.size();
            List<Double> averages = classmateIds.stream()
                    .map(cid -> k12AcademicService.computeWeightedSummary(
                            filterGrades(allClassGrades, cid, termFilter, monthFilter)).weightedAverage())
                    .filter(Objects::nonNull)
                    .sorted(Comparator.reverseOrder())
                    .toList();
            if (summary.weightedAverage() != null) {
                int idx = averages.indexOf(summary.weightedAverage());
                if (idx != -1) classRank = idx + 1;
            }
        }

        List<Attendance> attRows = attendanceRepository.findByStudentId(student.getId()).stream()
                .filter(a -> classroom == null || a.getClassroomId().equals(classroom.getId()))
                .filter(a -> monthFilter.isEmpty() || a.getDate().toString().startsWith(monthFilter))
                .toList();
        long present = attRows.stream().filter(a -> a.getStatus() == AttendanceStatus.PRESENT).count();
        long late = attRows.stream().filter(a -> a.getStatus() == AttendanceStatus.LATE).count();
        long absent = attRows.stream().filter(a -> a.getStatus() == AttendanceStatus.ABSENT).count();
        long excused = attRows.stream().filter(a -> a.getStatus() == AttendanceStatus.EXCUSED).count();
        long attTotal = attRows.size();
        double attRate = attTotal > 0 ? Math.round(((double) (present + late) / attTotal) * 1000.0) / 10.0 : 100.0;

        HomeroomRemark remarkRec = null;
        if (classroom != null) {
            String lookupTerm = "ALL".equalsIgnoreCase(termFilter) ? "Semester 1" : termFilter;
            remarkRec = homeroomRemarkRepository
                    .findFirstByClassroomIdAndStudentIdAndTermIgnoreCase(classroom.getId(), student.getId(), lookupTerm)
                    .orElse(null);
        }

        Map<String, Object> studentDto = new LinkedHashMap<>();
        studentDto.put("id", student.getId());
        studentDto.put("studentCode", student.getStudentCode());
        studentDto.put("fullName", student.getFullName());
        studentDto.put("gender", student.getGender());
        studentDto.put("dateOfBirth", student.getDateOfBirth());
        studentDto.put("gradeLevel", student.getGradeLevel());
        studentDto.put("status", student.getStatus());

        Map<String, Object> classroomDto = null;
        if (classroom != null) {
            classroomDto = new LinkedHashMap<>();
            classroomDto.put("id", classroom.getId());
            classroomDto.put("name", classroom.getName());
            classroomDto.put("grade", classroom.getGrade());
            classroomDto.put("educationLevel", classroom.getEducationLevel());
            classroomDto.put("stream", classroom.getStream());
            classroomDto.put("academicYear", classroom.getAcademicYear());
            classroomDto.put("homeroomTeacherName", homeroom != null ? homeroom.getFullName() : "Unassigned");
        }

        Map<String, Object> summaryDto = new LinkedHashMap<>();
        summaryDto.put("totalScore", summary.totalScore());
        summaryDto.put("weightedAverage", summary.weightedAverage());
        summaryDto.put("letterGrade", summary.letterGrade());
        summaryDto.put("classRank", classRank);
        summaryDto.put("classSize", classSize);

        Map<String, Object> attDto = new LinkedHashMap<>();
        attDto.put("total", attTotal);
        attDto.put("present", present);
        attDto.put("late", late);
        attDto.put("absent", absent);
        attDto.put("excused", excused);
        attDto.put("attendanceRate", attRate);

        Map<String, Object> feedbackDto = null;
        if (remarkRec != null) {
            feedbackDto = new LinkedHashMap<>();
            feedbackDto.put("conduct", remarkRec.getConduct());
            feedbackDto.put("remark", remarkRec.getRemark());
            feedbackDto.put("updatedByName", remarkRec.getUpdatedByName());
            feedbackDto.put("updatedAt", remarkRec.getUpdatedAt());
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("generatedAt", Instant.now().toString());
        res.put("term", termFilter);
        res.put("month", monthFilter.isEmpty() ? null : monthFilter);
        res.put("student", studentDto);
        res.put("classroom", classroomDto);
        res.put("subjects", subjectRows);
        res.put("summary", summaryDto);
        res.put("attendance", attDto);
        res.put("homeroomFeedback", feedbackDto);
        return ResponseEntity.ok(res);
    }

    private List<Grade> filterGrades(List<Grade> source, Long studentId, String termFilter, String monthFilter) {
        return source.stream()
                .filter(g -> g.getStudentId().equals(studentId))
                .filter(g -> "ALL".equalsIgnoreCase(termFilter) || g.getTerm().equalsIgnoreCase(termFilter))
                .filter(g -> monthFilter.isEmpty() || (g.getGradedDate() != null && g.getGradedDate().startsWith(monthFilter)))
                .toList();
    }
}
