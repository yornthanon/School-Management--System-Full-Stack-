import {apiClient} from './axios';
import type {AuthResponse, Role} from '@/src/types';

export interface LoginPayload {
  username: string;
  password: string;
}

function normalizeRole(rawRole: unknown): Role {
  const upper = String(rawRole ?? '').trim().toUpperCase();
  if (upper === 'ADMIN' || upper === 'TEACHER' || upper === 'STUDENT') {
    return upper;
  }
  throw new Error(`Unsupported role: ${String(rawRole)}`);
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const {data} = await apiClient.post<AuthResponse>('/auth/login', payload);
    return {
      token: data.token,
      user: {
        ...data.user,
        role: normalizeRole(data.user.role),
      },
    };
  },
};
