import { prisma } from "@greeet/database";

type SessionState = { tokenVersion: number; isActive: boolean };
type CacheEntry = { at: number; state: SessionState | null };

const CACHE_MS = 15_000;
const cache = new Map<string, CacheEntry>();

/** Versión de token y estado de la cuenta, con un caché corto para no consultar la base en cada petición. */
export async function getSessionState(userId: string): Promise<SessionState | null> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.state;
  const state = await prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true, isActive: true } });
  cache.set(userId, { at: Date.now(), state });
  if (cache.size > 20_000) cache.clear();
  return state;
}

/** ¿El token sigue vigente? Falla si la cuenta no existe, está desactivada o la versión cambió. */
export async function isSessionValid(userId: string, tokenVersion: number): Promise<boolean> {
  const state = await getSessionState(userId);
  return !!state && state.isActive && state.tokenVersion === tokenVersion;
}

/** Invalida todos los tokens emitidos al usuario (cambio de contraseña, cerrar sesiones, desactivación). */
export async function revokeUserSessions(userId: string): Promise<number> {
  const u = await prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } }, select: { tokenVersion: true } });
  cache.delete(userId);
  return u.tokenVersion;
}

export function forgetSession(userId: string): void {
  cache.delete(userId);
}
