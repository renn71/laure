type Severity = "LOW" | "MEDIUM" | "HIGH";
type AlertLike = { type: string; severity: Severity; createdAt: string };

const RANK: Record<Severity, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
const byUrgency = (a: AlertLike, b: AlertLike) => RANK[a.severity] - RANK[b.severity] || b.createdAt.localeCompare(a.createdAt);

export type AlertGroup<T extends AlertLike> = { type: T["type"]; severity: Severity; items: T[] };

/** Junta los avisos del mismo tipo; primero lo urgente y, a igual gravedad, lo más reciente. */
export function groupAlerts<T extends AlertLike>(alerts: T[]): AlertGroup<T>[] {
  const groups = new Map<string, AlertGroup<T>>();
  for (const a of [...alerts].sort(byUrgency)) {
    const g = groups.get(a.type);
    if (g) g.items.push(a);
    else groups.set(a.type, { type: a.type, severity: a.severity, items: [a] });
  }
  return [...groups.values()];
}
