import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {toast} from 'sonner';
import {authApi} from '@/src/api/auth';
import {registerAuthHandlers, setAuthToken} from '@/src/api/axios';
import {km} from '@/src/lib/i18n/km';
import type {Role, User} from '@/src/types';

const TOKEN_STORAGE_KEY = 'scholara.auth.token';
const USER_STORAGE_KEY = 'scholara.auth.user';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<User>;
  logout: () => void;
  hasRole: (roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeStoredRole(rawRole: unknown): Role | null {
  const upper = String(rawRole ?? '').trim().toUpperCase();
  if (upper === 'ADMIN' || upper === 'TEACHER' || upper === 'STUDENT') {
    return upper;
  }
  return null;
}

function readStoredSession(): {token: string | null; user: User | null} {
  try {
    const storedToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    const storedUserRaw = sessionStorage.getItem(USER_STORAGE_KEY);
    if (!storedToken || !storedUserRaw) {
      return {token: null, user: null};
    }
    const parsedUser = JSON.parse(storedUserRaw) as Partial<User>;
    const role = normalizeStoredRole(parsedUser.role);
    if (!role || typeof parsedUser.id !== 'number' || typeof parsedUser.username !== 'string') {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(USER_STORAGE_KEY);
      return {token: null, user: null};
    }
    return {
      token: storedToken,
      user: {
        id: parsedUser.id,
        username: parsedUser.username,
        fullName: parsedUser.fullName ?? parsedUser.username,
        email: parsedUser.email ?? '',
        role,
        active: parsedUser.active,
        createdAt: parsedUser.createdAt,
      },
    };
  } catch {
    return {token: null, user: null};
  }
}

export function AuthProvider({children}: {children: React.ReactNode}) {
  const navigate = useNavigate();
  const [initialSession] = useState(() => {
    const session = readStoredSession();
    if (session.token) {
      setAuthToken(session.token);
    }
    return session;
  });

  const [user, setUser] = useState<User | null>(initialSession.user);
  const [token, setToken] = useState<string | null>(initialSession.token);
  const isLoading = false;

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    setAuthToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    registerAuthHandlers({
      onUnauthorized: () => {
        clearSession();
        toast.error(km.auth.sessionExpired);
        navigate('/login', {replace: true});
      },
      onForbidden: () => {
        navigate('/forbidden', {replace: true});
      },
    });
  }, [clearSession, navigate]);

  const login = useCallback(async (username: string, password: string): Promise<User> => {
    const res = await authApi.login({username, password});
    sessionStorage.setItem(TOKEN_STORAGE_KEY, res.token);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    setAuthToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    clearSession();
    navigate('/login', {replace: true});
  }, [clearSession, navigate]);

  const hasRole = useCallback(
    (roles: Role[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
