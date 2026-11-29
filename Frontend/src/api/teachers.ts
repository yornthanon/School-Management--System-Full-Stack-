import {apiClient} from './axios';
import type {PageResponse, Teacher} from '@/src/types';

export interface TeacherQueryParams {
  page?: number;
  size?: number;
  sort?: string;
  search?: string;
  subject?: string;
}

export const teachersApi = {
  list: async (params: TeacherQueryParams = {}): Promise<PageResponse<Teacher>> => {
    const {data} = await apiClient.get<PageResponse<Teacher>>('/teachers', {params});
    return data;
  },
  getById: async (id: number): Promise<Teacher> => {
    const {data} = await apiClient.get<Teacher>(`/teachers/${id}`);
    return data;
  },
  count: async (): Promise<{count: number}> => {
    const {data} = await apiClient.get<{count: number}>('/teachers/count');
    return data;
  },
  create: async (
    payload: Partial<Teacher> & {createLogin?: boolean; password?: string},
  ): Promise<Teacher> => {
    const {data} = await apiClient.post<Teacher>('/teachers', payload);
    return data;
  },
  update: async (
    id: number,
    payload: Partial<Teacher> & {createLogin?: boolean; password?: string},
  ): Promise<Teacher> => {
    const {data} = await apiClient.put<Teacher>(`/teachers/${id}`, payload);
    return data;
  },
  updateStatus: async (id: number, status: string): Promise<Teacher> => {
    const {data} = await apiClient.put<Teacher>(`/teachers/${id}/status`, {status});
    return data;
  },
  resetPassword: async (id: number, newPassword: string): Promise<{message: string}> => {
    const {data} = await apiClient.put<{message: string}>(`/teachers/${id}/reset-password`, {
      newPassword,
    });
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await apiClient.delete(`/teachers/${id}`);
  },
  importCsvRows: async (
    rows: Array<Record<string, string>>,
  ): Promise<{
    createdCount: number;
    errors: Array<{row: number; message: string}>;
    created: Teacher[];
  }> => {
    const {data} = await apiClient.post('/teachers/import', {rows});
    return data;
  },
};
