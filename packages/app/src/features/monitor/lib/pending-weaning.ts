import type { PendingWeaning } from '../types';

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

export function lactationDays(farrowDate: string | null, weaningDate: string | null): number | null {
  if (!farrowDate || !weaningDate) return null;
  return Math.max(
    0,
    Math.floor(
      (new Date(weaningDate).getTime() - new Date(farrowDate).getTime()) / 86400000,
    ),
  );
}

export function fmtKg(value: number | null | undefined, digits = 1): string {
  if (value == null) return '—';
  return `${value.toFixed(digits)} kg`;
}

export function pendingWeaningTotalRemaining(items: PendingWeaning[]): number {
  return items.reduce((sum, w) => sum + w.remainingCount, 0);
}

/** Primary line: how many still need a lot. */
export function pendingWeaningQtyLabel(w: PendingWeaning): string {
  const pending = w.remainingCount;
  if (w.weanedCount != null && w.assignedCount > 0) {
    return `${pending} sin lote · ${w.weanedCount} destetados (${w.assignedCount} en lotes)`;
  }
  if (w.weanedCount != null) return `${pending} sin lote · ${w.weanedCount} destetados`;
  return `${pending} sin lote`;
}

/** Suggested batch qty when a single pending weaning exists (partial groups). */
export function pendingWeaningDefaults(items: PendingWeaning[]) {
  if (items.length !== 1) return { qty: '' };
  const w = items[0]!;
  return { qty: w.remainingCount > 0 ? String(w.remainingCount) : '' };
}
