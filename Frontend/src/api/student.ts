import {apiClient} from './axios';
import type {
  Attendance,
  Grade,
  StudentAttendanceSummary,
  StudentProfileResponse,
  StudentReportCard,
} from '@/src/types';

export const studentApi = {
  getMe: async () => {
    const {data} = await apiClient.get<StudentProfileResponse>('/student/me');
    return data;
  },

  getMyAttendance: async (month?: string, period?: string) => {
    const params: Record<string, string> = {};
    if (month) params.month = month;
    if (period) params.period = period;
    const {data} = await apiClient.get<Attendance[]>('/student/me/attendance', {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
    return data;
  },

  getMyAttendanceSummary: async (month?: string, period?: string) => {
    const params: Record<string, string> = {};
    if (month) params.month = month;
    if (period) params.period = period;
    const {data} = await apiClient.get<StudentAttendanceSummary>('/student/me/attendance/summary', {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
    return data;
  },

  getMyGrades: async () => {
    const {data} = await apiClient.get<Grade[]>('/student/me/grades');
    return data;
  },

  getMyReportCard: async (params: {term?: string; month?: string} = {}) => {
    const {data} = await apiClient.get<StudentReportCard>('/student/me/report-card', {params});
    return data;
  },
};
