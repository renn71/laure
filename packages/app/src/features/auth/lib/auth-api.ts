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

export async function fetchMe(token: string): Promise<SessionUser> {
  const res = await fetch(`${getApiUrl()}/auth/me`, {
    headers: authHeaders(token),
  });
  const body = await readJson(res);
  if (!res.ok) {
    throw new Error('Sesión expirada o inválida');
  }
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
