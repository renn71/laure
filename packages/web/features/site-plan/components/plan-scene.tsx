"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useTheme } from "next-themes";
import * as THREE from "three";
import { FarmWorld, frameBox, orbitPosition, type Pick, type WorldView } from "@greeet/shared/scene3d";

import type { ExpandedBarn } from "../lib/pen-layout";
import type { SitePlan } from "../types";

export type CameraPreset = "iso" | "top";

const FOV = 38;
const PRESET_POLAR: Record<CameraPreset, number> = { iso: (57 * Math.PI) / 180, top: 0.03 };
/** Píxeles que debe medir una jaula en pantalla para que su etiqueta entre sin encimarse. */
const PEN_LABEL_PX = 46;

export type SceneProps = {
  plan: SitePlan;
  interiors: ExpandedBarn[];
  view: WorldView;
  onPick: (p: Pick | null) => void;
  onHover: (p: Pick | null) => void;
  /** Elemento / jaula a enmarcar (null = toda la granja). */
  focusId: string | null;
  focusPenId: string | null;
  preset: CameraPreset;
  /** Cuartos de vuelta extra alrededor del objetivo (botón "Girar"). */
  spin: number;
  /** Cambia para volver a enmarcar aunque nada más haya cambiado. */
  reframe: number;
  /** Orden de zoom: factor < 1 acerca, > 1 aleja. */
  zoomCmd: { n: number; factor: number };
  /** Capa HTML: cada hijo con data-item o data-pen sigue a su punto en la escena. */
  labels: RefObject<HTMLDivElement | null>;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function PlanScene(props: SceneProps) {
  const { resolvedTheme } = useTheme();
  return (
    // flat = sin mapeo de tonos: los colores salen vivos, tal como están en la paleta.
    <Canvas flat shadows dpr={[1, 1.75]} camera={{ fov: FOV, near: 1, far: 4000, position: [80, 80, 80] }} style={{ touchAction: "none" }}>
      <Scene {...props} night={resolvedTheme === "dark"} />
    </Canvas>
  );
}

/** Cambia la escena anterior por la nueva sin que los techos abiertos se cierren de golpe. */
function mount(scene: THREE.Scene, prev: FarmWorld | null, next: FarmWorld): FarmWorld {
  if (prev) {
    for (const [id, b] of next.barns) b.open = prev.barns.get(id)?.open ?? 0;
    scene.remove(prev.root);
    prev.dispose();
  }
  const span = Math.max(next.plan.width, next.plan.height, 30);
  scene.fog = new THREE.Fog(next.pal.fog, span * 2.4, span * 6 + 160);
  scene.add(next.root);
  return next;
}

/** Pone cada etiqueta HTML sobre su galpón o jaula; esconde las que no caben. */
function placeLabels(root: HTMLDivElement | null, w: FarmWorld, camera: THREE.Camera, size: { width: number; height: number }, v: THREE.Vector3) {
  if (!root) return;
  camera.updateMatrixWorld();
  const pxPerM = size.height / (2 * Math.tan((FOV * Math.PI) / 360));
  for (const el of root.children as Iterable<HTMLElement>) {
    const pen = el.dataset.pen;
    const a = pen ? w.penAnchor(pen, v) : w.itemAnchor(el.dataset.item ?? "", v);
    const dist = a ? a.distanceTo(camera.position) : 0;
    const fits = !pen || el.dataset.pin === "1" || (w.penSize(pen) * pxPerM) / dist > PEN_LABEL_PX;
    if (!a || !fits || a.project(camera).z > 1) {
      el.style.visibility = "hidden";
      continue;
    }
    el.style.visibility = "visible";
    el.style.transform = `translate(-50%, -100%) translate(${(((a.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - a.y) / 2) * size.height).toFixed(1)}px)`;
    el.style.zIndex = el.dataset.pin === "1" ? "9999" : String(Math.max(0, 5000 - Math.round(dist * 10)));
  }
}

function Scene({ night, labels, ...p }: SceneProps & { night: boolean }) {
  const { scene, camera, gl, size } = useThree();
  const world = useRef<FarmWorld | null>(null);
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const started = useRef(false);

  // La escena se arma de nuevo solo si cambian el plano, los animales o el modo claro/oscuro.
  useEffect(() => {
    world.current = mount(scene, world.current, new FarmWorld(p.plan, p.interiors, { night, quality: "high", shadows: true, still: reducedMotion() }));
  }, [scene, p.plan, p.interiors, night]);
  useEffect(
    () => () => {
      const w = world.current;
      if (!w) return;
      w.dispose();
      scene.remove(w.root);
      world.current = null;
    },
    [scene],
  );

  useEffect(() => {
    world.current?.setView(p.view);
  }, [p.view, p.plan, p.interiors, night]);

  // ── Cámara ──
  const itemsKey = p.plan.items.length;
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    const az = (p.preset === "top" ? 0 : Math.PI / 5) + (p.spin * Math.PI) / 2;
    const orbit = frameBox(w.bounds(p.focusId, p.focusPenId), az, PRESET_POLAR[p.preset], FOV, size.width / Math.max(1, size.height), p.focusId ? 1.1 : 0.9);
    if (p.focusPenId) orbit.distance = Math.max(orbit.distance, 13);
    const pos = orbitPosition(orbit);
    if (!started.current) {
      started.current = true;
      // Entrada: la cámara llega volando desde un poco más lejos.
      if (reducedMotion()) camera.position.copy(pos);
      else camera.position.copy(orbitPosition({ ...orbit, azimuth: az + 0.5, polar: orbit.polar * 0.75, distance: orbit.distance * 1.7 }));
      controls.current?.target.copy(orbit.target);
      controls.current?.update();
    }
    goal.current = { pos, target: orbit.target };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusId, p.focusPenId, p.preset, p.spin, p.reframe, itemsKey, p.plan.width, p.plan.height, size.width > 700]);

  const lastZoom = useRef(p.zoomCmd.n);
  useEffect(() => {
    if (p.zoomCmd.n === lastZoom.current) return;
    lastZoom.current = p.zoomCmd.n;
    const t = controls.current?.target;
    if (!t) return;
    const off = camera.position.clone().sub(t).multiplyScalar(p.zoomCmd.factor);
    goal.current = { pos: t.clone().add(off.setLength(THREE.MathUtils.clamp(off.length(), 5, 700))), target: t.clone() };
  }, [camera, p.zoomCmd]);

  // ── Mouse / dedo ──
  const cb = useRef({ onPick: p.onPick, onHover: p.onHover });
  useEffect(() => { cb.current = { onPick: p.onPick, onHover: p.onHover }; });
  useEffect(() => {
    const el = gl.domElement;
    const caster = new THREE.Raycaster();
    let down: { x: number; y: number } | null = null;
    let last = "";
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      caster.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
      return world.current?.pick(caster.ray) ?? null;
    };
    const setHover = (h: Pick | null) => {
      const key = h ? `${h.itemId}|${h.penId}` : "";
      if (key === last) return;
      last = key;
      el.style.cursor = h ? "pointer" : "grab";
      cb.current.onHover(h);
    };
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onMove = (e: PointerEvent) => { if (e.pointerType === "mouse" && e.buttons === 0) setHover(at(e)); };
    const onUp = (e: PointerEvent) => {
      // Si se arrastró, fue para mover la cámara: no cuenta como clic.
      const click = down && e.button === 0 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6;
      down = null;
      if (click) cb.current.onPick(at(e));
    };
    const onLeave = () => setHover(null);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [gl, camera]);

  const v = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    const w = world.current;
    if (!w) return;
    w.update(dt);

    const g = goal.current;
    const c = controls.current;
    if (g && c) {
      const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.2);
      camera.position.lerp(g.pos, k);
      c.target.lerp(g.target, k);
      c.update();
      if (camera.position.distanceTo(g.pos) < 0.05) goal.current = null;
    }

    placeLabels(labels.current, w, camera, size, v.current);
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.1}
      minDistance={5}
      maxDistance={Math.max(p.plan.width, p.plan.height, 30) * 3}
      minPolarAngle={0}
      maxPolarAngle={(76 * Math.PI) / 180}
      onStart={() => { goal.current = null; }}
    />
  );
}
