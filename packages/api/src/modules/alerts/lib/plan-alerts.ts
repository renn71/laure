import type { AlertSeverity, AlertType } from "@greeet/database";

/** Aviso que corresponde tener abierto ahora. */
export type WantedAlert = {
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  animalId?: string | null;
  penId?: string | null;
  /** Comienzos de texto que lo identifican; sin esto se reconoce por el animal. */
  match?: string[];
};

export type OpenAlert = { id: string; type: AlertType; severity: AlertSeverity; message: string; isRead: boolean; animalId: string | null; penId: string | null };

const RANK: Record<AlertSeverity, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

/**
 * Compara los avisos abiertos con los que corresponden: qué crear, qué actualizar (el texto y la gravedad cambian con
 * los días) y qué cerrar. Si se agrava, vuelve a quedar sin leer. Los repetidos se cierran.
 */
export function planAlerts(open: OpenAlert[], wanted: WantedAlert[]) {
  const left = new Set(open);
  const create: WantedAlert[] = [];
  const update: {
    id: string;
    type: AlertType;
    escalated: boolean;
    data: { message: string; severity: AlertSeverity; penId?: string | null; isRead?: boolean };
  }[] = [];

  for (const w of wanted) {
    const found = [...left].find(
      (a) => a.type === w.type && (w.match ? w.match.some((p) => a.message.startsWith(p)) : !!w.animalId && a.animalId === w.animalId),
    );
    if (!found) {
      create.push(w);
      continue;
    }
    left.delete(found);
    const escalated = RANK[w.severity] > RANK[found.severity];
    const moved = w.penId !== undefined && w.penId !== found.penId;
    if (found.message === w.message && found.severity === w.severity && !moved) continue;
    update.push({
      id: found.id,
      type: w.type,
      escalated,
      data: { message: w.message, severity: w.severity, ...(moved ? { penId: w.penId } : {}), ...(escalated ? { isRead: false } : {}) },
    });
  }
  return { create, update, resolve: [...left].map((a) => a.id) };
}
