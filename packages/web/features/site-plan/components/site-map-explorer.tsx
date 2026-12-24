"use client";

import Link from "next/link";
import { AccessLink } from "@/components/access-link";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronRight, Eye, EyeOff, MousePointerClick, Search, Settings2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { listAnimals } from "@/features/animals/lib/api";
import { ISO_COLOR, ISO_STATUS, type IsoKind } from "@/features/animals/lib/iso";
import { isPenAttention, penSpec } from "@/features/animals/lib/pen-occupancy";
import type { AnimalRow } from "@/features/animals/types";
import { listBatches } from "@/features/batches/lib/api";
import type { BatchRow } from "@/features/batches/types";
import { listBarns, listEnvironments, listPens } from "@/features/infrastructure/lib/api";
import type { EnvironmentType } from "@/features/infrastructure/types";
import { listWarehouses } from "@/features/warehouses/lib/api";

import { getSitePlan } from "../lib/api";
import { buildAutoPlan } from "@greeet/shared/site-plan/auto-plan";
import type { ExpandedBarn, SitePen } from "../lib/pen-layout";
import { DEFAULT_PLAN, KIND_META, type SitePlan, type SitePlanItem } from "../types";
import { Control, FloatingCard, PlanView3D } from "./plan-view-3d";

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

  const saved: SitePlan = planQ.data ?? DEFAULT_PLAN;
  const isAuto = saved.items.length === 0;
  // Sin plano dibujado, la granja se arma sola con sus ambientes y galpones: nadie ve una pantalla vacía.
  const plan = useMemo<SitePlan>(
    () => (isAuto && envsQ.data && barnsQ.data && !whQ.isLoading ? buildAutoPlan({ environments: envsQ.data, barns: barnsQ.data, warehouses: whQ.data }) : saved),
    [isAuto, saved, envsQ.data, barnsQ.data, whQ.data, whQ.isLoading],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPenId, setSelectedPenId] = useState<string | null>(null);
  const [stateKind, setStateKind] = useState<IsoKind | null>(null);
  const [search, setSearch] = useState("");

  const [focusPenId, setFocusPenId] = useState<string | null>(null);
  const [roofsOff, setRoofsOff] = useState(false);
  const [todoOpen, setTodoOpen] = useState(true);

  const select = (id: string | null) => { setSelectedId(id); setSelectedPenId(null); setFocusPenId(null); setStateKind(null); };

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

  // ── Animales de toda la granja ──────────────────────────────────────────────
  const pensQ = useQuery({ queryKey: ["site-plan-pens", farmId], queryFn: () => listPens(farmId), staleTime: 30_000 });
  const mothersQ = useQuery({ queryKey: ["animals", farmId, "MOTHER"], queryFn: () => listAnimals(farmId, { type: "MOTHER" }), staleTime: 30_000 });
  const batchesQ = useQuery({ queryKey: ["batches", farmId, "ACTIVE"], queryFn: () => listBatches(farmId, { status: "ACTIVE" }), staleTime: 30_000 });

  const motherByPen = useMemo(() => new Map((mothersQ.data ?? []).filter((m) => m.penId).map((m) => [m.penId as string, m])), [mothersQ.data]);
  const batchByPen = useMemo(() => new Map((batchesQ.data ?? []).filter((b) => b.penId).map((b) => [b.penId as string, b])), [batchesQ.data]);

  const ready = !!pensQ.data && !mothersQ.isLoading && !batchesQ.isLoading;
  const interiors = useMemo<ExpandedBarn[]>(() => {
    if (!ready) return [];
    return namedPlan.items.flatMap((item) => {
      const barn = item.kind === "BARN" && item.refId ? barnById.get(item.refId) : undefined;
      if (!barn) return [];
      const pens: SitePen[] = (pensQ.data ?? [])
        .filter((p) => p.barnId === barn.id)
        .map((p) => ({ id: p.id, code: p.code, row: p.row, col: p.col, status: p.status, ...penSpec(p, motherByPen.get(p.id), batchByPen.get(p.id)) }));
      return [{ itemId: item.id, rows: barn.rows, cols: barn.cols, layout: barn.layout ?? null, pens }];
    });
  }, [ready, namedPlan, barnById, pensQ.data, motherByPen, batchByPen]);

  const openIds = useMemo(() => {
    const ids = new Set<string>();
    for (const i of namedPlan.items) {
      if (i.kind !== "BARN") continue;
      // Al tocar un ambiente se abren todos sus galpones.
      if (roofsOff || i.id === selectedId || (selected?.kind === "ENVIRONMENT" && contains(selected, i))) ids.add(i.id);
    }
    return ids;
  }, [namedPlan, roofsOff, selected, selectedId]);

  const expanded = interiors.find((e) => e.itemId === selectedId) ?? null;
  const penHome = (penId: string) => interiors.find((e) => e.pens.some((p) => p.id === penId)) ?? null;
  const selectedPen = selectedPenId ? penHome(selectedPenId)?.pens.find((p) => p.id === selectedPenId) ?? null : null;

  /** Lleva la cámara hasta una jaula, abriendo su galpón. */
  const flyToPen = (penId: string) => {
    const home = penHome(penId);
    if (!home) return;
    setSelectedId(home.itemId);
    setSelectedPenId(penId);
    setFocusPenId(penId);
    setStateKind(null);
  };

  const loose = (batchesQ.data ?? []).filter((b) => !b.penId).length;

  // Lo que pide hacer algo hoy, en toda la granja.
  const todo = useMemo(
    () => interiors.flatMap((e) => e.pens.filter(isPenAttention).map((pen) => ({ pen, barn: namedPlan.items.find((i) => i.id === e.itemId)?.label ?? "" }))),
    [interiors, namedPlan],
  );

  // Esc = un nivel atrás (jaula → galpón → ambiente → granja)
  const back = () => {
    if (selectedPenId) { setFocusPenId(null); return setSelectedPenId(null); }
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
  const { hits, note, onlyPen } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ids: string[] = [];
    let n: string | null = null;
    let one: string | null = null;
    if (!q) return { hits: ids, note: n, onlyPen: one };
    for (const i of namedPlan.items) if (i.label.toLowerCase().includes(q)) ids.push(i.id);
    // Por código de jaula, arete de la madre o código de lote.
    const pens = (pensQ.data ?? []).filter((p) => [p.code, motherByPen.get(p.id)?.earTag, batchByPen.get(p.id)?.code].some((t) => t?.toLowerCase().includes(q)));
    for (const p of pens.slice(0, 20)) {
      const it = namedPlan.items.find((i) => i.kind === "BARN" && i.refId === p.barnId);
      if (it && !ids.includes(it.id)) ids.push(it.id);
      if (pens.length === 1 && it) one = p.id;
      if (pens.length === 1) n = it ? `Jaula ${p.code}: fila ${p.row}, columna ${p.col} · ${it.label}` : `Jaula ${p.code} está en un galpón que aún no está en el plano`;
    }
    return { hits: ids, note: n, onlyPen: one };
  }, [search, namedPlan.items, pensQ.data, motherByPen, batchByPen]);
  const highlightIds = useMemo(() => new Set(hits), [hits]);

  // Leyenda: estados presentes en el galpón abierto, con cuántas jaulas hay de cada uno.
  const legend = useMemo(() => {
    const counts = new Map<IsoKind, number>();
    for (const p of expanded?.pens ?? []) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [expanded]);

  if (planQ.isLoading || (isAuto && (envsQ.isLoading || barnsQ.isLoading || whQ.isLoading))) return <Skeleton className="h-[60vh] w-full rounded-2xl" />;

  if (plan.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed py-20 text-center">
        <p className="text-sm font-medium">Todavía no hay galpones</p>
        <p className="max-w-sm text-xs text-muted-foreground">Registra tus ambientes y galpones y la granja aparecerá aquí en 3D, con sus animales.</p>
        {canEdit && (
          <Link href="/configuracion/infraestructura" className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-foreground">
            <Settings2 className="size-3.5" /> Registrar galpones
          </Link>
        )}
      </div>
    );
  }

  const env = selected?.kind === "ENVIRONMENT" ? selected : envOf(selected);
  const crumbs: Array<{ label: string; go: () => void }> = [{ label: "Granja", go: () => select(null) }];
  if (env) crumbs.push({ label: env.label, go: () => select(env.id) });
  if (selected && selected.kind !== "ENVIRONMENT") crumbs.push({ label: selected.label || KIND_META[selected.kind].label, go: () => select(selected.id) });
  if (selectedPen) crumbs.push({ label: `Jaula ${selectedPen.code}`, go: () => undefined });

  const occupied = expanded?.pens.filter((p) => p.kind !== "empty" && p.kind !== "maintenance").length ?? 0;

  const openClassic = (b: NonNullable<typeof selectedBarn>) =>
    onOpenBarn({ barnId: b.id, environmentId: b.environmentId, environmentType: b.environment.type });

  const actions = (item: SitePlanItem) => {
    if (item.kind === "BARN" && selectedBarn) {
      return (
        <>
          <span className="text-xs tabular-nums text-muted-foreground">
            {expanded ? <><b className="text-sm text-foreground">{occupied}</b> de {expanded.pens.length} jaulas ocupadas</> : `${selectedBarn._count.pens} jaulas`}
          </span>
          <Button type="button" size="sm" variant="outline" onClick={() => openClassic(selectedBarn)}>
            Ver en lista <ChevronRight className="size-3.5" />
          </Button>
        </>
      );
    }
    if (item.kind === "WAREHOUSE") {
      return (
        <AccessLink href="/almacen/existencias" className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground">
          Ver existencias <ChevronRight className="size-3.5" />
        </AccessLink>
      );
    }
    if (item.kind === "ENVIRONMENT") {
      const n = namedPlan.items.filter((i) => i.kind === "BARN" && contains(item, i)).length;
      return <span className="text-xs text-muted-foreground">{n} {n === 1 ? "galpón" : "galpones"} · toca uno para acercarte</span>;
    }
    return null;
  };

  const mother = selectedPen ? motherByPen.get(selectedPen.id) : undefined;
  const batch = selectedPen ? batchByPen.get(selectedPen.id) : undefined;
  const idle = selectedPen?.kind === "empty" || selectedPen?.kind === "maintenance";

  const penCard = selectedPen ? (
    <FloatingCard
      swatch={ISO_COLOR[selectedPen.kind]}
      title={idle ? `Jaula ${selectedPen.code}` : selectedPen.label}
      subtitle={
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full px-2 py-0.5 font-semibold text-slate-900" style={{ background: ISO_COLOR[selectedPen.kind] }}>{ISO_STATUS[selectedPen.kind]}</span>
          {!idle && <>Jaula {selectedPen.code}</>}
          {batch && !mother && <> · {batch.currentQuantity} animales{batch.avgCurrentWeightKg ? ` · ${batch.avgCurrentWeightKg.toFixed(1)} kg` : ""}</>}
        </span>
      }
      onClose={() => { setSelectedPenId(null); setFocusPenId(null); }}
    >
      {mother && <Button type="button" size="sm" onClick={() => onOpenMother(mother)}>Abrir ficha <ChevronRight className="size-3.5" /></Button>}
      {!mother && batch && <Button type="button" size="sm" onClick={() => onOpenBatch(batch)}>Abrir lote <ChevronRight className="size-3.5" /></Button>}
    </FloatingCard>
  ) : undefined;

  return (
    <PlanView3D
      plan={namedPlan}
      interiors={interiors}
      openIds={openIds}
      selectedId={selectedId}
      highlightIds={highlightIds}
      onSelect={select}
      focusOnSelect
      renderActions={actions}
      selectedPenId={selectedPenId}
      focusPenId={focusPenId}
      onPenSelect={(id) => { setSelectedPenId(id); setFocusPenId(null); }}
      onBackground={back}
      highlightKind={expanded ? stateKind : null}
      penCard={penCard}
      extraControls={<Control icon={roofsOff ? EyeOff : Eye} label={roofsOff ? "Poner los techos" : "Quitar todos los techos"} active={roofsOff} onClick={() => setRoofsOff((v) => !v)} />}
      className="h-[calc(100svh-10.5rem)] min-h-[440px]"
    >
      <div className="pointer-events-none absolute left-3 right-16 top-3 z-20 flex flex-col items-start gap-2 [&>*]:pointer-events-auto">
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <nav className="flex min-w-0 flex-wrap items-center rounded-xl bg-card/95 p-1 text-[13px] shadow-md ring-1 ring-black/5 dark:ring-white/10" aria-label="Ubicación en la granja">
            {selected && (
              <button type="button" onClick={back} aria-label="Volver" title="Volver (Esc)" className="mr-1 flex size-8 cursor-pointer items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <ArrowLeft className="size-4" />
              </button>
            )}
            {crumbs.map((c, i) => (
              <span key={`${c.label}-${i}`} className="flex items-center">
                {i > 0 && <ChevronRight className="size-3 text-muted-foreground" />}
                <button
                  type="button"
                  onClick={c.go}
                  className={cn("h-8 cursor-pointer rounded-lg px-2 transition-colors hover:bg-accent", i === crumbs.length - 1 ? "font-bold" : "text-muted-foreground")}
                >
                  {c.label}
                </button>
              </span>
            ))}
          </nav>

          <div className="relative w-60 max-w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                if (onlyPen) flyToPen(onlyPen);
                else if (hits[0]) select(hits[0]);
                else return;
                setSearch("");
              }}
              placeholder="Buscar arete, jaula, lote…"
              className="h-10 rounded-xl border-0 bg-card/95 pl-9 shadow-md ring-1 ring-black/5 dark:ring-white/10"
            />
            {search && (
              <button type="button" aria-label="Borrar" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground">
                <X className="size-4" />
              </button>
            )}
          </div>
          {canEdit && (
            <Link
              href="/configuracion/infraestructura/plano"
              title={isAuto ? "Este acomodo es automático: dibuja el plano real" : "Editar el plano"}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-card/95 px-3 text-xs font-medium shadow-md ring-1 ring-black/5 hover:bg-card dark:ring-white/10"
            >
              <Settings2 className="size-4" />
              {isAuto && "Acomodar mi granja"}
            </Link>
          )}
        </div>

        {search.trim() && (
          <p className="rounded-lg bg-card/95 px-3 py-1.5 text-xs shadow-md">
            {hits.length === 0 ? "No se encontró nada con ese nombre." : note ?? `${hits.length} resultado${hits.length !== 1 ? "s" : ""}.`}
            {hits.length > 0 && <span className="text-muted-foreground"> Enter para ir.</span>}
          </p>
        )}

        {/* Estados del galpón abierto: tocar uno lo resalta */}
        {expanded && legend.length > 0 && (
          <div className="flex max-w-full flex-wrap gap-1.5">
            {legend.map(([kind, n]) => (
              <button
                key={kind}
                type="button"
                onClick={() => { setStateKind(stateKind === kind ? null : kind); setSelectedPenId(null); }}
                aria-pressed={stateKind === kind}
                className={cn(
                  "flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-card/95 px-3 text-xs font-medium shadow-md ring-1 ring-black/5 transition hover:bg-card dark:ring-white/10",
                  stateKind === kind && "bg-primary text-primary-foreground hover:bg-primary",
                )}
              >
                <span className="size-3 rounded-full" style={{ background: ISO_COLOR[kind] }} />
                {ISO_STATUS[kind]}
                <b className="tabular-nums">{n}</b>
              </button>
            ))}
          </div>
        )}

        {/* Pendientes de hoy: un toque lleva a la jaula */}
        {!expanded && ready && (
          <section className="w-64 max-w-full rounded-2xl bg-card/95 p-1.5 shadow-lg ring-1 ring-black/5 dark:ring-white/10">
            <button type="button" onClick={() => setTodoOpen((v) => !v)} aria-expanded={todoOpen} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[13px] font-bold hover:bg-accent">
              <span className={cn("flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] text-white", todo.length ? "bg-[#e8452c]" : "bg-[#2fa866]")}>
                {todo.length || <Check className="size-3" />}
              </span>
              {todo.length ? "Por atender hoy" : "Todo al día"}
              {todo.length > 0 && <ChevronRight className={cn("ml-auto size-4 text-muted-foreground transition-transform", todoOpen && "rotate-90")} />}
            </button>
            {todoOpen && todo.length > 0 && (
              <ul className="max-h-56 overflow-y-auto">
                {todo.map(({ pen, barn }) => (
                  <li key={pen.id}>
                    <button type="button" onClick={() => flyToPen(pen.id)} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-accent">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: ISO_COLOR[pen.kind] }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold leading-tight">{pen.kind === "motherWeanReady" ? "Destetar" : "Atender parto"} · {pen.label}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{barn} · {pen.code}</span>
                      </span>
                      <ChevronRight className="size-3.5 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {loose > 0 && (
              <AccessLink href="/lotes" className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-xs text-muted-foreground hover:bg-accent">
                <span className="flex-1">{loose} {loose === 1 ? "lote" : "lotes"} sin jaula: no {loose === 1 ? "aparece" : "aparecen"} en el mapa</span>
                <ChevronRight className="size-3.5" />
              </AccessLink>
            )}
          </section>
        )}
      </div>

      {!selected && (
        <p className="pointer-events-none absolute inset-x-0 bottom-4 z-10 mx-auto flex w-fit items-center gap-2 rounded-full bg-[#1f2a24]/85 px-4 py-2 text-[13px] font-medium text-white shadow-lg">
          <MousePointerClick className="size-4" /> Toca un galpón para ver adentro
        </p>
      )}
    </PlanView3D>
  );
}
