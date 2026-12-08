import type { Side, SitePlan, SitePlanItem, SitePlanKind } from "./types";

/** Elementos con paredes a las que una puerta o portón puede pegarse. */
const HOSTS = new Set<SitePlanKind>(["BARN", "WAREHOUSE", "OFFICE", "LOADING", "FENCE", "SILO", "TANK"]);
const OUTER = new Set<SitePlanKind>(["ENTRANCE", "EXIT", "GATE"]);
const PERIMETER = "__plan__";
const OPPOSITE: Record<Side, Side> = { N: "S", S: "N", E: "W", W: "E" };

type Placement = Pick<SitePlanItem, "x" | "y" | "w" | "h" | "facing">;

/**
 * Pega una puerta/portón a la pared más cercana a (cx, cy), la orienta según la pared
 * y la centra sobre su línea. Devuelve null si no hay ninguna pared a menos de `maxDist` m.
 */
export function snapToWall(plan: SitePlan, item: SitePlanItem, cx: number, cy: number, maxDist = 3): Placement | null {
  const len = Math.max(item.w, item.h);
  const thick = Math.min(item.w, item.h);
  let best: { d: number; side: Side; host: SitePlanItem } | null = null;

  const outer = OUTER.has(item.kind);
  const hosts: SitePlanItem[] = plan.items.filter((h) => h.id !== item.id && (HOSTS.has(h.kind) || (outer && h.kind === "ENVIRONMENT")));
  // Entradas, salidas y portones también pueden ir en el borde del terreno.
  if (outer) hosts.push({ id: PERIMETER, kind: "FENCE", label: "", x: 0, y: 0, w: plan.width, h: plan.height });

  for (const host of hosts) {
    const walls: Array<[Side, number, number, number, number]> = [
      ["N", host.x, host.y, host.x + host.w, host.y],
      ["S", host.x, host.y + host.h, host.x + host.w, host.y + host.h],
      ["W", host.x, host.y, host.x, host.y + host.h],
      ["E", host.x + host.w, host.y, host.x + host.w, host.y + host.h],
    ];
    for (const [side, x1, y1, x2, y2] of walls) {
      const px = Math.min(Math.max(cx, x1), x2);
      const py = Math.min(Math.max(cy, y1), y2);
      const d = Math.hypot(cx - px, cy - py);
      if (d <= maxDist && (!best || d < best.d)) best = { d, side, host };
    }
  }
  if (!best) return null;

  const { side, host } = best;
  const off = host.id === PERIMETER ? thick / 2 : 0; // en el borde del terreno se queda adentro
  const horizontal = side === "N" || side === "S";
  const keep = item.kind !== "ENTRANCE" && item.kind !== "EXIT" && item.facing && (item.facing === side || item.facing === OPPOSITE[side]);
  const facing = keep ? item.facing! : side;

  if (horizontal) {
    const lo = host.x + len / 2;
    const hi = host.x + host.w - len / 2;
    const along = lo > hi ? host.x + host.w / 2 : Math.min(Math.max(cx, lo), hi);
    const wallY = side === "N" ? host.y + off : host.y + host.h - off;
    return { x: along - len / 2, y: wallY - thick / 2, w: len, h: thick, facing };
  }
  const lo = host.y + len / 2;
  const hi = host.y + host.h - len / 2;
  const along = lo > hi ? host.y + host.h / 2 : Math.min(Math.max(cy, lo), hi);
  const wallX = side === "W" ? host.x + off : host.x + host.w - off;
  return { x: wallX - thick / 2, y: along - len / 2, w: thick, h: len, facing };
}
