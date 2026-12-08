/** Existencias de un periodo reconstruidas hacia atrás desde las existencias actuales. Función pura. */

/** `registrations`: animales dados de alta que no son nacimiento ni compra (p. ej. reproductores ya presentes). */
export type MovementKind = "births" | "purchases" | "registrations" | "deaths" | "sales" | "culls";

export type HerdMovement = { date: Date; kind: MovementKind; heads: number };

export type HerdBalance = {
  opening: number;
  births: number;
  purchases: number;
  registrations: number;
  deaths: number;
  sales: number;
  culls: number;
  closing: number;
};

const SIGN: Record<MovementKind, 1 | -1> = { births: 1, purchases: 1, registrations: 1, deaths: -1, sales: -1, culls: -1 };

/** `from` incluido, `to` excluido. `current` son las cabezas presentes hoy. */
export function herdBalance(current: number, movements: HerdMovement[], from: Date, to: Date): HerdBalance {
  const out: HerdBalance = { opening: 0, births: 0, purchases: 0, registrations: 0, deaths: 0, sales: 0, culls: 0, closing: current };
  for (const m of movements) {
    if (m.date >= to) out.closing -= SIGN[m.kind] * m.heads;
    else if (m.date >= from) out[m.kind] += m.heads;
  }
  out.opening = out.closing - out.births - out.purchases - out.registrations + out.deaths + out.sales + out.culls;
  return out;
}
