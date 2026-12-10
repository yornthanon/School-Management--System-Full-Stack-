export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

export type EducationLevel = 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY';

export type AcademicStream = 'GENERAL' | 'SCIENCE' | 'SOCIAL_SCIENCE';

export type StudentStatus =
  | 'ACTIVE'
  | 'INACTIVE'
  | 'SUSPENDED'
  | 'TRANSFERRED'
  | 'DROPPED'
  | 'GRADUATED';

export type Gender = 'MALE' | 'FEMALE';

export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';

export interface User {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: Role;
  active?: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ApiErrorShape {
  status?: number;
  error?: string;
  message: string;
  details?: Record<string, string>;
  path?: string;
  timestamp?: string;
}

export interface Student {
  id: number;
  userId?: number;
  studentCode: string;
  username: string;
  fullName: string;
  email: string;
  gender?: Gender;
  gradeLevel: string;
  educationLevel?: string;
  guardianName: string;
  guardianPhone: string;
  dateOfBirth: string;
  address?: string;
  admissionDate?: string;
  status: StudentStatus;
  avatarIndex?: number;
  classroomId?: number | null;
  classroomName?: string;
  previousSchool?: string;
  deletedAt?: string;
  createdAt?: string;
}

export interface Teacher {
  id: number;
  userId?: number;
  teacherCode: string;
  username: string;
  fullName: string;
  email: string;
  subject: string;
  department: string;
  qualifications?: string;
  specialization?: string;
  phone: string;
  hireDate: string;
  dateOfBirth?: string;
  status: 'ACTIVE' | 'ON_LEAVE';
  avatarIndex?: number;
  deletedAt?: string;
  createdAt?: string;
}

export interface Parent {
  id: number;
  userId?: number;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  studentIds: number[];
  studentNames?: string[];
  students?: Student[];
  relationship: string;
  createdAt?: string;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  department: string;
  educationLevel?: EducationLevel | 'ALL';
  gradeRange?: string;
  credits: number;
  maxScore?: number;
  passingThreshold?: number;
  weight?: number;
  description: string;
  createdAt?: string;
}

export interface Classroom {
  id: number;
  name: string;
  grade: string;
  educationLevel?: EducationLevel;
  stream?: AcademicStream;
  attendanceMode?: 'DAILY' | 'PER_PERIOD';
  academicYear: string;
  roomNumber: string;
  capacity: number;
  homeroomTeacherId?: number;
  homeroomTeacherName?: string;
  studentCount?: number;
  imageUrl?: string;
  createdAt?: string;
}

export interface StudentClassEnrollment {
  id: number;
  studentId: number;
  classroomId: number;
  gradeLevelId?: number;
  academicYearId?: number;
  enrolledDate: string;
  startDate?: string;
  endDate?: string;
  status: 'ENROLLED' | 'COMPLETED' | 'WITHDRAWN';
  studentName?: string;
  studentCode?: string;
  classroomName?: string;
  grade?: string;
  academicYear?: string;
}

export interface ClassroomSubject {
  id: number;
  classroomId: number;
  subjectId: number;
  teacherId?: number;
  schedule: string;
  classroomName?: string;
  subjectName?: string;
  subjectCode?: string;
  teacherName?: string;
}

export interface Grade {
  id: number;
  studentId: number;
  classroomId: number;
  subjectId: number;
  teacherId?: number;
  periodId?: number;
  term: string;
  assessmentName: string;
  score: number;
  maxScore: number;
  letterGrade: string;
  competencyRating?: string;
  conductRating?: string;
  remarks: string;
  gradedDate: string;
  studentName?: string;
  studentCode?: string;
  classroomName?: string;
  subjectName?: string;
  subjectCode?: string;
  subjectWeight?: number;
  weight?: number;
}

export interface Attendance {
  id: number;
  studentId: number;
  classroomId: number;
  subjectId?: number;
  periodNumber?: number;
  date: string;
  checkInTime: string;
  checkOutTime: string;
  status: AttendanceStatus;
  notes: string;
  studentName?: string;
  studentCode?: string;
  avatarIndex?: number;
  classroomName?: string;
  subjectName?: string;
  enrollmentId?: number;
  termId?: number;
  recordedById?: number;
  isActive?: boolean;
  deletedAt?: string;
  createdBy?: number;
  updatedBy?: number;
}

export interface Announcement {
  id: number;
  title: string;
  content: string;
  category: 'ACADEMIC' | 'EVENT' | 'URGENT' | 'GENERAL';
  audience: 'ALL' | 'TEACHERS' | 'STUDENTS';
  classroomId?: number | null;
  authorId: number;
  authorName: string;
  publishedDate: string;
  pinned: boolean;
}

export interface ClassroomOccupancySummary {
  id: number;
  name: string;
  grade: string;
  educationLevel?: EducationLevel;
  stream?: AcademicStream;
  roomNumber: string;
  homeroomTeacherName: string;
  enrolled: number;
  capacity: number;
}

export interface PendingOperationalAlert {
  type: 'MISSING_ATTENDANCE' | 'UNSUBMITTED_GRADES';
  classroomId: number;
  classroomName: string;
  subjectName?: string;
  message: string;
}

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalTeachers: number;
  activeTeachers: number;
  totalSubjects: number;
  totalClassrooms: number;
  totalEnrollments: number;
  activeEnrollments: number;
  totalCapacity: number;
  totalUsers: number;
  studentsByLevel?: {
    PRIMARY: number;
    LOWER_SECONDARY: number;
    UPPER_SECONDARY: number;
  };
  studentsByGender?: {
    MALE: number;
    FEMALE: number;
  };
  todayAttendanceRate?: number;
  pendingAlerts?: PendingOperationalAlert[];
  attendanceSummary: {
    present: number;
    late: number;
    absent: number;
    excused: number;
    total: number;
    rate: number;
  };
  classroomOccupancy: ClassroomOccupancySummary[];
}

export interface AcademicYear {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface GradingPeriod {
  id: number;
  academicYearId: number;
  academicYear: string;
  name: string;
  type: 'MONTHLY' | 'SEMESTER_1' | 'SEMESTER_2' | 'ANNUAL';
  monthPrefix?: string;
  startDate: string;
  endDate: string;
  attendanceLocked: boolean;
  gradesLocked: boolean;
}

export interface GradingScaleThreshold {
  letter: 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
  minPercent: number;
  label: string;
}

export interface GradingRulesConfig {
  scale: GradingScaleThreshold[];
  passingPercent: number;
  primaryCompetencyLabels: string[];
}

export interface TimetableSlot {
  id: number;
  academicYear: string;
  classroomId: number;
  dayOfWeek: DayOfWeek;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectId: number;
  teacherId: number;
  roomNumber: string;
  classroomName?: string;
  grade?: string;
  educationLevel?: EducationLevel;
  subjectName?: string;
  subjectCode?: string;
  teacherName?: string;
}

export interface HomeroomClassSummary extends Classroom {
  studentCount: number;
}

export interface HomeroomCompositeResponse {
  classroom: {
    id: number;
    name: string;
    grade: string;
    educationLevel: EducationLevel;
    stream: AcademicStream;
    academicYear: string;
  };
  term: string;
  subjects: Array<{
    subjectId: number;
    subjectCode: string;
    subjectName: string;
    weight: number;
    maxScore: number;
  }>;
  rows: Array<{
    studentId: number;
    studentCode: string;
    studentName: string;
    gender: Gender;
    subjectScores: Record<number, {average: number | null; letter: string}>;
    totalScore: number;
    weightedAverage: number | null;
    letterGrade: string;
    rank: number | null;
    attendance: {
      present: number;
      late: number;
      absent: number;
      excused: number;
      total: number;
    };
    conduct: 'EXCELLENT' | 'GOOD' | 'SATISFACTORY' | 'NEEDS_IMPROVEMENT';
    homeroomRemark: string;
  }>;
}

export interface StudyMaterial {
  id: number;
  classroomId: number;
  subjectId?: number;
  teacherId: number;
  teacherName: string;
  title: string;
  description: string;
  resourceType: 'PDF' | 'LINK' | 'DOCUMENT';
  resourceUrl: string;
  publishedDate: string;
  classroomName?: string;
  subjectName?: string;
  subjectCode?: string;
}

export interface StudentReportCard {
  generatedAt: string;
  term: string;
  month: string | null;
  student: {
    id: number;
    studentCode: string;
    fullName: string;
    gender: Gender;
    dateOfBirth: string;
    gradeLevel: string;
    status: StudentStatus;
  };
  classroom: {
    id: number;
    name: string;
    grade: string;
    educationLevel: EducationLevel;
    stream: AcademicStream;
    academicYear: string;
    homeroomTeacherName: string;
  } | null;
  subjects: Array<{
    subjectId: number;
    subjectCode: string;
    subjectName: string;
    weight: number;
    average: number;
    weightedPoints: number;
    letterGrade: string;
    passed: boolean;
    competencyRating: string | null;
    conductRating: string | null;
    teacherRemark: string;
  }>;
  summary: {
    totalScore: number;
    weightedAverage: number | null;
    letterGrade: string;
    classRank: number | null;
    classSize: number;
  };
  attendance: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    attendanceRate: number;
  };
  homeroomFeedback: {
    conduct: 'EXCELLENT' | 'GOOD' | 'SATISFACTORY' | 'NEEDS_IMPROVEMENT';
    remark: string;
    updatedByName: string;
    updatedAt: string;
  } | null;
}

export interface AuditLog {
  id: number;
  timestamp: string;
  actorId: number;
  actorName: string;
  actorRole: Role;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}

export interface TeacherClassSubject {
  classroomSubjectId: number;
  subjectId: number;
  subjectCode: string;
  subjectName: string;
  schedule: string;
  maxScore?: number;
  weight?: number;
}

export interface TeacherClassSummary {
  classroomId: number;
  classroomName: string;
  grade: string;
  educationLevel?: EducationLevel;
  stream?: AcademicStream;
  attendanceMode?: 'DAILY' | 'PER_PERIOD';
  academicYear: string;
  roomNumber: string;
  capacity: number;
  studentCount: number;
  isHomeroom?: boolean;
  subjects: TeacherClassSubject[];
}

export interface TeacherStudentRosterItem {
  id: number;
  studentCode: string;
  fullName: string;
  email: string;
  gradeLevel: string;
  guardianName: string;
  guardianPhone: string;
  avatarIndex?: number;
  enrolledDate: string;
}

export interface StudentAttendanceSummary {
  month: string | null;
  period?: string | null;
  total: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  attended: number;
  attendanceRate: number;
}

export interface StudentProfileResponse extends Student {
  homeroomTeacherName?: string;
  educationLevel?: EducationLevel;
  stream?: AcademicStream;
  enrolledClassrooms: Array<{
    enrollmentId: number;
    classroomId: number;
    classroomName: string;
    grade: string;
    educationLevel?: EducationLevel;
    stream?: AcademicStream;
    academicYear: string;
    homeroomTeacherName?: string;
    enrolledDate: string;
    status: string;
  }>;
}

export interface ApplicationItem {
  id: number;
  applicationCode: string;
  applicantName: string;
  email: string;
  phone: string;
  gender: Gender;
  dateOfBirth: string;
  targetGrade: string;
  previousSchool: string;
  guardianName: string;
  guardianPhone: string;
  submittedDate: string;
  status: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  notes: string;
}

export interface Exam {
  id: number;
  termId: number;
  termName: string;
  gradeLevel: string;
  subjectId: number;
  subjectName?: string;
  subjectCode?: string;
  examName: string;
  examType: 'MONTHLY' | 'MIDTERM' | 'SEMESTER_1' | 'SEMESTER_2' | 'FINAL' | 'NATIONAL';
  examDate: string;
  startTime: string;
  durationMinutes: number;
  roomNumber: string;
  maxScore: number;
  isActive: boolean;
  createdAt?: string;
}

export interface AccountFee {
  id: number;
  invoiceCode: string;
  studentId: number;
  studentName?: string;
  studentCode?: string;
  title: string;
  category: 'TUITION' | 'LAB_FEE' | 'TRANSPORT' | 'EXAM_FEE' | 'UNIFORM';
  academicYear: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  paidDate?: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
}

export interface AccountSummary {
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  overdueCount: number;
}

export interface DesignationStudent {
  rank: number;
  studentId: number;
  studentCode: string;
  fullName: string;
  gradeLevel: string;
  educationLevel: EducationLevel;
  classroomName: string;
  averageScore: number;
  letterGrade: string;
  attendanceRate: number;
  subjectCount: number;
}

export interface DesignationResponse {
  term: string;
  academicYear: string;
  availableGrades: string[];
  overallTop5: DesignationStudent[];
  byLevel: {
    PRIMARY: DesignationStudent[];
    LOWER_SECONDARY: DesignationStudent[];
    UPPER_SECONDARY: DesignationStudent[];
  };
  byGrade: Record<string, DesignationStudent[]>;
  topAttendance5: DesignationStudent[];
  honorRoll: DesignationStudent[];
}

