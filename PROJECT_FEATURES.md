# School Management System — Project Overview & Features

## 1. Project Summary

The **School Management System** is a full-stack web application designed to manage academic and administrative operations for K-12 schools (Grades 1–12). It provides role-based access for **Admin**, **Teacher**, and **Student** users, covering core functions such as enrollment, attendance, grading, timetable scheduling, examinations, file management, and communication.

### Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Backend** | Spring Boot 3.4.1, Java 21 | REST API, business logic, security |
| **Database** | H2 (dev) / PostgreSQL (prod) | Relational data storage |
| **Migration** | Flyway | Database schema versioning (V1–V21) |
| **Security** | Spring Security, JWT | Authentication and authorization |
| **API Docs** | SpringDoc OpenAPI / Swagger UI | Interactive API documentation |
| **Frontend** | Node.js, Express, Vite, React 19 | User interface and API proxy |
| **Styling** | Tailwind CSS | Responsive UI components |
| **Build Tool** | Gradle | Backend build and dependency management |

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT (Frontend)                        │
│  React 19 + Tailwind CSS (Port 3000)                        │
│  ├── Login / Register                                       │
│  ├── Admin Dashboard                                        │
│  ├── Teacher Portal                                         │
│  └── Student Portal                                         │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP/JSON (REST API)
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                 BACKEND (Spring Boot)                       │
│  Spring Boot 3.4.1 + Java 21 (Port 8080)                    │
│  ├── Spring Security + JWT                                  │
│  ├── REST Controllers                                       │
│  ├── Service Layer                                          │
│  └── JPA Repositories                                       │
└──────────────────────┬──────────────────────────────────────┘
                       │ JDBC
                       ▼
┌─────────────────────────────────────────────────────────────┐
│              DATABASE (H2 / PostgreSQL)                     │
│  Flyway Migrations V1–V21                                   │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Backend Modules & Features

### 3.1 User Management (`com/school/user`, `com/school/auth`)

| Feature | Description |
|---------|-------------|
| **Role-Based Access** | Admin, Teacher, Student roles with granular permissions |
| **Authentication** | JWT-based login via username or email |
| **Registration** | Student self-registration; Admin registration (restricted) |
| **Profile Management** | View and update user profile (name, email, phone, address, DOB, gender) |
| **Account Status** | Active / Inactive user accounts |

**Admin Credentials (seeded):**
- Username: `yornthanon`
- Email: `yornthanon@gmail.com`
- Password: `12345678`
- Role: ADMIN

### 3.2 Student Management (`com/school/student`)

| Feature | Description |
|---------|-------------|
| **Student Profiles** | Student code, full name, email, grade level, guardian info, DOB, address |
| **Enrollment History** | Track student enrollment events across academic years |
| **Previous Schools** | Record of schools attended before joining |
| **Avatar Selection** | Visual avatar index for student identification |

### 3.3 Enrollment & Classroom (`com/school/enrollment`, `com/school/classroom`)

| Feature | Description |
|---------|-------------|
| **Classroom Sections** | Grade-level sections (e.g., Grade 10-A, 10-B) with capacity limits |
| **Student Enrollment** | Enroll students into classrooms with start/end dates |
| **Batch Enrollment** | Enroll multiple students at once |
| **Capacity Management** | Prevent over-enrollment beyond classroom capacity |
| **Transfer Students** | Move students between classrooms |
| **Academic Year Tracking** | Link enrollments to specific academic years and grade levels |

### 3.4 Academic Structure (`com/school/k12`)

| Feature | Description |
|---------|-------------|
| **Grade Levels** | Grade 1 through Grade 12 with codes and sort order |
| **Academic Years** | Multi-year academic calendar (e.g., 2024–2025) |
| **Terms/Semesters** | Term 1, 2, 3 within each academic year with date ranges |
| **Subjects** | Subject codes, names, credit hours, grade-level assignments |
| **Teacher Assignments** | Link teachers to subjects and grade levels |

### 3.5 Timetable & Scheduling (`com/school/k12/timetables`)

| Feature | Description |
|---------|-------------|
| **Weekly Timetable** | Day-of-week and period-based scheduling |
| **Classroom Assignment** | Assign rooms to classes |
| **Teacher Scheduling** | View teacher timetables |
| **Subject Scheduling** | View subject timetables |
| **Time Slots** | Start and end times for each period |

### 3.6 Attendance Management (`com/school/attendance`)

| Feature | Description |
|---------|-------------|
| **Daily Attendance** | Mark students as Present, Absent, Late, or Excused |
| **Check-in/Check-out** | Record time-in and time-out |
| **Attendance Reports** | View attendance by student, classroom, date, or term |
| **Attendance Statistics** | Calculate present/absent/late/excused counts and rates |
| **Bulk Attendance** | Save attendance for entire classroom at once |

### 3.7 Grading & Assessment (`com/school/grade`)

| Feature | Description |
|---------|-------------|
| **Score Entry** | Enter scores by student, subject, term, and assessment type |
| **Assessment Types** | Quiz, Assignment, Midterm, Final, Project, etc. |
| **Weighted Grading** | Configurable weight percentages per assessment type |
| **Letter Grades** | Automatic letter grade computation (A, B, C, D, F) |
| **Grade Points** | GPA calculation support |
| **Report Cards** | Generate report cards with total scores, averages, and class rankings |
| **Teacher Comments** | Add remarks per subject on report cards |

### 3.8 Examinations (`com/school/k12/exams`)

| Feature | Description |
|---------|-------------|
| **Exam Scheduling** | Schedule exams by term, grade level, and subject |
| **Exam Types** | Midterm, Final, Quiz, etc. |
| **Max Score** | Configure maximum achievable score per exam |
| **Exam Dates** | Track exam scheduling calendar |

### 3.9 File Management (`com/school/file`)

| Feature | Description |
|---------|-------------|
| **File Upload** | Upload documents (PDF, images, etc.) via REST API |
| **File Storage** | Local file system storage with UUID-based filenames |
| **File Download** | Download uploaded files by filename |
| **Entity Association** | Link files to students, teachers, or other entities |
| **Metadata Tracking** | Store original filename, content type, file size, upload date |

### 3.10 Communication & Notifications

| Feature | Description |
|---------|-------------|
| **Email (SMTP)** | Gmail SMTP integration for outgoing notifications |
| **Announcements** | System-wide announcements with categories and audiences |
| **Notifications** | In-app notification system for users |

### 3.11 Dashboard & Analytics (`com/school/dashboard`)

| Feature | Description |
|---------|-------------|
| **School Overview** | Summary statistics for students, teachers, classrooms |
| **Grade Analytics** | Performance trends by subject and term |
| **Attendance Analytics** | Attendance rate visualization |
| **Enrollment Reports** | Enrollment counts by grade and academic year |

---

## 4. API Endpoints

| Module | Endpoint | Method | Description |
|--------|----------|--------|-------------|
| Auth | `/api/auth/login` | POST | Authenticate user and return JWT |
| Auth | `/api/auth/register` | POST | Register new student |
| Auth | `/api/auth/setup-admin` | POST | Initial admin setup |
| Auth | `/api/auth/me` | GET | Get current user profile |
| Timetable | `/api/k12/timetables` | GET/POST | List or create timetable entries |
| Timetable | `/api/k12/timetables/classroom/{id}` | GET | Timetable by classroom |
| Timetable | `/api/k12/timetables/teacher/{id}` | GET | Timetable by teacher |
| File | `/api/files/upload` | POST | Upload file |
| File | `/api/files/entity/{type}/{id}` | GET | Get files by entity |
| File | `/api/files/download/{name}` | GET | Download file |

Swagger UI available at: `http://localhost:8080/swagger-ui.html`

---

## 5. Database Schema (ERD Summary)

Core tables include:
- `users` — System users (Admin, Teacher, Student)
- `students` — Student profiles linked to users
- `teachers` — Teacher profiles linked to users
- `classrooms` — Class sections with capacity
- `enrollments` — Student classroom enrollments
- `grade_levels` — Grades 1–12
- `terms` — Academic terms/semesters
- `subjects` — Academic subjects
- `attendances` — Daily attendance records
- `scores` — Student assessment scores
- `report_cards` — Generated report cards
- `exams` — Scheduled examinations
- `timetables` — Weekly class schedules
- `file_uploads` — Uploaded file metadata
- `teacher_subjects` — Teacher-subject assignments

21 Flyway migration scripts manage schema evolution (V1–V21).

---

## 6. Getting Started

### Prerequisites
- Java 21+
- Node.js 18+
- Gradle

### Backend
```bash
cd Backend
./gradlew bootRun
# Server: http://localhost:8080
# Swagger UI: http://localhost:8080/swagger-ui.html
# H2 Console: http://localhost:8080/h2-console
```

### Frontend
```bash
cd /Users/yornthanon/School-Management-System-Full-Stack
npm run dev
# App: http://localhost:3000
```

### Default Login
| Role | Username | Password |
|------|----------|----------|
| Admin | yornthanon | 12345678 |
| Teacher | claire.bennett | teacher123 |
| Student | liam.carter | student123 |

---
