'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import type { AuthUser } from '@smart-mess/types';
import { apiFetch, clearTokens, getAccessToken } from '@/lib/api';

export type AppLang = 'bn' | 'en';

interface AuthContextValue {
  user: AuthUser | null;
  activeMessId: string | null;
  setActiveMessId: (id: string) => void;
  loading: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (bn: string, en: string) => string;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  activeMessId: null,
  setActiveMessId: () => {},
  loading: true,
  refreshUser: async () => {},
  logout: async () => {},
  lang: 'bn',
  setLang: () => {},
  t: (bn) => bn,
});

export const useAuth = () => useContext(AuthContext);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, retry: 1 },
        },
      }),
  );

  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeMessId, setActiveMessIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<AppLang>('bn');

  const setLang = (next: AppLang) => {
    setLangState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sm_lang', next);
    }
  };

  const t = (bn: string, en: string) => (lang === 'bn' ? bn : en);

  const setActiveMessId = (id: string) => {
    setActiveMessIdState(id);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sm_active_mess_id', id);
    }
  };

  const refreshUser = async () => {
    const token = getAccessToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AuthUser>('/auth/me');
      setUser(me);
      const savedMess =
        typeof window !== 'undefined' ? localStorage.getItem('sm_active_mess_id') : null;
      const validSaved = me.memberships.find((m) => m.messId === savedMess && m.status === 'ACTIVE');
      if (validSaved) {
        setActiveMessIdState(validSaved.messId);
      } else {
        const firstActive = me.memberships.find((m) => m.status === 'ACTIVE');
        if (firstActive) {
          setActiveMessId(firstActive.messId);
        }
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {}
    clearTokens();
    setUser(null);
    setActiveMessIdState(null);
    window.location.href = '/login';
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedLang = localStorage.getItem('sm_lang');
      if (savedLang === 'en' || savedLang === 'bn') {
        setLangState(savedLang);
      }
    }
    refreshUser();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider
        value={{
          user,
          activeMessId,
          setActiveMessId,
          loading,
          refreshUser,
          logout,
          lang,
          setLang,
          t,
        }}
      >
        {children}
        <Toaster position="top-right" richColors />
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}
