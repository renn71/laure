import { parseDateKey, toDateInput } from "@/features/finance/lib/format";
import type { FarmTask } from "@/features/tasks/lib/api";
import type { UpcomingApplication } from "./api";

export type AgendaItem = {
  key: string;
  /** Día local `YYYY-MM-DD`. */
  day: string;
  name: string;
  /** A quién: "Lote E-2609-023", "Madre M-012, Madre M-015". */
  who: string;
  product: string | null;
  /** Con tarea ya creada se puede completar; sin ella es una fecha calculada. */
  task: FarmTask | null;
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Las tareas de vacunación pendientes más las fechas calculadas, por día. Las calculadas del mismo protocolo y día van juntas. */
export function buildAgenda(tasks: FarmTask[], upcoming: UpcomingApplication[]): AgendaItem[] {
  const items: AgendaItem[] = tasks
    .filter((t) => t.type === "VACCINATION" && !!t.dueDate)
    .map((t) => {
      // Las que crea un protocolo se llaman "Protocolo — lote X (ciclo 2)".
      const cut = t.title.lastIndexOf(" — ");
      const target = t.batch ? `Lote ${t.batch.code}` : t.animal ? `Animal ${t.animal.earTag}` : "";
      return {
        key: t.id,
        day: toDateInput(new Date(t.dueDate!)),
        name: cut > 0 ? t.title.slice(0, cut) : t.title,
        who: cut > 0 ? capital(t.title.slice(cut + 3).replace(/ \[[\d-]+\]$/, "")) : target,
        // Muchos protocolos se llaman igual que su producto: no se repite.
        product: t.inventoryItem && !t.title.startsWith(t.inventoryItem.name) ? t.inventoryItem.name : null,
        task: t,
      };
    });

  const planned = new Map<string, { item: AgendaItem; labels: string[] }>();
  for (const u of upcoming) {
    const day = toDateInput(new Date(u.dueDate));
    const key = `${u.protocolId}-${day}`;
    const row = planned.get(key) ?? { item: { key, day, name: u.name, who: "", product: null, task: null }, labels: [] };
    row.labels.push(capital(u.label));
    planned.set(key, row);
  }
  for (const { item, labels } of planned.values()) items.push({ ...item, who: labels.join(", ") });

  return items.sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
}

/** Días entre hoy y `day`: negativo si ya pasó. */
export function daysUntil(day: string, today: string): number {
  return Math.round((parseDateKey(day).getTime() - parseDateKey(today).getTime()) / 86_400_000);
}

export function relativeDay(n: number): string {
  if (n === 0) return "Hoy";
  if (n === 1) return "Mañana";
  if (n === -1) return "Venció ayer";
  return n < 0 ? `Venció hace ${-n} días` : `En ${n} días`;
}
