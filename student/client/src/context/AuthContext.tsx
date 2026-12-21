import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type UserRole = 'student' | 'admin';

interface AuthContextValue {
  token: string | null;
  role: UserRole | null;
  isAuthenticated: boolean;
  loginStudent: (token: string) => void;
  loginAdmin: (token: string) => void;
  logout: () => void;
}

const TOKEN_KEY = 'smd_token';
const ROLE_KEY = 'smd_role';

function isTokenExpired(token: string): boolean {
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return true;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(base64)) as { exp?: number };
    if (!decoded.exp) return false;
    return decoded.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

function readInitialAuth(): { token: string | null; role: UserRole | null } {
  const token = sessionStorage.getItem(TOKEN_KEY);
  const role = sessionStorage.getItem(ROLE_KEY) as UserRole | null;
  if (!token || (role !== 'student' && role !== 'admin') || isTokenExpired(token)) {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(ROLE_KEY);
    return { token: null, role: null };
  }
  return { token, role };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initial = useMemo(() => readInitialAuth(), []);
  const [token, setToken] = useState<string | null>(initial.token);
  const [role, setRole] = useState<UserRole | null>(initial.role);

  const loginStudent = useCallback((newToken: string) => {
    sessionStorage.setItem(TOKEN_KEY, newToken);
    sessionStorage.setItem(ROLE_KEY, 'student');
    setToken(newToken);
    setRole('student');
  }, []);

  const loginAdmin = useCallback((newToken: string) => {
    sessionStorage.setItem(TOKEN_KEY, newToken);
    sessionStorage.setItem(ROLE_KEY, 'admin');
    setToken(newToken);
    setRole('admin');
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(ROLE_KEY);
    setToken(null);
    setRole(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      role,
      isAuthenticated: Boolean(token && role),
      loginStudent,
      loginAdmin,
      logout,
    }),
    [token, role, loginStudent, loginAdmin, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
