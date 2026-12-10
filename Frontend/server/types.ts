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

export interface UserRecord {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: Role;
  passwordHash: string;
  active: boolean;
  createdAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface StudentRecord {
  id: number;
  userId?: number;
  studentCode: string;
  username: string;
  fullName: string;
  email: string;
  gender: Gender;
  gradeLevel: string;
  guardianName: string;
  guardianPhone: string;
  dateOfBirth: string;
  address?: string;
  previousSchool?: string;
  admissionDate: string;
  status: StudentStatus;
  avatarIndex: number;
  deletedAt?: string | null;
  createdAt: string;
}

export interface TeacherRecord {
  id: number;
  userId?: number;
  teacherCode: string;
  username: string;
  fullName: string;
  email: string;
  subject: string;
  department: string;
  qualifications: string;
  specialization: string;
  phone: string;
  hireDate: string;
  dateOfBirth?: string;
  status: 'ACTIVE' | 'ON_LEAVE';
  avatarIndex: number;
  deletedAt?: string | null;
  createdAt: string;
}

export interface ParentRecord {
  id: number;
  userId?: number;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  studentIds: number[];
  relationship: string;
  createdAt: string;
}

export interface SubjectRecord {
  id: number;
  code: string;
  name: string;
  department: string;
  educationLevel: EducationLevel | 'ALL';
  gradeRange: string;
  credits: number;
  maxScore: number;
  passingThreshold: number;
  weight: number;
  description: string;
  createdAt: string;
}

export interface ClassroomRecord {
  id: number;
  name: string;
  grade: string;
  educationLevel: EducationLevel;
  stream: AcademicStream;
  attendanceMode: 'DAILY' | 'PER_PERIOD';
  academicYear: string;
  roomNumber: string;
  capacity: number;
  homeroomTeacherId?: number;
  createdAt: string;
}

export interface StudentClassRecord {
  id: number;
  studentId: number;
  classroomId: number;
  enrolledDate: string;
  status: 'ENROLLED' | 'COMPLETED' | 'WITHDRAWN';
}

export interface ClassroomSubjectRecord {
  id: number;
  classroomId: number;
  subjectId: number;
  teacherId?: number;
  schedule: string;
}

export interface GradeRecord {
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
}

export interface AttendanceRecord {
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
  recordedById?: number;
}

export interface AnnouncementRecord {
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

export interface AcademicYearRecord {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface GradingPeriodRecord {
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

export type DayOfWeek = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT';

export interface TimetableSlotRecord {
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
}

export interface HomeroomRemarkRecord {
  id: number;
  classroomId: number;
  studentId: number;
  term: string;
  academicYear: string;
  conduct: 'EXCELLENT' | 'GOOD' | 'SATISFACTORY' | 'NEEDS_IMPROVEMENT';
  remark: string;
  updatedById: number;
  updatedByName: string;
  updatedAt: string;
}

export interface StudyMaterialRecord {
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
}

export interface AuditLogRecord {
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

export interface ExamRecord {
  id: number;
  termId: number;
  termName: string;
  gradeLevel: string;
  subjectId: number;
  examName: string;
  examType: 'MONTHLY' | 'MIDTERM' | 'SEMESTER_1' | 'SEMESTER_2' | 'FINAL' | 'NATIONAL';
  examDate: string;
  startTime: string;
  durationMinutes: number;
  roomNumber: string;
  maxScore: number;
  isActive: boolean;
  createdAt: string;
}

export interface ApplicationRecord {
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

export interface AccountFeeRecord {
  id: number;
  invoiceCode: string;
  studentId: number;
  title: string;
  category: 'TUITION' | 'LAB_FEE' | 'TRANSPORT' | 'EXAM_FEE' | 'UNIFORM';
  academicYear: string;
  amount: number;
  paidAmount: number;
  dueDate: string;
  paidDate?: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE';
}

export interface DatabaseState {
  nextId: number;
  users: UserRecord[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  parents: ParentRecord[];
  subjects: SubjectRecord[];
  classrooms: ClassroomRecord[];
  studentClasses: StudentClassRecord[];
  classroomSubjects: ClassroomSubjectRecord[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  announcements: AnnouncementRecord[];
  academicYears: AcademicYearRecord[];
  gradingPeriods: GradingPeriodRecord[];
  gradingRules: GradingRulesConfig;
  timetableSlots: TimetableSlotRecord[];
  homeroomRemarks: HomeroomRemarkRecord[];
  studyMaterials: StudyMaterialRecord[];
  auditLogs: AuditLogRecord[];
  exams: ExamRecord[];
  applications: ApplicationRecord[];
  accounts: AccountFeeRecord[];
}
