import {apiClient} from './axios';
import type {StudyMaterial} from '@/src/types';

export const materialsApi = {
  list: async (classroomId?: number): Promise<StudyMaterial[]> => {
    const {data} = await apiClient.get<StudyMaterial[]>('/materials', {
      params: classroomId ? {classroomId} : undefined,
    });
    return data;
  },
  create: async (payload: {
    classroomId: number;
    subjectId?: number;
    title: string;
    description?: string;
    resourceType: 'PDF' | 'LINK' | 'DOCUMENT';
    resourceUrl: string;
  }): Promise<StudyMaterial> => {
    const {data} = await apiClient.post<StudyMaterial>('/materials', payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await apiClient.delete(`/materials/${id}`);
  },
};
