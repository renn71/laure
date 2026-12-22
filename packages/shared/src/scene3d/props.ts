import * as THREE from "three";

import { itemHeight, type SitePlanItem } from "../site-plan/types";
import { MeshBuilder, seeded } from "./mesh-builder";
import type { ScenePalette } from "./palette";

/** Piezas de un elemento del plano, ya centradas en su sitio (sin mover). */
export type PropMeshes = {
  solid: MeshBuilder;
  /** Vidrios y lámparas: de noche brillan. */
  glass: MeshBuilder;
};

const parts = (): PropMeshes => ({ solid: new MeshBuilder(), glass: new MeshBuilder() });

const STEEL = "#c9d1d8";
const STEEL_DARK = "#97a3ad";
const WOOD = "#b9824f";
const WOOD_DARK = "#8f6038";
const WHITE = "#fbf8f1";

/** Techo a dos aguas con chapas, cumbrera y aleros, a lo largo de X. */
export function addGableRoof(b: MeshBuilder, L: number, D: number, y: number, rise: number, roof: string, gable: string) {
  const over = 0.55;
  const half = D / 2 + over;
  const slope = Math.atan2(rise, D / 2);
  const len = half / Math.cos(slope);
  const drop = Math.tan(slope) * over;
  const roofDark = `#${new THREE.Color(roof).multiplyScalar(0.8).getHexString()}`;
  for (const s of [-1, 1]) {
    const cy = y + (rise - drop) / 2 + 0.06;
    b.box(L + over * 2, 0.14, len, roof, [0, cy, (s * half) / 2], [s * slope, 0, 0]);
    // nervaduras de la chapa
    const ribs = Math.max(3, Math.round(L / 1.6));
    for (let i = 0; i <= ribs; i++) {
      const x = -L / 2 - over + 0.08 + ((L + over * 2 - 0.16) * i) / ribs;
      b.box(0.1, 0.1, len, roofDark, [x, cy + 0.09, (s * half) / 2], [s * slope, 0, 0]);
    }
  }
  b.box(L + over * 2 + 0.1, 0.18, 0.5, roofDark, [0, y + rise + 0.12, 0]);
  const tri = new THREE.Shape();
  tri.moveTo(-D / 2, 0);
  tri.lineTo(D / 2, 0);
  tri.lineTo(0, rise);
  tri.closePath();
  for (const s of [-1, 1]) {
    b.add(new THREE.ExtrudeGeometry(tri, { depth: 0.18, bevelEnabled: false }), gable, { at: [s * (L / 2 - 0.1) - 0.09, y, 0], rot: [0, Math.PI / 2, 0] });
  }
}

/** Turbina eólica de techo (gira sola). Va aparte porque se anima. */
export function buildTurbine(): MeshBuilder {
  const b = new MeshBuilder();
  b.cyl(0.24, 0.28, 0.35, STEEL_DARK, [0, 0.17, 0], undefined, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.box(0.07, 0.5, 0.2, i % 2 ? STEEL : WHITE, [Math.cos(a) * 0.32, 0.6, Math.sin(a) * 0.32], [0, -a, 0.12]);
  }
  b.ball(0.33, STEEL, [0, 0.84, 0], [1, 0.45, 1], 10);
  return b;
}

function house(item: SitePlanItem, pal: ScenePalette, wall: string, roof: string, opts: { roller?: boolean; porch?: boolean }): PropMeshes {
  const { solid: b, glass: g } = parts();
  const alongX = item.w >= item.h;
  const L = Math.max(item.w, item.h);
  const D = Math.min(item.w, item.h);
  const hz = itemHeight(item);
  const wh = hz * 0.72;
  b.box(L + 0.4, 0.2, D + 0.4, pal.concrete, [0, 0.1, 0]);
  b.box(L, wh, D, wall, [0, 0.2 + wh / 2, 0]);
  b.box(L + 0.06, 0.45, D + 0.06, WHITE, [0, 0.42, 0]);
  addGableRoof(b, L, D, wh + 0.2, hz - wh, roof, wall);
  const z = D / 2 + 0.03;
  if (opts.roller) {
    const rw = Math.min(3.2, L * 0.5);
    const rh = wh * 0.82;
    b.box(rw + 0.3, rh + 0.15, 0.1, WHITE, [0, 0.2 + rh / 2, z]);
    b.box(rw, rh, 0.14, STEEL, [0, 0.2 + rh / 2, z]);
    for (let i = 1; i < 7; i++) b.box(rw, 0.05, 0.18, STEEL_DARK, [0, 0.2 + (rh * i) / 7, z]);
    // sacos de alimento
    const rnd = seeded(item.id);
    for (let i = 0; i < 5; i++) {
      const col = i % 3;
      const lvl = i < 3 ? 0 : 1;
      b.ball(0.36, i % 2 ? "#f0dcb4" : "#e6c990", [rw / 2 + 0.75 + col * 0.12 + (lvl ? 0.1 : 0), 0.3 + lvl * 0.3, z + 0.35 + (col - 1) * 0.42 * (lvl ? 0.6 : 1)], [1.2, 0.46, 0.68], 8, [0, rnd() * 0.5, 0]);
    }
  } else {
    b.box(1.2, 2.1, 0.12, WHITE, [0, 1.25, z]);
    b.box(0.95, 1.95, 0.16, WOOD_DARK, [0, 1.18, z]);
    b.ball(0.06, "#e8c14a", [0.33, 1.15, z + 0.1], 1, 6);
  }
  const wins = opts.roller ? [] : [-L * 0.3, L * 0.3];
  for (const x of wins) for (const s of [-1, 1]) {
    b.box(1.15, 1.05, 0.08, WHITE, [x, 1.65, s * z]);
    g.box(0.92, 0.82, 0.13, pal.glass, [x, 1.65, s * z]);
    b.box(0.06, 0.82, 0.16, WHITE, [x, 1.65, s * z]);
    b.box(1.25, 0.2, 0.3, WOOD, [x, 1.05, s * (z + 0.12)]);
    for (let i = 0; i < 4; i++) b.blob(0.13, ["#ef6a7b", "#ffd45e", "#ffffff", "#ef6a7b"][i], [x - 0.42 + i * 0.28, 1.24, s * (z + 0.14)], 1, 0);
  }
  if (opts.porch) {
    b.box(2.6, 0.12, 1.5, roof, [0, 2.45, z + 0.65], [0.16, 0, 0]);
    for (const x of [-1.15, 1.15]) b.cyl(0.07, 0.07, 2.2, WHITE, [x, 1.25, z + 1.25], undefined, 8);
    b.box(2.6, 0.16, 1.5, pal.concrete, [0, 0.08, z + 0.75]);
  }
  return rotateParts({ solid: b, glass: g }, alongX ? 0 : Math.PI / 2);
}

/** Envuelve las piezas ya hechas girándolas sobre su centro. */
function rotateParts(m: PropMeshes, angle: number): PropMeshes & { angle: number } {
  return Object.assign(m, { angle });
}

function silo(item: SitePlanItem): PropMeshes {
  const { solid: b, glass } = parts();
  const r = Math.min(item.w, item.h) / 2;
  const h = itemHeight(item);
  const legs = Math.min(1.7, h * 0.22);
  const top = r * 0.75;
  const body = h - legs - top;
  b.cyl(r * 1.15, r * 1.15, 0.14, "#d9d5cb", [0, 0.07, 0], undefined, 24);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.box(0.14, legs + 0.5, 0.14, STEEL_DARK, [Math.cos(a) * r * 0.92, legs / 2 + 0.25, Math.sin(a) * r * 0.92], [0, -a, 0]);
  }
  b.cyl(r, 0.28, legs * 0.85, STEEL, [0, legs * 0.6, 0], undefined, 24);
  b.cyl(r, r, body, "#e4e9ec", [0, legs + body / 2, 0], undefined, 24);
  for (let i = 0; i <= 6; i++) b.cyl(r * 1.025, r * 1.025, 0.09, STEEL_DARK, [0, legs + (body * i) / 6, 0], undefined, 24);
  b.cyl(r * 1.03, r * 1.03, body * 0.17, "#3f9c6d", [0, legs + body * 0.67, 0], undefined, 24);
  b.cyl(0.2, r * 1.06, top, "#cdd5da", [0, legs + body + top / 2, 0], undefined, 24);
  b.cyl(0.26, 0.26, 0.2, "#d9674f", [0, h + 0.05, 0], undefined, 12);
  // escalera
  for (const z of [-0.2, 0.2]) b.box(0.05, h - top, 0.05, "#f2b83d", [r + 0.18, (h - top) / 2, z]);
  for (let i = 1; i < h - top; i++) b.box(0.05, 0.05, 0.4, "#f2b83d", [r + 0.18, i, 0]);
  // sinfín que lleva el alimento
  b.cyl(0.1, 0.1, r * 2, "#f2b83d", [-r * 0.9, legs * 0.75, 0], [0, 0, Math.PI / 2 - 0.5], 8);
  return { solid: b, glass };
}

function tank(item: SitePlanItem): PropMeshes {
  const { solid: b, glass } = parts();
  const r = Math.min(item.w, item.h) / 2;
  const h = itemHeight(item);
  const legs = h * 0.42;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.18, legs, 0.18, WOOD_DARK, [x * r * 0.62, legs / 2, z * r * 0.62]);
  for (const x of [-1, 1]) {
    b.box(0.1, 0.1, r * 1.3, WOOD, [x * r * 0.62, legs * 0.5, 0], [0.5, 0, 0]);
    b.box(r * 1.3, 0.1, 0.1, WOOD, [0, legs * 0.5, x * r * 0.62], [0, 0, 0.5]);
  }
  b.box(r * 1.75, 0.14, r * 1.75, WOOD, [0, legs, 0]);
  const body = h - legs - r * 0.25;
  b.cyl(r * 0.82, r * 0.85, body, "#2f8fd0", [0, legs + body / 2 + 0.05, 0], undefined, 22);
  for (let i = 0; i <= 3; i++) b.cyl(r * 0.87, r * 0.87, 0.08, "#2478b3", [0, legs + 0.1 + (body * i) / 3, 0], undefined, 22);
  b.cyl(r * 0.25, r * 0.82, r * 0.25, "#57aee4", [0, h - r * 0.08, 0], undefined, 22);
  b.cyl(0.07, 0.07, legs + 0.4, STEEL, [r * 0.55, legs / 2, 0], undefined, 8);
  return { solid: b, glass };
}

function loading(item: SitePlanItem, pal: ScenePalette): PropMeshes & { angle: number } {
  const { solid: b, glass } = parts();
  const L = Math.max(item.w, item.h);
  const D = Math.min(item.w, item.h);
  const h = itemHeight(item);
  const flat = L * 0.4;
  const ramp = L - flat;
  const a = Math.atan2(h, ramp);
  b.box(flat, h, D, pal.concrete, [L / 2 - flat / 2, h / 2, 0]);
  b.box(Math.hypot(ramp, h), 0.16, D, "#d3b98f", [-L / 2 + ramp / 2, h / 2 - 0.05, 0], [0, 0, a]);
  for (let i = 1; i < 7; i++) b.box(0.08, 0.06, D * 0.94, WOOD_DARK, [-L / 2 + (ramp * i) / 7, (h * i) / 7 + 0.06, 0], [0, 0, a]);
  for (const z of [-1, 1]) {
    for (let i = 0; i <= 5; i++) {
      const x = -L / 2 + (L * i) / 5;
      const base = Math.min(h, Math.max(0, ((x + L / 2) / ramp) * h));
      b.box(0.12, 1.1, 0.12, i % 2 ? WHITE : "#e25b47", [x + (i === 0 ? 0.06 : i === 5 ? -0.06 : 0), base + 0.55, z * (D / 2 - 0.06)]);
    }
    for (const up of [0.55, 1]) {
      b.box(Math.hypot(ramp, h), 0.08, 0.07, WHITE, [-L / 2 + ramp / 2, h / 2 + up, z * (D / 2 - 0.06)], [0, 0, a]);
      b.box(flat, 0.08, 0.07, WHITE, [L / 2 - flat / 2, h + up, z * (D / 2 - 0.06)]);
    }
  }
  return rotateParts({ solid: b, glass }, item.w >= item.h ? 0 : Math.PI / 2);
}

function fence(item: SitePlanItem, pal: ScenePalette) {
  const { solid: b, glass } = parts();
  const L = Math.max(item.w, item.h);
  const D = Math.min(item.w, item.h);
  const h = itemHeight(item);
  if (h > 2) {
    b.box(L, h, D, "#efe3cc", [0, h / 2, 0]);
    b.box(L + 0.1, 0.16, D + 0.16, "#c9704f", [0, h, 0]);
  } else {
    const n = Math.max(1, Math.round(L / 2.2));
    for (let i = 0; i <= n; i++) {
      const x = -L / 2 + (L * i) / n;
      b.box(0.16, h, 0.16, WHITE, [x, h / 2, 0]);
      b.cyl(0, 0.13, 0.16, WHITE, [x, h + 0.08, 0], [0, Math.PI / 4, 0], 4);
    }
    for (const k of [0.32, 0.62, 0.88]) b.box(L, 0.13, 0.06, WHITE, [0, h * k, 0]);
    b.box(L, 0.04, Math.max(0.5, D), pal.grassAlt, [0, 0.03, 0]);
  }
  return rotateParts({ solid: b, glass }, item.w >= item.h ? 0 : Math.PI / 2);
}

/** Entradas y salidas: pórtico si es ancho, puerta con toldo si es angosta. */
function arch(item: SitePlanItem, main: string, dark: string, pal: ScenePalette) {
  const { solid: b, glass: g } = parts();
  const L = Math.max(item.w, item.h);
  const D = Math.min(item.w, item.h);
  if (L >= 3.4) {
    const h = Math.max(3.2, itemHeight(item));
    for (const s of [-1, 1]) {
      b.box(0.5, 0.5, 0.5, "#cfc7b8", [s * (L / 2 - 0.25), 0.25, 0]);
      b.box(0.3, h, 0.3, WOOD, [s * (L / 2 - 0.25), h / 2, 0]);
      b.box(0.14, 1.1, 0.14, WOOD_DARK, [s * (L / 2 - 0.65), h - 0.5, 0], [0, 0, s * 0.8]);
      g.ball(0.2, pal.glow ? "#ffe2a0" : "#fff6dc", [s * (L / 2 - 0.25), h + 0.38, 0], 1, 8);
    }
    b.box(L + 0.5, 0.26, 0.36, WOOD_DARK, [0, h, 0]);
    b.box(L * 0.62, 0.8, 0.16, main, [0, h + 0.5, 0]);
    b.box(L * 0.62 + 0.14, 0.94, 0.1, WHITE, [0, h + 0.5, 0]);
    // flecha: hacia abajo = se entra, hacia arriba = se sale
    for (const z of [-0.1, 0.1]) b.cyl(0, 0.24, 0.32, WHITE, [0, h + 0.5, z], [main === "#2fa866" ? Math.PI : 0, 0, 0], 3);
    b.box(L, 0.03, Math.max(D, 1.6), pal.dirt, [0, 0.05, 0]);
    // hojas abiertas del portón
    for (const s of [-1, 1]) for (const y of [0.45, 0.95, 1.4]) b.box(0.08, 0.12, L * 0.36, dark, [s * (L / 2 - 0.5), y, L * 0.18]);
  } else {
    b.box(L, 2.3, D * 0.7, WHITE, [0, 1.15 + 0.15, 0]);
    b.box(L * 0.8, 2.05, D * 0.9, main, [0, 1.02 + 0.15, 0]);
    b.box(0.05, 2.05, D * 0.95, dark, [0, 1.02 + 0.15, 0]);
    b.box(L + 0.3, 0.1, D + 1.2, dark, [0, 2.55, 0]);
  }
  return rotateParts({ solid: b, glass: g }, item.w >= item.h ? 0 : Math.PI / 2);
}

function gate(item: SitePlanItem) {
  const { solid: b, glass } = parts();
  const L = Math.max(item.w, item.h);
  const h = Math.min(2.2, itemHeight(item));
  for (const s of [-1, 1]) {
    b.box(0.26, h + 0.3, 0.26, WOOD_DARK, [s * (L / 2), (h + 0.3) / 2, 0]);
    const lw = L / 2 - 0.2;
    const cx = (s * L) / 4;
    for (const k of [0.15, 0.5, 0.85]) b.box(lw, 0.14, 0.08, "#f0b64a", [cx, h * k, 0]);
    for (const x of [-1, 1]) b.box(0.14, h * 0.8, 0.09, "#f0b64a", [cx + (x * lw) / 2, h * 0.5, 0]);
    b.box(Math.hypot(lw, h * 0.7), 0.1, 0.07, "#dd9c2e", [cx, h * 0.5, 0], [0, 0, s * Math.atan2(h * 0.7, lw)]);
  }
  return rotateParts({ solid: b, glass }, item.w >= item.h ? 0 : Math.PI / 2);
}

function door(item: SitePlanItem) {
  const { solid: b, glass } = parts();
  const L = Math.max(item.w, item.h);
  const D = Math.min(item.w, item.h);
  const h = itemHeight(item);
  b.box(L, h + 0.1, D * 0.7, WHITE, [0, h / 2 + 0.2, 0]);
  b.box(L * 0.78, h - 0.1, D * 0.9, "#3e86c2", [0, h / 2 + 0.15, 0]);
  b.ball(0.07, "#f1cf57", [L * 0.25, h * 0.5, D * 0.48], 1, 6);
  return rotateParts({ solid: b, glass }, item.w >= item.h ? 0 : Math.PI / 2);
}

function marker(item: SitePlanItem, pal: ScenePalette) {
  const { solid: b, glass } = parts();
  const h = Math.max(2.4, itemHeight(item));
  b.cyl(0.5, 0.6, 0.2, pal.concrete, [0, 0.1, 0], undefined, 12);
  b.cyl(0.06, 0.06, h, WHITE, [0, h / 2, 0], undefined, 8);
  b.box(1.3, 0.75, 0.05, "#8a5bd1", [0.68, h - 0.42, 0]);
  b.box(1.3, 0.2, 0.06, "#f7c948", [0.68, h - 0.42, 0]);
  b.ball(0.12, "#f7c948", [0, h + 0.08, 0], 1, 8);
  return { solid: b, glass };
}

function road(item: SitePlanItem, pal: ScenePalette) {
  const { solid: b, glass } = parts();
  const L = Math.max(item.w, item.h);
  const D = Math.min(item.w, item.h);
  b.box(L, 0.07, D, pal.dirt, [0, 0.035, 0]);
  for (const s of [-1, 1]) b.box(L, 0.075, Math.min(0.55, D * 0.16), pal.dirtDark, [0, 0.04, s * Math.min(1, D * 0.24)]);
  const rnd = seeded(item.id);
  const n = Math.round(L / 3);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (rnd() > 0.45) b.blob(0.12 + rnd() * 0.14, "#d5d0c4", [-L / 2 + rnd() * L, 0.08, s * (D / 2 - 0.1 + rnd() * 0.3)], [1.2, 0.7, 1], 0);
  return rotateParts({ solid: b, glass }, item.w >= item.h ? 0 : Math.PI / 2);
}

function yard(item: SitePlanItem, pal: ScenePalette) {
  const { solid: b, glass } = parts();
  b.box(item.w, 0.05, item.h, pal.yard, [0, 0.025, 0]);
  const t = 0.35;
  for (const s of [-1, 1]) {
    b.box(item.w, 0.14, t, WHITE, [0, 0.07, s * (item.h / 2 - t / 2)]);
    b.box(t, 0.14, item.h, WHITE, [s * (item.w / 2 - t / 2), 0.07, 0]);
  }
  const rnd = seeded(item.id);
  // manchones de pasto para que no sea un bloque liso
  for (let i = 0; i < (item.w * item.h) / 60; i++) {
    b.cyl(0.6 + rnd() * 0.9, 0.7 + rnd(), 0.03, i % 2 ? pal.lawn : pal.dirt, [(rnd() - 0.5) * (item.w - 4), 0.055 + rnd() * 0.01, (rnd() - 0.5) * (item.h - 4)], [0, rnd() * 3, 0], 9);
  }
  return { solid: b, glass };
}

export function buildProp(item: SitePlanItem, pal: ScenePalette): PropMeshes & { angle?: number } {
  switch (item.kind) {
    case "SILO": return silo(item);
    case "TANK": return tank(item);
    case "OFFICE": return house(item, pal, "#fdf3dc", "#c8603f", { porch: true });
    case "WAREHOUSE": return house(item, pal, "#f3c65f", "#7d5a48", { roller: true });
    case "LOADING": return loading(item, pal);
    case "FENCE": return fence(item, pal);
    case "ENTRANCE": return arch(item, "#2fa866", "#1f8a50", pal);
    case "EXIT": return arch(item, "#e25b47", "#b8432f", pal);
    case "GATE": return gate(item);
    case "DOOR": return door(item);
    case "ROAD": return road(item, pal);
    case "ENVIRONMENT": return yard(item, pal);
    default: return marker(item, pal);
  }
}

/** Camioneta de la granja (mira a +X). */
export function buildTruck(): PropMeshes {
  const { solid: b, glass: g } = parts();
  b.box(4.3, 0.55, 1.8, "#e2533f", [0, 0.78, 0]);
  b.box(1.5, 0.75, 1.65, "#e2533f", [0.35, 1.4, 0]);
  g.box(1.3, 0.5, 1.7, "#cfeaf7", [0.35, 1.45, 0]);
  g.box(1.54, 0.48, 1.4, "#cfeaf7", [0.35, 1.45, 0]);
  b.box(1.9, 0.4, 0.1, "#c4432f", [-1.2, 1.2, 0.85]);
  b.box(1.9, 0.4, 0.1, "#c4432f", [-1.2, 1.2, -0.85]);
  b.box(0.1, 0.4, 1.8, "#c4432f", [-2.12, 1.2, 0]);
  for (let i = 0; i < 4; i++) b.ball(0.38, i % 2 ? "#f0dcb4" : "#e6c990", [-0.75 - (i % 2) * 0.8, 1.2 + (i > 1 ? 0.22 : 0), i > 1 ? 0 : i % 2 ? 0.3 : -0.3], [1.1, 0.5, 0.8], 8);
  for (const x of [-1.35, 1.35]) for (const z of [-0.86, 0.86]) {
    b.cyl(0.42, 0.42, 0.28, "#2e3338", [x, 0.42, z], [Math.PI / 2, 0, 0], 14);
    b.cyl(0.2, 0.2, 0.3, "#d8dde1", [x, 0.42, z], [Math.PI / 2, 0, 0], 10);
  }
  b.box(0.12, 0.2, 1.8, "#e8ecef", [2.18, 0.62, 0]);
  for (const z of [-0.6, 0.6]) g.box(0.06, 0.2, 0.32, "#fff1b8", [2.17, 0.88, z]);
  return { solid: b, glass: g };
}

export function buildTree(kind: "round" | "tall" | "bush", leaf: string[], trunk: string): MeshBuilder {
  const b = new MeshBuilder();
  if (kind === "round") {
    b.cyl(0.18, 0.3, 2.2, trunk, [0, 1.1, 0], undefined, 7);
    b.blob(1.5, leaf[0], [0, 3.1, 0], [1, 0.9, 1]);
    b.blob(1.05, leaf[1], [0.8, 3.7, 0.4], 1);
    b.blob(0.95, leaf[2], [-0.8, 3.5, -0.4], 1);
    b.blob(0.8, leaf[3], [0.1, 4.3, -0.2], 1);
  } else if (kind === "tall") {
    b.cyl(0.14, 0.26, 2, trunk, [0, 1, 0], undefined, 7);
    b.blob(1.05, leaf[2], [0, 2.8, 0], [1, 1.25, 1]);
    b.blob(0.85, leaf[0], [0.1, 4.2, 0], [1, 1.35, 1]);
    b.blob(0.5, leaf[1], [0, 5.5, 0], [1, 1.5, 1]);
  } else {
    b.blob(0.6, leaf[1], [0, 0.4, 0], [1.1, 0.8, 1]);
    b.blob(0.45, leaf[3], [0.5, 0.35, 0.2], 1);
    b.blob(0.4, leaf[0], [-0.45, 0.3, -0.2], 1);
  }
  return b;
}

/** Molino de viento: torre fija y rueda que gira. */
export function buildWindmill(): { tower: MeshBuilder; wheel: MeshBuilder; hub: [number, number, number] } {
  const tower = new MeshBuilder();
  const H = 9;
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const lean = Math.atan2(0.85, H);
    tower.box(0.13, H, 0.13, WHITE, [x * 0.72, H / 2, z * 0.72], [-z * lean, 0, x * lean]);
  }
  for (let i = 1; i < 5; i++) {
    const y = (H * i) / 5;
    const r = 1.15 - (0.85 * y) / H;
    for (const s of [-1, 1]) {
      tower.box(r * 2, 0.08, 0.08, STEEL_DARK, [0, y, s * r]);
      tower.box(0.08, 0.08, r * 2, STEEL_DARK, [s * r, y, 0]);
    }
  }
  tower.box(1.1, 0.35, 0.35, "#e25b47", [0, H + 0.2, 0]);
  tower.box(1.5, 0.05, 0.9, "#e25b47", [-1.3, H + 0.2, 0], [Math.PI / 2, 0, 0]);
  const wheel = new MeshBuilder();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    wheel.box(0.04, 1.15, 0.34, i % 3 ? WHITE : "#e25b47", [0, Math.cos(a) * 1.05, Math.sin(a) * 1.05], [a, 0.35, 0]);
  }
  wheel.ball(0.2, "#f2b83d", [0, 0, 0], 1, 8);
  return { tower, wheel, hub: [0.65, H + 0.2, 0] };
}
