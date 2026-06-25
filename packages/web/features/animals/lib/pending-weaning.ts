import type { PendingWeaning } from "@/features/batches/types";

export function daysSince(iso: string): number {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

export function lactationDays(farrowDate: string | null, weaningDate: string | null): number | null {
  if (!farrowDate || !weaningDate) return null;
  return Math.max(
    0,
    Math.floor((new Date(weaningDate).getTime() - new Date(farrowDate).getTime()) / 86_400_000),
  );
}

export function fmtKg(value: number | null | undefined, digits = 1): string {
  if (value == null) return "—";
  return `${value.toFixed(digits)} kg`;
}

export function pendingWeaningTotalRemaining(items: PendingWeaning[]): number {
  return items.reduce((sum, w) => sum + w.remainingCount, 0);
}

export function pendingWeaningQtyLabel(w: PendingWeaning): string {
  const pending = w.remainingCount;
  if (w.weanedCount != null && w.assignedCount > 0) {
    return `${pending} sin lote · ${w.weanedCount} destetados (${w.assignedCount} en lotes)`;
  }
  if (w.weanedCount != null) return `${pending} sin lote · ${w.weanedCount} destetados`;
  return `${pending} sin lote`;
}

export function pendingWeaningDefaults(items: PendingWeaning[]) {
  if (items.length !== 1) return { qty: "", motherAnimalId: undefined as string | undefined };
  const w = items[0]!;
  return {
    qty: w.remainingCount > 0 ? String(w.remainingCount) : "",
    motherAnimalId: w.mother.id,
  };
}

function defaultCode() {
  const d = new Date();
  const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const suffix = String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0");
  return `LOTE-${date}-${suffix}`;
}

export function monitorBatchDefaults(pendingWeanings: PendingWeaning[]) {
  const { qty, motherAnimalId } = pendingWeaningDefaults(pendingWeanings);
  return { code: defaultCode(), quantity: qty, motherAnimalId };
}
