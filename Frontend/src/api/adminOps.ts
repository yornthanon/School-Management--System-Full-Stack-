import {apiClient} from './axios';
import type {DesignationResponse, Exam} from '@/src/types';

export const designationApi = {
  getTopStudents: async (params?: {
    grade?: string;
    term?: string;
  }): Promise<DesignationResponse> => {
    const {data} = await apiClient.get<DesignationResponse>(
      '/designation/top-students',
      {params},
    );
    return data;
  },
};

export const examsApi = {
  list: async (params?: {
    page?: number;
    size?: number;
    search?: string;
    gradeLevel?: string;
    examType?: string;
  }): Promise<{content: Exam[]}> => {
    const {data} = await apiClient.get<{content: Exam[]}>('/exams', {params});
    return data;
  },
  create: async (payload: Partial<Exam>): Promise<Exam> => {
    const {data} = await apiClient.post<Exam>('/exams', payload);
    return data;
  },
  update: async (id: number, payload: Partial<Exam>): Promise<Exam> => {
    const {data} = await apiClient.put<Exam>(`/exams/${id}`, payload as Exam);
    return data;
  },
  remove: async (id: number): Promise<{message: string}> => {
    const {data} = await apiClient.delete<{message: string}>(`/exams/${id}`);
    return data;
  },
};
