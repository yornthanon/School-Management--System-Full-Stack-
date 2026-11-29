import {apiClient} from './axios';
import type {PageResponse, StudentClassEnrollment} from '@/src/types';

export interface EnrollmentQueryParams {
  page?: number;
  size?: number;
  sort?: string;
  classroomId?: number | string;
  status?: string;
  search?: string;
}

export const enrollmentsApi = {
  list: async (
    params: EnrollmentQueryParams = {},
  ): Promise<PageResponse<StudentClassEnrollment>> => {
    const {data} = await apiClient.get<PageResponse<StudentClassEnrollment>>('/enrollments', {
      params,
    });
    return data;
  },
  byStudent: async (studentId: number): Promise<StudentClassEnrollment[]> => {
    const {data} = await apiClient.get<StudentClassEnrollment[]>(
      `/enrollments/student/${studentId}`,
    );
    return data;
  },
  byClassroom: async (classroomId: number): Promise<StudentClassEnrollment[]> => {
    const {data} = await apiClient.get<StudentClassEnrollment[]>(
      `/enrollments/classroom/${classroomId}`,
    );
    return data;
  },
  count: async (): Promise<{count: number}> => {
    const {data} = await apiClient.get<{count: number}>('/enrollments/count');
    return data;
  },
  create: async (payload: {
    studentId: number;
    classroomId: number;
    enrolledDate?: string;
  }): Promise<StudentClassEnrollment> => {
    const {data} = await apiClient.post<StudentClassEnrollment>('/enrollments', payload);
    return data;
  },
  createBatch: async (payload: {
    studentIds: number[];
    classroomId: number;
    enrolledDate?: string;
  }): Promise<StudentClassEnrollment[]> => {
    const {data} = await apiClient.post<StudentClassEnrollment[]>('/enrollments/batch', payload);
    return data;
  },
  move: async (id: number, classroomId: number): Promise<StudentClassEnrollment> => {
    const {data} = await apiClient.put<StudentClassEnrollment>(`/enrollments/${id}/move`, {
      classroomId,
    });
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await apiClient.delete(`/enrollments/${id}`);
  },
};
