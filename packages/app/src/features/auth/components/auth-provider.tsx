import * as SplashScreen from 'expo-splash-screen';
import { setCurrentAccess } from '../lib/role-permissions';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import * as api from '@/features/auth/lib/auth-api';
import { onSessionExpired } from '@/features/auth/lib/session-events';
import * as storage from '@/features/auth/lib/token-storage';
import type { SessionUser } from '@/features/auth/types';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { queryClient, queryPersister } from '@/common/lib/query-client';
import { clearOfflineCache } from '@/features/offline/lib/outbox';
import { unregisterDevice } from '@/features/tasks/lib/api';

const PUSH_TOKEN_KEY = 'greeet_push_token_v1';
/** Última sesión conocida: permite abrir la app sin señal con el usuario y sus permisos. */
const SESSION_USER_KEY = 'greeet_session_user_v1';

async function saveSessionUser(u: SessionUser | null) {
  try {
    if (u) await AsyncStorage.setItem(SESSION_USER_KEY, JSON.stringify(u));
    else await AsyncStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // Opcional: sin copia, sin modo offline al iniciar.
  }
}

async function readSessionUser(): Promise<SessionUser | null> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_USER_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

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
  // Los permisos viven fuera de React para que canPerform() pueda leerlos desde cualquier pantalla.
  setCurrentAccess(user?.access);
  const [isReady, setIsReady] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const t = await storage.getAccessToken();
        if (!t) return;
        try {
          const me = await api.fetchMe(t);
          void saveSessionUser(me);
          // Token con más de un día: se renueva para que la sesión no venza mientras la app se use cada semana.
          let active = t;
          const age = api.tokenAgeMs(t);
          if (age !== null && age > 24 * 3_600_000) {
            const fresh = await api.refreshToken(t);
            if (fresh) {
              await storage.setAccessToken(fresh);
              active = fresh;
            }
          }
          if (!cancelled) {
            setToken(active);
            setUser(me);
          }
        } catch (e) {
          // Solo un rechazo del servidor cierra la sesión; sin señal se entra con la última sesión guardada.
          const rejected = e instanceof api.SessionCheckError && (e.status === 401 || e.status === 403);
          const cached = rejected ? null : await readSessionUser();
          if (cached) {
            if (!cancelled) {
              setToken(t);
              setUser(cached);
            }
          } else {
            await storage.clearAccessToken();
            void saveSessionUser(null);
            if (!cancelled) {
              setToken(null);
              setUser(null);
            }
          }
        }
      } catch {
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
    void saveSessionUser(data.user);
    setToken(data.accessToken);
    setUser(data.user);
    setSessionExpired(false);
  }, []);

  const signOut = useCallback(async () => {
    // Dar de baja el push de este teléfono para que no lleguen avisos de otra cuenta.
    const pushToken = await AsyncStorage.getItem(PUSH_TOKEN_KEY).catch(() => null);
    const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId;
    if (pushToken && token && farmId) {
      void unregisterDevice(token, farmId, pushToken).catch(() => undefined);
      void AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    }
    await storage.clearAccessToken();
    void saveSessionUser(null);
    queryClient.clear();
    void queryPersister.removeClient();
    void clearOfflineCache();
    void api.logout();
    setToken(null);
    setUser(null);
  }, [token, user]);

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
      void saveSessionUser(data.user);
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
