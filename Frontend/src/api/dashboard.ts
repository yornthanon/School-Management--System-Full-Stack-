import {apiClient} from './axios';
import type {DashboardStats} from '@/src/types';

export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const {data} = await apiClient.get<DashboardStats>('/dashboard/stats');
    return data;
  },
};
