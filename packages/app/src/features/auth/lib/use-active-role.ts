import { useAuth } from '../components/auth-provider';
import type { FarmRole } from '../types';

export function useActiveRole(): FarmRole | null {
  const { user } = useAuth();
  if (!user) return null;
  const membership = user.memberships.find((m) => m.farmId === user.activeFarmId);
  return membership?.role ?? null;
}
