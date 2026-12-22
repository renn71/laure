import * as THREE from "three";

type Vec3 = [number, number, number];
export type Place = { at?: Vec3; rot?: Vec3; scale?: Vec3 | number; flat?: boolean };

const color = new THREE.Color();
const matrix = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const euler = new THREE.Euler();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();

/**
 * Junta muchas piezas en una sola geometría con color por vértice: todo un galpón (barandas, comederos,
 * lámparas) se dibuja de una vez. Es lo que permite que ande fluido también en un celular modesto.
 */
export class MeshBuilder {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];

  get empty() {
    return this.p.length === 0;
  }

  add(geometry: THREE.BufferGeometry, hex: string, o: Place = {}): this {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (o.flat) g.computeVertexNormals();
    pos.set(...(o.at ?? [0, 0, 0]));
    quat.setFromEuler(euler.set(...(o.rot ?? [0, 0, 0])));
    if (typeof o.scale === "number") scl.setScalar(o.scale);
    else scl.set(...(o.scale ?? [1, 1, 1]));
    g = g.applyMatrix4(matrix.compose(pos, quat, scl));
    color.set(hex);
    const P = g.attributes.position;
    const N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      this.p.push(P.getX(i), P.getY(i), P.getZ(i));
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.c.push(color.r, color.g, color.b);
    }
    g.dispose();
    geometry.dispose();
    return this;
  }

  box(w: number, h: number, d: number, hex: string, at: Vec3, rot?: Vec3) {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, { at, rot });
  }
  cyl(rTop: number, rBottom: number, h: number, hex: string, at: Vec3, rot?: Vec3, seg = 12) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, seg), hex, { at, rot });
  }
  ball(r: number, hex: string, at: Vec3, scale: Vec3 | number = 1, seg = 12, rot?: Vec3) {
    return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))), hex, { at, scale, rot });
  }
  blob(r: number, hex: string, at: Vec3, scale: Vec3 | number = 1, detail = 1) {
    return this.add(new THREE.IcosahedronGeometry(r, detail), hex, { at, scale, flat: true });
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}

/** Azar repetible: la granja se ve igual cada vez que se abre. */
export function seeded(seed: string | number): () => number {
  let a = typeof seed === "number" ? seed : 2166136261;
  if (typeof seed === "string") for (let i = 0; i < seed.length; i++) a = Math.imul(a ^ seed.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
