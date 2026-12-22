import type { IsoKind } from "./iso";

/** Lo mínimo de una madre que se necesita para pintar su jaula (compatible con las filas de web y app). */
export type MotherLike = {
  status: string;
  earTag: string;
  reproductiveCycles?: Array<{
    status: string;
    expectedFarrowDate?: string | null;
    actualFarrowDate?: string | null;
    bornAlive?: number | null;
  }> | null;
};

/** Lo mínimo de un lote para pintar su jaula. */
export type BatchLike = { code: string; currentQuantity: number; avgCurrentWeightKg?: number | null };

// Ocupación de una jaula (madre en ciclo, lote, vacía…) compartida por el monitor y el plano de la granja.

export function getMotherStyleKey(mother: MotherLike): string {
  if (mother.status !== "ALIVE") return "motherOther";
  const cycle = mother.reproductiveCycles?.[0];
  if (!cycle || cycle.status === "OPEN") return "motherAlive";
  if (cycle.status === "GESTATING") return "motherGestating";
  if (cycle.status === "LACTATING") {
    const days = cycle.actualFarrowDate
      ? Math.floor((Date.now() - new Date(cycle.actualFarrowDate).getTime()) / 86_400_000)
      : 0;
    return days >= 21 ? "motherWeanReady" : "motherLactating";
  }
  return "motherAlive";
}

export function getMotherCycleLabel(mother: MotherLike): string | null {
  if (mother.status !== "ALIVE") return null;
  const cycle = mother.reproductiveCycles?.[0];
  if (!cycle || cycle.status === "OPEN") return null;
  if (cycle.status === "GESTATING") {
    if (cycle.expectedFarrowDate) {
      const days = Math.ceil((new Date(cycle.expectedFarrowDate).getTime() - Date.now()) / 86_400_000);
      return days > 0 ? `~${days}d` : "parto!";
    }
    return "gest.";
  }
  if (cycle.status === "LACTATING" && cycle.actualFarrowDate) {
    const days = Math.floor((Date.now() - new Date(cycle.actualFarrowDate).getTime()) / 86_400_000);
    return days >= 21 ? "DESTETAR" : `lact.${days}d`;
  }
  return null;
}

export type PenSpec = {
  kind: IsoKind;
  label: string;
  sub: string | null;
  /** Texto del botón de acción (null = solo informativa). */
  action: string | null;
  heads?: number;
  weightKg?: number | null;
};

/** Cómo se dibuja y qué hace una jaula según quién la ocupa. */
export function penSpec(
  pen: { code: string; status: string },
  mother: MotherLike | null | undefined,
  batch: BatchLike | null | undefined,
): PenSpec {
  if (mother) {
    return { kind: getMotherStyleKey(mother) as IsoKind, label: mother.earTag, sub: getMotherCycleLabel(mother) ?? pen.code, action: "Abrir ficha de la madre", heads: mother.reproductiveCycles?.[0]?.bornAlive ?? undefined };
  }
  if (batch) {
    return { kind: "occupied", label: batch.code, sub: `${batch.currentQuantity} anim.`, action: "Abrir lote", heads: batch.currentQuantity, weightKg: batch.avgCurrentWeightKg };
  }
  const kind: IsoKind = pen.status === "maintenance" ? "maintenance" : pen.status === "occupied" ? "occupied" : "empty";
  return { kind, label: pen.code, sub: null, action: null };
}

/** Jaulas que piden hacer algo hoy: destetar o atender un parto (en fecha o pasado). */
export function isPenAttention(p: { kind: IsoKind; sub: string | null }): boolean {
  return p.kind === "motherWeanReady" || (p.kind === "motherGestating" && p.sub === "parto!");
}
