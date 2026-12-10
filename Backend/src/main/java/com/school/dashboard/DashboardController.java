package com.school.dashboard;

import com.school.attendance.entity.Attendance;
import com.school.attendance.repo.AttendanceRepository;
import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroomsubject.entity.ClassroomSubject;
import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.enrollment.service.EnrollmentService;
import com.school.grade.entity.Grade;
import com.school.grade.repo.GradeRepository;
import com.school.k12.service.K12AcademicService;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import com.school.common.enums.AttendanceStatus;
import com.school.common.enums.Gender;
import com.school.common.enums.StudentStatus;
import com.school.common.enums.TeacherStatus;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.user.repo.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping({"/api/dashboard", "/api/admin/dashboard"})
@PreAuthorize("hasRole('ADMIN')")
public class DashboardController {

    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final SubjectRepository subjectRepository;
    private final ClassroomRepository classroomRepository;
    private final ClassroomSubjectRepository classroomSubjectRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final GradeRepository gradeRepository;
    private final UserRepository userRepository;

    public DashboardController(
            StudentRepository studentRepository,
            TeacherRepository teacherRepository,
            SubjectRepository subjectRepository,
            ClassroomRepository classroomRepository,
            ClassroomSubjectRepository classroomSubjectRepository,
            EnrollmentRepository enrollmentRepository,
            AttendanceRepository attendanceRepository,
            GradeRepository gradeRepository,
            UserRepository userRepository
    ) {
        this.studentRepository = studentRepository;
        this.teacherRepository = teacherRepository;
        this.subjectRepository = subjectRepository;
        this.classroomRepository = classroomRepository;
        this.classroomSubjectRepository = classroomSubjectRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.attendanceRepository = attendanceRepository;
        this.gradeRepository = gradeRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats() {
        String today = LocalDate.now().toString();
        List<Student> students = studentRepository.findAll().stream()
                .filter(s -> s.getDeletedAt() == null)
                .toList();
        List<Teacher> teachers = teacherRepository.findAll().stream()
                .filter(t -> t.getDeletedAt() == null)
                .toList();
        List<Classroom> classrooms = classroomRepository.findAll();
        List<Subject> subjects = subjectRepository.findAll();
        List<ClassroomSubject> classroomSubjects = classroomSubjectRepository.findAll();
        List<Enrollment> enrollments = enrollmentRepository.findAll();
        List<Attendance> attendanceRecords = attendanceRepository.findAll();
        List<Grade> grades = gradeRepository.findAll();

        List<Student> activeStudentList = students.stream()
                .filter(s -> s.getStatus() == StudentStatus.ACTIVE)
                .toList();
        long activeStudents = activeStudentList.size();
        long activeTeachers = teachers.stream()
                .filter(t -> t.getStatus() == TeacherStatus.ACTIVE)
                .count();
        long activeEnrollments = enrollments.stream()
                .filter(e -> EnrollmentService.isEnrolledStatus(e.getStatus()))
                .count();
        int totalCapacity = classrooms.stream()
                .mapToInt(c -> c.getCapacity() != null ? c.getCapacity() : 0)
                .sum();

        Map<String, Long> studentsByLevel = new LinkedHashMap<>();
        studentsByLevel.put("PRIMARY", 0L);
        studentsByLevel.put("LOWER_SECONDARY", 0L);
        studentsByLevel.put("UPPER_SECONDARY", 0L);
        Map<String, Long> studentsByGender = new LinkedHashMap<>();
        studentsByGender.put("MALE", 0L);
        studentsByGender.put("FEMALE", 0L);

        for (Student s : activeStudentList) {
            String lvl = K12AcademicService.inferEducationLevel(s.getGradeLevel());
            studentsByLevel.put(lvl, studentsByLevel.getOrDefault(lvl, 0L) + 1L);
            if (s.getGender() == Gender.FEMALE) {
                studentsByGender.put("FEMALE", studentsByGender.get("FEMALE") + 1L);
            } else {
                studentsByGender.put("MALE", studentsByGender.get("MALE") + 1L);
            }
        }

        long present = attendanceRecords.stream().filter(a -> a.getStatus() == AttendanceStatus.PRESENT).count();
        long late = attendanceRecords.stream().filter(a -> a.getStatus() == AttendanceStatus.LATE).count();
        long absent = attendanceRecords.stream().filter(a -> a.getStatus() == AttendanceStatus.ABSENT).count();
        long excused = attendanceRecords.stream().filter(a -> a.getStatus() == AttendanceStatus.EXCUSED).count();
        long totalAtt = attendanceRecords.size();
        double rate = totalAtt > 0 ? Math.round(((double) (present + late) / totalAtt) * 1000.0) / 10.0 : 100.0;

        List<Attendance> todayAtt = attendanceRecords.stream().filter(a -> today.equals(a.getDate())).toList();
        double todayRate = !todayAtt.isEmpty()
                ? Math.round(((double) todayAtt.stream()
                        .filter(a -> a.getStatus() == AttendanceStatus.PRESENT || a.getStatus() == AttendanceStatus.LATE)
                        .count() / todayAtt.size()) * 1000.0) / 10.0
                : rate;

        Map<String, Object> attendanceSummary = new LinkedHashMap<>();
        attendanceSummary.put("present", present);
        attendanceSummary.put("late", late);
        attendanceSummary.put("absent", absent);
        attendanceSummary.put("excused", excused);
        attendanceSummary.put("total", totalAtt);
        attendanceSummary.put("rate", rate);

        List<Map<String, Object>> classroomOccupancy = classrooms.stream().map(c -> {
            long enrolled = enrollments.stream()
                    .filter(e -> e.getClassroomId().equals(c.getId())
                            && EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .count();
            String homeroomTeacherName = c.getHomeroomTeacherId() != null
                    ? teachers.stream()
                            .filter(t -> t.getId().equals(c.getHomeroomTeacherId()))
                            .map(Teacher::getFullName)
                            .findFirst()
                            .orElse("Unassigned")
                    : "Unassigned";

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", c.getId());
            row.put("name", c.getName());
            row.put("grade", c.getGrade());
            row.put("educationLevel", c.getEducationLevel() != null
                    ? c.getEducationLevel()
                    : K12AcademicService.inferEducationLevel(c.getGrade()));
            row.put("stream", c.getStream() != null ? c.getStream() : "GENERAL");
            row.put("roomNumber", c.getRoomNumber() != null ? c.getRoomNumber() : "");
            row.put("homeroomTeacherName", homeroomTeacherName);
            row.put("enrolled", enrolled);
            row.put("capacity", c.getCapacity());
            return row;
        }).toList();

        List<Map<String, Object>> pendingAlerts = new ArrayList<>();
        for (Classroom c : classrooms) {
            long enrolledCount = enrollments.stream()
                    .filter(e -> e.getClassroomId().equals(c.getId())
                            && EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .count();
            if (enrolledCount == 0) continue;
            boolean hasTodayAtt = attendanceRecords.stream()
                    .anyMatch(a -> a.getClassroomId().equals(c.getId()) && today.equals(a.getDate()));
            if (!hasTodayAtt) {
                Map<String, Object> alert = new LinkedHashMap<>();
                alert.put("type", "MISSING_ATTENDANCE");
                alert.put("classroomId", c.getId());
                alert.put("classroomName", c.getName());
                alert.put("message", "Daily attendance for " + c.getName() + " has not been submitted today (" + today + ").");
                pendingAlerts.add(alert);
            }
        }
        for (ClassroomSubject cs : classroomSubjects) {
            Classroom c = classrooms.stream().filter(r -> r.getId().equals(cs.getClassroomId())).findFirst().orElse(null);
            Subject s = subjects.stream().filter(sub -> sub.getId().equals(cs.getSubjectId())).findFirst().orElse(null);
            long enrolledCount = enrollments.stream()
                    .filter(e -> e.getClassroomId().equals(cs.getClassroomId())
                            && EnrollmentService.isEnrolledStatus(e.getStatus()))
                    .count();
            if (c == null || s == null || enrolledCount == 0) continue;
            boolean hasGrades = grades.stream()
                    .anyMatch(g -> g.getClassroomId().equals(cs.getClassroomId()) && g.getSubjectId().equals(cs.getSubjectId()));
            if (!hasGrades) {
                Map<String, Object> alert = new LinkedHashMap<>();
                alert.put("type", "UNSUBMITTED_GRADES");
                alert.put("classroomId", c.getId());
                alert.put("classroomName", c.getName());
                alert.put("subjectName", s.getName());
                alert.put("message", c.getName() + " · " + s.getName() + " has no submitted grades yet for the current term.");
                pendingAlerts.add(alert);
            }
        }

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalStudents", students.size());
        stats.put("activeStudents", activeStudents);
        stats.put("totalTeachers", teachers.size());
        stats.put("activeTeachers", activeTeachers);
        stats.put("totalSubjects", subjects.size());
        stats.put("totalClassrooms", classrooms.size());
        stats.put("totalEnrollments", enrollments.size());
        stats.put("activeEnrollments", activeEnrollments);
        stats.put("totalCapacity", totalCapacity);
        stats.put("totalUsers", userRepository.count());
        stats.put("studentsByLevel", studentsByLevel);
        stats.put("studentsByGender", studentsByGender);
        stats.put("todayAttendanceRate", todayRate);
        stats.put("pendingAlerts", pendingAlerts);
        stats.put("attendanceSummary", attendanceSummary);
        stats.put("classroomOccupancy", classroomOccupancy);
        return ResponseEntity.ok(stats);
    }
}
