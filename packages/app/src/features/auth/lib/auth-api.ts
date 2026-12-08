import { fetchWithTimeout } from '@/features/offline/lib/outbox';
import { getApiUrl } from '@/common/lib/api-url';

import { notifySessionExpired } from './session-events';
import type { LoginSuccess, SessionUser } from '../types';

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error('Respuesta inválida del servidor');
  }
}

function authHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function login(email: string, password: string): Promise<LoginSuccess> {
  const res = await fetch(`${getApiUrl()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = (await readJson(res)) as LoginSuccess | { error?: string };
  if (!res.ok || !('accessToken' in body) || !body.user) {
    const msg =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : 'No se pudo iniciar sesión';
    throw new Error(msg);
  }
  return body;
}

/** Falla de /auth/me con respuesta del servidor (401/403 = sesión inválida; otras = servidor con problemas). */
export class SessionCheckError extends Error {
  constructor(readonly status: number) {
    super(status === 401 ? 'Sesión expirada o inválida' : `No se pudo verificar la sesión (HTTP ${status})`);
    this.name = 'SessionCheckError';
  }
}

export async function fetchMe(token: string): Promise<SessionUser> {
  // Con timeout: dentro de un galpón sin señal no se queda colgada la pantalla de inicio.
  const res = await fetchWithTimeout(`${getApiUrl()}/auth/me`, { headers: authHeaders(token) });
  const body = await readJson(res);
  if (!res.ok) throw new SessionCheckError(res.status);
  return body as SessionUser;
}

export async function logout(): Promise<void> {
  await fetch(`${getApiUrl()}/auth/logout`, { method: 'POST' });
}

export async function patchActiveFarm(token: string, farmId: string): Promise<LoginSuccess> {
  const res = await fetch(`${getApiUrl()}/auth/me/active-farm`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify({ farmId }),
  });
  const body = (await readJson(res)) as LoginSuccess | { error?: string };
  if (!res.ok || !('accessToken' in body) || !body.user) {
    if (res.status === 401) notifySessionExpired();
    const msg =
      typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
        ? body.error
        : 'No se pudo cambiar la granja';
    throw new Error(msg);
  }
  return body;
}

/** Edad del token en ms según su claim `iat` (null si no se puede leer). */
export function tokenAgeMs(token: string): number | null {
  try {
    const part = token.split('.')[1];
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=')));
    return typeof json.iat === 'number' ? Date.now() - json.iat * 1000 : null;
  } catch {
    return null;
  }
}

/** Sesión deslizante: cambia un token vigente por uno nuevo de 7 días. Null si no se pudo (sin señal, etc.). */
export async function refreshToken(token: string): Promise<string | null> {
  try {
    const res = await fetchWithTimeout(`${getApiUrl()}/auth/refresh`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    const body = (await readJson(res)) as { accessToken?: string };
    return body.accessToken ?? null;
  } catch {
    return null;
  }
}
