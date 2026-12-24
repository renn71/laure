import { getApiUrl } from '@/common/lib/api-url';
import { notifySessionExpired } from '@/features/auth/lib/session-events';
import {
  describeRequest,
  enqueue,
  fetchWithTimeout,
  flushOutbox,
  isNetworkError,
  isNetworkReachable,
  markOffline,
  markOnline,
  newIdempotencyKey,
  QueuedOfflineError,
  readCache,
  writeCache,
  type OutboxItem,
  userIdFromToken,
} from '@/features/offline/lib/outbox';

/** Error HTTP con el código de estado (para distinguir 403/404 de fallas de red en la UI). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = RequestInit & {
  /** Escrituras que no tiene sentido encolar sin red (p. ej. login, registro de push). */
  noQueue?: boolean;
};

/**
 * Única puerta de la app a la API:
 * - Escritura sin red → se guarda en la cola (con `Idempotency-Key`) y se lanza `QueuedOfflineError`.
 * - Lectura sin red → se devuelve la última copia guardada.
 * - Si NetInfo ya sabe que no hay red, la lectura va directo a la copia (no espera el timeout).
 */
export async function apiRequest<T>(token: string, path: string, init?: RequestOptions): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const isWrite = method !== 'GET';
  const idempotencyKey = isWrite ? newIdempotencyKey() : undefined;

  const queueWrite = async (): Promise<never> => {
    await enqueue({
      id: idempotencyKey!,
      method: method as OutboxItem['method'],
      path,
      body: typeof init?.body === 'string' ? init.body : undefined,
      label: describeRequest(method, path),
      createdAt: Date.now(),
      userId: userIdFromToken(token),
    });
    throw new QueuedOfflineError();
  };

  const fromCache = async (): Promise<T> => {
    const cached = await readCache<T>(path);
    if (cached !== undefined) {
      markOffline();
      return cached;
    }
    throw new Error('Sin conexión y sin datos guardados para esta pantalla');
  };

  if (!isNetworkReachable()) {
    if (!isWrite) return fromCache();
    if (!init?.noQueue) return queueWrite();
  }

  let res: Response;
  try {
    res = await fetchWithTimeout(`${getApiUrl()}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...init?.headers,
      },
    });
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    if (isWrite) {
      if (init?.noQueue) throw new Error('Sin conexión. Inténtalo cuando tengas señal.');
      return queueWrite();
    }
    return fromCache();
  }

  if (!res.ok) {
    if (res.status === 401) notifySessionExpired();
    const j = (await res.json().catch(() => ({}))) as { error?: string; message?: string; code?: string };
    if (res.status === 402) {
      throw new ApiError('La granja está en solo lectura por una factura impaga. Avisá al administrador.', 402);
    }
    throw new ApiError(j.error ?? j.message ?? `HTTP ${res.status}`, res.status, j.code);
  }

  markOnline();
  void flushOutbox(token);

  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T;
  const text = await res.text();
  const data = (text ? JSON.parse(text) : undefined) as T;
  if (!isWrite) void writeCache(path, data);
  return data;
}

export function apiGet<T>(token: string, path: string): Promise<T> {
  return apiRequest<T>(token, path);
}

export function apiPost<T>(token: string, path: string, body?: unknown, opts?: RequestOptions): Promise<T> {
  return apiRequest<T>(token, path, {
    ...opts,
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function apiPatch<T>(token: string, path: string, body: unknown): Promise<T> {
  return apiRequest<T>(token, path, { method: 'PATCH', body: JSON.stringify(body) });
}

export function apiDelete<T>(token: string, path: string, opts?: RequestOptions): Promise<T> {
  return apiRequest<T>(token, path, { ...opts, method: 'DELETE' });
}

/** Arma `?a=1&b=2` omitiendo valores vacíos. */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

export { QueuedOfflineError };
