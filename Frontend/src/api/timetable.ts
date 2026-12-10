import {apiClient} from './axios';
import type {DayOfWeek, TimetableSlot} from '@/src/types';

export const timetableApi = {
  list: async (params: {
    classroomId?: number;
    teacherId?: number;
    academicYear?: string;
  } = {}): Promise<TimetableSlot[]> => {
    const {data} = await apiClient.get<TimetableSlot[]>('/timetable', {params});
    return data;
  },
  create: async (payload: {
    academicYear?: string;
    classroomId: number;
    dayOfWeek: DayOfWeek;
    periodNumber: number;
    startTime?: string;
    endTime?: string;
    subjectId: number;
    teacherId: number;
    roomNumber?: string;
  }): Promise<TimetableSlot> => {
    const {data} = await apiClient.post<TimetableSlot>('/timetable', payload);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await apiClient.delete(`/timetable/${id}`);
  },
  getTeacherTimetable: async (): Promise<TimetableSlot[]> => {
    const {data} = await apiClient.get<TimetableSlot[]>('/teacher/timetable');
    return data;
  },
  getStudentTimetable: async (): Promise<TimetableSlot[]> => {
    const {data} = await apiClient.get<TimetableSlot[]>('/student/me/timetable');
    return data;
  },
};
