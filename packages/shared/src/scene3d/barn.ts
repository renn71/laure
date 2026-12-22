import * as THREE from "three";

import { ISO_COLOR } from "../animals/iso";
import { isPenAttention } from "../animals/pen-occupancy";
import { BARN_FLOOR_M, BENCH_M, entrySide, layoutPens, resolveLayout, type ExpandedBarn, type PlacedPen, type Rect } from "../site-plan/pen-layout";
import { itemHeight, type Side, type SitePlanItem } from "../site-plan/types";
import { MeshBuilder, seeded } from "./mesh-builder";
import type { ScenePalette } from "./palette";
import { Herd, type Pig, type buildPigGeometry } from "./pigs";
import { addGableRoof } from "./props";

export type BarnKit = {
  pal: ScenePalette;
  quality: "high" | "low";
  shadows: boolean;
  /** Material normal con color por vértice. */
  solid: THREE.Material;
  glass: THREE.Material;
  pigGeo: ReturnType<typeof buildPigGeometry>;
  pigMat: THREE.Material;
  blobGeo: THREE.BufferGeometry;
  blobMat: THREE.Material;
  turbineGeo: THREE.BufferGeometry;
};

const F = BARN_FLOOR_M;
/** Altura a la que se corta la pared cuando se abre el galpón. */
const CUT = 1.15;
const WALL_T = 0.24;
const RAIL = "#dfe5ea";
const SOW_TINTS = ["#ffffff", "#fff1ea", "#ffe6dc", "#f7d9cf"];
const LOT_TINTS = ["#ffffff", "#fff0e8", "#ffe3d6", "#e9b795", "#fff7f2"];

/** Cuántos cerdos dibujar y de qué tamaño según el lote (de lechón a cebado). */
function lotLook(heads: number | undefined, weightKg: number | null | undefined, w: number, h: number, cap: number) {
  const kg = weightKg ?? 25;
  const scale = THREE.MathUtils.clamp(0.24 + Math.cbrt(Math.max(kg, 4) / 110) * 0.55, 0.36, 0.84);
  const fit = Math.max(2, Math.floor(((w - 0.5) * (h - 0.5)) / (2.1 * scale * scale)));
  return { scale, n: Math.min(heads ?? 6, fit, cap) };
}

/**
 * Un galpón completo: por fuera, edificio con techo de chapa; al abrirse, el techo sube y se desvanece,
 * las paredes bajan y se ven las jaulas con sus animales.
 */
export class BarnModel {
  readonly group = new THREE.Group();
  readonly item: SitePlanItem;
  readonly placed: PlacedPen[];
  /** 0 = techo puesto, 1 = abierto. */
  open = 0;
  target = 0;
  private shell = new THREE.Group();
  private roof = new THREE.Group();
  private upper: THREE.Mesh;
  private interior: THREE.Group | null = null;
  private fade: THREE.MeshLambertMaterial;
  private fadeGlass: THREE.MeshLambertMaterial;
  private turbines: THREE.Mesh[] = [];
  private herd: Herd | null = null;
  private floors: THREE.InstancedMesh | null = null;
  private curbs: THREE.InstancedMesh | null = null;
  private gems: THREE.InstancedMesh | null = null;
  private gemPens: PlacedPen[] = [];
  private trash: Array<{ dispose(): void }> = [];
  private dimOf: (p: PlacedPen) => number = () => 1;
  private geo: ReturnType<typeof layoutPens>;
  private roofY: number;

  constructor(
    item: SitePlanItem,
    private data: ExpandedBarn | null,
    colors: { wall: string; roof: string },
    private kit: BarnKit,
    private toWorld: (x: number, y: number) => { x: number; z: number },
  ) {
    this.item = item;
    const pal = kit.pal;
    const ex: ExpandedBarn = data ?? { itemId: item.id, rows: 1, cols: 1, layout: null, pens: [] };
    this.geo = layoutPens(item, ex);
    this.placed = this.geo.pens;
    const c = toWorld(item.x + item.w / 2, item.y + item.h / 2);
    this.shell.position.set(c.x, 0, c.z);
    this.group.add(this.shell);

    const hz = Math.max(3.4, itemHeight(item));
    const wallTop = F + hz * 0.68;
    this.roofY = wallTop;
    const W = item.w;
    const H = item.h;
    const alongX = W >= H;
    const L = Math.max(W, H);
    const D = Math.min(W, H);

    // Base + zócalo de pared que queda cuando se abre (con hueco en las puertas).
    const low = new MeshBuilder();
    low.box(W + 0.7, F, H + 0.7, pal.concrete, [0, F / 2, 0]);
    const gaps = (side: Side) =>
      this.geo.doors
        .filter((d) => doorSide(d, item) === side)
        .map((d) => (side === "N" || side === "S" ? [d.x - item.x - W / 2, d.x + d.w - item.x - W / 2] : [d.y - item.y - H / 2, d.y + d.h - item.y - H / 2]) as [number, number]);
    const wallDark = `#${new THREE.Color(colors.wall).multiplyScalar(0.86).getHexString()}`;
    for (const side of ["N", "S", "E", "W"] as Side[]) {
      const horizontal = side === "N" || side === "S";
      const half = (horizontal ? W : H) / 2;
      const at = (side === "N" ? -H / 2 : side === "S" ? H / 2 : side === "W" ? -W / 2 : W / 2) + (side === "N" || side === "W" ? WALL_T / 2 : -WALL_T / 2);
      let from = -half;
      const segs: Array<[number, number]> = [];
      for (const [a, b] of gaps(side).sort((p, q) => p[0] - q[0])) {
        if (a > from) segs.push([from, a]);
        from = Math.max(from, b);
      }
      if (from < half) segs.push([from, half]);
      for (const [a, b] of segs) {
        const m = (a + b) / 2;
        const len = b - a;
        if (horizontal) {
          low.box(len, CUT - F, WALL_T, colors.wall, [m, F + (CUT - F) / 2, at]);
          low.box(len, 0.1, WALL_T + 0.12, "#fffaf0", [m, CUT + 0.03, at]);
        } else {
          low.box(WALL_T, CUT - F, len, colors.wall, [at, F + (CUT - F) / 2, m]);
          low.box(WALL_T + 0.12, 0.1, len, "#fffaf0", [at, CUT + 0.03, m]);
        }
      }
    }
    // Rampitas en las puertas: verde = entrada, rojo = salida.
    for (const d of this.geo.doors) {
      const side = doorSide(d, item);
      const cx = d.x + d.w / 2 - item.x - W / 2;
      const cz = d.y + d.h / 2 - item.y - H / 2;
      const hor = side === "N" || side === "S";
      const sgn = side === "N" || side === "W" ? -1 : 1;
      const col = d.kind === "ENTRANCE" ? "#39b36f" : "#e8614c";
      low.box(hor ? d.w : 1.5, 0.08, hor ? 1.5 : d.h, col, [hor ? cx : cx + sgn * 0.75, F / 2 + 0.06, hor ? cz + sgn * 0.75 : cz], hor ? [sgn * 0.22, 0, 0] : [0, 0, -sgn * 0.22]);
    }
    this.shell.add(this.mesh(low.build(), kit.solid, true));

    // Parte alta de las paredes: se encoge al abrir.
    const up = new MeshBuilder();
    const glass = new MeshBuilder();
    const upH = wallTop - CUT;
    for (const s of [-1, 1]) {
      up.box(L, upH, WALL_T, colors.wall, [0, upH / 2, s * (D / 2 - WALL_T / 2)]);
      up.box(WALL_T, upH, D, colors.wall, [s * (L / 2 - WALL_T / 2), upH / 2, 0]);
      for (const e of [-1, 1]) up.box(0.34, upH, 0.34, "#fffaf0", [e * (L / 2 - 0.12), upH / 2, s * (D / 2 - 0.12)]);
      const n = Math.max(2, Math.floor(L / 3.2));
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + (L * (i + 0.5)) / n;
        up.box(1.7, 0.95, 0.1, "#fffaf0", [x, upH * 0.52, s * (D / 2 + 0.02)]);
        glass.box(1.45, 0.72, 0.16, pal.glass, [x, upH * 0.52, s * (D / 2 + 0.02)]);
        up.box(0.07, 0.72, 0.2, "#fffaf0", [x, upH * 0.52, s * (D / 2 + 0.02)]);
      }
    }
    // Portón doble con cruz en el extremo por donde se entra.
    const layout = data ? resolveLayout(ex.rows, ex.cols, ex.layout) : { aisleRows: [], aisleCols: [], doors: [] };
    const entry = entrySide(item, layout);
    const doors = new MeshBuilder();
    const dw = Math.min(3, D * 0.5);
    const dh = Math.min(wallTop - F - 0.15, 2.5);
    const gateAt = (sx: number) => {
      const x = sx * (L / 2 + 0.05);
      const y0 = -(CUT - F);
      doors.box(0.12, dh + 0.18, dw + 0.36, "#fffaf0", [x, y0 + dh / 2 + 0.05, 0]);
      for (const z of [-1, 1]) {
        doors.box(0.18, dh, dw / 2 - 0.05, wallDark, [x, y0 + dh / 2, (z * dw) / 4]);
        for (const r of [-1, 1]) doors.box(0.22, 0.13, Math.hypot(dw / 2, dh) * 0.88, "#fffaf0", [x, y0 + dh / 2, (z * dw) / 4], [r * Math.atan2(dh, dw / 2), 0, 0]);
      }
      glass.cyl(0.38, 0.38, 0.2, pal.glass, [x, upH + (hz - hz * 0.68) * 0.4, 0], [0, 0, Math.PI / 2], 14);
      doors.cyl(0.5, 0.5, 0.14, "#fffaf0", [x, upH + (hz - hz * 0.68) * 0.4, 0], [0, 0, Math.PI / 2], 14);
    };
    if (alongX) {
      gateAt(entry === "E" ? 1 : -1);
      if (entry !== "E") gateAt(1);
    } else {
      gateAt(-1);
      gateAt(1);
    }

    this.fade = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
    this.fadeGlass = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, emissive: pal.glass, emissiveIntensity: pal.glow * 0.9 });
    this.trash.push(this.fade, this.fadeGlass);
    this.upper = this.mesh(up.build(), this.fade, true);
    this.upper.add(this.mesh(glass.build(), this.fadeGlass, false), this.mesh(doors.build(), this.fade, false));
    this.upper.position.y = CUT;
    this.upper.rotation.y = alongX ? 0 : -Math.PI / 2;
    this.shell.add(this.upper);

    const rb = new MeshBuilder();
    addGableRoof(rb, L, D, 0, hz - hz * 0.68, colors.roof, colors.wall);
    this.roof.add(this.mesh(rb.build(), this.fade, true));
    const nt = THREE.MathUtils.clamp(Math.round(L / 7), 1, 5);
    for (let i = 0; i < nt; i++) {
      const t = this.mesh(kit.turbineGeo, this.fade, false, false);
      t.position.set(-L / 2 + (L * (i + 0.5)) / nt, hz * 0.32 + 0.15, 0);
      this.turbines.push(t);
      this.roof.add(t);
    }
    this.roof.rotation.y = alongX ? 0 : -Math.PI / 2;
    this.roof.position.y = wallTop;
    this.shell.add(this.roof);
  }

  /** Altura total, para enmarcar y tocar. */
  get height() {
    return this.open > 0.5 ? CUT + 0.4 : F + Math.max(3.4, itemHeight(this.item));
  }

  private mesh(g: THREE.BufferGeometry, m: THREE.Material, cast: boolean, own = true) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = cast && this.kit.shadows;
    mesh.receiveShadow = this.kit.shadows;
    if (own) this.trash.push(g);
    return mesh;
  }

  /** Las jaulas y animales se arman recién la primera vez que se abre el galpón. */
  private buildInterior() {
    const { kit, geo } = this;
    const pal = kit.pal;
    const root = new THREE.Group();
    const rnd = seeded(this.item.id);
    const b = new MeshBuilder();
    const glow = new MeshBuilder();
    const flat = (r: Rect, y: number, hex: string) => {
      const c = this.toWorld(r.x + r.w / 2, r.y + r.h / 2);
      b.box(r.w, 0.03, r.h, hex, [c.x, y, c.z]);
    };
    const it = this.item;
    flat({ x: it.x + 0.25, y: it.y + 0.25, w: it.w - 0.5, h: it.h - 0.5 }, F + 0.005, pal.concrete);
    for (const a of geo.aisles) {
      flat(a, F + 0.02, pal.aisle);
      // línea amarilla de seguridad a cada lado del pasillo
      const hor = a.w >= a.h;
      for (const s of [0, 1]) flat(hor ? { x: a.x, y: a.y + (s ? a.h - 0.14 : 0.04), w: a.w, h: 0.1 } : { x: a.x + (s ? a.w - 0.14 : 0.04), y: a.y, w: 0.1, h: a.h }, F + 0.03, "#f5cf52");
    }
    if (geo.vestibule) flat(geo.vestibule, F + 0.025, "#bfe3cb");
    if (geo.bench) {
      const c = this.toWorld(geo.bench.x + geo.bench.w / 2, geo.bench.y + geo.bench.h / 2);
      b.box(geo.bench.w, BENCH_M.height, geo.bench.h, "#b9824f", [c.x, F + BENCH_M.height / 2, c.z]);
      // botas de goma junto a la banca
      const along = geo.bench.h > geo.bench.w;
      for (let i = 0; i < 4; i++) {
        const o = (i - 1.5) * 0.35;
        const x = c.x + (along ? 0.55 : o);
        const z = c.z + (along ? o : 0.55);
        b.cyl(0.08, 0.08, 0.34, "#2f8f5b", [x, F + 0.2, z], undefined, 8);
        b.ball(0.1, "#2f8f5b", [x + (along ? 0.08 : 0), F + 0.08, z + (along ? 0 : 0.08)], [1.2, 0.7, 1], 8);
      }
    }

    const pigs: Pig[] = [];
    const cap = kit.quality === "high" ? 16 : 10;
    for (const p of this.placed) this.furnish(p, b, glow, pigs, rnd, cap);

    root.add(this.mesh(b.build(), kit.solid, true));
    if (!glow.empty) root.add(this.mesh(glow.build(), kit.glass, false));

    if (this.placed.length) {
      const { w, h } = this.placed[0];
      const floorGeo = new THREE.BoxGeometry(w - 0.1, 0.05, h - 0.1);
      const cb = new MeshBuilder();
      const t = 0.16;
      for (const s of [-1, 1]) {
        cb.box(w, 0.2, t, "#ffffff", [0, 0, s * (h / 2 - t / 2)]);
        cb.box(t, 0.2, h - t * 2, "#ffffff", [s * (w / 2 - t / 2), 0, 0]);
      }
      const curbGeo = cb.build();
      const mat = new THREE.MeshLambertMaterial();
      this.trash.push(floorGeo, curbGeo, mat);
      this.floors = new THREE.InstancedMesh(floorGeo, mat, this.placed.length);
      this.curbs = new THREE.InstancedMesh(curbGeo, mat, this.placed.length);
      const m = new THREE.Matrix4();
      this.placed.forEach((p, i) => {
        const c = this.toWorld(p.x + p.w / 2, p.y + p.h / 2);
        this.floors!.setMatrixAt(i, m.makeTranslation(c.x, F + 0.045, c.z));
        this.curbs!.setMatrixAt(i, m.makeTranslation(c.x, F + 0.11, c.z));
      });
      for (const mesh of [this.floors, this.curbs]) {
        mesh.frustumCulled = false;
        mesh.receiveShadow = kit.shadows;
        root.add(mesh);
        this.trash.push(mesh);
      }
    }

    this.herd = new Herd(pigs, kit.pigGeo, kit.pigMat, kit.blobGeo, kit.blobMat, F + 0.07, kit.shadows, rnd);
    root.add(this.herd.group);
    this.trash.push(this.herd);

    this.gemPens = this.placed.filter((p) => isPenAttention(p.pen));
    if (this.gemPens.length) {
      const g = new THREE.OctahedronGeometry(0.3, 0);
      g.scale(1, 1.45, 1);
      g.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({ emissive: "#ffffff", emissiveIntensity: 0.18 });
      this.gems = new THREE.InstancedMesh(g, mat, this.gemPens.length);
      this.gems.frustumCulled = false;
      const c = new THREE.Color();
      this.gemPens.forEach((p, i) => this.gems!.setColorAt(i, c.set(p.pen.kind === "motherWeanReady" ? "#a94bf0" : "#ff5a3c")));
      root.add(this.gems);
      this.trash.push(g, mat, this.gems);
    }
    this.interior = root;
    this.group.add(root);
    this.paint();
  }

  /** Barandas, comedero, bebedero y ocupantes de una jaula. */
  private furnish(p: PlacedPen, b: MeshBuilder, glow: MeshBuilder, pigs: Pig[], rnd: () => number, cap: number) {
    const { pen, w, h } = p;
    const c = this.toWorld(p.x + w / 2, p.y + h / 2);
    const alongX = w >= h;
    const long = Math.max(w, h);
    const short = Math.min(w, h);
    /** (a lo largo, a lo ancho) de la jaula → mundo. */
    const at = (u: number, v: number) => (alongX ? { x: c.x + u, z: c.z + v } : { x: c.x - v, z: c.z + u });
    // La cabecera queda hacia la cámara (este o sur): se les ve la cara.
    const turn = alongX ? 0 : -Math.PI / 2;
    const place = (u: number, y: number, v: number): [number, number, number] => {
      const q = at(u, v);
      return [q.x, F + y, q.z];
    };
    const rot = (extra = 0): [number, number, number] => [0, turn + extra, 0];
    const mother = pen.kind.startsWith("mother");
    const broken = pen.kind === "maintenance";

    // Barandas
    const railH = broken ? 0.55 : 0.95;
    const bars = this.kit.quality === "high" ? [0.4, 0.7, 1] : [0.5, 1];
    for (const s of [-1, 1]) {
      for (const k of bars) {
        b.box(long, 0.055, 0.055, RAIL, place(0, railH * k, s * (short / 2 - 0.06)), rot());
        b.box(0.055, 0.055, short, RAIL, place(s * (long / 2 - 0.06), railH * k, 0), rot());
      }
      for (const u of [-1, 0, 1]) b.box(0.08, railH + 0.05, 0.08, "#b7c1ca", place(u * (long / 2 - 0.06), railH / 2, s * (short / 2 - 0.06)), rot());
    }

    if (broken) {
      for (const [u, v] of [[-0.28, -0.2], [0.3, 0.22]] as const) {
        b.box(0.42, 0.05, 0.42, "#e8622c", place(u * long, 0.1, v * short), rot());
        b.cyl(0.05, 0.17, 0.5, "#ff7a33", place(u * long, 0.36, v * short), undefined, 10);
        b.cyl(0.095, 0.125, 0.13, "#ffffff", place(u * long, 0.38, v * short), undefined, 10);
      }
      const n = 7;
      for (let i = 0; i < n; i++) b.box((long * 0.62) / n, 0.2, 0.06, i % 2 ? "#ffffff" : "#ff7a33", place((i - (n - 1) / 2) * ((long * 0.62) / n), 0.72, 0), rot(0.45));
      return;
    }

    // Comedero en la cabecera
    const fu = long / 2 - 0.3;
    b.box(0.34, 0.22, Math.min(short * 0.6, 1.4), "#8fa0ad", place(fu, 0.17, 0), rot());
    b.box(0.24, 0.06, Math.min(short * 0.6, 1.4) - 0.1, pen.kind === "empty" ? "#6f7d88" : "#e3b063", place(fu, 0.27, 0), rot());
    // Bebedero
    b.cyl(0.05, 0.05, 0.7, "#3f97d6", place(-long / 2 + 0.14, 0.4, -short / 2 + 0.16), undefined, 8);

    if (pen.kind === "empty") {
      // cama limpia lista para usar
      for (let i = 0; i < 5; i++) b.cyl(0.3 + rnd() * 0.3, 0.4 + rnd() * 0.3, 0.05, i % 2 ? "#f3dc9b" : "#ecd089", place((rnd() - 0.55) * long * 0.6, 0.09, (rnd() - 0.5) * short * 0.55), undefined, 7);
      return;
    }

    const sow = THREE.MathUtils.clamp(Math.min((long - 0.5) / 1.9, (short - 0.2) / 1.25), 0.5, 1.12);
    const add = (o: Omit<Pig, "penId">) => pigs.push({ penId: pen.id, ...o });
    const tint = SOW_TINTS[Math.floor(rnd() * SOW_TINTS.length)];
    const inner = (scale: number) => {
      const m = 0.18 + scale * 0.75;
      const hw = Math.max(0.05, w / 2 - m);
      const hh = Math.max(0.05, h / 2 - m);
      return { x0: c.x - hw, x1: c.x + hw, z0: c.z - hh, z1: c.z + hh };
    };
    const roam = (n: number, scale: number, tints: string[]) => {
      const bd = inner(scale);
      for (let i = 0; i < n; i++) {
        add({ mode: "wander", x: THREE.MathUtils.lerp(bd.x0, bd.x1, rnd()), z: THREE.MathUtils.lerp(bd.z0, bd.z1, rnd()), heading: rnd() * Math.PI * 2, scale: scale * (0.92 + rnd() * 0.16), tint: tints[Math.floor(rnd() * tints.length)], bounds: bd });
      }
    };

    if (mother) {
      const litter = Math.min(pen.heads ?? 9, cap);
      if (pen.kind === "motherLactating") {
        // Echada de costado con la camada mamando en fila.
        const q = at(-0.1, -short * 0.17);
        add({ mode: "lie", x: q.x, z: q.z, heading: turn, scale: sow, tint });
        const row = Math.min(litter, 8);
        const ps = Math.min(0.3, short * 0.12) * (sow / 0.95);
        for (let i = 0; i < row; i++) {
          const s = at(-0.1 + (-0.62 + (i + 0.5) * (1.2 / row)) * sow, -short * 0.17 + (0.4 + 0.62 * (ps / 0.3)) * sow);
          add({ mode: "nurse", x: s.x, z: s.z, heading: turn + Math.PI / 2 + (rnd() - 0.5) * 0.25, scale: ps, tint: "#ffffff" });
        }
        roam(Math.min(litter - row, 3), ps, ["#ffffff", "#fff0e8"]);
        // Lámpara de calor de los lechones
        const lamp = place(-long / 2 + 0.45, 1.25, short / 2 - 0.42);
        b.cyl(0.02, 0.02, 0.6, "#59636c", [lamp[0], lamp[1] + 0.35, lamp[2]], undefined, 6);
        b.cyl(0.07, 0.24, 0.24, "#d9483a", lamp, undefined, 12);
        glow.ball(0.12, "#ffb347", [lamp[0], lamp[1] - 0.13, lamp[2]], 1, 8);
        b.cyl(0.42, 0.42, 0.02, "#ffc98a", [lamp[0], F + 0.085, lamp[2]], undefined, 16);
      } else if (pen.kind === "motherOther") {
        const q = at(-0.1, 0);
        add({ mode: "lie", x: q.x, z: q.z, heading: turn, scale: sow, tint: "#b9b4b2" });
      } else {
        const big = pen.kind === "motherGestating";
        const eats = big || rnd() > 0.6;
        const q = at(eats ? long / 2 - 0.55 - 0.98 * sow : -0.1, pen.kind === "motherWeanReady" ? -short * 0.18 : 0);
        add({ mode: eats ? "eat" : "stand", x: q.x, z: q.z, heading: turn, scale: sow, belly: big ? 1.18 : 1, tint });
        if (pen.kind === "motherWeanReady") roam(Math.min(litter, 9), Math.min(0.4, short * 0.17), ["#ffffff", "#ffeee6", "#ffe3d6"]);
      }
      return;
    }
    if (pen.heads === undefined) {
      // Ocupada sin detalle (p. ej. un verraco): un solo reproductor.
      const q = at(-0.1, 0);
      add({ mode: "stand", x: q.x, z: q.z, heading: turn, scale: sow, tint: "#e3a07a" });
      return;
    }
    const look = lotLook(pen.heads, pen.weightKg, w, h, cap);
    roam(look.n, look.scale, LOT_TINTS);
  }

  setDim(of: (p: PlacedPen) => number) {
    this.dimOf = of;
    this.paint();
  }

  private paint() {
    if (!this.floors || !this.curbs) return;
    const c = new THREE.Color();
    const white = new THREE.Color("#fffdf6");
    const night = this.kit.pal.glow ? 0.92 : 1;
    const dims = new Map<string, number>();
    this.placed.forEach((p, i) => {
      const d = this.dimOf(p);
      dims.set(p.pen.id, d);
      c.set(ISO_COLOR[p.pen.kind]);
      this.curbs!.setColorAt(i, c.multiplyScalar(d));
      c.set(ISO_COLOR[p.pen.kind]).lerp(white, p.pen.kind === "empty" ? 0.35 : 0.55).multiplyScalar(d * night);
      this.floors!.setColorAt(i, c);
    });
    for (const m of [this.floors, this.curbs]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    this.herd?.setDim((id) => dims.get(id) ?? 1);
  }

  update(t: number, dt: number, moving: boolean) {
    if (Math.abs(this.open - this.target) > 0.001) {
      this.open = THREE.MathUtils.damp(this.open, this.target, 5, dt);
      if (Math.abs(this.open - this.target) < 0.004) this.open = this.target;
    }
    const o = this.open;
    if (o > 0 && !this.interior) this.buildInterior();
    if (this.interior) this.interior.visible = o > 0.02;
    this.upper.visible = o < 0.985;
    this.upper.scale.y = Math.max(0.01, 1 - o);
    this.roof.visible = o < 0.985;
    this.roof.position.y = this.roofY + o * o * 5;
    this.fade.opacity = 1 - o;
    this.fadeGlass.opacity = 1 - o;
    this.fade.depthWrite = o < 0.4;
    for (const [i, x] of this.turbines.entries()) x.rotation.y = moving ? t * (1.6 + (i % 3) * 0.4) : 0;
    if (o > 0.02) {
      this.herd?.update(t, dt, moving);
      if (this.gems) {
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * 1.6);
        this.gemPens.forEach((p, i) => {
          const c = this.toWorld(p.x + p.w / 2, p.y + p.h / 2);
          const k = this.dimOf(p) < 1 ? 0.001 : o;
          m.compose(new THREE.Vector3(c.x, F + 1.6 + Math.sin(t * 2.4 + i) * 0.14, c.z), q, new THREE.Vector3(k, k, k));
          this.gems!.setMatrixAt(i, m);
        });
        this.gems.instanceMatrix.needsUpdate = true;
      }
    }
  }

  dispose() {
    for (const x of this.trash) x.dispose();
  }
}

function doorSide(d: Rect, item: SitePlanItem): Side {
  if (d.w > d.h) return d.y < item.y + item.h / 2 ? "N" : "S";
  return d.x < item.x + item.w / 2 ? "W" : "E";
}
