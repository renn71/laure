"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Edges, Html, OrbitControls, useCursor } from "@react-three/drei";
import { useTheme } from "next-themes";
import * as THREE from "three";

import { ISO_COLOR } from "@/features/animals/lib/iso";
import { BARN_FLOOR_M, BENCH_M, layoutPens, type ExpandedBarn } from "../lib/pen-layout";
import { itemHeight, KIND_META, WALL_KINDS, type SitePlan, type SitePlanItem, type SitePlanKind } from "../types";

export type CameraPreset = "iso" | "top" | "front" | "side";

/** Colores por tono (suaves, como el resto de la app). */
const TONE_HEX: Record<string, { light: string; dark: string }> = {
  neutral: { light: "#d6dadd", dark: "#5b6168" },
  success: { light: "#a9dcb9", dark: "#3f7a55" },
  warning: { light: "#efd2a0", dark: "#9a7437" },
  danger: { light: "#eeb0aa", dark: "#9a463f" },
  info: { light: "#aecbee", dark: "#3f6591" },
  accent: { light: "#d2bdee", dark: "#6e4f9a" },
};

const PRESET_ANGLES: Record<CameraPreset, { azimuth: number; polar: number }> = {
  iso: { azimuth: Math.PI / 4, polar: (47 * Math.PI) / 180 },
  top: { azimuth: 0, polar: 0.02 },
  front: { azimuth: 0, polar: (74 * Math.PI) / 180 },
  side: { azimuth: Math.PI / 2, polar: (74 * Math.PI) / 180 },
};

/** Plano (x, y) → mundo three (X, Z) con el origen en el centro del terreno. */
const toWorld = (plan: SitePlan, x: number, y: number) => new THREE.Vector3(x - plan.width / 2, 0, y - plan.height / 2);

export type SceneProps = {
  plan: SitePlan;
  selectedId: string | null;
  highlightIds: Set<string>;
  onSelect: (id: string) => void;
  onBackground: () => void;
  expanded?: ExpandedBarn | null;
  selectedPenId?: string | null;
  onPenSelect?: (id: string | null) => void;
  /** Estado de jaula a resaltar: las demás se atenúan. */
  highlightKind?: string | null;
  /** Elemento al que enmarcar la cámara (null = toda la granja). */
  focusId: string | null;
  preset: CameraPreset;
  /** Cuartos de vuelta extra alrededor del objetivo (botón "Girar"). */
  spin: number;
  /** Cambia para volver a enmarcar la cámara aunque nada más haya cambiado. */
  reframe: number;
  /** Orden de zoom: factor < 1 acerca, > 1 aleja. */
  zoomCmd: { n: number; factor: number };
};

export default function PlanScene(props: SceneProps) {
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 42, near: 0.5, far: 3000, position: [80, 80, 80] }}
      onPointerMissed={props.onBackground}
      style={{ touchAction: "none" }}
    >
      <Scene {...props} dark={dark} />
    </Canvas>
  );
}

function Scene({ dark, ...p }: SceneProps & { dark: boolean }) {
  const { plan } = p;
  const W = plan.width;
  const H = plan.height;
  const span = Math.max(W, H);

  const items = useMemo(() => [...plan.items].sort((a, b) => KIND_META[a.kind].layer - KIND_META[b.kind].layer), [plan.items]);
  const expandedItem = p.expanded ? plan.items.find((i) => i.id === p.expanded!.itemId) : undefined;
  const placed = useMemo(() => (p.expanded && expandedItem ? layoutPens(expandedItem, p.expanded) : null), [p.expanded, expandedItem]);

  // Con un galpón abierto, las puertas/entradas/salidas del plano que tocan su planta no se dibujan encima de las jaulas.
  const coveredByBarn = (i: SitePlanItem) => {
    const b = expandedItem;
    if (!b || i.id === b.id || !WALL_KINDS.includes(i.kind)) return false;
    return i.x < b.x + b.w + 1 && i.x + i.w > b.x - 1 && i.y < b.y + b.h + 1 && i.y + i.h > b.y - 1;
  };

  // Si el plano ya tiene puertas/entradas en este galpón, no se agrega la marca de entrada por defecto encima.
  const hasPlanDoors = !!expandedItem && plan.items.some(coveredByBarn);

  const bg = dark ? "#16181a" : "#f7f8f7";

  return (
    <>
      <color attach="background" args={[bg]} />
      <ambientLight intensity={dark ? 0.55 : 0.75} />
      <hemisphereLight args={[dark ? "#8fa3b8" : "#ffffff", dark ? "#1d1f20" : "#c9cfc9", 0.55]} />
      <directionalLight
        position={[span * 0.5, span * 0.9, span * 0.35]}
        intensity={dark ? 1.0 : 1.35}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span * 0.8}
        shadow-camera-right={span * 0.8}
        shadow-camera-top={span * 0.8}
        shadow-camera-bottom={-span * 0.8}
        shadow-camera-near={1}
        shadow-camera-far={span * 3}
        shadow-bias={-0.0004}
      />

      {/* Terreno */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.02, 0]}>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial color={dark ? "#202325" : "#ffffff"} roughness={1} />
      </mesh>
      <gridHelper args={[span, Math.round(span / 5), dark ? "#3a3f43" : "#d4d9d4", dark ? "#2a2e31" : "#e6eae6"]} position={[0, 0.005, 0]} scale={[W / span, 1, H / span]} />

      {items.map((item) => (
        <ItemMesh
          key={item.id}
          plan={plan}
          item={item}
          dark={dark}
          selected={item.id === p.selectedId}
          highlighted={p.highlightIds.has(item.id)}
          asFloor={item.id === p.expanded?.itemId}
          hideLabel={!!p.expanded && (item.kind === "ENVIRONMENT" || coveredByBarn(item))}
          flatDoor={coveredByBarn(item)}
          onSelect={p.onSelect}
        />
      ))}

      {/* Jaulas del galpón abierto */}
      {placed &&
        placed.pens.map(({ pen, x, y, w, h }) => (
          <PenMesh
            key={pen.id}
            plan={plan}
            x={x}
            y={y}
            w={w}
            h={h}
            pen={pen}
            selected={pen.id === p.selectedPenId}
            dark={dark}
            state={p.highlightKind ? (pen.kind === p.highlightKind ? "glow" : "dim") : p.selectedPenId ? (pen.id === p.selectedPenId ? "glow" : "dim") : "normal"}
            onSelect={() => p.onPenSelect?.(pen.id === p.selectedPenId ? null : pen.id)}
          />
        ))}
      {placed && (
        <>
          {placed.aisles.map((r, i) => (
            <FlatRect key={`aisle${i}`} plan={plan} r={r} y={BARN_FLOOR_M + 0.015} color={dark ? "#56626f" : "#dfe8f2"} />
          ))}
          {placed.vestibule && (
            <>
              <FlatRect plan={plan} r={placed.vestibule} y={BARN_FLOOR_M + 0.02} color={dark ? "#3f5e4b" : "#cfe5d6"} />
              {placed.bench && (
                <mesh position={[toWorld(plan, placed.bench.x + placed.bench.w / 2, placed.bench.y + placed.bench.h / 2).x, BARN_FLOOR_M + BENCH_M.height / 2, toWorld(plan, placed.bench.x + placed.bench.w / 2, placed.bench.y + placed.bench.h / 2).z]} castShadow>
                  <boxGeometry args={[placed.bench.w, BENCH_M.height, placed.bench.h]} />
                  <meshStandardMaterial color={dark ? "#9a8061" : "#8a6f4d"} roughness={0.8} />
                </mesh>
              )}
              <Html
                position={[toWorld(plan, placed.vestibule.x + placed.vestibule.w / 2, placed.vestibule.y + placed.vestibule.h / 2).x, BARN_FLOOR_M + 0.1, toWorld(plan, placed.vestibule.x + placed.vestibule.w / 2, placed.vestibule.y + placed.vestibule.h / 2).z]}
                center
                zIndexRange={[20, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span className="whitespace-nowrap rounded bg-background/85 px-1 text-[10px] font-semibold text-muted-foreground shadow-sm ring-1 ring-border">Antesala</span>
              </Html>
            </>
          )}
        </>
      )}
      {placed?.doors.slice(0, hasPlanDoors ? (p.expanded?.layout?.doors.length ?? 0) : undefined).map((d, i) => {
        const c = toWorld(plan, d.x + d.w / 2, d.y + d.h / 2);
        return (
          <mesh key={`door${i}`} position={[c.x, BARN_FLOOR_M + 0.04, c.z]}>
            <boxGeometry args={[d.w, 0.08, d.h]} />
            <meshStandardMaterial color={d.kind === "ENTRANCE" ? "#16a34a" : "#dc2626"} />
          </mesh>
        );
      })}

      <CameraRig {...p} />
    </>
  );
}

// ── Elementos del plano ────────────────────────────────────────────────────────

function useTone(kind: SitePlanKind, dark: boolean) {
  const tone = KIND_META[kind].tone;
  return (TONE_HEX[tone] ?? TONE_HEX.neutral)[dark ? "dark" : "light"];
}

const BUILDING: SitePlanKind[] = ["BARN", "WAREHOUSE", "OFFICE"];
const ALWAYS_LABEL: SitePlanKind[] = ["ENVIRONMENT", "BARN", "WAREHOUSE", "OFFICE"];

function ItemMesh({
  plan, item, dark, selected, highlighted, asFloor, hideLabel, flatDoor, onSelect,
}: {
  plan: SitePlan;
  item: SitePlanItem;
  dark: boolean;
  selected: boolean;
  highlighted: boolean;
  asFloor: boolean;
  hideLabel: boolean;
  /** Puerta/entrada que toca el galpón abierto: se dibuja casi a ras de piso para no tapar las jaulas. */
  flatDoor: boolean;
  onSelect: (id: string) => void;
}) {
  const [hover, setHover] = useState(false);
  useCursor(hover);
  const color = useTone(item.kind, dark);
  const hz = asFloor ? BARN_FLOOR_M : flatDoor ? BARN_FLOOR_M + 0.08 : itemHeight(item);
  const c = toWorld(plan, item.x + item.w / 2, item.y + item.h / 2);
  const flat = hz <= 0.5;
  const matRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const m = matRef.current;
    if (!m) return;
    const base = hover ? 0.18 : 0;
    m.emissiveIntensity = highlighted ? 0.35 + 0.3 * Math.sin(clock.elapsedTime * 4) : base;
  });

  const handlers = {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > 4) return; // fue un arrastre de cámara, no un clic
      e.stopPropagation();
      onSelect(item.id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true); },
    onPointerOut: () => setHover(false),
  };

  const material = (
    <meshStandardMaterial
      ref={matRef}
      color={color}
      roughness={0.85}
      emissive={highlighted ? "#2563eb" : "#ffffff"}
      emissiveIntensity={0}
      transparent={item.kind === "ENVIRONMENT"}
      opacity={item.kind === "ENVIRONMENT" ? 0.55 : 1}
      depthWrite={item.kind !== "ENVIRONMENT"}
    />
  );

  const showLabel = !!item.label && (ALWAYS_LABEL.includes(item.kind) || selected || hover || highlighted) && !asFloor && !hideLabel;
  const labelPos: [number, number, number] =
    item.kind === "ENVIRONMENT" ? [-item.w / 2 + 1, 0.4, -item.h / 2 + 1.2] : [0, hz + 0.7, 0];

  let body: React.ReactNode;
  if ((item.kind === "SILO" || item.kind === "TANK") && !asFloor) {
    const r = Math.min(item.w, item.h) / 2;
    body = (
      <group {...handlers}>
        <mesh position={[0, hz / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r, hz, 28]} />
          {material}
          {selected && <Edges color="#0f172a" threshold={20} />}
        </mesh>
        {item.kind === "SILO" && (
          <mesh position={[0, hz + r * 0.35, 0]} castShadow>
            <coneGeometry args={[r * 1.02, r * 0.7, 28]} />
            <meshStandardMaterial color={dark ? "#7a8087" : "#b8bec4"} roughness={0.6} />
          </mesh>
        )}
      </group>
    );
  } else if (BUILDING.includes(item.kind) && !asFloor) {
    body = <Building item={item} hz={hz} material={material} selected={selected} handlers={handlers} dark={dark} />;
  } else {
    body = (
      <mesh position={[0, hz / 2, 0]} castShadow={!flat} receiveShadow {...handlers}>
        <boxGeometry args={[item.w, hz, item.h]} />
        {material}
        {(selected || item.kind === "ENVIRONMENT") && <Edges color={selected ? "#0f172a" : dark ? "#6b7280" : "#9aa3a8"} threshold={20} />}
      </mesh>
    );
  }

  return (
    <group position={[c.x, 0, c.z]}>
      {body}
      {asFloor && <FloorWalls item={item} dark={dark} />}
      {showLabel && (
        <Html position={labelPos} center={item.kind !== "ENVIRONMENT"} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <span className="whitespace-nowrap rounded bg-background/85 px-1.5 py-0.5 text-[11px] font-semibold text-foreground shadow-sm ring-1 ring-border">
            {item.label}
          </span>
        </Html>
      )}
    </group>
  );
}

/** Galpón / almacén / oficina: paredes + techo a dos aguas. */
function Building({
  item, hz, material, selected, handlers, dark,
}: {
  item: SitePlanItem;
  hz: number;
  material: React.ReactNode;
  selected: boolean;
  handlers: Record<string, unknown>;
  dark: boolean;
}) {
  const wallH = hz * 0.72;
  const roofH = hz - wallH;
  const alongX = item.w >= item.h;
  const across = (alongX ? item.h : item.w) + 0.5;
  const length = (alongX ? item.w : item.h) + 0.5;
  const roof = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-across / 2, 0);
    s.lineTo(across / 2, 0);
    s.lineTo(0, roofH);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false });
    g.translate(0, 0, -length / 2);
    g.computeVertexNormals();
    return g;
  }, [across, length, roofH]);
  return (
    <group {...handlers}>
      <mesh position={[0, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[item.w, wallH, item.h]} />
        {material}
        {selected && <Edges color="#0f172a" threshold={20} />}
      </mesh>
      <mesh geometry={roof} position={[0, wallH, 0]} rotation={[0, alongX ? Math.PI / 2 : 0, 0]} castShadow>
        <meshStandardMaterial color={dark ? "#4b5560" : "#8d99a6"} roughness={0.7} />
      </mesh>
    </group>
  );
}

/** Rectángulo plano sobre el piso (pasillos, antesala). */
function FlatRect({ plan, r, y, color }: { plan: SitePlan; r: { x: number; y: number; w: number; h: number }; y: number; color: string }) {
  const c = toWorld(plan, r.x + r.w / 2, r.y + r.h / 2);
  return (
    <mesh position={[c.x, y, c.z]} receiveShadow>
      <boxGeometry args={[r.w, 0.03, r.h]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  );
}

/** Muros bajos alrededor del piso cuando el galpón está abierto. */
function FloorWalls({ item, dark }: { item: SitePlanItem; dark: boolean }) {
  const t = 0.3;
  const h = 1;
  const col = dark ? "#6b7280" : "#aab2ba";
  const m = <meshStandardMaterial color={col} transparent opacity={0.55} roughness={0.9} />;
  return (
    <group>
      <mesh position={[0, h / 2, -item.h / 2 + t / 2]} castShadow><boxGeometry args={[item.w, h, t]} />{m}</mesh>
      <mesh position={[0, h / 2, item.h / 2 - t / 2]} castShadow><boxGeometry args={[item.w, h, t]} />{m}</mesh>
      <mesh position={[-item.w / 2 + t / 2, h / 2, 0]} castShadow><boxGeometry args={[t, h, item.h]} />{m}</mesh>
      <mesh position={[item.w / 2 - t / 2, h / 2, 0]} castShadow><boxGeometry args={[t, h, item.h]} />{m}</mesh>
    </group>
  );
}

/** Altura de las barandas de la jaula (m). */
const RAIL_H: Record<string, number> = { maintenance: 0.45 };
const RAIL_DEFAULT_H = 1;
const RAIL_T = 0.06;

/**
 * Jaula: piso con el color del estado + barandas abiertas (se ve lo de adentro) + ocupante
 * (cerda acostada, o lechones si es un lote). Al atenuarse todo se vuelve casi transparente.
 */
function PenMesh({
  plan, x, y, w, h, pen, selected, state, dark, onSelect,
}: {
  plan: SitePlan;
  x: number;
  y: number;
  w: number;
  h: number;
  pen: ExpandedBarn["pens"][number];
  selected: boolean;
  /** glow = resaltada; dim = atenuada (casi transparente). */
  state: "normal" | "glow" | "dim";
  dark: boolean;
  onSelect: () => void;
}) {
  const [hover, setHover] = useState(false);
  useCursor(hover);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const e = state === "glow" || selected ? 0.25 : hover ? 0.2 : 0;
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && "emissiveIntensity" in m && o.userData.glow) m.emissiveIntensity = e;
    });
  });

  const c = toWorld(plan, x + w / 2, y + h / 2);
  const railH = RAIL_H[pen.kind] ?? RAIL_DEFAULT_H;
  const color = ISO_COLOR[pen.kind];
  const dim = state === "dim";
  const o = dim ? 0.38 : 1;
  const railColor = dark ? "#9aa4ae" : "#aab4be";
  const isMother = pen.kind.startsWith("mother");
  const alongX = w >= h;
  const long = Math.max(w, h);
  const short = Math.min(w, h);
  const t = RAIL_T;

  const bar = (key: string, bx: number, by: number, bz: number, sx: number, sy: number, sz: number) => (
    <mesh key={key} position={[bx, by, bz]} castShadow={!dim}>
      <boxGeometry args={[sx, sy, sz]} />
      <meshStandardMaterial color={railColor} roughness={0.5} metalness={0.3} transparent opacity={dim ? 0.3 : 0.9} depthWrite={!dim} />
    </mesh>
  );
  const rails: React.ReactNode[] = [];
  for (const ry of [railH * 0.45, railH]) {
    const k = ry.toFixed(2);
    rails.push(bar(`n${k}`, 0, ry, -h / 2 + t / 2, w, t, t));
    rails.push(bar(`s${k}`, 0, ry, h / 2 - t / 2, w, t, t));
    rails.push(bar(`w${k}`, -w / 2 + t / 2, ry, 0, t, t, h));
    rails.push(bar(`e${k}`, w / 2 - t / 2, ry, 0, t, t, h));
  }
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    rails.push(bar(`p${px}${pz}`, px * (w / 2 - t / 2), railH / 2, pz * (h / 2 - t / 2), t, railH, t));
  }

  // Ocupante: cerda (cápsula acostada) o lote (grupo de lechones).
  const sowR = Math.min(0.5, Math.max(0.3, short * 0.2));
  const sowL = Math.max(0.2, Math.min(long * 0.5, 1.7) - sowR * 2);
  const rot: [number, number, number] = [0, 0, Math.PI / 2];
  const piglets: Array<[number, number]> = [];
  if (pen.kind === "occupied") {
    const cols = 3;
    const rows = 2;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        piglets.push([((i + 0.5) / cols - 0.5) * (long - 0.8) * 0.8, ((j + 0.5) / rows - 0.5) * (short - 0.8) * 0.8]);
      }
    }
  }

  return (
    <group position={[c.x, BARN_FLOOR_M, c.z]} ref={group}>
      {/* piso */}
      <mesh position={[0, 0.03, 0]} receiveShadow userData={{ glow: true }}>
        <boxGeometry args={[w, 0.06, h]} />
        <meshStandardMaterial color={color} roughness={0.8} emissive="#ffffff" emissiveIntensity={0} transparent opacity={dim ? 0.4 : 1} depthWrite={!dim} />
      </mesh>
      {rails}
      {isMother && (
        <group rotation={[0, alongX ? 0 : Math.PI / 2, 0]} position={[0, sowR + 0.08, 0]}>
          <mesh rotation={rot} castShadow={!dim} userData={{ glow: true }}>
            <capsuleGeometry args={[sowR, sowL, 6, 14]} />
            <meshStandardMaterial color={color} roughness={0.65} emissive="#ffffff" emissiveIntensity={0} transparent opacity={o} depthWrite={!dim} />
          </mesh>
          {/* cabeza */}
          <mesh position={[sowL / 2 + sowR * 0.95, -sowR * 0.1, 0]} castShadow={!dim} userData={{ glow: true }}>
            <sphereGeometry args={[sowR * 0.62, 12, 10]} />
            <meshStandardMaterial color={color} roughness={0.65} emissive="#ffffff" emissiveIntensity={0} transparent opacity={o} depthWrite={!dim} />
          </mesh>
        </group>
      )}
      {piglets.length > 0 && (
        <group rotation={[0, alongX ? 0 : Math.PI / 2, 0]}>
          {piglets.map(([px, pz], i) => (
            <mesh key={i} position={[px, 0.2, pz]} rotation={rot} castShadow={!dim} userData={{ glow: true }}>
              <capsuleGeometry args={[0.16, 0.28, 4, 10]} />
              <meshStandardMaterial color={color} roughness={0.65} emissive="#ffffff" emissiveIntensity={0} transparent opacity={o} depthWrite={!dim} />
            </mesh>
          ))}
        </group>
      )}
      {pen.kind === "maintenance" && (
        <mesh position={[0, 0.09, 0]} userData={{ glow: true }}>
          <boxGeometry args={[w * 0.5, 0.06, h * 0.12]} />
          <meshStandardMaterial color="#b45309" emissive="#ffffff" emissiveIntensity={0} transparent opacity={dim ? 0.4 : 1} />
        </mesh>
      )}
      {/* zona de toque (invisible) */}
      <mesh
        position={[0, railH / 2, 0]}
        onClick={(e) => { if (e.delta > 4) return; e.stopPropagation(); onSelect(); }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
        onPointerOut={() => setHover(false)}
      >
        <boxGeometry args={[w, railH, h]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        {(selected || state === "glow") && <Edges color="#0f172a" threshold={20} lineWidth={2} />}
      </mesh>
      <Html position={[0, railH + 0.3, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none", opacity: dim ? 0.45 : 1 }}>
        <div className="flex flex-col items-center leading-tight">
          <span className="whitespace-nowrap rounded bg-white/85 px-1 text-[11px] font-bold text-slate-900 shadow-sm">{pen.label}</span>
          {pen.sub && <span className="whitespace-nowrap text-[9px] font-semibold text-slate-700">{pen.sub}</span>}
        </div>
      </Html>
    </group>
  );
}

// ── Cámara ─────────────────────────────────────────────────────────────────────

function CameraRig(p: SceneProps) {
  const { camera, invalidate } = useThree();
  const controls = useRef<React.ComponentRef<typeof OrbitControls>>(null);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const first = useRef(true);

  // Radio y centro de lo dibujado (para enmarcar toda la granja).
  const content = useMemo(() => {
    const its = p.plan.items;
    if (its.length === 0) return { center: new THREE.Vector3(), radius: Math.max(p.plan.width, p.plan.height) / 2 };
    const x0 = Math.min(...its.map((i) => i.x));
    const x1 = Math.max(...its.map((i) => i.x + i.w));
    const y0 = Math.min(...its.map((i) => i.y));
    const y1 = Math.max(...its.map((i) => i.y + i.h));
    return { center: toWorld(p.plan, (x0 + x1) / 2, (y0 + y1) / 2), radius: Math.hypot(x1 - x0, y1 - y0) / 2 };
  }, [p.plan]);

  // Encuadre: cambia el elemento enfocado, el preset, el giro o se pide "ver todo".
  useEffect(() => {
    const focus = p.focusId ? p.plan.items.find((i) => i.id === p.focusId) : null;
    const target = focus ? toWorld(p.plan, focus.x + focus.w / 2, focus.y + focus.h / 2) : content.center.clone();
    const dist = focus ? Math.max(focus.w, focus.h) * (focus.kind === "BARN" ? 1.15 : 1.7) + 6 : content.radius * 2.1 + 12;
    const a = PRESET_ANGLES[p.preset];
    const az = a.azimuth + (p.spin * Math.PI) / 2;
    const pos = new THREE.Vector3(
      target.x + dist * Math.sin(a.polar) * Math.sin(az),
      target.y + dist * Math.cos(a.polar),
      target.z + dist * Math.sin(a.polar) * Math.cos(az),
    );
    if (first.current) {
      first.current = false;
      camera.position.copy(pos);
      controls.current?.target.copy(target);
      controls.current?.update();
      invalidate();
      return;
    }
    goal.current = { pos, target };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.focusId, p.preset, p.spin, p.reframe, content]);

  // Zoom con los botones: acerca/aleja la cámara respecto al objetivo actual.
  const lastZoom = useRef(p.zoomCmd.n);
  useEffect(() => {
    if (p.zoomCmd.n === lastZoom.current) return;
    lastZoom.current = p.zoomCmd.n;
    const t = controls.current?.target;
    if (!t) return;
    const off = camera.position.clone().sub(t).multiplyScalar(p.zoomCmd.factor);
    const len = THREE.MathUtils.clamp(off.length(), 4, 800);
    goal.current = { pos: t.clone().add(off.setLength(len)), target: t.clone() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.zoomCmd.n]);

  useFrame((_, dt) => {
    const g = goal.current;
    const c = controls.current;
    if (!g || !c) return;
    const k = 1 - Math.exp(-dt * 5);
    camera.position.lerp(g.pos, k);
    c.target.lerp(g.target, k);
    c.update();
    if (camera.position.distanceTo(g.pos) < 0.05 && c.target.distanceTo(g.target) < 0.05) goal.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      minDistance={4}
      maxDistance={900}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 - 0.03}
      onStart={() => { goal.current = null; }}
    />
  );
}
