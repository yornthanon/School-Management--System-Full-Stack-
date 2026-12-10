import {apiClient} from './axios';
import type {
  Attendance,
  AttendanceStatus,
  Grade,
  HomeroomClassSummary,
  HomeroomCompositeResponse,
  Teacher,
  TeacherClassSummary,
  TeacherStudentRosterItem,
} from '@/src/types';

export interface TeacherAttendanceSavePayload {
  classroomId: number;
  date: string;
  periodNumber?: number;
  subjectId?: number;
  records: Array<{
    studentId: number;
    status: AttendanceStatus;
    notes?: string;
  }>;
}

export interface TeacherGradesSavePayload {
  classroomId: number;
  subjectId: number;
  assessmentName: string;
  term?: string;
  periodId?: number;
  gradedDate?: string;
  records: Array<{
    studentId: number;
    score: number;
    competencyRating?: string;
    conductRating?: string;
    remarks?: string;
  }>;
}

export const teacherApi = {
  getClasses: async (): Promise<TeacherClassSummary[]> => {
    const {data} = await apiClient.get<TeacherClassSummary[]>('/teacher/classes');
    return data;
  },

  getClassStudents: async (classroomId: number): Promise<TeacherStudentRosterItem[]> => {
    const {data} = await apiClient.get<TeacherStudentRosterItem[]>(
      `/teacher/classes/${classroomId}/students`,
    );
    return data;
  },

  getAttendance: async (params: {
    classroomId?: number;
    date?: string;
    periodNumber?: number;
  } = {}): Promise<Attendance[]> => {
    const {data} = await apiClient.get<Attendance[]>('/teacher/attendance', {params});
    return data;
  },

  saveAttendance: async (
    payload: TeacherAttendanceSavePayload,
  ): Promise<{updatedCount: number; createdCount: number; records: Attendance[]}> => {
    const {data} = await apiClient.put<{
      updatedCount: number;
      createdCount: number;
      records: Attendance[];
    }>('/teacher/attendance', payload);
    return data;
  },

  getGrades: async (params: {
    classroomId?: number;
    subjectId?: number;
    assessmentName?: string;
    term?: string;
  }): Promise<Grade[]> => {
    const {data} = await apiClient.get<Grade[]>('/teacher/grades', {params});
    return data;
  },

  saveGrades: async (
    payload: TeacherGradesSavePayload,
  ): Promise<{updatedCount: number; createdCount: number; records: Grade[]}> => {
    const {data} = await apiClient.put<{
      updatedCount: number;
      createdCount: number;
      records: Grade[];
    }>('/teacher/grades', payload);
    return data;
  },

  getHomeroomClasses: async (): Promise<HomeroomClassSummary[]> => {
    const {data} = await apiClient.get<HomeroomClassSummary[]>('/teacher/homeroom/classes');
    return data;
  },

  getHomeroomComposite: async (
    classroomId: number,
    term = 'Semester 1',
  ): Promise<HomeroomCompositeResponse> => {
    const {data} = await apiClient.get<HomeroomCompositeResponse>('/teacher/homeroom/composite', {
      params: {classroomId, term},
    });
    return data;
  },

  saveHomeroomRemark: async (payload: {
    classroomId: number;
    studentId: number;
    term: string;
    conduct: 'EXCELLENT' | 'GOOD' | 'SATISFACTORY' | 'NEEDS_IMPROVEMENT';
    remark: string;
  }) => {
    const {data} = await apiClient.put('/teacher/homeroom/remarks', payload);
    return data;
  },

  update: async (id: number, payload: Partial<Teacher>): Promise<Teacher> => {
    const {data} = await apiClient.put<Teacher>(`/teacher/${id}`, payload);
    return data;
  },
};
