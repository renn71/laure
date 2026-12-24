import { C } from '@/common/constants/theme';
import type { AnimalStatus, CycleStatus } from '../../types';
import { ANIMAL_STATUS_LABELS, CYCLE_STATUS_LABELS } from '../../types';
import { Badge } from '../detail-kit';

export * from '../detail-kit';

export type ActiveTab = 'resumen' | 'pesos' | 'alimento' | 'ciclos';

export function toISOFromLocal(dateStr: string): string {
  const [d, m, y] = dateStr.split('/');
  if (!d || !m || !y) return new Date().toISOString();
  const dt = new Date(Number(y), Number(m) - 1, Number(d));
  return isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
}

export function todayDisplay(): string {
  return new Date().toLocaleDateString('es-BO', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

const STATUS_COLORS: Record<AnimalStatus, { bg: string; text: string }> = {
  ALIVE: { bg: C.successSoft, text: C.success },
  DEAD: { bg: C.surfaceMuted, text: C.textMuted },
  SOLD: { bg: C.primarySoft, text: C.primaryStrong },
  DISCARDED: { bg: C.warningSoft, text: C.warning },
};

export const CYCLE_COLORS: Record<CycleStatus, { bg: string; text: string }> = {
  OPEN: { bg: C.surfaceMuted, text: C.textMuted },
  GESTATING: { bg: C.warningSoft, text: C.warning },
  LACTATING: { bg: C.successSoft, text: C.success },
  WEANED: { bg: C.primarySoft, text: C.primaryStrong },
  FAILED: { bg: C.dangerSoft, text: C.danger },
};

export function StatusBadge({ status }: { status: AnimalStatus }) {
  return <Badge label={ANIMAL_STATUS_LABELS[status]} {...STATUS_COLORS[status]} />;
}

export function CycleBadge({ status }: { status: CycleStatus }) {
  return <Badge label={CYCLE_STATUS_LABELS[status]} {...CYCLE_COLORS[status]} />;
}
