import {apiClient} from './axios';
import type {
  Attendance,
  Grade,
  StudentAttendanceSummary,
  StudentProfileResponse,
} from '@/src/types';

export const studentApi = {
  getMe: async () => {
    const {data} = await apiClient.get<StudentProfileResponse>('/student/me');
    return data;
  },

  getMyAttendance: async (month?: string) => {
    const {data} = await apiClient.get<Attendance[]>('/student/me/attendance', {
      params: month ? {month} : undefined,
    });
    return data;
  },

  getMyAttendanceSummary: async (month?: string) => {
    const {data} = await apiClient.get<StudentAttendanceSummary>('/student/me/attendance/summary', {
      params: month ? {month} : undefined,
    });
    return data;
  },

  getMyGrades: async () => {
    const {data} = await apiClient.get<Grade[]>('/student/me/grades');
    return data;
  },
};
