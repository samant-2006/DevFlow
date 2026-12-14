'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, workspacesApi } from '@/lib/api';
import type { User, WorkspaceSummary } from '@/types';

const ACTIVE_WORKSPACE_KEY = 'devflow_active_workspace';

interface AuthContextValue {
  user: User | null;
  workspaces: WorkspaceSummary[];
  activeWorkspace: WorkspaceSummary | null;
  loading: boolean;
  setActiveWorkspaceId: (workspaceId: string) => void;
  refreshAuth: () => Promise<void>;
  refreshWorkspaces: () => Promise<WorkspaceSummary[]>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const selectWorkspaceFallback = useCallback((list: WorkspaceSummary[]) => {
    if (list.length === 0) {
      setActiveWorkspaceIdState(null);
      return;
    }
    const saved =
      typeof window !== 'undefined' ? window.localStorage.getItem(ACTIVE_WORKSPACE_KEY) : null;
    const match = saved && list.some((w) => w.id === saved) ? saved : list[0].id;
    setActiveWorkspaceIdState(match);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, match);
    }
  }, []);

  const refreshWorkspaces = useCallback(async () => {
    const { workspaces: list } = await workspacesApi.list();
    setWorkspaces(list);
    selectWorkspaceFallback(list);
    return list;
  }, [selectWorkspaceFallback]);

  const refreshAuth = useCallback(async () => {
    try {
      const { user: currentUser } = await authApi.me();
      setUser(currentUser);
      await refreshWorkspaces();
    } catch {
      setUser(null);
      setWorkspaces([]);
      setActiveWorkspaceIdState(null);
    } finally {
      setLoading(false);
    }
  }, [refreshWorkspaces]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setActiveWorkspaceId = useCallback((workspaceId: string) => {
    setActiveWorkspaceIdState(workspaceId);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ACTIVE_WORKSPACE_KEY, workspaceId);
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const { user: loggedInUser } = await authApi.login({ email, password });
      setUser(loggedInUser);
      await refreshWorkspaces();
    },
    [refreshWorkspaces],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const { user: registeredUser } = await authApi.register({ name, email, password });
      setUser(registeredUser);
      await refreshWorkspaces();
    },
    [refreshWorkspaces],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setWorkspaces([]);
    setActiveWorkspaceIdState(null);
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    }
  }, []);

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        workspaces,
        activeWorkspace,
        loading,
        setActiveWorkspaceId,
        refreshAuth,
        refreshWorkspaces,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
