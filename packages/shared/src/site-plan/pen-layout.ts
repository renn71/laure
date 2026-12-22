import type { IsoKind } from "../animals/iso";
import { EMPTY_LAYOUT, type BarnLayout, type Side, type SitePlanItem } from "./types";

/** Jaula de un galpón abierto (con quién la ocupa ya resuelto). */
export type SitePen = {
  id: string;
  code: string;
  row: number;
  col: number;
  status: string;
  kind: IsoKind;
  label: string;
  sub: string | null;
  action: string | null;
  /** Cuántos animales hay (lote) o cuántos lechones tiene la madre: la escena 3D dibuja esa cantidad. */
  heads?: number;
  weightKg?: number | null;
};

export type ExpandedBarn = {
  itemId: string;
  rows: number;
  cols: number;
  layout: BarnLayout | null;
  pens: SitePen[];
};

/** Altura (m) de la caja de una jaula según su estado. */
export const PEN_HEIGHT_M: Record<IsoKind, number> = {
  motherAlive: 1.3,
  motherGestating: 1.5,
  motherLactating: 1.7,
  motherWeanReady: 1.9,
  motherOther: 0.9,
  occupied: 1.5,
  empty: 0.4,
  maintenance: 0.3,
};

/** Alto del piso del galpón cuando se muestran sus jaulas. */
export const BARN_FLOOR_M = 0.35;

// ── Medidas de un galpón porcino (m) ──────────────────────────────────────────
// Referencias: jaula de maternidad ≥ 1,8 × 2,4 m; plaza de gestación 0,6 × 2,1–2,3 m (24" × 7');
// pasillos de servicio de 0,9–1,2 m y pasillo central más ancho; antesala (cambio de ropa/botas
// con banca separadora de 0,6 m de ancho × 0,4 m de alto) antes de entrar a las jaulas.
/** Ancho de un pasillo entre filas o columnas de jaulas. */
export const AISLE_M = 1.6;
/** Pasillo perimetral de servicio (detrás de las jaulas, junto a la pared). */
export const SIDE_ALLEY_M = 0.7;
/** Antesala sanitaria junto a la entrada (cambio de ropa y botas). */
export const VESTIBULE_M = 3;
/** Pasillo frontal entre la antesala y la primera fila de jaulas. */
export const HEAD_ALLEY_M = 1.5;
/** Espacio libre tras la puerta de entrada, antes de la primera fila de jaulas (sin antesala). */
export const ENTRY_GAP_M = 2.5;
/** Grosor del muro y holgura interior. */
export const WALL_INSET_M = 0.6;
/** Tamaño máximo de una jaula en planta (los galpones muy grandes no las estiran). */
export const PEN_MAX_M = 4.5;
export const BENCH_M = { depth: 0.6, height: 0.4 };

/** Distribución efectiva: la guardada o, si no hay, un pasillo central ancho (como en un galpón real). */
export function resolveLayout(rows: number, cols: number, layout: BarnLayout | null | undefined): BarnLayout {
  if (layout) return layout;
  if (rows >= 2) return { aisleRows: [Math.ceil(rows / 2)], aisleCols: [], doors: [] };
  if (cols >= 2) return { aisleRows: [], aisleCols: [Math.ceil(cols / 2)], doors: [] };
  return EMPTY_LAYOUT;
}

export type Rect = { x: number; y: number; w: number; h: number };
export type PlacedPen = { pen: SitePen; x: number; y: number; w: number; h: number };
export type PlacedDoor = { kind: "ENTRANCE" | "EXIT"; x: number; y: number; w: number; h: number };
export type PlacedCell = Rect & { row: number; col: number };

export type BarnGeometry = {
  cells: PlacedCell[];
  /** Antesala sanitaria junto a la entrada (null si el galpón es muy corto). */
  vestibule: Rect | null;
  /** Banca separadora zona sucia / limpia, dentro de la antesala. */
  bench: Rect | null;
  /** Pasillos entre filas/columnas de jaulas. */
  aisles: Rect[];
  doors: PlacedDoor[];
  entry: Side;
};

/** Lado por donde se entra al galpón: el de su entrada definida o, si no hay, el extremo corto. */
export function entrySide(item: Pick<SitePlanItem, "w" | "h">, layout: BarnLayout): Side {
  const e = layout.doors.find((d) => d.kind === "ENTRANCE");
  if (e) return e.side;
  return item.w >= item.h ? "W" : "N";
}

/**
 * Reparte el interior de un galpón (coordenadas del plano, en metros):
 * entrada → antesala → pasillo frontal → jaulas con sus pasillos, rodeadas de un pasillo de servicio.
 */
export function barnGeometry(barn: Pick<SitePlanItem, "x" | "y" | "w" | "h">, rows: number, cols: number, layoutIn: BarnLayout | null | undefined): BarnGeometry {
  const layout = resolveLayout(rows, cols, layoutIn);
  const entry = entrySide(barn, layout);
  const alongX = entry === "W" || entry === "E"; // el recorrido entrada → fondo va por X
  const inner: Rect = { x: barn.x + WALL_INSET_M, y: barn.y + WALL_INSET_M, w: barn.w - WALL_INSET_M * 2, h: barn.h - WALL_INSET_M * 2 };

  // Antesala + pasillo frontal sobre el lado de la entrada (solo si queda espacio para las jaulas).
  const depth = alongX ? inner.w : inner.h;
  const withVestibule = !!layout.vestibule;
  const reserve = withVestibule ? VESTIBULE_M + HEAD_ALLEY_M : ENTRY_GAP_M;
  const useEntry = depth >= reserve + 5;
  let vestibule: Rect | null = null;
  let bench: Rect | null = null;
  let zone = inner;
  if (useEntry) {
    const v = VESTIBULE_M;
    if (!withVestibule) {
      // solo espacio libre: sin antesala ni banca
    } else if (entry === "W") vestibule = { x: inner.x, y: inner.y, w: v, h: inner.h };
    else if (entry === "E") vestibule = { x: inner.x + inner.w - v, y: inner.y, w: v, h: inner.h };
    else if (entry === "N") vestibule = { x: inner.x, y: inner.y, w: inner.w, h: v };
    else vestibule = { x: inner.x, y: inner.y + inner.h - v, w: inner.w, h: v };
    const t = BENCH_M.depth;
    if (vestibule) bench = alongX
      ? { x: vestibule.x + (v - t) / 2, y: vestibule.y + 0.35, w: t, h: Math.max(0.5, vestibule.h - 1.7) }
      : { x: vestibule.x + 0.35, y: vestibule.y + (v - t) / 2, w: Math.max(0.5, vestibule.w - 1.7), h: t };
    zone =
      entry === "W" ? { x: inner.x + reserve, y: inner.y, w: inner.w - reserve, h: inner.h }
      : entry === "E" ? { x: inner.x, y: inner.y, w: inner.w - reserve, h: inner.h }
      : entry === "N" ? { x: inner.x, y: inner.y + reserve, w: inner.w, h: inner.h - reserve }
      : { x: inner.x, y: inner.y, w: inner.w, h: inner.h - reserve };
  }

  // Pasillo de servicio alrededor de las jaulas.
  const pens: Rect = { x: zone.x + SIDE_ALLEY_M, y: zone.y + SIDE_ALLEY_M, w: Math.max(0, zone.w - SIDE_ALLEY_M * 2), h: Math.max(0, zone.h - SIDE_ALLEY_M * 2) };
  const { aisleRows, aisleCols } = layout;
  const cw = Math.min(PEN_MAX_M, (pens.w - AISLE_M * aisleCols.length) / cols);
  const ch = Math.min(PEN_MAX_M, (pens.h - AISLE_M * aisleRows.length) / rows);
  const gw = cw * cols + AISLE_M * aisleCols.length;
  const gh = ch * rows + AISLE_M * aisleRows.length;
  const gx = pens.x + (pens.w - gw) / 2; // el grupo de jaulas queda centrado
  const gy = pens.y + (pens.h - gh) / 2;
  const cellX = (c: number) => gx + (c - 1) * cw + aisleCols.filter((k) => k < c).length * AISLE_M;
  const cellY = (r: number) => gy + (r - 1) * ch + aisleRows.filter((k) => k < r).length * AISLE_M;

  const inset = 0.12;
  const cells: PlacedCell[] = [];
  if (cw > 0.4 && ch > 0.4) {
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        cells.push({ row: r, col: c, x: cellX(c) + inset, y: cellY(r) + inset, w: cw - inset * 2, h: ch - inset * 2 });
      }
    }
  }

  const aisles: Rect[] = [
    ...aisleRows.map((k) => ({ x: gx, y: cellY(k) + ch, w: gw, h: AISLE_M })),
    ...aisleCols.map((k) => ({ x: cellX(k) + cw, y: gy, w: AISLE_M, h: gh })),
  ];

  const doors: PlacedDoor[] = [];
  const thick = 0.5;
  const len = 2.4;
  const place = (kind: PlacedDoor["kind"], side: Side, center: number) => {
    const horizontal = side === "N" || side === "S";
    doors.push({
      kind,
      x: horizontal ? center - len / 2 : side === "W" ? barn.x : barn.x + barn.w - thick,
      y: horizontal ? (side === "N" ? barn.y : barn.y + barn.h - thick) : center - len / 2,
      w: horizontal ? len : thick,
      h: horizontal ? thick : len,
    });
  };
  for (const d of layout.doors) {
    const horizontal = d.side === "N" || d.side === "S";
    const idx = Math.min(d.pos, horizontal ? cols : rows);
    place(d.kind, d.side, horizontal ? cellX(idx) + cw / 2 : cellY(idx) + ch / 2);
  }
  // Sin entrada definida: puerta en el centro de la pared de entrada, hacia la antesala.
  if (!layout.doors.some((d) => d.kind === "ENTRANCE")) {
    place("ENTRANCE", entry, alongX ? barn.y + barn.h / 2 : barn.x + barn.w / 2);
  }

  return { cells, vestibule, bench, aisles, doors, entry };
}

/** Jaulas reales sobre la geometría del galpón. */
export function layoutPens(barn: SitePlanItem, ex: ExpandedBarn): BarnGeometry & { pens: PlacedPen[] } {
  const geo = barnGeometry(barn, ex.rows, ex.cols, ex.layout);
  const cellAt = new Map(geo.cells.map((c) => [`${c.row}:${c.col}`, c]));
  const pens: PlacedPen[] = [];
  for (const pen of ex.pens) {
    const c = cellAt.get(`${pen.row}:${pen.col}`);
    if (c) pens.push({ pen, x: c.x, y: c.y, w: c.w, h: c.h });
  }
  return { ...geo, pens };
}
