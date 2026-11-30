import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '../lib/api';
import type { RoleType } from '../lib/utils';

export interface LinkedChildSummary {
  id: string;
  studentCode: string;
  fullName: string;
  branch?: { name: string };
  course?: { name: string };
  academicClass?: { name: string };
}

export interface AuthUser {
  id: string;
  email: string;
  mobile?: string | null;
  fullName: string;
  avatarUrl?: string | null;
  roleType: RoleType;
  branch?: { id: string; name: string; code: string } | null;
  studentProfile?: { id: string; studentCode: string } | null;
  teacherProfile?: { id: string; employeeCode: string; subjects: string[]; canViewFees: boolean } | null;
  linkedChildren: LinkedChildSummary[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  selectedChildId: string | null;
  setSelectedChildId: (id: string) => void;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<AuthUser>('/auth/me');
      setUser(me);
      if (me.linkedChildren?.length > 0) {
        setSelectedChildId((prev) =>
          prev && me.linkedChildren.some((c) => c.id === prev) ? prev : me.linkedChildren[0].id
        );
      }
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const onUnauthorized = () => {
      setUser(null);
    };
    window.addEventListener('lakshya:unauthorized', onUnauthorized);
    return () => window.removeEventListener('lakshya:unauthorized', onUnauthorized);
  }, [refreshUser]);

  const login = async (identifier: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    if (res.user.linkedChildren?.length > 0) {
      setSelectedChildId(res.user.linkedChildren[0].id);
    }
    return res.user;
  };

  const logout = () => {
    setAuthToken(null);
    setUser(null);
    setSelectedChildId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        selectedChildId,
        setSelectedChildId,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
