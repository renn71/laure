"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Home, MousePointerClick, Search, Settings2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { listAnimals } from "@/features/animals/lib/api";
import { ISO_COLOR, ISO_STATUS, type IsoKind } from "@/features/animals/lib/iso";
import { penSpec } from "@/features/animals/lib/pen-occupancy";
import type { AnimalRow } from "@/features/animals/types";
import { listBatches } from "@/features/batches/lib/api";
import type { BatchRow } from "@/features/batches/types";
import { listBarns, listEnvironments, listPens } from "@/features/infrastructure/lib/api";
import type { EnvironmentType } from "@/features/infrastructure/types";
import { listWarehouses } from "@/features/warehouses/lib/api";

import { getSitePlan } from "../lib/api";
import type { ExpandedBarn, SitePen } from "../lib/pen-layout";
import { DEFAULT_PLAN, KIND_META, type SitePlan, type SitePlanItem } from "../types";
import { FloatingCard, PlanView3D } from "./plan-view-3d";

export type OpenBarnTarget = { barnId: string; environmentId: string; environmentType: EnvironmentType };

const center = (i: SitePlanItem) => ({ x: i.x + i.w / 2, y: i.y + i.h / 2 });
const contains = (outer: SitePlanItem, inner: SitePlanItem) => {
  const c = center(inner);
  return c.x >= outer.x && c.x <= outer.x + outer.w && c.y >= outer.y && c.y <= outer.y + outer.h;
};

/**
 * Plano 3D de la granja (solo lectura). Clic en un ambiente o galpón acerca la cámara; al abrir un galpón
 * sus jaulas aparecen en 3D (madres, lotes, estado) y se pueden abrir. Rueda = zoom, arrastrar = mover, Esc = atrás.
 */
export function SiteMapExplorer({
  farmId,
  canEdit,
  onOpenBarn,
  onOpenMother,
  onOpenBatch,
}: {
  farmId: string;
  canEdit: boolean;
  /** Abre el galpón en la vista clásica por ambiente (permite crear lotes en jaulas vacías). */
  onOpenBarn: (t: OpenBarnTarget) => void;
  onOpenMother: (m: AnimalRow) => void;
  onOpenBatch: (b: BatchRow) => void;
}) {
  const planQ = useQuery({ queryKey: ["site-plan", farmId], queryFn: () => getSitePlan(farmId) });
  const envsQ = useQuery({ queryKey: ["environments", farmId], queryFn: () => listEnvironments(farmId) });
  const barnsQ = useQuery({ queryKey: ["site-plan-barns", farmId], queryFn: () => listBarns(farmId) });
  const whQ = useQuery({ queryKey: ["warehouses", farmId, "active"], queryFn: () => listWarehouses(farmId, true) });

  const plan: SitePlan = planQ.data ?? DEFAULT_PLAN;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPenId, setSelectedPenId] = useState<string | null>(null);
  const [stateKind, setStateKind] = useState<IsoKind | null>(null);
  const [search, setSearch] = useState("");

  const select = (id: string | null) => { setSelectedId(id); setSelectedPenId(null); };

  const barnById = useMemo(() => new Map((barnsQ.data ?? []).map((b) => [b.id, b])), [barnsQ.data]);
  const nameOf = (i: SitePlanItem) => {
    if (i.kind === "BARN" && i.refId) { const b = barnById.get(i.refId); return b?.name ?? b?.code ?? i.label; }
    if (i.kind === "ENVIRONMENT" && i.refId) { const e = envsQ.data?.find((x) => x.id === i.refId); return e?.name ?? e?.code ?? i.label; }
    if (i.kind === "WAREHOUSE" && i.refId) return whQ.data?.find((w) => w.id === i.refId)?.name ?? i.label;
    return i.label;
  };
  // El plano muestra siempre el nombre vigente del registro vinculado.
  const namedPlan = useMemo<SitePlan>(
    () => ({ ...plan, items: plan.items.map((i) => ({ ...i, label: nameOf(i) })) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, barnById, envsQ.data, whQ.data],
  );

  const selected = namedPlan.items.find((i) => i.id === selectedId) ?? null;
  const selectedBarn = selected?.kind === "BARN" && selected.refId ? barnById.get(selected.refId) ?? null : null;

  /** Ambiente que contiene al elemento (por vínculo o, si no, por posición). */
  const envOf = (i: SitePlanItem | null) => {
    if (!i || i.kind === "ENVIRONMENT") return null;
    const linkedEnvId = i.kind === "BARN" && i.refId ? barnById.get(i.refId)?.environmentId : undefined;
    const envs = namedPlan.items.filter((e) => e.kind === "ENVIRONMENT");
    return (
      envs.find((e) => linkedEnvId && e.refId === linkedEnvId) ??
      envs.filter((e) => contains(e, i)).sort((a, b) => a.w * a.h - b.w * b.h)[0] ??
      null
    );
  };

  // ── Jaulas del galpón abierto ───────────────────────────────────────────────
  const needPens = !!selectedBarn || search.trim().length >= 2;
  const pensQ = useQuery({ queryKey: ["site-plan-pens", farmId], queryFn: () => listPens(farmId), enabled: needPens, staleTime: 30_000 });
  const mothersQ = useQuery({ queryKey: ["animals", farmId, "MOTHER"], queryFn: () => listAnimals(farmId, { type: "MOTHER" }), enabled: !!selectedBarn, staleTime: 30_000 });
  const batchesQ = useQuery({ queryKey: ["batches", farmId, "ACTIVE"], queryFn: () => listBatches(farmId, { status: "ACTIVE" }), enabled: !!selectedBarn, staleTime: 30_000 });

  const motherByPen = useMemo(() => new Map((mothersQ.data ?? []).filter((m) => m.penId).map((m) => [m.penId as string, m])), [mothersQ.data]);
  const batchByPen = useMemo(() => new Map((batchesQ.data ?? []).filter((b) => b.penId).map((b) => [b.penId as string, b])), [batchesQ.data]);

  const expanded = useMemo<ExpandedBarn | null>(() => {
    if (!selected || !selectedBarn || !pensQ.data) return null;
    const pens: SitePen[] = pensQ.data
      .filter((p) => p.barnId === selectedBarn.id)
      .map((p) => ({
        id: p.id,
        code: p.code,
        row: p.row,
        col: p.col,
        status: p.status,
        ...penSpec(p, motherByPen.get(p.id), batchByPen.get(p.id)),
      }));
    return { itemId: selected.id, rows: selectedBarn.rows, cols: selectedBarn.cols, layout: selectedBarn.layout ?? null, pens };
  }, [selected, selectedBarn, pensQ.data, motherByPen, batchByPen]);

  const selectedPen = expanded?.pens.find((p) => p.id === selectedPenId) ?? null;
  // Tocar una jaula resalta solo esa jaula; los chips de la leyenda filtran (resaltan todas las de un estado).
  const activeKind: IsoKind | null = stateKind;

  // Esc = un nivel atrás (jaula → galpón → ambiente → granja)
  const back = () => {
    if (selectedPenId) return setSelectedPenId(null);
    select(envOf(selected)?.id ?? null);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as HTMLElement).closest("input, textarea, [role=dialog]")) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ── Búsqueda ────────────────────────────────────────────────────────────────
  const { hits, note } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ids: string[] = [];
    let n: string | null = null;
    if (!q) return { hits: ids, note: n };
    for (const i of namedPlan.items) if (i.label.toLowerCase().includes(q)) ids.push(i.id);
    const pens = (pensQ.data ?? []).filter((p) => p.code.toLowerCase().includes(q));
    for (const p of pens.slice(0, 20)) {
      const it = namedPlan.items.find((i) => i.kind === "BARN" && i.refId === p.barnId);
      if (it && !ids.includes(it.id)) ids.push(it.id);
      if (pens.length === 1) n = it ? `Jaula ${p.code}: fila ${p.row}, columna ${p.col} · ${it.label}` : `Jaula ${p.code} está en un galpón que aún no está en el plano`;
    }
    return { hits: ids, note: n };
  }, [search, namedPlan.items, pensQ.data]);
  const highlightIds = useMemo(() => new Set(hits), [hits]);

  // Leyenda: estados presentes en el galpón abierto, con cuántas jaulas hay de cada uno.
  const legend = useMemo(() => {
    const counts = new Map<IsoKind, number>();
    for (const p of expanded?.pens ?? []) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [expanded]);

  if (planQ.isLoading) return <Skeleton className="h-[60vh] w-full" />;

  if (plan.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-20 text-center">
        <p className="text-sm font-medium">Aún no hay plano de la granja</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          Ubica ambientes, galpones, almacenes, entradas y salidas para poder encontrar cualquier cosa de un vistazo.
        </p>
        {canEdit && (
          <Link href="/configuracion/infraestructura/plano" className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground">
            <Settings2 className="size-3.5" /> Crear el plano
          </Link>
        )}
      </div>
    );
  }

  const env = selected?.kind === "ENVIRONMENT" ? selected : envOf(selected);
  const crumbs: Array<{ label: string; go: () => void }> = [{ label: "Granja", go: () => select(null) }];
  if (env) crumbs.push({ label: env.label, go: () => select(env.id) });
  if (selected && selected.kind !== "ENVIRONMENT") crumbs.push({ label: selected.label || KIND_META[selected.kind].label, go: () => setSelectedPenId(null) });
  if (selectedPen) crumbs.push({ label: `Jaula ${selectedPen.code}`, go: () => undefined });

  const occupied = expanded?.pens.filter((p) => p.kind !== "empty" && p.kind !== "maintenance").length ?? 0;

  const openClassic = (b: NonNullable<typeof selectedBarn>) =>
    onOpenBarn({ barnId: b.id, environmentId: b.environmentId, environmentType: b.environment.type });

  const actions = (item: SitePlanItem) => {
    if (item.kind === "BARN" && selectedBarn) {
      return (
        <>
          <span className="text-xs tabular-nums text-muted-foreground">
            {expanded ? `${occupied}/${expanded.pens.length} jaulas ocupadas` : `${selectedBarn._count.pens} jaulas`}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => openClassic(selectedBarn)}>
            Vista por ambiente <ChevronRight className="size-3.5" />
          </Button>
        </>
      );
    }
    if (item.kind === "WAREHOUSE") {
      return (
        <Link href="/almacen/existencias" className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs font-medium hover:bg-accent">
          Ver existencias <ChevronRight className="size-3.5" />
        </Link>
      );
    }
    if (item.kind === "ENVIRONMENT") {
      const n = namedPlan.items.filter((i) => i.kind === "BARN" && contains(item, i)).length;
      return <span className="text-xs text-muted-foreground">{n} galpón{n !== 1 ? "es" : ""} · toca uno para abrirlo</span>;
    }
    return null;
  };

  const mother = selectedPen ? motherByPen.get(selectedPen.id) : undefined;
  const batch = selectedPen ? batchByPen.get(selectedPen.id) : undefined;

  const penCard = selectedPen ? (
    <FloatingCard
      swatch={ISO_COLOR[selectedPen.kind]}
      title={`Jaula ${selectedPen.code}`}
      subtitle={
        <>
          Fila {selectedPen.row}, columna {selectedPen.col} ·{" "}
          <span className="rounded px-1.5 py-0.5 font-semibold text-slate-900" style={{ background: ISO_COLOR[selectedPen.kind] }}>{ISO_STATUS[selectedPen.kind]}</span>
          {selectedPen.kind !== "empty" && selectedPen.kind !== "maintenance" ? ` · ${selectedPen.label}` : ""}
        </>
      }
      onClose={() => setSelectedPenId(null)}
    >
      {mother && <Button type="button" size="sm" onClick={() => onOpenMother(mother)}>Abrir ficha de la madre</Button>}
      {!mother && batch && <Button type="button" size="sm" onClick={() => onOpenBatch(batch)}>Abrir lote</Button>}
    </FloatingCard>
  ) : undefined;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <nav className="flex min-w-0 flex-wrap items-center gap-1 text-xs" aria-label="Ubicación en el plano">
          {crumbs.map((c, i) => (
            <span key={`${c.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3 text-muted-foreground" />}
              <button
                type="button"
                onClick={c.go}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 transition-colors hover:bg-accent",
                  i === crumbs.length - 1 ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {i === 0 && <Home className="size-3" />}
                {c.label}
              </button>
            </span>
          ))}
        </nav>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative w-full min-w-0 sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) select(hits[0]); }}
              placeholder="Ubicar galpón, almacén, jaula…"
              className="pl-8"
            />
            {search && (
              <button type="button" aria-label="Borrar" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="size-3.5" />
              </button>
            )}
          </div>
          {canEdit && (
            <Link href="/configuracion/infraestructura/plano" title="Editar el plano" className="inline-flex size-8 items-center justify-center rounded-md border hover:bg-accent">
              <Settings2 className="size-3.5" />
            </Link>
          )}
        </div>
      </div>
      {search.trim() && (
        <p className="text-xs text-muted-foreground">
          {hits.length === 0
            ? "Sin coincidencias en el plano."
            : note ?? `${hits.length} resultado${hits.length !== 1 ? "s" : ""}. Pulsa Enter para acercarte al primero.`}
        </p>
      )}

      <div className="relative">
        <PlanView3D
          plan={namedPlan}
          selectedId={selectedId}
          highlightIds={highlightIds}
          onSelect={select}
          focusOnSelect
          renderActions={actions}
          expanded={expanded}
          selectedPenId={selectedPenId}
          onPenSelect={setSelectedPenId}
          highlightKind={expanded ? activeKind : null}
          penCard={penCard}
          className="h-[calc(100svh-15rem)] min-h-[440px]"
        />
        {expanded && legend.length > 0 && (
          <div className="absolute left-3 top-14 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1.5">
            {legend.map(([kind, n]) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  setStateKind(activeKind === kind ? null : kind);
                }}
                title={activeKind === kind ? "Quitar filtro" : "Filtrar por este estado"}
                className={cn(
                  "flex cursor-pointer items-center gap-1.5 rounded-full border bg-card/95 px-2.5 py-1 text-xs shadow-sm backdrop-blur transition-colors hover:bg-accent",
                  activeKind === kind && "border-primary bg-accent font-semibold ring-1 ring-primary",
                  activeKind && activeKind !== kind && "opacity-60",
                )}
              >
                <span className="size-2.5 rounded-sm" style={{ background: ISO_COLOR[kind], border: "1px solid var(--border)" }} />
                {ISO_STATUS[kind]}
                <span className="tabular-nums text-muted-foreground">{n}</span>
              </button>
            ))}
          </div>
        )}
        {!selected && (
          <p className="pointer-events-none absolute bottom-3 right-3 hidden items-center gap-1.5 rounded-md bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm sm:flex">
            <MousePointerClick className="size-3.5" /> Toca un ambiente o galpón para acercarte
          </p>
        )}
        {selectedBarn && !expanded && (
          <p className="pointer-events-none absolute right-3 top-14 rounded-md bg-background/90 px-2.5 py-1.5 text-xs text-muted-foreground shadow-sm">Cargando jaulas…</p>
        )}
      </div>
    </div>
  );
}
