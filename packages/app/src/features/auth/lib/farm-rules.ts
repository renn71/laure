import type { SessionUser } from '../types';

/** Whether the flow must route through farm selection before main screens. */
export function needsFarmSelection(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.platformLevel === 'superadmin') return false;
  const activeOnes = user.memberships?.filter((m) => m.isActive) ?? [];
  if (activeOnes.length <= 1) return false;
  return !user.activeFarmId;
}

export function canSwitchFarm(user: SessionUser | null): boolean {
  if (!user) return false;
  if (user.platformLevel === 'superadmin') return false;
  const activeOnes = user.memberships?.filter((m) => m.isActive) ?? [];
  return activeOnes.length > 1;
}
