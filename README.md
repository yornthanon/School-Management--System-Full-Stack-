# School Management System - Full Stack

ប្រអប់គ្រប់គ្រងសាលា វិទ្យាល័យ Full Stack ដែលមាន Backend (Spring Boot, Java 21) និង Frontend (Node.js, Vite).

## ប្រភេទប្រអប់ (Tech Stack)

| គ្រប់គ្រង | ប្រើសម្រាប់ |
|----------|----------|
| Backend | Spring Boot 3.4.1, Java 21, Spring Data JPA, Spring Security, Flyway, H2/PostgreSQL |
| Frontend | Node.js, Express, Vite |
| Build Tool | Gradle |
| Database Migration | Flyway (V1–V20) |
| API Docs | Swagger UI (`/swagger-ui.html`) |

## របៀប Clone យល់ដឹងនឹងគ្រប់គ្រងក្នុងគណនី

### 1. Clone repository
```bash
git clone https://github.com/yornthanon/School-Management--System-Full-Stack-.git
cd School-Management--System-Full-Stack-
```

### 2. Run Backend (Spring Boot)
Backend ដែលមាននៅក្នុង folder `Backend/` អាចដើរបានដោយ:

```bash
cd Backend
./gradlew bootRun
```

Backend នឹងដើរនៅក្នុង port `8080`:
- API: `http://localhost:8080`
- H2 Console: `http://localhost:8080/h2-console`
- Swagger UI: `http://localhost:8080/swagger-ui.html`

តំណាងត្រាយ (Database): ប្រើ H2 database ដោយគ្រប់គ្រងទំព័រ `./data/school-management` (មិនត្រូវកំណត់ដំណាក់បន្ទាប់ទឹកប្រាក់អាចដើម្បីប្រើបន្ទាប់ដល់បច្ចុប្បន្នមួយ)

### 3. Run Frontend
Terminal ផ្ទុកថ្មីមួយ:

```bash
cd /Users/yornthanon/School-Management-System-Full-Stack
npm run dev
```

ឬ:
```bash
cd Frontend
npm run dev
```

Frontend នឹងដើរនៅក្នុង port `3000`:
- App: `http://localhost:3000`

តាមប្រវត្តិ `.env` នៃ Frontend ត្រូវការមាន:
```
SPRING_API_URL=http://localhost:8080
```

## បញ្ជាក់គណនីសម្រាប់ពិនិត្យ (Demo Accounts)

បន្តបន្ទាប់ Flyway migration នឹងបញ្ចូលគណនីពិនិត្យដែលមាននៅក្នុង database:

| Role | Username | Password | Email |
|------|----------|----------|-------|
| Admin | `admin` | `admin123` | `admin@school.local` |
| Teacher | `claire.bennett` | `teacher123` | `claire.bennett@scholara.edu` |
| Student | `liam.carter` | `student123` | `liam.carter@student.scholara.edu` |

## ប្រអប់ចំនួនដែលមាននៅក្នុង Backend

### `com/school/k12/` (សាលាទី១-១២)
- `GradeLevel` - ថ្នាក់សិក្សា (Grade 1-12)
- `Term` - តុល្យខែ / មាសក្រោយ
- `CourseSchedule` - កាលវិភាគរៀន
- `Exam` - ការធ្វើការណ៍
- `Timetable` - កាលវិភាគរៀនតាមថ្ងៃ

### `com/school/student/` (សិស្ស)
- `Student` - ប្រអប់សិស្ស
- `StudentHistory` - បᾞរិយប័ត្រសិស្ស
- `StudentPreviousSchool` - សាលាក្រោមមុខរបស់សិស្ស

### `com/school/teacher/` (គ្រូ)
- `TeacherSubject` - គ្រូនឹងមុខរូបរៀន

### `com/school/attendance/` (សងរបស់សិស្ស)
- `Attendance` - សងរបស់សិស្ស

### `com/school/enrollment/` (ចូលរៀន)
- `Enrollment` - ការចូលរៀនសិស្ស

### `com/school/grade/` (អត្តសដ្ឋានសិស្ស)
- `Score` - អត្តសដ្ឋានសិស្ស
- `ReportCard` - រូបថតុសំរាប់សិស្ស

### `com/school/user/` (អ្នកប្រើ)
- `User` - Admin, Teacher, Student

### `com/school/auth/` (បញ្ចូលគណនា)
- Login, Register, JWT token

### `com/school/file/` (អាប់ឡូតឯកសារ)
- `FileUpload` - អាប់ឡូតឯកសាររបស់សិស្ស / គ្រូ

## បញ្ជាក់ API ចូលរ្យ (Endpoints ចម្ងាយប៉ុន្ត្នា)

| Method | URL | ប្រើសម្រាប់ |
|--------|-----|-----------|
| POST | `/api/auth/login` | ចូលបន្ទាប់ |
| GET | `/api/k12/timetables` | មើលកាលវិភាគរៀន |
| GET | `/api/k12/timetables/classroom/{id}` | កាលវិភាគតាមថ្នាក់ |
| GET | `/api/k12/timetables/teacher/{id}` | កាលវិភាគតាមគ្រូ |
| POST | `/api/files/upload` | អាប់ឡូតឯកសារ |
| GET | `/api/files/entity/{type}/{id}` | មើលឯកសារតាម entity |
| GET | `/api/files/download/{fileName}` | ទាញយកឯកសារ |

## បន្តធ្វើបន្តដោយស្វ័យប្រួល

បើអ្នកចង់បន្តធ្វើបន្តនៅក្នុង project នេះ:

1. Clone code ដោយប្រើការដឹងនឹងក្នុងការ Clone ខាងលើ
2. Run Backend: `./gradlew bootRun` (នៅក្នុង folder `Backend/`)
3. Run Frontend: `npm run dev` (នៅក្នុង folder `Frontend/`)
4. Test login ដោយប្រើគណនីពិនិត្យក្នុងការបញ្ជាក់ខាងលើ
5. Test API ដោយបើក `http://localhost:8080/swagger-ui.html`

## បញ្ជាក់គ្រប់គ្រងការ Commit (Git)

```bash
git add .
git commit -m "Your commit message"
git push origin main
```

## ការគ្រប់គ្រងគំរូប្អអរនា (Folder Structure)

```
School-Management-System-Full-Stack/
├── Backend/
│   ├── src/main/java/com/school/
│   │   ├── announcement/
│   │   ├── attendance/
│   │   ├── auth/
│   │   ├── classroom/
│   │   ├── classroomsubject/
│   │   ├── common/
│   │   ├── config/
│   │   ├── dashboard/
│   │   ├── enrollment/
│   │   ├── file/              # FileUpload feature (ថ្មី)
│   │   ├── grade/
│   │   ├── k12/               # K12 academic modules (ថ្មី)
│   │   ├── student/
│   │   ├── subject/
│   │   ├── teacher/
│   │   └── user/
│   └── src/main/resources/db/migration/
│       ├── V1__init.sql
│       ├── ...
│       └── V20__create_file_uploads.sql
├── Frontend/
├── public/
└── README.md
```

## អ្នកអភិបាល (License)

គ្រប់គ្រងសាលា - Full Stack Project

---

បើមានបញ្ហាអ្វីអោយបង្ញឹងអាចបង្ញឹងមើលនូវរូបគ្រប់គ្រងដំណាក់បន្ទាប់ទឹកប្រាក់ (ERD) ដោយស្វ័យប្រួលគ្រប់គ្រងការធ្វើរបៀងមួយ។