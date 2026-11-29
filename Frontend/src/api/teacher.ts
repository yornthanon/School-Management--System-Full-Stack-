import {apiClient} from './axios';
import type {
  Attendance,
  AttendanceStatus,
  Grade,
  TeacherClassSummary,
  TeacherStudentRosterItem,
} from '@/src/types';

export interface TeacherAttendanceSavePayload {
  classroomId: number;
  date: string;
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
  gradedDate?: string;
  records: Array<{
    studentId: number;
    score: number;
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

  getAttendance: async (params: {classroomId?: number; date?: string} = {}): Promise<Attendance[]> => {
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
};
