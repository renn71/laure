import AsyncStorage from '@react-native-async-storage/async-storage';

import { getApiUrl } from '@/common/lib/api-url';
import { notifySessionExpired } from '@/features/auth/lib/session-events';

/**
 * Trabajo sin conexión.
 *
 * - Las escrituras (POST/PATCH/DELETE) que fallan por red se guardan en una cola y se reenvían en orden
 *   cuando vuelve la señal. Cada una lleva un `Idempotency-Key`, así que un reintento tras una respuesta
 *   perdida no duplica el registro.
 * - Las lecturas exitosas se guardan; si no hay red se muestra la última copia.
 */

const OUTBOX_KEY = 'greeet_outbox_v1';
const CACHE_PREFIX = 'greeet_cache_v1:';
const FAILED_KEY = 'greeet_outbox_failed_v1';
const REQUEST_TIMEOUT_MS = 15_000;
/** Reintentos ante errores del servidor (5xx) antes de pasar la acción a la lista de fallidas. */
const MAX_SERVER_ATTEMPTS = 5;

export type OutboxItem = {
  /** También se usa como `Idempotency-Key`. */
  id: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  body?: string;
  label: string;
  createdAt: number;
  /** Usuario que la registró: solo se envía con su sesión (otro usuario en el mismo teléfono no la manda). */
  userId?: string | null;
  /** Intentos fallidos por error del servidor. */
  attempts?: number;
};

export type FailedItem = { label: string; error: string; at: number };

/** La operación quedó guardada en el teléfono y se enviará sola al volver la conexión. */
export class QueuedOfflineError extends Error {
  constructor() {
    super('Guardado sin conexión: se enviará automáticamente cuando haya señal');
    this.name = 'QueuedOfflineError';
  }
}

// ── Estado observable ─────────────────────────────────────────────────────────

export type OfflineStatus = { pending: number; offline: boolean; failed: FailedItem[] };

let status: OfflineStatus = { pending: 0, offline: false, failed: [] };
const listeners = new Set<(s: OfflineStatus) => void>();

function setStatus(patch: Partial<OfflineStatus>) {
  status = { ...status, ...patch };
  for (const l of listeners) l(status);
}

export function getOfflineStatus(): OfflineStatus {
  return status;
}

export function subscribeOfflineStatus(listener: (s: OfflineStatus) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function markOffline(): void {
  if (!status.offline) setStatus({ offline: true });
}

export function markOnline(): void {
  if (status.offline) setStatus({ offline: false });
}

/** Listeners que se avisan cuando la cola envió algo (para refrescar las pantallas). */
const syncedListeners = new Set<(synced: number) => void>();

export function subscribeSynced(listener: (synced: number) => void): () => void {
  syncedListeners.add(listener);
  return () => syncedListeners.delete(listener);
}

/**
 * Lo que dice NetInfo. Si el sistema confirma que no hay red, las lecturas van directo a la copia
 * guardada en vez de esperar el timeout de 15 s (típico dentro de un galpón sin señal).
 */
let reachable = true;

export function setNetworkReachable(value: boolean): void {
  reachable = value;
  if (!value) markOffline();
}

export function isNetworkReachable(): boolean {
  return reachable;
}

export function dismissFailed(): void {
  void AsyncStorage.removeItem(FAILED_KEY);
  setStatus({ failed: [] });
}

// ── Utilidades ────────────────────────────────────────────────────────────────

export function newIdempotencyKey(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** `fetch` solo lanza (TypeError / AbortError) cuando no hubo respuesta del servidor. */
export function isNetworkError(e: unknown): boolean {
  return e instanceof TypeError || (e instanceof Error && e.name === 'AbortError');
}

export async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

const LABELS: [RegExp, string][] = [
  [/\/biosecurity\/visitors\/[^/]+\/exit$/, 'Salida de visita'],
  [/\/biosecurity\/visitors$/, 'Ingreso de visita'],
  [/\/biosecurity\/logs$/, 'Actividad de bioseguridad'],
  [/\/sales\/quick$/, 'Venta'],
  [/\/tasks\/[^/]+\/complete$/, 'Tarea completada'],
  [/\/tasks\/[^/]+$/, 'Actualización de tarea'],
  [/\/tasks$/, 'Nueva tarea'],
  [/\/transfers\/[^/]+\/receive$/, 'Recepción de transferencia'],
  [/\/warehouses\/transfers$/, 'Transferencia entre almacenes'],
  [/\/orders\/[^/]+\/receive$/, 'Recepción de compra'],
  [/\/counts\/[^/]+\/cancel$/, 'Cancelar conteo'],
  [/\/counts\/[^/]+\/apply$/, 'Aplicar conteo'],
  [/\/counts(\/[^/]+)?$/, 'Conteo de almacén'],
  [/\/alerts\/[^/]+\/read$/, 'Alerta leída'],
  [/\/devices$/, 'Registro de notificaciones'],
  [/\/weights$/, 'Registro de peso'],
  [/\/events$/, 'Baja de lote'],
  [/\/consumptions?$/, 'Alimento'],
  [/\/services$/, 'Servicio reproductivo'],
  [/\/pregnancy-check$/, 'Diagnóstico de preñez'],
  [/\/movements$/, 'Tratamiento / movimiento de almacén'],
  [/\/cycles(\/|$)/, 'Ciclo reproductivo'],
  [/\/weaning$/, 'Lote de destete'],
  [/\/transfer$/, 'Traslado de lote'],
  [/\/split$/, 'División de lote'],
  [/\/close$/, 'Cierre de lote'],
  [/\/move$/, 'Cambio de jaula'],
  [/\/status$/, 'Baja de animal'],
  [/\/observations$/, 'Observación'],
  [/\/animals$/, 'Alta de animal'],
  [/\/batches$/, 'Alta de lote'],
];

export function describeRequest(path: string): string {
  const clean = path.split('?')[0];
  return LABELS.find(([re]) => re.test(clean))?.[1] ?? 'Registro';
}

/** `sub` del JWT (sin verificar: solo para separar la cola por usuario en este teléfono). */
export function userIdFromToken(token: string | null | undefined): string | null {
  try {
    const part = token?.split('.')[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = globalThis.atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return (JSON.parse(json) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

// ── Cola ──────────────────────────────────────────────────────────────────────

/**
 * Todas las lecturas-modificaciones de la cola pasan por aquí, una a la vez: así un envío en curso
 * no pisa una acción encolada mientras tanto.
 */
let lock: Promise<unknown> = Promise.resolve();
function withQueueLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = lock.then(fn, fn);
  lock = run.catch(() => undefined);
  return run;
}

async function readQueue(): Promise<OutboxItem[]> {
  try {
    const raw = await AsyncStorage.getItem(OUTBOX_KEY);
    return raw ? (JSON.parse(raw) as OutboxItem[]) : [];
  } catch {
    return [];
  }
}

async function writeQueue(queue: OutboxItem[]): Promise<void> {
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(queue));
  setStatus({ pending: queue.length });
}

/** Pendientes de envío, en orden (pantalla de sincronización). */
export async function getQueuedItems(): Promise<OutboxItem[]> {
  return readQueue();
}

/** Descarta una acción pendiente (el usuario decidió no enviarla). */
export function discardQueued(id: string): Promise<void> {
  return withQueueLock(async () => {
    const queue = await readQueue();
    await writeQueue(queue.filter((q) => q.id !== id));
  });
}

export function enqueue(item: OutboxItem): Promise<void> {
  return withQueueLock(async () => {
    const queue = await readQueue();
    queue.push(item);
    await writeQueue(queue);
    markOffline();
  });
}

/** Pendientes de otro usuario (quedan guardadas hasta que esa persona vuelva a entrar). */
export async function countQueuedForOthers(token: string | null | undefined): Promise<number> {
  const me = userIdFromToken(token);
  return (await readQueue()).filter((q) => q.userId && q.userId !== me).length;
}

/** Carga el estado guardado (pendientes y errores) al iniciar la app. */
export async function hydrateOutbox(): Promise<void> {
  const queue = await readQueue();
  let failed: FailedItem[] = [];
  try {
    const raw = await AsyncStorage.getItem(FAILED_KEY);
    failed = raw ? (JSON.parse(raw) as FailedItem[]) : [];
  } catch {
    failed = [];
  }
  setStatus({ pending: queue.length, failed });
}

async function recordFailed(item: OutboxItem, error: string): Promise<void> {
  const failed = [...status.failed, { label: item.label, error, at: Date.now() }].slice(-20);
  await AsyncStorage.setItem(FAILED_KEY, JSON.stringify(failed));
  setStatus({ failed });
}

let flushing = false;

/**
 * Reenvía la cola en orden. Se detiene al primer fallo de red (sigue sin señal).
 * Un rechazo del servidor (4xx) descarta esa acción y la deja en la lista de errores para avisar al usuario.
 */
export async function flushOutbox(token: string): Promise<{ synced: number; failed: number }> {
  if (flushing) return { synced: 0, failed: 0 };
  flushing = true;
  let synced = 0;
  let failed = 0;
  const me = userIdFromToken(token);
  // Quita (o actualiza) un ítem releyendo la cola dentro del candado: lo encolado mientras tanto se conserva.
  const settle = (id: string, update?: Partial<OutboxItem>) =>
    withQueueLock(async () => {
      const q = await readQueue();
      await writeQueue(update ? q.map((x) => (x.id === id ? { ...x, ...update } : x)) : q.filter((x) => x.id !== id));
    });
  try {
    const skipped = new Set<string>();
    for (;;) {
      const queue = await readQueue();
      // Solo las del usuario con sesión (o antiguas sin usuario); en orden de registro.
      const item = queue.find((q) => !skipped.has(q.id) && (!q.userId || q.userId === me));
      if (!item) break;
      let res: Response;
      try {
        res = await fetchWithTimeout(`${getApiUrl()}${item.path}`, {
          method: item.method,
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            'Idempotency-Key': item.id,
          },
          body: item.body,
        });
      } catch (e) {
        if (isNetworkError(e)) {
          markOffline();
          break;
        }
        throw e;
      }

      if (res.status === 401) {
        notifySessionExpired();
        break;
      }
      if (res.status === 402) {
        // Granja en solo lectura por falta de pago: lo cargado en el campo no se pierde, queda en el teléfono
        // y se envía solo cuando se regularice la suscripción.
        break;
      }
      if (res.status >= 500) {
        // Error del servidor: se reintenta más tarde; tras varios intentos se avisa como fallida.
        const attempts = (item.attempts ?? 0) + 1;
        if (attempts >= MAX_SERVER_ATTEMPTS) {
          await recordFailed(item, `Error del servidor (${res.status}) tras ${attempts} intentos`);
          await settle(item.id);
          failed++;
          continue;
        }
        await settle(item.id, { attempts });
        break;
      }

      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        await recordFailed(item, j.error ?? `HTTP ${res.status}`);
        failed++;
      } else {
        synced++;
      }
      await settle(item.id);
      skipped.add(item.id);
      markOnline();
    }
  } finally {
    flushing = false;
  }
  if (synced > 0 || failed > 0) for (const l of syncedListeners) l(synced);
  return { synced, failed };
}

// ── Copia local de lecturas ───────────────────────────────────────────────────

export async function writeCache(path: string, data: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(CACHE_PREFIX + path, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // Sin espacio o error de almacenamiento: la copia es opcional.
  }
}

export async function readCache<T>(path: string): Promise<T | undefined> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + path);
    if (!raw) return undefined;
    return (JSON.parse(raw) as { data: T }).data;
  } catch {
    return undefined;
  }
}

/** Borra las copias de lectura al cerrar sesión (la cola de envíos pendientes se conserva para no perder registros). */
export async function clearOfflineCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const mine = keys.filter((k) => k.startsWith(CACHE_PREFIX));
  if (mine.length > 0) await AsyncStorage.multiRemove(mine);
  setStatus({ offline: false });
}
