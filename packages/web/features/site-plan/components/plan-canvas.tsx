"use client";

import { useRef } from "react";

import { cn } from "@/lib/utils";
import { toneFill, toneStroke, toneText } from "../lib/colors";
import { barnGeometry } from "../lib/pen-layout";
import { snapToWall } from "../lib/wall-snap";
import { KIND_META, WALL_KINDS, type BarnLayout, type SitePlan, type SitePlanItem } from "../types";

export type BarnGridInfo = {
  rows: number;
  cols: number;
  layout: BarnLayout | null;
  /** Jaulas del galpón (para mostrar código y estado al acercarse). */
  pens?: Array<{ code: string; row: number; col: number; status: string }>;
};

type Handle = "nw" | "ne" | "sw" | "se";
type Drag =
  | { id: string; mode: "move"; sx: number; sy: number; orig: SitePlanItem }
  | { id: string; mode: Handle; sx: number; sy: number; orig: SitePlanItem };

const HANDLE_PX = 9;

export function PlanCanvas({
  plan,
  scale,
  snap,
  editable,
  selectedId,
  highlightIds,
  barnGrid,
  onSelect,
  onChangeItem,
  onZoomTo,
}: {
  plan: SitePlan;
  /** Píxeles por metro. */
  scale: number;
  /** Paso de ajuste a la cuadrícula (m). */
  snap: number;
  editable: boolean;
  selectedId: string | null;
  highlightIds: Set<string>;
  barnGrid: Map<string, BarnGridInfo>;
  onSelect: (id: string | null) => void;
  onChangeItem: (id: string, patch: Partial<SitePlanItem>) => void;
  /** Doble clic sobre un elemento: acercar el plano hasta él. */
  onZoomTo?: (item: SitePlanItem) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);

  const snapV = (v: number) => Math.round(v / snap) * snap;
  const toMeters = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };

  function startDrag(e: React.PointerEvent, item: SitePlanItem, mode: Drag["mode"]) {
    e.stopPropagation();
    onSelect(item.id);
    if (!editable) return;
    const m = toMeters(e);
    drag.current = { id: item.id, mode, sx: m.x, sy: m.y, orig: item } as Drag;
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  // Arrastrar el fondo desplaza el plano (el contenedor es el que tiene scroll).
  function startPan(e: React.PointerEvent) {
    const box = svgRef.current?.parentElement;
    if (!box) return onSelect(null);
    pan.current = { x: e.clientX, y: e.clientY, left: box.scrollLeft, top: box.scrollTop, moved: false };
    svgRef.current?.setPointerCapture(e.pointerId);
  }

  function onMove(e: React.PointerEvent) {
    const p = pan.current;
    if (p) {
      const box = svgRef.current?.parentElement;
      if (Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y) > 3) p.moved = true;
      if (box && p.moved) {
        box.scrollLeft = p.left - (e.clientX - p.x);
        box.scrollTop = p.top - (e.clientY - p.y);
      }
      return;
    }
    const d = drag.current;
    if (!d) return;
    const m = toMeters(e);
    const dx = m.x - d.sx;
    const dy = m.y - d.sy;
    const o = d.orig;
    if (d.mode === "move") {
      // Puertas y portones: se pegan solos a la pared más cercana y se orientan (Alt para moverlos libres).
      if (WALL_KINDS.includes(o.kind) && !e.altKey) {
        const snapped = snapToWall(plan, o, o.x + o.w / 2 + dx, o.y + o.h / 2 + dy);
        if (snapped) {
          onChangeItem(d.id, snapped);
          return;
        }
      }
      let x = Math.min(Math.max(0, snapV(o.x + dx)), Math.max(0, plan.width - o.w));
      let y = Math.min(Math.max(0, snapV(o.y + dy)), Math.max(0, plan.height - o.h));
      // Imán: se pega a los bordes de otros elementos cercanos (mantén Alt para desactivarlo).
      if (!e.altKey) {
        const others = plan.items.filter((i) => i.id !== d.id && i.kind !== "ENVIRONMENT" && i.kind !== "ROAD" && !WALL_KINDS.includes(i.kind));
        const TH = 0.9;
        const near = (cands: number[], v: number) => cands.reduce<number | null>((best, c) => (Math.abs(c - v) <= TH && (best === null || Math.abs(c - v) < Math.abs(best - v)) ? c : best), null);
        const nx = near(others.flatMap((i) => [i.x - o.w, i.x + i.w, i.x, i.x + i.w - o.w]), x);
        const ny = near(others.flatMap((i) => [i.y - o.h, i.y + i.h, i.y, i.y + i.h - o.h]), y);
        if (nx !== null) x = Math.min(Math.max(0, nx), Math.max(0, plan.width - o.w));
        if (ny !== null) y = Math.min(Math.max(0, ny), Math.max(0, plan.height - o.h));
      }
      onChangeItem(d.id, { x, y });
      return;
    }
    let x = o.x;
    let y = o.y;
    let w = o.w;
    let h = o.h;
    const min = Math.min(snap, 0.5);
    if (d.mode.includes("e")) w = Math.max(min, snapV(o.w + dx));
    if (d.mode.includes("s")) h = Math.max(min, snapV(o.h + dy));
    if (d.mode.includes("w")) {
      const nx = Math.min(snapV(o.x + dx), o.x + o.w - min);
      x = Math.max(0, nx);
      w = o.x + o.w - x;
    }
    if (d.mode.includes("n")) {
      const ny = Math.min(snapV(o.y + dy), o.y + o.h - min);
      y = Math.max(0, ny);
      h = o.y + o.h - y;
    }
    w = Math.min(w, plan.width - x);
    h = Math.min(h, plan.height - y);
    onChangeItem(d.id, { x, y, w, h });
  }

  const endDrag = (e: React.PointerEvent) => {
    if (pan.current) {
      if (!pan.current.moved) onSelect(null);
      svgRef.current?.releasePointerCapture(e.pointerId);
      pan.current = null;
      return;
    }
    if (drag.current) svgRef.current?.releasePointerCapture(e.pointerId);
    drag.current = null;
  };

  const items = [...plan.items].sort((a, b) => KIND_META[a.kind].layer - KIND_META[b.kind].layer);
  const hs = HANDLE_PX / scale; // tamaño del tirador en metros

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${plan.width} ${plan.height}`}
      width={plan.width * scale}
      height={plan.height * scale}
      className="block cursor-grab select-none bg-background tracking-normal active:cursor-grabbing"
      style={{ touchAction: "none" }}
      onPointerMove={(e) => onMove(e)}
      onPointerUp={(e) => endDrag(e)}
      onPointerCancel={(e) => endDrag(e)}
      onPointerDown={(e) => startPan(e)}
      role="img"
      aria-label="Plano de la granja"
    >
      <defs>
        <pattern id="plan-grid-minor" width={5} height={5} patternUnits="userSpaceOnUse">
          <path d="M 5 0 L 0 0 0 5" fill="none" stroke="var(--border)" strokeWidth={0.06} />
        </pattern>
        <pattern id="plan-grid-major" width={25} height={25} patternUnits="userSpaceOnUse">
          <path d="M 25 0 L 0 0 0 25" fill="none" stroke="var(--border)" strokeWidth={0.14} />
        </pattern>
      </defs>
      <rect width={plan.width} height={plan.height} fill="url(#plan-grid-minor)" />
      <rect width={plan.width} height={plan.height} fill="url(#plan-grid-major)" />

      {items.map((item) => (
        <g
          key={item.id}
          onPointerDown={(e) => startDrag(e, item, "move")}
          onDoubleClick={() => onZoomTo?.(item)}
          className={editable ? "cursor-move" : "cursor-pointer"}
        >
          <ItemShape
            item={item}
            selected={item.id === selectedId}
            highlighted={highlightIds.has(item.id)}
            grid={item.kind === "BARN" && item.refId ? barnGrid.get(item.refId) : undefined}
          />
        </g>
      ))}

      {/* Tiradores de la selección (encima de todo) */}
      {editable &&
        items
          .filter((i) => i.id === selectedId)
          // eslint-disable-next-line react-hooks/refs -- startDrag solo toca refs dentro de manejadores de eventos
          .map((item) => {
            const corners: Array<[Handle, number, number, string]> = [
              ["nw", item.x, item.y, "cursor-nwse-resize"],
              ["ne", item.x + item.w, item.y, "cursor-nesw-resize"],
              ["sw", item.x, item.y + item.h, "cursor-nesw-resize"],
              ["se", item.x + item.w, item.y + item.h, "cursor-nwse-resize"],
            ];
            return corners.map(([mode, cx, cy, cur]) => (
              <rect
                key={`${item.id}-${mode}`}
                x={cx - hs / 2}
                y={cy - hs / 2}
                width={hs}
                height={hs}
                rx={hs * 0.2}
                fill="var(--background)"
                stroke="var(--primary-strong)"
                strokeWidth={0.22}
                className={cur}
                onPointerDown={(e) => startDrag(e, item, mode)}
              />
            ));
          })}
    </svg>
  );
}

/** Dibujo de un elemento del plano (compartido por el editor y el explorador del monitor). */
export function ItemShape({
  item,
  selected = false,
  highlighted = false,
  dimmed = false,
  grid,
}: {
  item: SitePlanItem;
  selected?: boolean;
  highlighted?: boolean;
  dimmed?: boolean;
  grid?: BarnGridInfo;
}) {
  const meta = KIND_META[item.kind];
  const hi = highlighted;
  const isZone = item.kind === "ENVIRONMENT";
  const fs = isZone ? 1.5 : 1.2;
  return (
    <g opacity={dimmed ? 0.3 : 1} style={{ transition: "opacity 250ms" }}>
      <rect
        x={item.x}
        y={item.y}
        width={item.w}
        height={item.h}
        rx={isZone ? 0.8 : 0.3}
        fill={toneFill(meta.tone, "top", isZone ? 6 : item.kind === "ROAD" ? 20 : 16)}
        fillOpacity={isZone ? 0.55 : 1}
        stroke={selected ? "var(--primary-strong)" : toneStroke(meta.tone)}
        strokeWidth={selected ? 0.35 : 0.2}
        strokeDasharray={isZone ? "1 0.7" : undefined}
        className={cn(hi && "animate-pulse")}
      />
      {hi && (
        <rect x={item.x - 0.5} y={item.y - 0.5} width={item.w + 1} height={item.h + 1} rx={0.6} fill="none" stroke="var(--primary-strong)" strokeWidth={0.3} strokeDasharray="0.8 0.6" pointerEvents="none" />
      )}

      {/* Cuadrícula de jaulas del galpón */}
      {grid && <BarnGrid item={item} grid={grid} />}

      {item.kind === "ROAD" && (
        <line
          x1={item.w >= item.h ? item.x + 0.5 : item.x + item.w / 2}
          y1={item.w >= item.h ? item.y + item.h / 2 : item.y + 0.5}
          x2={item.w >= item.h ? item.x + item.w - 0.5 : item.x + item.w / 2}
          y2={item.w >= item.h ? item.y + item.h / 2 : item.y + item.h - 0.5}
          stroke="var(--muted-foreground)"
          strokeOpacity={0.5}
          strokeWidth={0.18}
          strokeDasharray="1.2 0.9"
          pointerEvents="none"
        />
      )}

      {(item.kind === "DOOR" || item.kind === "GATE") && <DoorSymbol item={item} color={toneText(meta.tone)} />}

      {item.kind === "FENCE" && (
        <rect x={item.x} y={item.y} width={item.w} height={item.h} fill="none" stroke={toneText(meta.tone)} strokeOpacity={0.5} strokeWidth={0.12} strokeDasharray="0.5 0.5" pointerEvents="none" />
      )}

      {(item.kind === "ENTRANCE" || item.kind === "EXIT") && <FlowArrow item={item} color={toneText(meta.tone)} />}

      {item.label && !["ENTRANCE", "EXIT", "DOOR", "GATE", "FENCE"].includes(item.kind) && (
        <text
          x={item.kind === "ROAD" ? item.x + item.w / 2 : item.x}
          y={item.kind === "ROAD" ? item.y + item.h / 2 : item.y - 0.5}
          textAnchor={item.kind === "ROAD" ? "middle" : "start"}
          dominantBaseline={item.kind === "ROAD" ? "central" : "auto"}
          fontSize={fs}
          fontWeight={600}
          fill={toneText(meta.tone)}
          pointerEvents="none"
        >
          {item.label}
        </text>
      )}
      {item.label && (item.kind === "ENTRANCE" || item.kind === "EXIT" || item.kind === "DOOR" || item.kind === "GATE" || item.kind === "FENCE") && (
        <text
          x={item.x + item.w / 2}
          y={item.y + item.h + 1.2}
          textAnchor="middle"
          fontSize={0.95}
          fontWeight={600}
          fill={toneText(meta.tone)}
          pointerEvents="none"
        >
          {item.label}
        </text>
      )}
    </g>
  );
}

/** Flecha de una entrada (apunta hacia adentro) o salida (hacia afuera), según la pared donde está. */
function FlowArrow({ item, color }: { item: SitePlanItem; color: string }) {
  const horizontal = item.w >= item.h;
  const out = item.facing ?? (horizontal ? "S" : "E");
  const v = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[out];
  const dir = item.kind === "EXIT" ? v : [-v[0], -v[1]];
  const s = Math.max(0.5, Math.min(item.w, item.h) * 0.4);
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  const [dx, dy] = dir;
  const [px, py] = [-dy, dx];
  const pts = [
    [cx + dx * s, cy + dy * s],
    [cx - dx * s + px * s * 0.9, cy - dy * s + py * s * 0.9],
    [cx - dx * s - px * s * 0.9, cy - dy * s - py * s * 0.9],
  ];
  return <polygon points={pts.map((p) => p.join(",")).join(" ")} fill={color} fillOpacity={0.85} pointerEvents="none" />;
}

/** Símbolo de puerta/portón: hoja + arco de giro, según hacia dónde abre y de qué lado está la bisagra. */
function DoorSymbol({ item, color }: { item: SitePlanItem; color: string }) {
  const horizontal = item.w >= item.h;
  const L = horizontal ? item.w : item.h;
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  const dir = item.flip ? -1 : 1; // sentido de la hoja cerrada respecto a la bisagra
  const sgn = (horizontal ? item.facing === "S" : item.facing !== "W") ? 1 : -1; // sentido del giro
  const H = horizontal ? { x: item.flip ? item.x + L : item.x, y: cy } : { x: cx, y: item.flip ? item.y + L : item.y };
  const C = horizontal ? { x: H.x + dir * L, y: H.y } : { x: H.x, y: H.y + dir * L };
  const E = horizontal ? { x: H.x, y: H.y + sgn * L } : { x: H.x + sgn * L, y: H.y };
  const cross = (C.x - H.x) * (E.y - H.y) - (C.y - H.y) * (E.x - H.x);
  return (
    <g pointerEvents="none" stroke={color} fill="none" strokeWidth={0.16}>
      <line x1={H.x} y1={H.y} x2={E.x} y2={E.y} />
      <path d={`M ${C.x} ${C.y} A ${L} ${L} 0 0 ${cross > 0 ? 1 : 0} ${E.x} ${E.y}`} strokeDasharray="0.5 0.4" strokeOpacity={0.7} />
    </g>
  );
}

/** Interior del galpón: antesala, pasillos y jaulas (misma geometría que la vista 3D). */
function BarnGrid({ item, grid }: { item: SitePlanItem; grid: BarnGridInfo }) {
  const geo = barnGeometry(item, grid.rows, grid.cols, grid.layout);
  const penAt = new Map((grid.pens ?? []).map((p) => [`${p.row}:${p.col}`, p]));
  return (
    <g pointerEvents="none">
      {geo.vestibule && (
        <g>
          <rect x={geo.vestibule.x} y={geo.vestibule.y} width={geo.vestibule.w} height={geo.vestibule.h} fill="var(--success-soft)" fillOpacity={0.55} stroke="var(--success-soft-foreground)" strokeOpacity={0.3} strokeWidth={0.07} strokeDasharray="0.4 0.3" />
          {geo.bench && <rect x={geo.bench.x} y={geo.bench.y} width={geo.bench.w} height={geo.bench.h} rx={0.1} fill="var(--muted-foreground)" fillOpacity={0.45} />}
        </g>
      )}
      {geo.aisles.map((r, i) => (
        <rect key={`a${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill="var(--muted)" fillOpacity={0.7} />
      ))}
      {geo.cells.map((c) => {
        const pen = penAt.get(`${c.row}:${c.col}`);
        const tone = pen?.status === "occupied" ? "var(--success-soft)" : pen?.status === "maintenance" ? "var(--warning-soft)" : "var(--background)";
        return (
          <g key={`${c.row}-${c.col}`}>
            <rect x={c.x} y={c.y} width={Math.max(0.1, c.w)} height={Math.max(0.1, c.h)} rx={0.15} fill={tone} fillOpacity={!pen || pen.status === "empty" ? 0.7 : 1} stroke="var(--info-soft-foreground)" strokeOpacity={0.4} strokeWidth={0.08} />
            {pen && c.w > 1.6 && c.h > 1.1 && (
              <text x={c.x + c.w / 2} y={c.y + c.h / 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(0.6, c.w * 0.17)} fontWeight={600} fill="var(--foreground)" fillOpacity={0.75}>
                {pen.code}
              </text>
            )}
          </g>
        );
      })}
      {geo.doors.map((d, i) => (
        <rect key={`d${i}`} x={d.x} y={d.y} width={d.w} height={d.h} rx={0.15} fill={d.kind === "ENTRANCE" ? "var(--success-soft-foreground)" : "var(--danger-soft-foreground)"} />
      ))}
    </g>
  );
}
