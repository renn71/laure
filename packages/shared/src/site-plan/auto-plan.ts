import { AISLE_M, ENTRY_GAP_M, HEAD_ALLEY_M, SIDE_ALLEY_M, VESTIBULE_M, WALL_INSET_M, resolveLayout } from "./pen-layout";
import type { BarnLayout, SitePlan, SitePlanItem } from "./types";

export type AutoPlanInput = {
  environments: Array<{ id: string; name?: string | null; code: string }>;
  barns: Array<{ id: string; name?: string | null; code: string; environmentId: string; rows: number; cols: number; layout?: BarnLayout | null }>;
  warehouses?: Array<{ id: string; name: string }>;
};

const PEN_W = 3;
const PEN_H = 2.6;
const PAD = 3.5;
const GAP = 4;
const ROAD_W = 5;

/** Medida de un galpón para que sus jaulas queden de un tamaño realista. */
export function autoBarnSize(rows: number, cols: number, layoutIn?: BarnLayout | null): { w: number; h: number } {
  const layout = resolveLayout(rows, cols, layoutIn);
  const edge = (WALL_INSET_M + SIDE_ALLEY_M) * 2;
  let w = cols * PEN_W + layout.aisleCols.length * AISLE_M + edge;
  let h = rows * PEN_H + layout.aisleRows.length * AISLE_M + edge;
  const reserve = layout.vestibule ? VESTIBULE_M + HEAD_ALLEY_M : ENTRY_GAP_M;
  const entrance = layout.doors.find((d) => d.kind === "ENTRANCE");
  if (entrance ? entrance.side === "W" || entrance.side === "E" : w >= h) w += reserve;
  else h += reserve;
  return { w: Math.ceil(w), h: Math.ceil(h) };
}

/**
 * Plano armado solo a partir de los ambientes y galpones registrados, para que la granja se vea en 3D
 * desde el primer día. Nada se guarda: es un acomodo provisional hasta que alguien dibuje el real.
 * `spread`: qué tan ancho es el terreno (2,4 llena un monitor; menos de 1, un celular parado).
 */
export function buildAutoPlan({ environments, barns, warehouses = [] }: AutoPlanInput, spread = 2.4): SitePlan {
  type Block = { w: number; h: number; items: SitePlanItem[] };
  const blocks: Block[] = [];

  for (const env of environments) {
    const own = barns.filter((b) => b.environmentId === env.id);
    if (own.length === 0) continue;
    const sizes = own.map((b) => autoBarnSize(b.rows, b.cols, b.layout));
    // hasta 3 galpones por fila dentro del ambiente
    const perRow = Math.min(3, Math.ceil(Math.sqrt(own.length)));
    const items: SitePlanItem[] = [];
    let y = PAD;
    let W = 0;
    for (let i = 0; i < own.length; i += perRow) {
      let x = PAD;
      let rowH = 0;
      for (let k = i; k < Math.min(i + perRow, own.length); k++) {
        items.push({ id: `auto-barn-${own[k].id}`, kind: "BARN", refId: own[k].id, label: own[k].name ?? own[k].code, x, y, w: sizes[k].w, h: sizes[k].h });
        x += sizes[k].w + GAP;
        rowH = Math.max(rowH, sizes[k].h);
      }
      W = Math.max(W, x - GAP + PAD);
      y += rowH + GAP;
    }
    const H = y - GAP + PAD;
    items.unshift({ id: `auto-env-${env.id}`, kind: "ENVIRONMENT", refId: env.id, label: env.name ?? env.code, x: 0, y: 0, w: W, h: H });
    blocks.push({ w: W, h: H, items });
  }
  if (warehouses.length && blocks.length) {
    blocks.push({
      w: warehouses.length * 12 - 3,
      h: 7,
      items: warehouses.map((w, i) => ({ id: `auto-wh-${w.id}`, kind: "WAREHOUSE" as const, refId: w.id, label: w.name, x: i * 12, y: 0, w: 9, h: 7 })),
    });
  }
  if (blocks.length === 0) return { version: 1, width: 120, height: 80, items: [] };

  // Se acomodan en hileras con un camino entre ellas, buscando un terreno algo más ancho que alto.
  const area = blocks.reduce((s, b) => s + (b.w + ROAD_W) * (b.h + ROAD_W), 0);
  const maxW = Math.max(Math.max(...blocks.map((b) => b.w)), Math.sqrt(area * spread));
  const shelves: Array<{ blocks: Block[]; w: number; h: number }> = [];
  for (const b of [...blocks].sort((a, c) => c.h - a.h)) {
    const s = shelves.find((k) => k.w + ROAD_W + b.w <= maxW);
    if (s) {
      s.blocks.push(b);
      s.w += ROAD_W + b.w;
      s.h = Math.max(s.h, b.h);
    } else shelves.push({ blocks: [b], w: b.w, h: b.h });
  }
  const margin = 7;
  const width = Math.ceil(Math.max(...shelves.map((s) => s.w)) + margin * 2);
  const items: SitePlanItem[] = [];
  let y = margin;
  shelves.forEach((s, i) => {
    let x = (width - s.w) / 2;
    for (const b of s.blocks) {
      for (const it of b.items) items.push({ ...it, x: x + it.x, y: y + it.y });
      x += b.w + ROAD_W;
    }
    y += s.h + 1.5;
    items.push({ id: `auto-road-${i}`, kind: "ROAD", label: "", x: 2, y, w: width - 4, h: ROAD_W });
    y += ROAD_W + 3.5; // deja lugar al nombre del ambiente, que va arriba de su recuadro
  });
  return { version: 1, width, height: Math.ceil(y + margin - 3.5), items };
}

/** Plano de un solo galpón (vista 3D por ambiente y celular). */
export function singleBarnPlan(b: { id: string; label: string; rows: number; cols: number; layout?: BarnLayout | null }): SitePlan {
  const { w, h } = autoBarnSize(b.rows, b.cols, b.layout);
  const m = 9;
  return { version: 1, width: w + m * 2, height: h + m * 2, items: [{ id: `barn-${b.id}`, kind: "BARN", refId: b.id, label: b.label, x: m, y: m, w, h }] };
}
