"use client";

import dynamic from "next/dynamic";
import { Component, useState, type ReactNode } from "react";
import { Maximize2, RotateCcw, RotateCw, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { toneFill } from "../lib/colors";
import type { ExpandedBarn } from "../lib/pen-layout";
import { KIND_META, type SitePlan, type SitePlanItem } from "../types";
import type { CameraPreset } from "./plan-scene";

// Three.js solo se descarga al abrir un plano 3D.
const PlanScene = dynamic(() => import("./plan-scene"), {
  ssr: false,
  loading: () => <Skeleton className="absolute inset-0" />,
});

const PRESETS: Array<{ id: CameraPreset; label: string; title: string }> = [
  { id: "iso", label: "3D", title: "Vista en perspectiva" },
  { id: "top", label: "Arriba", title: "Vista desde arriba" },
  { id: "front", label: "Frontal", title: "Vista frontal" },
  { id: "side", label: "Lateral", title: "Vista lateral" },
];

class WebGLBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          Tu navegador no pudo iniciar los gráficos 3D (WebGL). Activa la aceleración por hardware o prueba con otro navegador.
        </div>
      );
    }
    return this.props.children;
  }
}

export function PlanView3D({
  plan,
  selectedId,
  highlightIds,
  onSelect,
  focusOnSelect = false,
  onBackground,
  onFocusReset,
  renderActions,
  expanded,
  selectedPenId,
  onPenSelect,
  highlightKind,
  penCard,
  className,
}: {
  plan: SitePlan;
  selectedId: string | null;
  highlightIds: Set<string>;
  onSelect: (id: string | null) => void;
  /** Al elegir un elemento la cámara vuela hasta él (explorador). En el editor solo lo resalta. */
  focusOnSelect?: boolean;
  /** Clic en el fondo; por defecto quita la selección. */
  onBackground?: () => void;
  onFocusReset?: () => void;
  renderActions?: (item: SitePlanItem) => ReactNode;
  /** Galpón abierto: sus jaulas se dibujan en 3D sobre su piso. */
  expanded?: ExpandedBarn | null;
  selectedPenId?: string | null;
  onPenSelect?: (id: string | null) => void;
  /** Estado de jaula a resaltar (las demás se atenúan). */
  highlightKind?: string | null;
  /** Tarjeta de la jaula elegida (se muestra en lugar de la del elemento). */
  penCard?: ReactNode;
  className?: string;
}) {
  const [preset, setPreset] = useState<CameraPreset>("iso");
  const [spin, setSpin] = useState(0);
  const [reframe, setReframe] = useState(0);
  const [zoomCmd, setZoomCmd] = useState({ n: 0, factor: 1 });
  const selected = plan.items.find((i) => i.id === selectedId) ?? null;

  const reset = () => {
    setPreset("iso");
    setSpin(0);
    setReframe((n) => n + 1);
    onSelect(null);
    onFocusReset?.();
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex items-center gap-0.5 rounded-md border p-0.5" role="group" aria-label="Cámara">
          {PRESETS.map((p) => (
            <Button
              key={p.id}
              type="button"
              variant="ghost"
              size="sm"
              title={p.title}
              className={cn("h-7 px-2.5 text-xs", preset === p.id && "bg-accent text-foreground")}
              onClick={() => { setPreset(p.id); setSpin(0); setReframe((n) => n + 1); }}
            >
              {p.label}
            </Button>
          ))}
        </div>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button type="button" variant="outline" size="sm" onClick={() => setSpin((s) => s - 1)} title="Girar a la izquierda">
          <RotateCcw className="size-3.5" /> Girar
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setSpin((s) => s + 1)} title="Girar a la derecha">
          <RotateCw className="size-3.5" />
        </Button>
        <span className="mx-1 h-5 w-px bg-border" />
        <Button type="button" variant="outline" size="sm" onClick={() => setZoomCmd((z) => ({ n: z.n + 1, factor: 1.4 }))} title="Alejar"><ZoomOut className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setZoomCmd((z) => ({ n: z.n + 1, factor: 1 / 1.4 }))} title="Acercar"><ZoomIn className="size-3.5" /></Button>
        <Button type="button" variant="outline" size="sm" onClick={reset} title="Ver toda la granja"><Maximize2 className="size-3.5" /></Button>
        <span className="ml-auto hidden text-xs text-muted-foreground lg:inline">
          Arrastra para orbitar · clic derecho para mover · rueda para zoom
        </span>
      </div>

      <div className="relative min-h-[360px] flex-1 overflow-hidden rounded-md border bg-muted/30">
        <WebGLBoundary>
          <PlanScene
            plan={plan}
            selectedId={selectedId}
            highlightIds={highlightIds}
            onSelect={(id) => onSelect(id)}
            onBackground={onBackground ?? (() => { if (selectedPenId) onPenSelect?.(null); else onSelect(null); })}
            expanded={expanded}
            selectedPenId={selectedPenId}
            onPenSelect={onPenSelect}
            highlightKind={highlightKind}
            focusId={focusOnSelect ? selectedId : null}
            preset={preset}
            spin={spin}
            reframe={reframe}
            zoomCmd={zoomCmd}
          />
        </WebGLBoundary>

        {penCard ?? null}
        {!penCard && selected && (
          <SelectedCard item={selected} onClose={() => onSelect(null)}>
            {renderActions?.(selected)}
          </SelectedCard>
        )}
      </div>
    </div>
  );
}

/** Tarjeta flotante sobre el lienzo 3D (elemento o jaula elegida). */
export function FloatingCard({
  swatch,
  title,
  subtitle,
  onClose,
  children,
}: {
  swatch: string;
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-3 rounded-lg border bg-card/95 p-2.5 shadow-sm backdrop-blur">
      <span className="size-3.5 shrink-0 rounded" style={{ background: swatch, border: "1px solid var(--border)" }} />
      <div className="min-w-0">
        <p className="truncate text-[13px] font-semibold leading-tight">{title}</p>
        {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
      <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cerrar</Button>
    </div>
  );
}

export function SelectedCard({ item, onClose, children }: { item: SitePlanItem; onClose: () => void; children?: ReactNode }) {
  const meta = KIND_META[item.kind];
  return (
    <FloatingCard
      swatch={toneFill(meta.tone, "top", 30)}
      title={item.label || meta.label}
      subtitle={`${meta.label} · ${item.w}×${item.h} m${item.notes ? ` · ${item.notes}` : ""}`}
      onClose={onClose}
    >
      {children}
    </FloatingCard>
  );
}
