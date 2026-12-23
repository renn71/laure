import * as THREE from "three";

import { isPenAttention } from "../animals/pen-occupancy";
import type { ExpandedBarn, PlacedPen } from "../site-plan/pen-layout";
import { BARN_FLOOR_M } from "../site-plan/pen-layout";
import { itemHeight, WALL_KINDS, type SitePlan, type SitePlanItem } from "../site-plan/types";
import { BarnModel, type BarnKit } from "./barn";
import { MeshBuilder, seeded } from "./mesh-builder";
import { BARN_COLORS, DAY, NIGHT, type ScenePalette } from "./palette";
import { buildPigGeometry } from "./pigs";
import { buildProp, buildTree, buildTruck, buildTurbine, buildWindmill } from "./props";

export type WorldOptions = {
  night: boolean;
  /** "low" = celular: menos piezas, sin sombras reales. */
  quality: "high" | "low";
  shadows: boolean;
  /** Respeta "reducir movimiento" del sistema: escena quieta. */
  still?: boolean;
};

export type WorldView = {
  /** Galpones con el techo abierto (id del elemento del plano). */
  openIds: ReadonlySet<string>;
  selectedItemId: string | null;
  hoverItemId?: string | null;
  selectedPenId: string | null;
  hoverPenId?: string | null;
  /** Resultados de búsqueda: les cae una flecha encima. */
  highlightIds: ReadonlySet<string>;
  /** Solo resalta las jaulas de este estado. */
  highlightKind: string | null;
};

export type Pick = { itemId: string; penId: string | null };

const EMPTY_VIEW: WorldView = { openIds: new Set(), selectedItemId: null, selectedPenId: null, highlightIds: new Set(), highlightKind: null };

type Mover = (t: number, dt: number) => void;

/**
 * La granja en 3D, igual en la web y en el celular. No sabe nada de React ni del DOM: quien la usa la mete
 * en su escena, llama a `update` en cada cuadro y le pregunta a `pick` qué hay bajo el dedo.
 */
export class FarmWorld {
  readonly root = new THREE.Group();
  readonly pal: ScenePalette;
  readonly barns = new Map<string, BarnModel>();
  private view: WorldView = EMPTY_VIEW;
  private movers: Mover[] = [];
  private trash: Array<{ dispose(): void }> = [];
  private doorProps: Array<{ group: THREE.Group; touches: string[] }> = [];
  private itemFrame: THREE.Mesh;
  private penFrame: THREE.Mesh;
  private hoverFrame: THREE.Mesh;
  private pins: THREE.Group;
  private pinGeo: THREE.BufferGeometry;
  private time = 0;
  private solid: THREE.MeshLambertMaterial;
  private glass: THREE.MeshLambertMaterial;
  private penAt = new Map<string, { barn: BarnModel; placed: PlacedPen }>();

  constructor(readonly plan: SitePlan, interiors: ExpandedBarn[], private opts: WorldOptions) {
    const pal = (this.pal = opts.night ? NIGHT : DAY);
    this.solid = this.keep(new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.glass = this.keep(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: pal.glass, emissiveIntensity: 0.12 + pal.glow * 0.8 }));
    const kit: BarnKit = {
      pal,
      quality: opts.quality,
      shadows: opts.shadows,
      solid: this.solid,
      glass: this.glass,
      pigGeo: buildPigGeometry(opts.quality),
      pigMat: this.keep(new THREE.MeshLambertMaterial({ vertexColors: true })),
      blobGeo: this.keep(new THREE.CircleGeometry(0.5, 14).rotateX(-Math.PI / 2)),
      blobMat: this.keep(new THREE.MeshBasicMaterial({ color: "#1d1a14", transparent: true, opacity: opts.shadows ? 0.12 : 0.24, depthWrite: false })),
      turbineGeo: this.keep(buildTurbine().build()),
    };
    for (const g of Object.values(kit.pigGeo)) this.keep(g);

    this.addLights();
    this.addLandscape();

    const inside = new Map(interiors.map((e) => [e.itemId, e]));
    const barnItems = plan.items.filter((i) => i.kind === "BARN");
    barnItems.forEach((item, i) => {
      const barn = new BarnModel(item, inside.get(item.id) ?? null, BARN_COLORS[i % BARN_COLORS.length], kit, (x, y) => this.toWorld(x, y));
      this.barns.set(item.id, barn);
      this.root.add(barn.group);
      for (const p of barn.placed) this.penAt.set(p.pen.id, { barn, placed: p });
    });
    this.addProps(barnItems);
    this.addTruck();
    if (!opts.shadows) this.addSoftShadows();

    // Marcos de selección
    const frameMat = (hex: string, opacity: number) => this.keep(new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false }));
    const mk = (mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      m.visible = false;
      m.renderOrder = 3;
      this.root.add(m);
      return m;
    };
    this.itemFrame = mk(frameMat("#ffffff", 0.95));
    this.penFrame = mk(frameMat("#ffffff", 1));
    this.hoverFrame = mk(frameMat("#ffffff", 0.6));

    const pin = new MeshBuilder();
    pin.add(new THREE.ConeGeometry(1, 1.8, 4), "#ff5a3c", { rot: [Math.PI, 0, 0], at: [0, 0.9, 0], flat: true });
    pin.box(0.7, 1.4, 0.7, "#ff5a3c", [0, 2.3, 0], [0, Math.PI / 4, 0]);
    this.pinGeo = this.keep(pin.build());
    this.pins = new THREE.Group();
    this.root.add(this.pins);
  }

  private keep<T extends { dispose(): void }>(x: T): T {
    this.trash.push(x);
    return x;
  }

  /** Metros del plano → mundo, con el origen en el centro del terreno. */
  toWorld(x: number, y: number) {
    return { x: x - this.plan.width / 2, z: y - this.plan.height / 2 };
  }

  private solidMesh(b: MeshBuilder, cast = true, mat: THREE.Material = this.solid) {
    const m = new THREE.Mesh(this.keep(b.build()), mat);
    m.castShadow = cast && this.opts.shadows;
    m.receiveShadow = this.opts.shadows;
    return m;
  }

  private addLights() {
    const { pal } = this;
    const span = Math.max(this.plan.width, this.plan.height, 30);
    this.root.add(new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, pal.hemiIntensity));
    const sun = new THREE.DirectionalLight(pal.sun, pal.sunIntensity);
    sun.position.set(span * 0.45, span * 0.8, span * 0.12);
    if (this.opts.shadows) {
      const r = Math.hypot(this.plan.width, this.plan.height) / 2 + 6;
      sun.castShadow = true;
      sun.shadow.mapSize.set(4096, 4096);
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: span * 3 });
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.04;
      this.trash.push(sun.shadow);
    }
    this.root.add(sun);
  }

  /** Cielo, pasto, cerros, árboles, molino, nubes y pájaros. Decorado: no representa datos. */
  private addLandscape() {
    const { pal, plan, opts } = this;
    const W = plan.width;
    const H = plan.height;
    const span = Math.max(W, H, 30);
    const R = span * 5 + 150;
    const rnd = seeded("paisaje");
    const high = opts.quality === "high";

    const sky = new THREE.SphereGeometry(R * 1.1, 24, 14);
    const cTop = new THREE.Color(pal.skyTop);
    const cLow = new THREE.Color(pal.skyLow);
    const cols: number[] = [];
    const c = new THREE.Color();
    const P = sky.attributes.position;
    for (let i = 0; i < P.count; i++) {
      c.copy(cLow).lerp(cTop, THREE.MathUtils.clamp(P.getY(i) / (R * 0.6), 0, 1));
      cols.push(c.r, c.g, c.b);
    }
    sky.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const dome = new THREE.Mesh(this.keep(sky), this.keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    dome.renderOrder = -10;
    this.root.add(dome);

    const land = new MeshBuilder();
    land.cyl(R, R, 0.4, pal.grass, [0, -0.32, 0], undefined, 40);
    // franjas de campo alrededor
    for (let i = 0; i < 16; i++) {
      const a = rnd() * Math.PI * 2;
      const d = span * (0.95 + rnd() * 1.6);
      const s = span * (0.12 + rnd() * 0.2);
      land.cyl(s, s, 0.02, i % 3 ? pal.grassAlt : pal.lawn, [Math.cos(a) * d, -0.1 + i * 0.002, Math.sin(a) * d], [0, rnd() * 3, 0], 9);
    }
    land.box(W + 8, 0.06, H + 8, pal.lawn, [0, -0.045, 0]);
    // rayas del pasto cortado
    const stripes = Math.ceil((W + 8) / 9);
    for (let i = 0; i < stripes; i += 2) {
      const x0 = -(W + 8) / 2 + i * 9;
      const w = Math.min(9, (W + 8) / 2 - x0);
      if (w > 0) land.box(w, 0.062, H + 8, pal.grass, [x0 + w / 2, -0.043, 0]);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rnd() * 0.3;
      const d = R * (0.62 + rnd() * 0.2);
      const s = R * (0.12 + rnd() * 0.1);
      land.ball(1, i % 2 ? pal.hill : pal.grassAlt, [Math.cos(a) * d, -s * 0.12, Math.sin(a) * d], [s * 1.7, s * 0.55, s * 1.2], 14);
    }
    const ground = this.solidMesh(land, false);
    this.root.add(ground);

    // Árboles: alrededor del terreno y en esquinas libres.
    const busy = (x: number, z: number, r: number) => plan.items.some((i) => {
      const o = this.toWorld(i.x, i.y);
      return x > o.x - r && x < o.x + i.w + r && z > o.z - r && z < o.z + i.h + r;
    });
    const spots: Record<"round" | "tall" | "bush", THREE.Matrix4[]> = { round: [], tall: [], bush: [] };
    const put = (k: keyof typeof spots, x: number, z: number, s: number) =>
      spots[k].push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * 6), new THREE.Vector3(s, s * (0.9 + rnd() * 0.25), s)));
    const n = high ? 150 : 70;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const far = rnd() ** 2;
      const x = Math.cos(a) * (W / 2 + 7 + far * span * 1.3);
      const z = Math.sin(a) * (H / 2 + 7 + far * span * 1.3);
      if (Math.abs(x) < W / 2 + 4 && Math.abs(z) < H / 2 + 4) continue;
      put(rnd() > 0.45 ? "round" : "tall", x, z, 0.8 + rnd() * 0.7);
    }
    for (let i = 0; i < (high ? 130 : 45); i++) {
      const x = (rnd() - 0.5) * (W + 6);
      const z = (rnd() - 0.5) * (H + 6);
      if (busy(x, z, 1.4)) continue;
      const edge = Math.abs(x) > W / 2 - 4 || Math.abs(z) > H / 2 - 4;
      put(edge && rnd() > 0.7 && !busy(x, z, 3) ? "round" : "bush", x, z, edge ? 0.7 + rnd() * 0.3 : 0.5 + rnd() * 0.5);
    }
    for (const k of ["round", "tall", "bush"] as const) {
      if (!spots[k].length) continue;
      const im = new THREE.InstancedMesh(this.keep(buildTree(k, pal.leaf, pal.trunk).build()), this.solid, spots[k].length);
      const tint = new THREE.Color();
      spots[k].forEach((m, i) => {
        im.setMatrixAt(i, m);
        im.setColorAt(i, tint.setHSL(0.18 + rnd() * 0.12, 0.35, 0.82 + rnd() * 0.16));
      });
      im.castShadow = opts.shadows;
      im.receiveShadow = opts.shadows;
      im.frustumCulled = false;
      this.root.add(im);
      this.trash.push(im);
      if (!opts.shadows) {
        const disc = this.keep(new THREE.CircleGeometry(1.5, 12).rotateX(-Math.PI / 2).translate(-0.5, 0.06, -0.15));
        const sh = new THREE.InstancedMesh(disc, this.keep(new THREE.MeshBasicMaterial({ color: "#1b2413", transparent: true, opacity: 0.18, depthWrite: false })), spots[k].length);
        const flat = new THREE.Matrix4();
        spots[k].forEach((m, i) => {
          const s = new THREE.Vector3().setFromMatrixScale(m).x * (k === "bush" ? 0.5 : k === "tall" ? 0.75 : 1);
          sh.setMatrixAt(i, flat.makeScale(s, 1, s).setPosition(m.elements[12], 0, m.elements[14]));
        });
        sh.frustumCulled = false;
        sh.renderOrder = 1;
        this.root.add(sh);
        this.trash.push(sh);
      }
    }

    // Florcitas
    const fl = new MeshBuilder();
    for (let i = 0; i < (high ? 160 : 50); i++) {
      const x = (rnd() - 0.5) * (W + 14);
      const z = (rnd() - 0.5) * (H + 14);
      if (busy(x, z, 0.6)) continue;
      fl.blob(0.12 + rnd() * 0.06, ["#ffffff", "#ffd94f", "#ff8fa3", "#c79bff"][i % 4], [x, 0.12, z], [1, 0.7, 1], 0);
    }
    if (!fl.empty) this.root.add(this.solidMesh(fl, false));

    // Molino en la esquina de atrás
    const mill = buildWindmill();
    const mg = new THREE.Group();
    mg.add(this.solidMesh(mill.tower));
    const wheel = this.solidMesh(mill.wheel);
    wheel.position.set(...mill.hub);
    mg.add(wheel);
    mg.position.set(-W / 2 - 7, 0, -H / 2 - 4);
    mg.rotation.y = -Math.PI / 4;
    mg.scale.setScalar(THREE.MathUtils.clamp(span / 90, 0.7, 1.25));
    this.root.add(mg);
    this.movers.push((t) => { wheel.rotation.x = t * 0.9; });

    // Nubes altas y lejanas, para que nunca tapen los galpones.
    if (!pal.glow) {
      const cloudMat = this.keep(new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#dff0fa", emissiveIntensity: 0.45, fog: false }));
      for (let i = 0; i < (high ? 9 : 5); i++) {
        const b = new MeshBuilder();
        for (let k = 0; k < 5; k++) b.blob(1, "#ffffff", [(k - 2) * 1.15, Math.sin(k * 1.4) * 0.35, (rnd() - 0.5) * 0.8], [1.2, 0.8 - Math.abs(k - 2) * 0.12, 1], 1);
        const cloud = new THREE.Mesh(this.keep(b.build()), cloudMat);
        const s = span * (0.06 + rnd() * 0.05);
        const a0 = rnd() * Math.PI * 2;
        const d = span * (2 + rnd() * 1.4);
        const y = span * (0.55 + rnd() * 0.5);
        cloud.scale.setScalar(s);
        this.root.add(cloud);
        this.movers.push((t) => {
          const a = a0 + t * 0.006;
          cloud.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
        });
      }
    }

    // Bandada dando vueltas
    const wing = this.keep(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.14, 0, 0, 0.16, 0.85, 0, -0.05], 3)));
    const birdMat = this.keep(new THREE.MeshBasicMaterial({ color: pal.glow ? "#9fb4d6" : "#51606b", side: THREE.DoubleSide }));
    for (let i = 0; i < 5; i++) {
      const bird = new THREE.Group();
      const l = new THREE.Mesh(wing, birdMat);
      const r = new THREE.Mesh(wing, birdMat);
      bird.add(l, r);
      const off = i * 0.13;
      const rad = span * 0.5 + (i % 3) * 2.2;
      this.root.add(bird);
      this.movers.push((t) => {
        const a = -t * 0.12 - off;
        bird.position.set(Math.cos(a) * rad, 24 + (i % 2) * 1.2 + Math.sin(t * 0.6 + i) * 0.6, Math.sin(a) * rad * 0.8);
        bird.rotation.y = -a;
        const f = Math.sin(t * 7 + i * 1.7) * 0.55;
        l.rotation.z = f;
        r.rotation.set(0, Math.PI, f);
      });
    }
  }

  private addProps(barnItems: SitePlanItem[]) {
    const b = this.plan.items;
    for (const item of b) {
      if (item.kind === "BARN") continue;
      const m = buildProp(item, this.pal);
      const g = new THREE.Group();
      g.add(this.solidMesh(m.solid, item.kind !== "ENVIRONMENT" && item.kind !== "ROAD"));
      if (!m.glass.empty) g.add(this.solidMesh(m.glass, false, this.glass));
      const c = this.toWorld(item.x + item.w / 2, item.y + item.h / 2);
      g.position.set(c.x, item.kind === "ROAD" ? 0.015 : 0, c.z);
      g.rotation.y = m.angle ?? 0;
      this.root.add(g);
      if (WALL_KINDS.includes(item.kind)) {
        const touches = barnItems
          .filter((h) => item.x < h.x + h.w + 1 && item.x + item.w > h.x - 1 && item.y < h.y + h.h + 1 && item.y + item.h > h.y - 1)
          .map((h) => h.id);
        if (touches.length) this.doorProps.push({ group: g, touches });
      }
    }
  }

  /** Sin sombras reales (celular): una mancha suave al lado de cada edificio para que no parezca flotar. */
  private addSoftShadows() {
    const b = new MeshBuilder();
    for (const i of this.plan.items) {
      if (["ENVIRONMENT", "ROAD", "FENCE"].includes(i.kind) || WALL_KINDS.includes(i.kind)) continue;
      const c = this.toWorld(i.x + i.w / 2, i.y + i.h / 2);
      const len = Math.min(3.5, itemHeight(i) * 0.5);
      b.box(i.w + len, 0.01, i.h + 0.8, "#000000", [c.x - len / 2, 0.075, c.z - 0.5]);
    }
    if (b.empty) return;
    const mat = this.keep(new THREE.MeshBasicMaterial({ color: "#1b2413", transparent: true, opacity: 0.2, depthWrite: false }));
    const m = new THREE.Mesh(this.keep(b.build()), mat);
    m.renderOrder = 1;
    this.root.add(m);
  }

  /** Una camioneta con alimento va y viene por el camino más largo. */
  private addTruck() {
    const road = this.plan.items.filter((i) => i.kind === "ROAD" && Math.min(i.w, i.h) >= 3 && Math.max(i.w, i.h) >= 18).sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h))[0];
    if (!road) return;
    const t = buildTruck();
    const g = new THREE.Group();
    g.add(this.solidMesh(t.solid), this.solidMesh(t.glass, false, this.glass));
    const alongX = road.w >= road.h;
    const L = Math.max(road.w, road.h) - 9;
    const c = this.toWorld(road.x + road.w / 2, road.y + road.h / 2);
    this.root.add(g);
    const speed = 3.2;
    const stop = 4;
    const leg = L / speed;
    this.movers.push((time) => {
      const k = (time + leg * 0.35) % ((leg + stop) * 2);
      const back = k >= leg + stop;
      const q = back ? k - leg - stop : k;
      const u = THREE.MathUtils.smoothstep(Math.min(1, q / leg), 0, 1);
      const pos = (back ? 1 - u : u) * L - L / 2;
      // gira durante la parada
      const turning = q > leg ? THREE.MathUtils.smoothstep((q - leg) / stop, 0.25, 0.9) : 0;
      const heading = (back ? Math.PI : 0) + turning * Math.PI;
      g.position.set(c.x + (alongX ? pos : 0), 0.08 + (q < leg ? Math.abs(Math.sin(time * 9)) * 0.03 : 0), c.z + (alongX ? 0 : -pos));
      g.rotation.y = heading + (alongX ? 0 : Math.PI / 2);
    });
  }

  // ── Estado de la vista ──────────────────────────────────────────────────────

  setView(v: WorldView) {
    const prev = this.view;
    this.view = v;
    for (const [id, barn] of this.barns) {
      barn.target = v.openIds.has(id) ? 1 : 0;
      if (this.opts.still) barn.open = barn.target;
      if (prev.highlightKind !== v.highlightKind || prev.selectedPenId !== v.selectedPenId || prev === EMPTY_VIEW) {
        barn.setDim((p) => (v.highlightKind ? (p.pen.kind === v.highlightKind ? 1 : 0.38) : v.selectedPenId ? (p.pen.id === v.selectedPenId ? 1 : 0.62) : 1));
      }
    }
    for (const d of this.doorProps) d.group.visible = !d.touches.some((id) => v.openIds.has(id));
    this.setFrame(this.itemFrame, v.selectedItemId && v.openIds.has(v.selectedItemId) ? null : this.itemRect(v.selectedItemId), 0.4);
    this.setFrame(this.penFrame, this.penRect(v.selectedPenId), 0.13);
    this.setFrame(this.hoverFrame, v.hoverPenId && v.hoverPenId !== v.selectedPenId ? this.penRect(v.hoverPenId) : v.hoverItemId && v.hoverItemId !== v.selectedItemId ? this.itemRect(v.hoverItemId) : null, v.hoverPenId ? 0.1 : 0.3);

    if (prev.highlightIds !== v.highlightIds) {
      this.pins.clear();
      for (const id of v.highlightIds) {
        const item = this.plan.items.find((i) => i.id === id);
        if (!item) continue;
        const pin = new THREE.Mesh(this.pinGeo, this.solid);
        const c = this.toWorld(item.x + item.w / 2, item.y + item.h / 2);
        pin.position.set(c.x, 0, c.z);
        pin.userData.y = (item.kind === "BARN" ? this.barns.get(id)!.height : itemHeight(item)) + 0.8;
        this.pins.add(pin);
      }
    }
  }

  private itemRect(id: string | null | undefined) {
    const i = id ? this.plan.items.find((x) => x.id === id) : null;
    return i ? { x: i.x - 0.7, y: i.y - 0.7, w: i.w + 1.4, h: i.h + 1.4, at: 0.16 } : null;
  }
  private penRect(id: string | null | undefined) {
    const p = id ? this.penAt.get(id)?.placed : null;
    return p ? { x: p.x - 0.06, y: p.y - 0.06, w: p.w + 0.12, h: p.h + 0.12, at: BARN_FLOOR_M + 1.08 } : null;
  }

  private setFrame(mesh: THREE.Mesh, r: { x: number; y: number; w: number; h: number; at: number } | null, t: number) {
    const key = r ? `${r.x},${r.y},${r.w},${r.h},${t}` : "";
    if (mesh.userData.key === key) return;
    mesh.userData.key = key;
    mesh.visible = !!r;
    if (!r) return;
    const b = new MeshBuilder();
    for (const s of [-1, 1]) {
      b.box(r.w + t, 0.09, t, "#ffffff", [0, 0, (s * r.h) / 2]);
      b.box(t, 0.09, r.h - t, "#ffffff", [(s * r.w) / 2, 0, 0]);
    }
    mesh.geometry.dispose();
    mesh.geometry = b.build();
    const c = this.toWorld(r.x + r.w / 2, r.y + r.h / 2);
    mesh.position.set(c.x, r.at, c.z);
    mesh.userData.y = r.at;
  }

  /** Sigue donde iba la granja anterior al llegar datos nuevos: techos abiertos y reloj, sin saltos. */
  resumeFrom(prev: FarmWorld) {
    this.time = prev.time;
    for (const [id, b] of this.barns) b.open = prev.barns.get(id)?.open ?? 0;
  }

  update(dt: number) {
    const moving = !this.opts.still;
    if (moving || this.time === 0) {
      this.time += moving ? Math.min(dt, 0.1) : 0.001;
      for (const m of this.movers) m(this.time, dt);
    }
    for (const b of this.barns.values()) b.update(this.time, Math.min(dt, 0.1), moving);
    const wave = moving ? Math.sin(this.time * 4) : 0;
    (this.itemFrame.material as THREE.MeshBasicMaterial).opacity = 0.75 + wave * 0.2;
    this.penFrame.position.y = (this.penFrame.userData.y ?? 0) + wave * 0.05;
    for (const p of this.pins.children) {
      p.position.y = p.userData.y + 0.5 + Math.abs(wave) * 0.9;
      p.rotation.y = this.time * 1.5;
    }
  }

  /** True mientras algún techo se está abriendo o cerrando. */
  get busy() {
    return [...this.barns.values()].some((b) => b.open !== b.target);
  }

  // ── Consultas ───────────────────────────────────────────────────────────────

  /** Qué hay bajo un rayo (mouse o dedo): jaula si el galpón está abierto, si no el elemento del plano. */
  pick(ray: THREE.Ray): Pick | null {
    const box = new THREE.Box3();
    const hit = new THREE.Vector3();
    let best: Pick | null = null;
    let bestD = Infinity;
    const test = (r: { x: number; y: number; w: number; h: number }, y0: number, y1: number, value: Pick, bias = 0) => {
      const a = this.toWorld(r.x, r.y);
      box.min.set(a.x, y0, a.z);
      box.max.set(a.x + r.w, y1, a.z + r.h);
      if (!ray.intersectBox(box, hit)) return;
      const d = hit.distanceTo(ray.origin) + bias;
      if (d < bestD) { bestD = d; best = value; }
    };
    for (const i of this.plan.items) {
      if (i.kind === "BARN") {
        const b = this.barns.get(i.id)!;
        const open = b.target === 1;
        test(i, 0, open ? 0.5 : b.height, { itemId: i.id, penId: null }, open ? 0.5 : 0);
        if (open) for (const p of b.placed) test(p, BARN_FLOOR_M, BARN_FLOOR_M + 0.7, { itemId: i.id, penId: p.pen.id });
      } else {
        test(i, 0, Math.max(0.05, itemHeight(i)), { itemId: i.id, penId: null }, i.kind === "ENVIRONMENT" || i.kind === "ROAD" ? 3 : 0);
      }
    }
    return best;
  }

  /** Punto donde va la etiqueta de un elemento (arriba y al centro). */
  itemAnchor(id: string, out = new THREE.Vector3()): THREE.Vector3 | null {
    const i = this.plan.items.find((x) => x.id === id);
    if (!i) return null;
    const c = this.toWorld(i.x + i.w / 2, i.y + i.h / 2);
    if (i.kind === "ENVIRONMENT") return out.set(this.toWorld(i.x, i.y).x + i.w / 2, 0.3, this.toWorld(i.x, i.y).z + i.h);
    const barn = this.barns.get(id);
    return out.set(c.x, barn ? THREE.MathUtils.lerp(barn.height + 0.6, 2.4, barn.open) : itemHeight(i) + 1, c.z);
  }

  penAnchor(id: string, out = new THREE.Vector3()): THREE.Vector3 | null {
    const p = this.penAt.get(id)?.placed;
    if (!p) return null;
    const c = this.toWorld(p.x + p.w / 2, p.y + p.h / 2);
    return out.set(c.x, BARN_FLOOR_M + (isPenAttention(p.pen) ? 2.2 : 1.6), c.z);
  }

  /** Lado corto de la jaula en metros (para decidir si cabe su etiqueta). */
  penSize(id: string): number {
    const p = this.penAt.get(id)?.placed;
    return p ? Math.min(p.w, p.h) : 0;
  }

  /** Caja a enmarcar: un elemento, una jaula o toda la granja. */
  bounds(itemId?: string | null, penId?: string | null): THREE.Box3 {
    const pen = penId ? this.penAt.get(penId)?.placed : null;
    if (pen) {
      const a = this.toWorld(pen.x, pen.y);
      return new THREE.Box3(new THREE.Vector3(a.x - pen.w * 0.7, 0, a.z - pen.h * 0.7), new THREE.Vector3(a.x + pen.w * 1.7, 1.6, a.z + pen.h * 1.7));
    }
    // Los caminos suelen ser largos: no cuentan para el encuadre, así los edificios se ven grandes.
    const built = this.plan.items.filter((i) => i.kind !== "ROAD" && i.kind !== "FENCE");
    const its = itemId ? this.plan.items.filter((i) => i.id === itemId) : built.length ? built : this.plan.items;
    const box = new THREE.Box3();
    if (!its.length) return box.set(new THREE.Vector3(-this.plan.width / 2, 0, -this.plan.height / 2), new THREE.Vector3(this.plan.width / 2, 2, this.plan.height / 2));
    for (const i of its) {
      const a = this.toWorld(i.x, i.y);
      const h = i.kind === "ENVIRONMENT" || i.kind === "ROAD" ? 0.2 : itemId && i.kind === "BARN" ? 1.5 : itemHeight(i);
      box.expandByPoint(new THREE.Vector3(a.x, 0, a.z));
      box.expandByPoint(new THREE.Vector3(a.x + i.w, h, a.z + i.h));
    }
    return box;
  }

  dispose() {
    for (const b of this.barns.values()) b.dispose();
    for (const x of this.trash) x.dispose();
    for (const f of [this.itemFrame, this.penFrame, this.hoverFrame]) f.geometry.dispose();
    this.root.clear();
  }
}
