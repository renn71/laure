// Geometría isométrica del galpón (vista 3D). Misma lógica en web y app: mantener ambos archivos iguales.

export type IsoKind = "motherAlive" | "motherGestating" | "motherLactating" | "motherWeanReady" | "motherOther" | "occupied" | "empty" | "maintenance";

export type IsoPenInput = {
  id: string;
  row: number; // 1-based
  col: number; // 1-based
  kind: IsoKind;
  label: string;
  sub: string | null;
  /** Texto del botón de acción del panel (null = solo informativa). */
  action: string | null;
  code: string;
};

export type IsoPoint = { x: number; y: number };

export type IsoBox = {
  id: string;
  top: IsoPoint[];
  left: IsoPoint[];
  right: IsoPoint[];
  center: IsoPoint; // centro de la cara superior
  kind: IsoKind;
  label: string;
  sub: string | null;
  action: string | null;
  code: string;
  row: number;
  col: number;
  order: number;
};

export type IsoScene = {
  boxes: IsoBox[];
  slab: { top: IsoPoint[]; left: IsoPoint[]; right: IsoPoint[] };
  viewBox: { x: number; y: number; w: number; h: number };
};

export const ISO_TILE_W = 96;
export const ISO_TILE_H = 48;
const INSET = 0.07;
const SLAB = 10;

export const ISO_HEIGHT: Record<IsoKind, number> = {
  motherAlive: 10,
  motherGestating: 12,
  motherLactating: 14,
  motherWeanReady: 16,
  motherOther: 7,
  occupied: 12,
  empty: 3,
  maintenance: 2,
};

export const ISO_STATUS: Record<IsoKind, string> = {
  motherAlive: "Madre sin ciclo",
  motherGestating: "Gestando",
  motherLactating: "Lactando",
  motherWeanReady: "Lista para destetar",
  motherOther: "Madre de baja",
  occupied: "Ocupada",
  empty: "Vacía",
  maintenance: "En mantenimiento",
};

export const ISO_COLOR: Record<IsoKind, string> = {
  motherAlive: "#4ade80",
  motherGestating: "#fbbf24",
  motherLactating: "#60a5fa",
  motherWeanReady: "#c084fc",
  motherOther: "#fb7185",
  occupied: "#60a5fa",
  empty: "#e2e8f0",
  maintenance: "#fcd34d",
};

export function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  const r = c((n >> 16) & 255);
  const g = c((n >> 8) & 255);
  const b = c(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

export function pointsAttr(pts: IsoPoint[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
}

/** rot: 0..3 (giros de 90°). Devuelve (fila, columna) en pantalla para una jaula (r, c) base 0. */
function rotate(r: number, c: number, rows: number, cols: number, rot: number): { rr: number; cc: number; RR: number; CC: number } {
  switch (((rot % 4) + 4) % 4) {
    case 1: return { rr: c, cc: rows - 1 - r, RR: cols, CC: rows };
    case 2: return { rr: rows - 1 - r, cc: cols - 1 - c, RR: rows, CC: cols };
    case 3: return { rr: cols - 1 - c, cc: r, RR: cols, CC: rows };
    default: return { rr: r, cc: c, RR: rows, CC: cols };
  }
}

const project = (u: number, v: number, lift = 0): IsoPoint => ({
  x: ((u - v) * ISO_TILE_W) / 2,
  y: ((u + v) * ISO_TILE_H) / 2 - lift,
});

export function buildIsoScene(rows: number, cols: number, pens: IsoPenInput[], rot: number): IsoScene {
  const { RR, CC } = rotate(0, 0, rows, cols, rot);

  const boxes: IsoBox[] = pens.map((p) => {
    const { rr, cc } = rotate(p.row - 1, p.col - 1, rows, cols, rot);
    const h = ISO_HEIGHT[p.kind];
    const u0 = cc + INSET, u1 = cc + 1 - INSET, v0 = rr + INSET, v1 = rr + 1 - INSET;
    const A = project(u0, v1), B = project(u1, v1), C = project(u1, v0), D = project(u0, v0);
    const up = (pt: IsoPoint): IsoPoint => ({ x: pt.x, y: pt.y - h });
    return {
      id: p.id,
      top: [D, C, B, A].map(up),
      left: [up(A), up(B), B, A],
      right: [up(B), up(C), C, B],
      center: project(cc + 0.5, rr + 0.5, h),
      kind: p.kind,
      label: p.label,
      sub: p.sub,
      action: p.action,
      code: p.code,
      row: p.row,
      col: p.col,
      order: rr + cc + rr * 0.001,
    };
  });
  boxes.sort((a, b) => a.order - b.order);

  const sA = project(0, RR), sB = project(CC, RR), sC = project(CC, 0), sD = project(0, 0);
  const down = (pt: IsoPoint): IsoPoint => ({ x: pt.x, y: pt.y + SLAB });
  const slab = {
    top: [sD, sC, sB, sA],
    left: [sA, sB, down(sB), down(sA)],
    right: [sB, sC, down(sC), down(sB)],
  };

  const maxH = Math.max(...Object.values(ISO_HEIGHT));
  const pad = 16;
  const x = sA.x - pad;
  const y = sD.y - maxH - pad;
  const w = sC.x - sA.x + pad * 2;
  const h = sB.y + SLAB - y + pad + 14; // espacio para la etiqueta de entrada
  return { boxes, slab, viewBox: { x, y, w, h } };
}
