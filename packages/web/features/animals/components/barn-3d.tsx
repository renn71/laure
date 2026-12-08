"use client";

import { useEffect, useMemo, useState } from "react";
import { Maximize2, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";

import { buildIsoScene, ISO_COLOR, ISO_STATUS, pointsAttr, shade, type IsoPenInput } from "../lib/iso";

export function Barn3D({
  rows,
  cols,
  pens,
  onPenClick,
}: {
  rows: number;
  cols: number;
  pens: IsoPenInput[];
  onPenClick: (penId: string) => void;
}) {
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const scene = useMemo(() => buildIsoScene(rows, cols, pens, rot), [rows, cols, pens, rot]);
  const { viewBox: vb, slab } = scene;
  const selected = scene.boxes.find((b) => b.id === selectedId) ?? null;

  // Esc cierra el panel de la jaula seleccionada.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelectedId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const zoomBy = (d: number) => setZoom((z) => Math.min(2, Math.max(0.6, +(z + d).toFixed(1))));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" variant="outline" size="sm" onClick={() => setRot((r) => (r + 3) % 4)} title="Girar a la izquierda">
          <RotateCcw className="size-4" /> Girar
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setRot((r) => (r + 1) % 4)} title="Girar a la derecha">
          <RotateCw className="size-4" />
        </Button>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button type="button" variant="outline" size="sm" disabled={zoom <= 0.6} onClick={() => zoomBy(-0.2)} title="Alejar">
          <ZoomOut className="size-4" />
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={zoom >= 2} onClick={() => zoomBy(0.2)} title="Acercar">
          <ZoomIn className="size-4" />
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => { setZoom(1); setRot(0); }} title="Restablecer vista">
          <Maximize2 className="size-4" />
        </Button>
        <span className="ml-auto text-xs text-muted-foreground">Toca una jaula para ver su información · doble clic abre la ficha</span>
      </div>

      <div className="relative min-h-[420px] flex-1 md:h-[calc(100svh-21rem)] md:flex-none">
      <div className="h-full overflow-auto rounded-lg border bg-muted/40" onClick={() => setSelectedId(null)}>
        <svg
          viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
          style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}
          className="mx-auto block"
          role="img"
          aria-label="Vista 3D del galpón"
        >
          <polygon points={pointsAttr(slab.left)} fill="#94a3b8" />
          <polygon points={pointsAttr(slab.right)} fill="#64748b" />
          <polygon points={pointsAttr(slab.top)} fill="#cbd5e1" stroke="#94a3b8" strokeWidth={1} />

          {scene.boxes.map((b) => {
            const base = ISO_COLOR[b.kind];
            const isSel = selectedId === b.id;
            const lift = isSel ? -4 : hover === b.id ? -2 : 0;
            return (
              <g
                key={b.id}
                className="cursor-pointer"
                transform={`translate(0,${lift})`}
                onClick={(e) => { e.stopPropagation(); setSelectedId(b.id); }}
                onDoubleClick={() => b.action && onPenClick(b.id)}
                onMouseEnter={() => setHover(b.id)}
                onMouseLeave={() => setHover(null)}
              >
                <title>{`${b.code} · ${ISO_STATUS[b.kind]}`}</title>
                <polygon points={pointsAttr(b.left)} fill={shade(base, 0.8)} />
                <polygon points={pointsAttr(b.right)} fill={shade(base, 0.62)} />
                <polygon
                  points={pointsAttr(b.top)}
                  fill={shade(base, isSel ? 1.08 : 1)}
                  stroke={isSel ? "#0f172a" : "rgba(15,23,42,0.25)"}
                  strokeWidth={isSel ? 2 : 0.8}
                  strokeLinejoin="round"
                />
                <text x={b.center.x} y={b.center.y + (b.sub ? -1 : 4)} textAnchor="middle" fontSize={11} fontWeight={700} fill="#0f172a" pointerEvents="none">
                  {b.label}
                </text>
                {b.sub && (
                  <text x={b.center.x} y={b.center.y + 10} textAnchor="middle" fontSize={9} fontWeight={600} fill="#1e293b" pointerEvents="none">
                    {b.sub}
                  </text>
                )}
              </g>
            );
          })}
          {rot === 0 && (
            <text x={(slab.left[0].x + slab.left[1].x) / 2 - 16} y={(slab.left[0].y + slab.left[1].y) / 2 + 30} textAnchor="middle" fontSize={10} fill="#64748b" letterSpacing={1.5}>
              ▲ ENTRADA
            </text>
          )}
        </svg>
      </div>

      {selected && (
        <div className="absolute bottom-3 left-3 right-3 flex items-center gap-3 rounded-lg border bg-card/95 p-2.5 shadow-sm backdrop-blur sm:right-auto sm:min-w-72">
          <span className="size-3.5 shrink-0 rounded" style={{ backgroundColor: ISO_COLOR[selected.kind] }} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold leading-tight">
              Jaula {selected.code} <span className="font-normal text-muted-foreground">· F{selected.row}, C{selected.col}</span>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {ISO_STATUS[selected.kind]}
              {selected.label !== selected.code ? ` · ${selected.label}` : ""}
              {selected.sub && selected.sub !== selected.code ? ` · ${selected.sub}` : ""}
            </p>
          </div>
          {selected.action && (
            <Button size="sm" onClick={() => onPenClick(selected.id)}>{selected.action}</Button>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
