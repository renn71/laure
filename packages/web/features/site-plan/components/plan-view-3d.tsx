"use client";

import dynamic from "next/dynamic";
import { Component, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDownToLine, Box, Home, Minus, Plus, RotateCw, X, type LucideIcon } from "lucide-react";
import { isPenAttention } from "@greeet/shared/animals/pen-occupancy";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ISO_COLOR } from "@/features/animals/lib/iso";
import { toneFill } from "../lib/colors";
import type { ExpandedBarn, SitePen } from "../lib/pen-layout";
import { KIND_META, type SitePlan, type SitePlanItem } from "../types";
import type { CameraPreset } from "./plan-scene";

// Three.js solo se descarga al abrir un plano 3D.
const PlanScene = dynamic(() => import("./plan-scene"), {
  ssr: false,
  loading: () => <Skeleton className="absolute inset-0" />,
});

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

const NONE: ExpandedBarn[] = [];
const NO_IDS: ReadonlySet<string> = new Set();

export function PlanView3D({
  plan,
  interiors = NONE,
  openIds = NO_IDS,
  selectedId,
  highlightIds,
  onSelect,
  focusOnSelect = false,
  onBackground,
  onFocusReset,
  renderActions,
  selectedPenId = null,
  focusPenId = null,
  onPenSelect,
  highlightKind = null,
  penCard,
  extraControls,
  frameId = null,
  homeLabel = "Ver toda la granja",
  children,
  className,
}: {
  plan: SitePlan;
  /** Jaulas de cada galpón, con quién las ocupa. */
  interiors?: ExpandedBarn[];
  /** Galpones con el techo levantado (id del elemento del plano). */
  openIds?: ReadonlySet<string>;
  selectedId: string | null;
  highlightIds: ReadonlySet<string>;
  onSelect: (id: string | null) => void;
  /** Al elegir un elemento la cámara vuela hasta él (explorador). En el editor solo lo resalta. */
  focusOnSelect?: boolean;
  /** Clic en el fondo; por defecto quita la selección. */
  onBackground?: () => void;
  onFocusReset?: () => void;
  renderActions?: (item: SitePlanItem) => ReactNode;
  selectedPenId?: string | null;
  /** Jaula a la que vuela la cámara (desde la lista de pendientes o la búsqueda). */
  focusPenId?: string | null;
  onPenSelect?: (id: string | null) => void;
  /** Estado de jaula a resaltar (las demás se oscurecen). */
  highlightKind?: string | null;
  /** Tarjeta de la jaula elegida (se muestra en lugar de la del elemento). */
  penCard?: ReactNode;
  extraControls?: ReactNode;
  /** Elemento que la cámara enmarca cuando no hay nada elegido. */
  frameId?: string | null;
  homeLabel?: string;
  /** Paneles flotantes propios de cada pantalla. */
  children?: ReactNode;
  className?: string;
}) {
  const [preset, setPreset] = useState<CameraPreset>("iso");
  const [spin, setSpin] = useState(0);
  const [reframe, setReframe] = useState(0);
  const [zoomCmd, setZoomCmd] = useState({ n: 0, factor: 1 });
  const [hover, setHover] = useState<{ itemId: string; penId: string | null } | null>(null);
  const labels = useRef<HTMLDivElement>(null);
  const selected = plan.items.find((i) => i.id === selectedId) ?? null;

  const view = useMemo(
    () => ({
      openIds,
      selectedItemId: selectedId,
      hoverItemId: hover && !hover.penId ? hover.itemId : null,
      selectedPenId,
      hoverPenId: hover?.penId ?? null,
      highlightIds,
      highlightKind,
    }),
    [openIds, selectedId, hover, selectedPenId, highlightIds, highlightKind],
  );

  const reset = () => {
    setPreset("iso");
    setSpin(0);
    setReframe((n) => n + 1);
    onSelect(null);
    onFocusReset?.();
  };
  const zoom = (factor: number) => setZoomCmd((z) => ({ n: z.n + 1, factor }));

  return (
    <div className={cn("relative min-h-[360px] overflow-hidden rounded-2xl border bg-[#d9f1fb] dark:bg-[#263d5c]", className)}>
      <WebGLBoundary>
        <PlanScene
          plan={plan}
          interiors={interiors}
          view={view}
          onHover={setHover}
          onPick={(p) => {
            if (!p) return onBackground ? onBackground() : selectedPenId ? onPenSelect?.(null) : onSelect(null);
            if (p.penId && onPenSelect) {
              if (p.itemId !== selectedId) onSelect(p.itemId);
              return onPenSelect(p.penId === selectedPenId ? null : p.penId);
            }
            onSelect(p.itemId);
          }}
          focusId={focusOnSelect && selectedId ? selectedId : frameId}
          focusPenId={focusPenId}
          preset={preset}
          spin={spin}
          reframe={reframe}
          zoomCmd={zoomCmd}
          labels={labels}
        />
      </WebGLBoundary>

      {/* Etiquetas que siguen a cada galpón y jaula */}
      <div ref={labels} className="pointer-events-none absolute inset-0 isolate z-10 overflow-hidden">
        {plan.items.map((item) => {
          const open = openIds.has(item.id);
          const inner = interiors.find((e) => e.itemId === item.id);
          const active = item.id === selectedId || hover?.itemId === item.id || highlightIds.has(item.id);
          if (item.kind === "BARN" ? open && (selectedId === item.id || frameId === item.id) : !active && !["ENVIRONMENT", "WAREHOUSE", "OFFICE"].includes(item.kind)) return null;
          // El nombre del ambiente solo aporta si agrupa varios galpones o se lo está señalando.
          if (item.kind === "ENVIRONMENT" && !active && (selected || plan.items.filter((b) => b.kind === "BARN" && b.x >= item.x && b.y >= item.y && b.x + b.w <= item.x + item.w && b.y + b.h <= item.y + item.h).length === 1)) return null;
          if (!item.label && item.kind !== "BARN") return null;
          return (
            <div key={item.id} data-item={item.id} className="invisible absolute left-0 top-0 will-change-transform">
              {item.kind === "BARN" ? (
                <BarnTag item={item} inner={inner} active={active} onClick={() => onSelect(item.id)} />
              ) : (
                <span
                  className={cn(
                    "whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm",
                    item.kind === "ENVIRONMENT" ? "bg-[#5a4630]/85 text-white" : "bg-card/90 text-foreground",
                  )}
                >
                  {item.label}
                </span>
              )}
            </div>
          );
        })}
        {interiors
          // Con un galpón elegido, solo se rotulan sus jaulas.
          .filter((e) => openIds.has(e.itemId) && (selected?.kind !== "BARN" || selected.id === e.itemId))
          .flatMap((e) => e.pens)
          .map((pen) => {
            const on = pen.id === selectedPenId || pen.id === hover?.penId;
            const dim = highlightKind ? pen.kind !== highlightKind : false;
            if (dim && !on) return null;
            return (
              <div key={pen.id} data-pen={pen.id} data-pin={on ? "1" : undefined} className="invisible absolute left-0 top-0 will-change-transform">
                <PenTag pen={pen} active={on} />
              </div>
            );
          })}
      </div>

      {/* Controles de cámara */}
      <div className="absolute right-3 top-3 z-20 flex flex-col gap-1.5" role="group" aria-label="Cámara">
        <Control icon={Home} label={homeLabel} onClick={reset} />
        <Control icon={Plus} label="Acercar" onClick={() => zoom(1 / 1.4)} />
        <Control icon={Minus} label="Alejar" onClick={() => zoom(1.4)} />
        <Control icon={RotateCw} label="Girar" onClick={() => setSpin((s) => s + 1)} />
        <Control
          icon={preset === "top" ? Box : ArrowDownToLine}
          label={preset === "top" ? "Ver en perspectiva" : "Ver desde arriba"}
          active={preset === "top"}
          onClick={() => { setPreset(preset === "top" ? "iso" : "top"); setSpin(0); }}
        />
        {extraControls}
      </div>

      {children}

      {penCard ?? null}
      {!penCard && selected && (
        <SelectedCard item={selected} onClose={() => onSelect(null)}>
          {renderActions?.(selected)}
        </SelectedCard>
      )}
    </div>
  );
}

export function Control({ icon: Icon, label, active, onClick }: { icon: LucideIcon; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex size-10 cursor-pointer items-center justify-center rounded-xl bg-card/95 text-foreground shadow-md ring-1 ring-black/5 transition hover:bg-card active:scale-95 dark:ring-white/10",
        active && "bg-primary text-primary-foreground hover:bg-primary",
      )}
    >
      <Icon className="size-4.5" />
    </button>
  );
}

/** Cartel de un galpón: nombre, ocupación por estado y pendientes. Tocarlo lo abre. */
function BarnTag({ item, inner, active, onClick }: { item: SitePlanItem; inner?: ExpandedBarn; active: boolean; onClick: () => void }) {
  const pens = inner?.pens ?? [];
  const busy = pens.filter((p) => p.kind !== "empty" && p.kind !== "maintenance");
  const todo = pens.filter(isPenAttention).length;
  const kinds = new Map<SitePen["kind"], number>();
  for (const p of busy) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "pointer-events-auto relative block cursor-pointer rounded-xl bg-card px-2.5 py-1.5 text-left shadow-lg ring-1 ring-black/5 transition-transform dark:ring-white/10",
        active && "scale-110 ring-2 ring-primary-strong",
      )}
    >
      <span className="flex items-baseline gap-2 whitespace-nowrap text-xs font-bold">
        {item.label || KIND_META.BARN.label}
        {pens.length > 0 && <span className="text-[11px] font-medium tabular-nums text-muted-foreground">{busy.length}/{pens.length}</span>}
      </span>
      {pens.length > 0 && (
        <span className="mt-1 flex h-1.5 min-w-16 overflow-hidden rounded-full bg-muted">
          {[...kinds].map(([k, n]) => (
            <span key={k} style={{ width: `${(n / pens.length) * 100}%`, background: ISO_COLOR[k] }} />
          ))}
        </span>
      )}
      {todo > 0 && (
        <span title={`${todo} por atender`} className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e8452c] px-1 text-[11px] font-bold text-white shadow">
          {todo}
        </span>
      )}
    </button>
  );
}

function PenTag({ pen, active }: { pen: SitePen; active: boolean }) {
  const todo = isPenAttention(pen);
  const idle = pen.kind === "empty" || pen.kind === "maintenance";
  if (idle && !active) return null;
  return (
    <span
      className={cn(
        "flex flex-col items-center whitespace-nowrap rounded-lg bg-card/95 px-1.5 py-0.5 leading-tight shadow-md transition-transform",
        active && "scale-115 ring-2 ring-foreground",
      )}
    >
      <span className="flex items-center gap-1 text-[11px] font-bold">
        <span className="size-2 rounded-full" style={{ background: ISO_COLOR[pen.kind] }} />
        {pen.label}
      </span>
      {(pen.sub || idle) && (
        <span className={cn("text-[10px] font-medium text-muted-foreground", todo && "font-bold text-[#c2371f] dark:text-[#ff8a72]")}>
          {todo ? (pen.kind === "motherWeanReady" ? "Destetar" : "Parto hoy") : idle ? (pen.kind === "empty" ? "Vacía" : "En mantenimiento") : pen.sub}
        </span>
      )}
    </span>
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
    <div className="absolute inset-x-3 bottom-3 z-20 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-card p-3 shadow-xl ring-1 ring-black/5 animate-in fade-in slide-in-from-bottom-3 duration-300 motion-reduce:animate-none dark:ring-white/10">
      <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: swatch }} />
      <div className="min-w-0">
        <p className="truncate text-[15px] font-bold leading-tight">{title}</p>
        {subtitle && <div className="mt-0.5 text-xs text-muted-foreground">{subtitle}</div>}
      </div>
      {children}
      <Button type="button" variant="ghost" size="sm" aria-label="Cerrar" title="Cerrar" className="size-8 p-0" onClick={onClose}>
        <X className="size-4" />
      </Button>
    </div>
  );
}

export function SelectedCard({ item, onClose, children }: { item: SitePlanItem; onClose: () => void; children?: ReactNode }) {
  const meta = KIND_META[item.kind];
  return (
    <FloatingCard
      swatch={toneFill(meta.tone, "top", 60)}
      title={item.label || meta.label}
      subtitle={`${meta.label}${item.notes ? ` · ${item.notes}` : ""}`}
      onClose={onClose}
    >
      {children}
    </FloatingCard>
  );
}
