import * as THREE from "three";

import { MeshBuilder } from "./mesh-builder";

const SKIN = "#ffc4b8";
const SKIN_DARK = "#f2a096";
const SNOUT = "#f08f8a";
const HOOF = "#7b5048";
const EYE = "#2b1d1c";

/** Cuello: la cabeza gira alrededor de este punto. */
const NECK = new THREE.Vector3(0.56, 0.66, 0);

/** Cuerpo de pie mirando a +X, ~1,7 m de largo a escala 1. */
function bodyParts(b: MeshBuilder, seg: number) {
  // Un solo volumen liso (cápsula acostada) para que el lomo no muestre costuras.
  b.add(new THREE.CapsuleGeometry(0.36, 0.68, 5, seg), SKIN, { at: [-0.02, 0.64, 0], rot: [0, 0, Math.PI / 2], scale: [1.04, 1, 0.98] });
  for (const x of [-0.43, 0.4]) {
    for (const z of [-0.17, 0.17]) {
      b.cyl(0.095, 0.075, 0.34, SKIN_DARK, [x, 0.22, z], undefined, 8);
      b.cyl(0.08, 0.085, 0.08, HOOF, [x, 0.04, z], undefined, 8);
    }
  }
  b.add(new THREE.TorusGeometry(0.075, 0.022, 5, 10, Math.PI * 1.6), SNOUT, { at: [-0.74, 0.76, 0], rot: [0, 0.5, 0.4] });
}

/** Cabeza con el cuello en el origen. */
function headParts(b: MeshBuilder, seg: number) {
  b.ball(0.27, SKIN, [0.18, 0.04, 0], [1.08, 0.98, 0.98], seg);
  b.cyl(0.115, 0.135, 0.18, SNOUT, [0.47, -0.03, 0], [0, 0, -Math.PI / 2], 10);
  for (const z of [-0.045, 0.045]) b.ball(0.024, "#a94f50", [0.562, -0.02, z], 1, 6);
  for (const z of [-1, 1]) {
    b.ball(0.038, EYE, [0.37, 0.12, z * 0.135], 1, 6);
    b.ball(0.013, "#ffffff", [0.403, 0.138, z * 0.135], 1, 5);
    b.add(new THREE.ConeGeometry(0.115, 0.27, 5), SKIN_DARK, { at: [0.15, 0.27, z * 0.2], rot: [z * 0.75, 0, -0.75], scale: [1, 1, 0.45], flat: true });
  }
}

function shift(g: THREE.BufferGeometry, x: number, y: number, z: number) {
  return g.translate(x, y, z);
}

type PigGeometry = { body: THREE.BufferGeometry; head: THREE.BufferGeometry; lying: THREE.BufferGeometry };

export function buildPigGeometry(quality: "high" | "low"): PigGeometry {
  const seg = quality === "high" ? 14 : 10;
  const body = new MeshBuilder();
  bodyParts(body, seg);
  const head = new MeshBuilder();
  headParts(head, seg);
  // Echada de costado: las patas y la panza quedan hacia +Z (ahí maman los lechones).
  const all = new MeshBuilder();
  bodyParts(all, seg);
  const lyingBody = shift(all.build(), 0, -0.62, 0).rotateX(-Math.PI / 2);
  const lyingHead = new MeshBuilder();
  headParts(lyingHead, seg);
  const lh = shift(lyingHead.build(), NECK.x + 0.06, 0.02, 0).rotateX(-Math.PI / 2.6);
  const merged = new THREE.BufferGeometry();
  for (const key of ["position", "normal", "color"] as const) {
    const a = lyingBody.attributes[key].array as Float32Array;
    const c = lh.attributes[key].array as Float32Array;
    const out = new Float32Array(a.length + c.length);
    out.set(a);
    out.set(c, a.length);
    merged.setAttribute(key, new THREE.BufferAttribute(out, 3));
  }
  // Ubres: una hilera rosada a lo largo de la panza.
  const teats = new MeshBuilder();
  for (let i = 0; i < 6; i++) for (const y of [-0.1, 0.06]) teats.ball(0.045, SNOUT, [-0.4 + i * 0.15, y, 0.34], 1, 6);
  const t = teats.build();
  const lying = new THREE.BufferGeometry();
  for (const key of ["position", "normal", "color"] as const) {
    const a = merged.attributes[key].array as Float32Array;
    const c = t.attributes[key].array as Float32Array;
    const out = new Float32Array(a.length + c.length);
    out.set(a);
    out.set(c, a.length);
    lying.setAttribute(key, new THREE.BufferAttribute(out, 3));
  }
  lying.translate(0, 0.33, 0);
  return { body: body.build(), head: head.build(), lying };
}

export type PigMode = "stand" | "eat" | "wander" | "nurse" | "lie";

export type Pig = {
  penId: string;
  mode: PigMode;
  x: number;
  z: number;
  /** Rumbo: 0 = mirando a +X. */
  heading: number;
  scale: number;
  /** Panza (gestantes): ensancha el cuerpo. */
  belly?: number;
  tint: string;
  /** Límites del corral para los que caminan. */
  bounds?: { x0: number; x1: number; z0: number; z1: number };
};

type Live = Pig & { phase: number; wait: number; tx: number; tz: number; color: THREE.Color; speed: number };

const m = new THREE.Matrix4();
const part = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const col = new THREE.Color();

/** Todos los cerdos de un galpón en 3–4 llamadas de dibujo. */
export class Herd {
  readonly group = new THREE.Group();
  private standing: Live[] = [];
  private lying: Live[] = [];
  private body?: THREE.InstancedMesh;
  private head?: THREE.InstancedMesh;
  private lie?: THREE.InstancedMesh;
  private blob?: THREE.InstancedMesh;

  constructor(pigs: Pig[], geo: PigGeometry, material: THREE.Material, blobGeo: THREE.BufferGeometry, blobMat: THREE.Material, private floorY: number, shadows: boolean, rnd: () => number) {
    const live = pigs.map<Live>((g) => ({ ...g, phase: rnd() * 20, wait: rnd() * 4, tx: g.x, tz: g.z, color: new THREE.Color(g.tint), speed: 0.35 + rnd() * 0.4 }));
    this.standing = live.filter((g) => g.mode !== "lie");
    this.lying = live.filter((g) => g.mode === "lie");
    const make = (g: THREE.BufferGeometry, n: number) => {
      if (n === 0) return undefined;
      const mesh = new THREE.InstancedMesh(g, material, n);
      mesh.castShadow = shadows;
      mesh.receiveShadow = shadows;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.body = make(geo.body, this.standing.length);
    this.head = make(geo.head, this.standing.length);
    this.lie = make(geo.lying, this.lying.length);
    if (live.length) {
      this.blob = new THREE.InstancedMesh(blobGeo, blobMat, live.length);
      this.blob.frustumCulled = false;
      this.blob.renderOrder = 1;
      this.group.add(this.blob);
    }
    this.setDim(() => 1);
    this.update(0, 0, false);
  }

  /** Brillo por jaula: 1 = normal, menos = en segundo plano. */
  setDim(of: (penId: string) => number) {
    const paint = (list: Live[], meshes: Array<THREE.InstancedMesh | undefined>) => {
      list.forEach((g, i) => {
        col.copy(g.color).multiplyScalar(of(g.penId));
        for (const mesh of meshes) mesh?.setColorAt(i, col);
      });
      for (const mesh of meshes) if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    paint(this.standing, [this.body, this.head]);
    paint(this.lying, [this.lie]);
  }

  update(t: number, dt: number, moving: boolean) {
    const y0 = this.floorY;
    this.standing.forEach((g, i) => {
      const w = t + g.phase;
      let roll = 0;
      let y = 0;
      let pitch = Math.sin(w * 0.9) * 0.1;
      let yaw = Math.sin(w * 0.45) * 0.28;
      let ox = 0;
      if (g.mode === "eat") {
        const eating = Math.sin(w * 0.35) > -0.55;
        pitch = eating ? -0.62 + Math.sin(w * 7) * 0.07 : 0.05;
        yaw *= eating ? 0.2 : 1;
      } else if (g.mode === "nurse") {
        ox = Math.max(0, Math.sin(w * 6)) * 0.05;
        pitch = 0.1;
        yaw = 0;
        roll = Math.sin(w * 3) * 0.05;
      } else if (g.mode === "wander" && g.bounds && moving) {
        if (g.wait > 0) {
          g.wait -= dt;
          if (Math.sin(g.phase * 7) > 0) pitch = -0.6 + Math.sin(w * 6) * 0.08; // hocica el piso
          if (g.wait <= 0) {
            const r = (k: number) => (Math.sin(w * k) * 43758.5453) % 1;
            g.tx = THREE.MathUtils.lerp(g.bounds.x0, g.bounds.x1, Math.abs(r(12.9898)));
            g.tz = THREE.MathUtils.lerp(g.bounds.z0, g.bounds.z1, Math.abs(r(78.233)));
          }
        } else {
          const dx = g.tx - g.x;
          const dz = g.tz - g.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.06) g.wait = 1 + Math.abs(Math.sin(w * 3.1)) * 5;
          else {
            const want = Math.atan2(-dz, dx);
            const diff = Math.atan2(Math.sin(want - g.heading), Math.cos(want - g.heading));
            g.heading += diff * Math.min(1, dt * 4);
            const go = Math.min(d, g.speed * dt * Math.max(0.15, Math.cos(diff)));
            g.x += Math.cos(g.heading) * go;
            g.z -= Math.sin(g.heading) * go;
            g.x = THREE.MathUtils.clamp(g.x, g.bounds.x0, g.bounds.x1);
            g.z = THREE.MathUtils.clamp(g.z, g.bounds.z0, g.bounds.z1);
            roll = Math.sin(w * 9) * 0.07;
            y = Math.abs(Math.sin(w * 9)) * 0.03 * g.scale;
          }
        }
      }
      const cx = g.x + Math.cos(g.heading) * ox;
      const cz = g.z - Math.sin(g.heading) * ox;
      p.set(cx, y0 + y, cz);
      q.setFromEuler(e.set(roll, g.heading, 0, "YXZ"));
      const breathe = 1 + Math.sin(w * 1.8) * 0.012;
      s.set(g.scale, g.scale * breathe, g.scale * (g.belly ?? 1) * breathe);
      this.body!.setMatrixAt(i, m.compose(p, q, s));
      s.setScalar(g.scale);
      m.compose(p, q, s);
      part.makeRotationFromEuler(e.set(0, yaw, pitch, "YZX")).setPosition(NECK);
      this.head!.setMatrixAt(i, m.multiply(part));
      this.placeBlob(i, cx, cz, g);
    });
    this.lying.forEach((g, i) => {
      const breathe = 1 + Math.sin((t + g.phase) * 1.5) * 0.025;
      p.set(g.x, y0, g.z);
      q.setFromEuler(e.set(0, g.heading, 0, "YXZ"));
      s.set(g.scale, g.scale * breathe, g.scale);
      this.lie!.setMatrixAt(i, m.compose(p, q, s));
      this.placeBlob(this.standing.length + i, g.x, g.z, g);
    });
    for (const mesh of [this.body, this.head, this.lie, this.blob]) if (mesh) mesh.instanceMatrix.needsUpdate = true;
  }

  private placeBlob(i: number, x: number, z: number, g: Live) {
    p.set(x, this.floorY + 0.012, z);
    q.setFromEuler(e.set(0, g.heading, 0, "YXZ"));
    s.set(g.scale * 1.5, 1, g.scale * 0.85);
    this.blob!.setMatrixAt(i, m.compose(p, q, s));
  }

  dispose() {
    for (const mesh of [this.body, this.head, this.lie, this.blob]) mesh?.dispose();
  }
}
