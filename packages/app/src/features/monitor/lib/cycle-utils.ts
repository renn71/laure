import type { StatusColorKey } from '@/common/constants/theme';
import type { AnimalRow } from '../types';

export function getMotherStyleKey(mother: AnimalRow): StatusColorKey {
  if (mother.status !== 'ALIVE') return 'motherOther';
  const cycle = mother.reproductiveCycles?.[0];
  if (!cycle || cycle.status === 'OPEN') return 'motherAlive';
  if (cycle.status === 'GESTATING') return 'motherGestating';
  if (cycle.status === 'LACTATING') {
    const days = cycle.actualFarrowDate
      ? Math.floor((Date.now() - new Date(cycle.actualFarrowDate).getTime()) / 86400000)
      : 0;
    return days >= 21 ? 'motherWeanReady' : 'motherLactating';
  }
  return 'motherAlive';
}

export function getMotherCycleLabel(mother: AnimalRow): string | null {
  if (mother.status !== 'ALIVE') return null;
  const cycle = mother.reproductiveCycles?.[0];
  if (!cycle || cycle.status === 'OPEN') return null;
  if (cycle.status === 'GESTATING') {
    if (cycle.expectedFarrowDate) {
      const days = Math.ceil((new Date(cycle.expectedFarrowDate).getTime() - Date.now()) / 86400000);
      return days > 0 ? `En ${days} d` : 'Parto hoy';
    }
    return 'Gestando';
  }
  if (cycle.status === 'LACTATING' && cycle.actualFarrowDate) {
    const days = Math.floor((Date.now() - new Date(cycle.actualFarrowDate).getTime()) / 86400000);
    return days >= 21 ? 'Destetar' : `Lact. ${days} d`;
  }
  return null;
}
