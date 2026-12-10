package com.school.config;

import com.school.announcement.entity.Announcement;
import com.school.announcement.repo.AnnouncementRepository;
import com.school.attendance.entity.Attendance;
import com.school.attendance.repo.AttendanceRepository;
import com.school.classroom.entity.Classroom;
import com.school.classroom.repo.ClassroomRepository;
import com.school.classroomsubject.entity.ClassroomSubject;
import com.school.classroomsubject.repo.ClassroomSubjectRepository;
import com.school.enrollment.entity.Enrollment;
import com.school.enrollment.repo.EnrollmentRepository;
import com.school.grade.entity.Grade;
import com.school.grade.repo.GradeRepository;
import com.school.grade.service.GradeService;
import com.school.student.entity.Student;
import com.school.student.repo.StudentRepository;
import com.school.subject.entity.Subject;
import com.school.subject.repo.SubjectRepository;
import com.school.common.enums.TeacherStatus;
import com.school.common.enums.StudentStatus;
import com.school.common.enums.EnrollmentStatus;
import com.school.common.enums.AttendanceStatus;
import com.school.common.enums.AnnouncementCategory;
import com.school.common.enums.AnnouncementAudience;
import com.school.teacher.entity.Teacher;
import com.school.teacher.repo.TeacherRepository;
import com.school.common.enums.Role;
import com.school.user.entity.User;
import com.school.user.repo.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Value;

import java.time.LocalDate;
import java.util.List;

@Configuration
public class AdminSeeder {

    @Value("${app.seed.demo.enabled:false}")
    private boolean seedDemoEnabled;

    @Bean
    CommandLineRunner initSchoolData(
            UserRepository userRepository,
            SubjectRepository subjectRepository,
            TeacherRepository teacherRepository,
            ClassroomRepository classroomRepository,
            StudentRepository studentRepository,
            EnrollmentRepository enrollmentRepository,
            ClassroomSubjectRepository classroomSubjectRepository,
            GradeRepository gradeRepository,
            AttendanceRepository attendanceRepository,
            AnnouncementRepository announcementRepository,
            PasswordEncoder passwordEncoder
    ) {
        return args -> seedIfEmpty(
                userRepository,
                subjectRepository,
                teacherRepository,
                classroomRepository,
                studentRepository,
                enrollmentRepository,
                classroomSubjectRepository,
                gradeRepository,
                attendanceRepository,
                announcementRepository,
                passwordEncoder
        );
    }

    @Transactional
    protected void seedIfEmpty(
            UserRepository userRepository,
            SubjectRepository subjectRepository,
            TeacherRepository teacherRepository,
            ClassroomRepository classroomRepository,
            StudentRepository studentRepository,
            EnrollmentRepository enrollmentRepository,
            ClassroomSubjectRepository classroomSubjectRepository,
            GradeRepository gradeRepository,
            AttendanceRepository attendanceRepository,
            AnnouncementRepository announcementRepository,
            PasswordEncoder passwordEncoder
    ) {
        if (!seedDemoEnabled) {
            return;
        }
        User adminUser = ensureUser(
                userRepository, passwordEncoder,
                "yornthanon", "yornthanon@gmail.com", "12345678",
                Role.ADMIN, "Yorn Thanon"
        );
        User teacherUser = ensureUser(
                userRepository, passwordEncoder,
                "claire.bennett", "claire.bennett@scholara.edu", "teacher123",
                Role.TEACHER, "Claire Bennett"
        );
        User studentUser = ensureUser(
                userRepository, passwordEncoder,
                "liam.carter", "liam.carter@student.scholara.edu", "student123",
                Role.STUDENT, "Liam Carter"
        );

        List<Subject> subjects;
        if (subjectRepository.count() == 0) {
            subjects = subjectRepository.saveAll(List.of(
                    subject("MATH-301", "Mathematics", "STEM", 4, "Algebra II, Trigonometry, and Analytical Geometry"),
                    subject("PHYS-204", "Physics", "Science", 4, "Classical Mechanics, Waves, and Electromagnetism"),
                    subject("ENG-210", "English Literature", "Humanities", 3, "Critical Composition and Modern World Literature"),
                    subject("CS-320", "Computer Science", "STEM", 4, "Algorithms, Data Structures, and Web Engineering"),
                    subject("BIO-202", "Biology", "Science", 4, "Cellular Biology, Genetics, and Ecology"),
                    subject("HIST-105", "World History", "Humanities", 3, "Modern Global History and Civic Institutions")
            ));
        } else {
            subjects = subjectRepository.findAll();
        }

        List<Teacher> teachers;
        if (teacherRepository.count() == 0) {
            teachers = teacherRepository.saveAll(List.of(
                    teacher(teacherUser.getId(), "T-101", "claire.bennett", "Claire Bennett", "claire.bennett@scholara.edu", "Mathematics", "STEM", "+1 (555) 210-4401", "2021-08-18", 1),
                    teacher(null, "T-102", "marcus.vance", "Marcus Vance", "marcus.vance@scholara.edu", "Physics", "Science", "+1 (555) 210-4402", "2020-09-01", 2),
                    teacher(null, "T-103", "elena.rostova", "Elena Rostova", "elena.rostova@scholara.edu", "English Literature", "Humanities", "+1 (555) 210-4403", "2022-01-10", 1),
                    teacher(null, "T-104", "david.kim", "David Kim", "david.kim@scholara.edu", "Computer Science", "STEM", "+1 (555) 210-4404", "2023-08-14", 2),
                    teacher(null, "T-105", "nora.patel", "Nora Patel", "nora.patel@scholara.edu", "Biology", "Science", "+1 (555) 210-4405", "2019-08-20", 1)
            ));
        } else {
            teachers = teacherRepository.findAll();
            teacherRepository.findByUsername("claire.bennett").ifPresent(t -> {
                if (t.getUserId() == null) {
                    t.setUserId(teacherUser.getId());
                    teacherRepository.save(t);
                }
            });
        }

        List<Classroom> classrooms;
        if (classroomRepository.count() == 0 && teachers.size() >= 4) {
            classrooms = classroomRepository.saveAll(List.of(
                    classroom("Grade 10-A", "10", "2026-2027", "Room 204", 30, teachers.get(0).getId()),
                    classroom("Grade 10-B", "10", "2026-2027", "Room 206", 30, teachers.get(2).getId()),
                    classroom("Grade 11-A", "11", "2026-2027", "Room 301", 28, teachers.get(1).getId()),
                    classroom("Grade 12-A", "12", "2026-2027", "Room 402", 26, teachers.get(3).getId())
            ));
        } else {
            classrooms = classroomRepository.findAll();
        }

        List<Student> students;
        if (studentRepository.count() == 0) {
            students = studentRepository.saveAll(List.of(
                    student(studentUser.getId(), "S120", "liam.carter", "Liam Carter", "liam.carter@student.scholara.edu", "10", "Daniel Carter", "+1 (555) 340-1020", "2010-04-12", 2),
                    student(null, "S119", "sophia.lee", "Sophia Lee", "sophia.lee@student.scholara.edu", "10", "Grace Lee", "+1 (555) 340-1021", "2010-07-19", 3),
                    student(null, "S118", "michael.tan", "Michael Tan", "michael.tan@student.scholara.edu", "10", "Richard Tan", "+1 (555) 340-1022", "2010-09-02", 2),
                    student(null, "S117", "alice.morgan", "Alice Morgan", "alice.morgan@student.scholara.edu", "10", "Laura Morgan", "+1 (555) 340-1023", "2010-11-28", 3),
                    student(null, "S116", "noah.brooks", "Noah Brooks", "noah.brooks@student.scholara.edu", "11", "Karen Brooks", "+1 (555) 340-1024", "2009-02-14", 2),
                    student(null, "S115", "emma.brown", "Emma Brown", "emma.brown@student.scholara.edu", "11", "Thomas Brown", "+1 (555) 340-1025", "2009-06-05", 3),
                    student(null, "S114", "david.bowen", "David Bowen", "david.bowen@student.scholara.edu", "11", "Helen Bowen", "+1 (555) 340-1026", "2009-08-21", 2),
                    student(null, "S113", "rachel.amanda", "Rachel Amanda", "rachel.amanda@student.scholara.edu", "12", "Steven Amanda", "+1 (555) 340-1027", "2008-03-11", 3),
                    student(null, "S112", "chris.johnson", "Chris Johnson", "chris.johnson@student.scholara.edu", "12", "Patricia Johnson", "+1 (555) 340-1028", "2008-12-03", 2),
                    student(null, "S111", "olivia.clark", "Olivia Clark", "olivia.clark@student.scholara.edu", "10", "Arthur Clark", "+1 (555) 340-1029", "2010-05-16", 3)
            ));
        } else {
            students = studentRepository.findAll();
            studentRepository.findByUsername("liam.carter").ifPresent(s -> {
                if (s.getUserId() == null) {
                    s.setUserId(studentUser.getId());
                    studentRepository.save(s);
                }
            });
        }

        if (enrollmentRepository.count() == 0 && students.size() >= 10 && classrooms.size() >= 4) {
            enrollmentRepository.saveAll(List.of(
                    enrollment(students.get(0).getId(), classrooms.get(0).getId(), "2026-09-01"),
                    enrollment(students.get(1).getId(), classrooms.get(0).getId(), "2026-09-01"),
                    enrollment(students.get(2).getId(), classrooms.get(0).getId(), "2026-09-01"),
                    enrollment(students.get(3).getId(), classrooms.get(1).getId(), "2026-09-01"),
                    enrollment(students.get(9).getId(), classrooms.get(1).getId(), "2026-09-01"),
                    enrollment(students.get(4).getId(), classrooms.get(2).getId(), "2026-09-01"),
                    enrollment(students.get(5).getId(), classrooms.get(2).getId(), "2026-09-01"),
                    enrollment(students.get(6).getId(), classrooms.get(2).getId(), "2026-09-01"),
                    enrollment(students.get(7).getId(), classrooms.get(3).getId(), "2026-09-01"),
                    enrollment(students.get(8).getId(), classrooms.get(3).getId(), "2026-09-01")
            ));
        }

        if (classroomSubjectRepository.count() == 0 && classrooms.size() >= 4 && subjects.size() >= 5 && teachers.size() >= 5) {
            classroomSubjectRepository.saveAll(List.of(
                    cs(classrooms.get(0).getId(), subjects.get(0).getId(), teachers.get(0).getId(), "Mon/Wed/Fri 08:30 AM"),
                    cs(classrooms.get(0).getId(), subjects.get(2).getId(), teachers.get(2).getId(), "Tue/Thu 10:00 AM"),
                    cs(classrooms.get(0).getId(), subjects.get(3).getId(), teachers.get(3).getId(), "Mon/Wed 01:15 PM"),
                    cs(classrooms.get(1).getId(), subjects.get(0).getId(), teachers.get(0).getId(), "Tue/Thu 08:30 AM"),
                    cs(classrooms.get(1).getId(), subjects.get(4).getId(), teachers.get(4).getId(), "Mon/Fri 11:00 AM"),
                    cs(classrooms.get(2).getId(), subjects.get(1).getId(), teachers.get(1).getId(), "Mon/Wed/Fri 09:30 AM"),
                    cs(classrooms.get(2).getId(), subjects.get(0).getId(), teachers.get(0).getId(), "Tue/Thu 01:00 PM"),
                    cs(classrooms.get(3).getId(), subjects.get(3).getId(), teachers.get(3).getId(), "Mon/Wed/Fri 10:30 AM"),
                    cs(classrooms.get(3).getId(), subjects.get(1).getId(), teachers.get(1).getId(), "Tue/Thu 02:00 PM")
            ));
        }

        LocalDate today = LocalDate.now();
        if (gradeRepository.count() == 0 && students.size() >= 8 && classrooms.size() >= 4 && subjects.size() >= 5 && teachers.size() >= 5) {
            gradeRepository.saveAll(List.of(
                    grade(students.get(0).getId(), classrooms.get(0).getId(), subjects.get(0).getId(), teachers.get(0).getId(), "Fall 2026", "Midterm Exam", 92.0, "Strong analytical reasoning", today.minusDays(5).toString()),
                    grade(students.get(0).getId(), classrooms.get(0).getId(), subjects.get(3).getId(), teachers.get(3).getId(), "Fall 2026", "Algorithms Lab 2", 96.0, "Clean code structure and edge-case handling", today.minusDays(3).toString()),
                    grade(students.get(1).getId(), classrooms.get(0).getId(), subjects.get(0).getId(), teachers.get(0).getId(), "Fall 2026", "Midterm Exam", 88.0, "Consistent problem solving", today.minusDays(5).toString()),
                    grade(students.get(2).getId(), classrooms.get(0).getId(), subjects.get(2).getId(), teachers.get(2).getId(), "Fall 2026", "Literary Essay", 84.0, "Insightful thesis, expand textual citations", today.minusDays(4).toString()),
                    grade(students.get(3).getId(), classrooms.get(1).getId(), subjects.get(4).getId(), teachers.get(4).getId(), "Fall 2026", "Genetics Practical", 94.0, "Thorough lab documentation", today.minusDays(2).toString()),
                    grade(students.get(4).getId(), classrooms.get(2).getId(), subjects.get(1).getId(), teachers.get(1).getId(), "Fall 2026", "Kinematics Quiz", 79.0, "Review vector decomposition", today.minusDays(6).toString()),
                    grade(students.get(5).getId(), classrooms.get(2).getId(), subjects.get(1).getId(), teachers.get(1).getId(), "Fall 2026", "Kinematics Quiz", 91.0, "Well-structured free body diagrams", today.minusDays(6).toString()),
                    grade(students.get(7).getId(), classrooms.get(3).getId(), subjects.get(3).getId(), teachers.get(3).getId(), "Fall 2026", "Systems Capstone", 95.0, "Exemplary architecture and test coverage", today.minusDays(1).toString())
            ));
        }

        if (attendanceRepository.count() == 0 && students.size() >= 10 && classrooms.size() >= 4) {
            String todayStr = today.toString();
            String yestStr = today.minusDays(1).toString();
            String twoDaysStr = today.minusDays(2).toString();
            attendanceRepository.saveAll(List.of(
                    att(students.get(0).getId(), classrooms.get(0).getId(), todayStr, "08:15 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(1).getId(), classrooms.get(0).getId(), todayStr, "08:42 AM", "03:15 PM", AttendanceStatus.LATE, "Arrived 12 minutes after morning bell"),
                    att(students.get(2).getId(), classrooms.get(0).getId(), todayStr, "08:20 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(3).getId(), classrooms.get(1).getId(), todayStr, "08:18 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(4).getId(), classrooms.get(2).getId(), todayStr, "-", "-", AttendanceStatus.ABSENT, "Parent notified - fever"),
                    att(students.get(5).getId(), classrooms.get(2).getId(), todayStr, "08:12 AM", "03:20 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(6).getId(), classrooms.get(2).getId(), todayStr, "-", "-", AttendanceStatus.ABSENT, "Unexcused absence"),
                    att(students.get(7).getId(), classrooms.get(3).getId(), todayStr, "08:22 AM", "03:25 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(8).getId(), classrooms.get(3).getId(), todayStr, "08:36 AM", "03:25 PM", AttendanceStatus.LATE, "Transit delay"),
                    att(students.get(9).getId(), classrooms.get(1).getId(), todayStr, "08:10 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(0).getId(), classrooms.get(0).getId(), yestStr, "08:14 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(1).getId(), classrooms.get(0).getId(), yestStr, "08:19 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(2).getId(), classrooms.get(0).getId(), yestStr, "08:25 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(0).getId(), classrooms.get(0).getId(), twoDaysStr, "08:16 AM", "03:15 PM", AttendanceStatus.PRESENT, "On time"),
                    att(students.get(4).getId(), classrooms.get(2).getId(), twoDaysStr, "08:24 AM", "03:20 PM", AttendanceStatus.PRESENT, "On time")
            ));
        }

        if (announcementRepository.count() == 0) {
            announcementRepository.saveAll(List.of(
                    ann("Fall Term Midterm Progress Reports Published",
                            "All Grade 10-12 midterm assessments have been finalized by faculty. Students can review subject scores and teacher remarks directly in the Grades module.",
                            AnnouncementCategory.ACADEMIC, AnnouncementAudience.ALL, adminUser.getId(), "Academic Office", today.toString(), true),
                    ann("Parent-Teacher Conference Schedule Open",
                            "Individual 20-minute conference slots for homeroom classes are available next Thursday and Friday from 1:00 PM to 5:30 PM.",
                            AnnouncementCategory.EVENT, AnnouncementAudience.ALL, teacherUser.getId(), "Claire Bennett", today.minusDays(2).toString(), false),
                    ann("STEM Lab Safety & Equipment Check",
                            "Physics and Biology laboratory sessions in Building B will follow updated lab bench checklists starting Monday morning.",
                            AnnouncementCategory.GENERAL, AnnouncementAudience.STUDENTS, adminUser.getId(), "Marcus Vance", today.minusDays(4).toString(), false)
            ));
        }
    }

    private User ensureUser(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            String username,
            String email,
            String rawPassword,
            Role role,
            String fullName
    ) {
        return userRepository.findByUsernameIgnoreCase(username).map(existing -> {
            existing.setUsername(username);
            existing.setEmail(email);
            existing.setPassword(passwordEncoder.encode(rawPassword));
            existing.setRole(role);
            existing.setActive(true);
            existing.setFullName(fullName != null && !fullName.isBlank() ? fullName.trim() : existing.getFullName());
            return userRepository.save(existing);
        }).orElseGet(() -> {
            User user = new User();
            user.setUsername(username);
            user.setEmail(email);
            user.setPassword(passwordEncoder.encode(rawPassword));
            user.setRole(role);
            user.setActive(true);
            user.setFullName(fullName);
            return userRepository.save(user);
        });
    }

    private Subject subject(String code, String name, String department, int credits, String description) {
        Subject s = new Subject();
        s.setCode(code);
        s.setName(name);
        s.setDepartment(department);
        s.setCredits(credits);
        s.setDescription(description);
        return s;
    }

    private Teacher teacher(Long userId, String code, String username, String fullName, String email,
                            String subject, String department, String phone, String hireDate, int avatarIndex) {
        Teacher t = new Teacher();
        t.setUserId(userId);
        t.setTeacherCode(code);
        t.setUsername(username);
        t.setFullName(fullName);
        t.setEmail(email);
        t.setSubject(subject);
        t.setDepartment(department);
        t.setPhone(phone);
        t.setHireDate(hireDate);
        t.setStatus(TeacherStatus.ACTIVE);
        t.setAvatarIndex(avatarIndex);
        return t;
    }

    private Classroom classroom(String name, String grade, String academicYear, String roomNumber, int capacity, Long homeroomTeacherId) {
        Classroom c = new Classroom();
        c.setName(name);
        c.setGrade(grade);
        c.setAcademicYear(academicYear);
        c.setRoomNumber(roomNumber);
        c.setCapacity(capacity);
        c.setHomeroomTeacherId(homeroomTeacherId);
        return c;
    }

    private Student student(Long userId, String code, String username, String fullName, String email,
                            String gradeLevel, String guardianName, String guardianPhone, String dob, int avatarIndex) {
        Student s = new Student();
        s.setUserId(userId);
        s.setStudentCode(code);
        s.setUsername(username);
        s.setFullName(fullName);
        s.setEmail(email);
        s.setGradeLevel(gradeLevel);
        s.setGuardianName(guardianName);
        s.setGuardianPhone(guardianPhone);
        s.setDateOfBirth(dob);
        s.setStatus(StudentStatus.ACTIVE);
        s.setAvatarIndex(avatarIndex);
        return s;
    }

    private Enrollment enrollment(Long studentId, Long classroomId, String date) {
        Enrollment e = new Enrollment();
        e.setStudentId(studentId);
        e.setClassroomId(classroomId);
        e.setEnrolledDate(LocalDate.parse(date));
        e.setStatus(EnrollmentStatus.ENROLLED);
        return e;
    }

    private ClassroomSubject cs(Long classroomId, Long subjectId, Long teacherId, String schedule) {
        ClassroomSubject cs = new ClassroomSubject();
        cs.setClassroomId(classroomId);
        cs.setSubjectId(subjectId);
        cs.setTeacherId(teacherId);
        cs.setSchedule(schedule);
        return cs;
    }

    private Grade grade(Long studentId, Long classroomId, Long subjectId, Long teacherId,
                        String term, String assessmentName, double score, String remarks, String gradedDate) {
        Grade g = new Grade();
        g.setStudentId(studentId);
        g.setClassroomId(classroomId);
        g.setSubjectId(subjectId);
        g.setTeacherId(teacherId);
        g.setTerm(term);
        g.setAssessmentName(assessmentName);
        g.setScore(score);
        g.setMaxScore(100.0);
        g.setLetterGrade(GradeService.computeLetterGrade(score, 100.0));
        g.setRemarks(remarks);
        g.setGradedDate(gradedDate);
        return g;
    }

    private Attendance att(Long studentId, Long classroomId, String date, String checkIn, String checkOut, AttendanceStatus status, String notes) {
        Attendance a = new Attendance();
        a.setStudentId(studentId);
        a.setClassroomId(classroomId);
        a.setDate(LocalDate.parse(date));
        a.setCheckInTime(checkIn);
        a.setCheckOutTime(checkOut);
        a.setStatus(status);
        a.setNotes(notes);
        return a;
    }

    private Announcement ann(String title, String content, AnnouncementCategory category, AnnouncementAudience audience,
                             Long authorId, String authorName, String publishedDate, boolean pinned) {
        Announcement a = new Announcement();
        a.setTitle(title);
        a.setContent(content);
        a.setCategory(category);
        a.setAudience(audience);
        a.setAuthorId(authorId);
        a.setAuthorName(authorName);
        a.setPublishedDate(publishedDate);
        a.setPinned(pinned);
        return a;
    }
}
