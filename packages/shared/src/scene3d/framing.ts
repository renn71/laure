import * as THREE from "three";

export type Orbit = { target: THREE.Vector3; azimuth: number; polar: number; distance: number };

/** Posición de la cámara para una órbita dada (azimuth 0 = desde el sur del plano). */
export function orbitPosition(o: Orbit, out = new THREE.Vector3()): THREE.Vector3 {
  const s = Math.sin(o.polar);
  return out.set(o.target.x + o.distance * s * Math.sin(o.azimuth), o.target.y + o.distance * Math.cos(o.polar), o.target.z + o.distance * s * Math.cos(o.azimuth));
}

/**
 * Distancia justa para que una caja entre completa en pantalla desde ese ángulo, sea cual sea la forma
 * de la pantalla (monitor ancho o celular parado). `pad` = margen alrededor (1.1 = 10 %).
 */
export function frameBox(box: THREE.Box3, azimuth: number, polar: number, fovDeg: number, aspect: number, pad = 1.1): Orbit {
  const target = box.getCenter(new THREE.Vector3());
  const back = orbitPosition({ target: new THREE.Vector3(), azimuth, polar, distance: 1 });
  const right = new THREE.Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth));
  const up = new THREE.Vector3().crossVectors(back, right);
  const tanV = Math.tan((fovDeg * Math.PI) / 360) / pad;
  const tanH = tanV * aspect;
  let distance = 4;
  const c = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(target);
    const depth = c.dot(back);
    distance = Math.max(distance, depth + Math.abs(c.dot(right)) / tanH, depth + Math.abs(c.dot(up)) / tanV);
  }
  return { target, azimuth, polar, distance };
}
