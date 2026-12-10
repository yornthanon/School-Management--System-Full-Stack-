import {apiClient} from './axios';
import type {
  AcademicYear,
  AuditLog,
  GradingPeriod,
  GradingRulesConfig,
  PageResponse,
} from '@/src/types';

export const academicApi = {
  listYears: async (): Promise<AcademicYear[]> => {
    const {data} = await apiClient.get<AcademicYear[]>('/academic/years');
    return data;
  },
  createYear: async (payload: {
    name: string;
    startDate: string;
    endDate: string;
    active?: boolean;
  }): Promise<AcademicYear> => {
    const {data} = await apiClient.post<AcademicYear>('/academic/years', payload);
    return data;
  },
  activateYear: async (id: number): Promise<AcademicYear> => {
    const {data} = await apiClient.put<AcademicYear>(`/academic/years/${id}/activate`);
    return data;
  },

  listPeriods: async (academicYear?: string): Promise<GradingPeriod[]> => {
    const {data} = await apiClient.get<GradingPeriod[]>('/academic/periods', {
      params: academicYear ? {academicYear} : undefined,
    });
    return data;
  },
  createPeriod: async (payload: {
    academicYear?: string;
    name: string;
    type: 'MONTHLY' | 'SEMESTER_1' | 'SEMESTER_2' | 'ANNUAL';
    monthPrefix?: string;
    startDate: string;
    endDate: string;
  }): Promise<GradingPeriod> => {
    const {data} = await apiClient.post<GradingPeriod>('/academic/periods', payload);
    return data;
  },
  setPeriodLock: async (
    id: number,
    payload: {attendanceLocked?: boolean; gradesLocked?: boolean},
  ): Promise<GradingPeriod> => {
    const {data} = await apiClient.put<GradingPeriod>(`/academic/periods/${id}/lock`, payload);
    return data;
  },

  getGradingRules: async (): Promise<GradingRulesConfig> => {
    const {data} = await apiClient.get<GradingRulesConfig>('/academic/grading-rules');
    return data;
  },
  updateGradingRules: async (payload: Partial<GradingRulesConfig>): Promise<GradingRulesConfig> => {
    const {data} = await apiClient.put<GradingRulesConfig>('/academic/grading-rules', payload);
    return data;
  },

  promoteStudents: async (payload: {
    sourceClassroomId: number;
    targetClassroomId?: number;
    graduate?: boolean;
    studentIds: number[];
  }): Promise<{promotedCount: number; promotedStudents: string[]; errors: string[]}> => {
    const {data} = await apiClient.post<{
      promotedCount: number;
      promotedStudents: string[];
      errors: string[];
    }>('/admin/promotions', payload);
    return data;
  },

  getAuditLogs: async (params: {
    page?: number;
    size?: number;
    search?: string;
    action?: string;
    actorRole?: string;
  } = {}): Promise<PageResponse<AuditLog>> => {
    const {data} = await apiClient.get<PageResponse<AuditLog>>('/admin/audit-logs', {params});
    return data;
  },
};
