import { useAuth } from '../components/auth-provider';
import type { FarmRole } from '../types';

export function useActiveRole(): FarmRole | null {
  const { user } = useAuth();
  if (!user) return null;
  const membership = user.memberships.find((m) => m.farmId === user.activeFarmId);
  return membership?.role ?? null;
}

/** Nombres de los roles del usuario en la granja activa (puede tener varios). */
export function useActiveRoleNames(): string[] {
  const { user } = useAuth();
  return user?.access?.roles.map((r) => r.name) ?? [];
}
