import * as SplashScreen from 'expo-splash-screen';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import * as api from '@/features/auth/lib/auth-api';
import { onSessionExpired } from '@/features/auth/lib/session-events';
import * as storage from '@/features/auth/lib/token-storage';
import type { SessionUser } from '@/features/auth/types';

SplashScreen.preventAutoHideAsync();

type AuthContextValue = {
  token: string | null;
  user: SessionUser | null;
  isReady: boolean;
  sessionExpired: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setActiveFarm: (farmId: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const t = await storage.getAccessToken();
        if (!t) return;
        const me = await api.fetchMe(t);
        if (!cancelled) {
          setToken(t);
          setUser(me);
        }
      } catch {
        await storage.clearAccessToken();
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setIsReady(true);
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    SplashScreen.hideAsync().catch(() => {});
  }, [isReady]);

  const signIn = useCallback(async (email: string, password: string) => {
    const data = await api.login(email, password);
    await storage.setAccessToken(data.accessToken);
    setToken(data.accessToken);
    setUser(data.user);
    setSessionExpired(false);
  }, []);

  const signOut = useCallback(async () => {
    await storage.clearAccessToken();
    void api.logout();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    return onSessionExpired(() => {
      setSessionExpired(true);
      void signOut();
    });
  }, [signOut]);

  const setActiveFarm = useCallback(
    async (farmId: string) => {
      const t = token ?? (await storage.getAccessToken());
      if (!t) throw new Error('No session');
      const data = await api.patchActiveFarm(t, farmId);
      await storage.setAccessToken(data.accessToken);
      setToken(data.accessToken);
      setUser(data.user);
    },
    [token],
  );

  const value = useMemo(
    () => ({
      token,
      user,
      isReady,
      sessionExpired,
      signIn,
      signOut,
      setActiveFarm,
    }),
    [token, user, isReady, sessionExpired, signIn, signOut, setActiveFarm],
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
