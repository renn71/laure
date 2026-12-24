"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Box, Boxes, Building2, Container, Copy, DoorClosed, DoorOpen, Droplets, Fence, LogOut, MapPin, Minus, Plus, Redo2, Route,
  Save, Search, Trash2, Truck, Undo2, Warehouse as WarehouseIcon, X, Maximize2, Layers, RotateCw, Grid3x3, Construction,
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Expand, FlipHorizontal2, Magnet, ScanSearch, Shrink,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { DraftNotice } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { Page, PageHeader, StatusBadge } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { canMe } from "@/features/access/lib/can";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listBarns, listEnvironments, listPens } from "@/features/infrastructure/lib/api";
import { listWarehouses } from "@/features/warehouses/lib/api";

import { getSitePlan, saveSitePlan } from "../lib/api";
import {
  DEFAULT_PLAN, HOST_KINDS, KIND_META, PALETTE_GROUPS, WALL_KINDS, itemHeight,
  type Side, type SitePlan, type SitePlanItem, type SitePlanKind,
} from "../types";
import { BarnLayoutEditor } from "./barn-layout-editor";
import { PlanCanvas, type BarnGridInfo } from "./plan-canvas";
import { PlanView3D } from "./plan-view-3d";
import { buildAutoPlan } from "@greeet/shared/site-plan/auto-plan";
import { snapToWall } from "../lib/wall-snap";

const KIND_ICON: Record<SitePlanKind, LucideIcon> = {
  ENVIRONMENT: Layers,
  BARN: Boxes,
  WAREHOUSE: WarehouseIcon,
  ENTRANCE: DoorOpen,
  EXIT: LogOut,
  DOOR: DoorClosed,
  GATE: Construction,
  FENCE: Fence,
  SILO: Container,
  TANK: Droplets,
  OFFICE: Building2,
  LOADING: Truck,
  ROAD: Route,
  MARKER: MapPin,
};

const uid = () => `it_${Math.random().toString(36).slice(2, 10)}`;
const num = (v: string, fallback: number) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : fallback);

type Entity = { id: string; name: string; sub?: string; w?: number; h?: number };

function overlaps(a: SitePlanItem, b: SitePlanItem) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Primer hueco libre (en pasos de 2 m) para un elemento nuevo; los ambientes (zonas) pueden contener a otros. */
function findSpot(plan: SitePlan, kind: SitePlanKind, w: number, h: number): { x: number; y: number } {
  const solid = plan.items.filter((i) => i.kind !== "ENVIRONMENT" && i.kind !== "ROAD");
  for (let y = 2; y + h <= plan.height; y += 2) {
    for (let x = 2; x + w <= plan.width; x += 2) {
      const cand = { x, y, w, h } as SitePlanItem;
      if (kind === "ENVIRONMENT" ? !plan.items.some((i) => i.kind === "ENVIRONMENT" && overlaps(cand, i)) : !solid.some((i) => overlaps(cand, i))) return { x, y };
    }
  }
  return { x: 2, y: 2 };
}

/** Resumen corto del plano guardado, para saber si cambió. */
function fingerprint(plan: SitePlan) {
  let h = 5381;
  for (const c of JSON.stringify(plan)) h = (h * 33 + c.charCodeAt(0)) | 0;
  return String(h);
}

export function SitePlanEditor() {
  const qc = useQueryClient();
  const { data: me, isLoading: meLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const editable = canMe(me, "infrastructure.setup.edit");

  const planQ = useQuery({ queryKey: ["site-plan", farmId], queryFn: () => getSitePlan(farmId!), enabled: !!farmId });
  const envsQ = useQuery({ queryKey: ["environments", farmId], queryFn: () => listEnvironments(farmId!), enabled: !!farmId });
  const barnsQ = useQuery({ queryKey: ["site-plan-barns", farmId], queryFn: () => listBarns(farmId!), enabled: !!farmId });
  const whQ = useQuery({ queryKey: ["warehouses", farmId, "active"], queryFn: () => listWarehouses(farmId!, true), enabled: !!farmId });

  const saved = planQ.data ?? DEFAULT_PLAN;
  const [draft, setDraft] = useState<SitePlan | null>(null);
  const plan = draft ?? saved;
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);

  const unsaved = useFormDraft("site-plan", {
    open: editable && planQ.isSuccess,
    fields: { plan: [dirty ? draft : null, setDraft] },
    // Si alguien guardó otro plano mientras tanto, este borrador lo pisaría.
    stamp: useMemo(() => fingerprint(saved), [saved]),
  });

  const [view, setView] = useState<"2d" | "3d">("2d");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [scale, setScale] = useState(8);
  const [snap, setSnap] = useState(1);
  const [search, setSearch] = useState("");
  const [layoutBarn, setLayoutBarn] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fitted = useRef(false);
  const scaleRef = useRef(scale);
  const pendingScroll = useRef<{ left: number; top: number } | null>(null);

  const selected = plan.items.find((i) => i.id === selectedId) ?? null;

  // ── Registros que se pueden ubicar en el plano ──────────────────────────────
  const entities = useMemo<Record<"ENVIRONMENT" | "BARN" | "WAREHOUSE", Entity[]>>(
    () => ({
      ENVIRONMENT: (envsQ.data ?? []).map((e) => ({ id: e.id, name: e.name ?? e.code, sub: e.code })),
      BARN: (barnsQ.data ?? []).map((b) => ({
        id: b.id,
        name: b.name ?? b.code,
        sub: `${b.rows}×${b.cols} jaulas`,
        w: Math.max(14, b.cols * 3 + 10),
        h: Math.max(9, b.rows * 3 + 5),
      })),
      WAREHOUSE: (whQ.data ?? []).map((w) => ({ id: w.id, name: w.name, sub: w.code ?? undefined })),
    }),
    [envsQ.data, barnsQ.data, whQ.data],
  );
  const entityName = (kind: SitePlanKind, id: string | null | undefined) =>
    kind === "ENVIRONMENT" || kind === "BARN" || kind === "WAREHOUSE" ? entities[kind].find((e) => e.id === id)?.name : undefined;

  const barnGrid = useMemo(() => {
    const m = new Map<string, BarnGridInfo>();
    for (const b of barnsQ.data ?? []) m.set(b.id, { rows: b.rows, cols: b.cols, layout: (b as { layout?: BarnGridInfo["layout"] }).layout ?? null });
    return m;
  }, [barnsQ.data]);

  const placed = (kind: SitePlanKind, id: string) => plan.items.some((i) => i.kind === kind && i.refId === id);

  // ── Edición ─────────────────────────────────────────────────────────────────
  // Historial: se guarda una foto antes de cada "gesto" (los cambios seguidos en <0,7 s cuentan como uno solo).
  const undoStack = useRef<SitePlan[]>([]);
  const redoStack = useRef<SitePlan[]>([]);
  const lastEdit = useRef(0);
  const [hist, setHist] = useState({ undo: 0, redo: 0 });
  const bump = () => setHist({ undo: undoStack.current.length, redo: redoStack.current.length });
  const edit = (fn: (p: SitePlan) => SitePlan) => {
    // eslint-disable-next-line react-hooks/purity -- solo se llama desde manejadores de eventos
    const now = Date.now();
    if (now - lastEdit.current > 700) {
      undoStack.current.push(plan);
      if (undoStack.current.length > 60) undoStack.current.shift();
      redoStack.current = [];
    }
    lastEdit.current = now;
    setDraft((d) => fn(d ?? saved));
    bump();
  };
  const undo = () => {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(plan);
    lastEdit.current = 0;
    setDraft(prev);
    bump();
  };
  const redo = () => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(plan);
    lastEdit.current = 0;
    setDraft(next);
    bump();
  };
  const patchItem = (id: string, patch: Partial<SitePlanItem>) =>
    edit((p) => ({ ...p, items: p.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));

  function addItem(kind: SitePlanKind, entity?: Entity) {
    const meta = KIND_META[kind];
    const w = entity?.w ?? meta.w;
    const h = entity?.h ?? meta.h;
    const spot = findSpot(plan, kind, w, h);
    let item: SitePlanItem = {
      id: uid(),
      kind,
      refId: entity?.id ?? null,
      label: entity?.name ?? meta.label,
      x: spot.x,
      y: spot.y,
      w,
      h,
    };
    // Puertas, portones, entradas y salidas se colocan solos en una pared: la del elemento seleccionado
    // o, las entradas y salidas, el borde del terreno (luego se deslizan por las paredes).
    if (WALL_KINDS.includes(kind)) {
      const host = selected && !WALL_KINDS.includes(selected.kind) ? selected : null;
      const outer = kind === "ENTRANCE" || kind === "EXIT";
      const snapped = host
        ? snapToWall(plan, item, host.x + host.w / 2, host.y + host.h, 1)
        : outer ? snapToWall(plan, item, plan.width / 2, plan.height, 1) : null;
      if (snapped) item = { ...item, ...snapped };
    }
    edit((p) => ({ ...p, items: [...p.items, item] }));
    setSelectedId(item.id);
  }

  /** Punto de partida: ambientes, galpones y almacenes ya ubicados; luego solo se corrige lo que no coincide. */
  function arrangeAll() {
    const auto = buildAutoPlan({ environments: envsQ.data ?? [], barns: barnsQ.data ?? [], warehouses: whQ.data ?? [] });
    edit(() => ({ ...auto, items: auto.items.map((i) => ({ ...i, id: uid() })) }));
    fitted.current = false;
  }

  function removeSelected() {
    if (!selected) return;
    edit((p) => ({ ...p, items: p.items.filter((i) => i.id !== selected.id) }));
    setSelectedId(null);
  }

  function duplicateSelected() {
    if (!selected || selected.refId) return;
    const copy: SitePlanItem = { ...selected, id: uid(), x: Math.min(selected.x + 2, plan.width - selected.w), y: Math.min(selected.y + 2, plan.height - selected.h) };
    edit((p) => ({ ...p, items: [...p.items, copy] }));
    setSelectedId(copy.id);
  }

  // ── Zoom: la rueda acerca hacia el cursor, el fondo se arrastra para moverse ──
  const MIN_SCALE = 1.5;
  const MAX_SCALE = 48;
  /** Cambia el zoom manteniendo fijo el punto (cx, cy) del visor (en píxeles). */
  const zoomAt = (factor: number, cx?: number, cy?: number) => {
    const el = wrapRef.current;
    const s0 = scaleRef.current;
    const s1 = Math.min(MAX_SCALE, Math.max(MIN_SCALE, s0 * factor));
    if (!el || s1 === s0) return;
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    const cur = pendingScroll.current ?? { left: el.scrollLeft, top: el.scrollTop };
    pendingScroll.current = { left: (cur.left + px) * (s1 / s0) - px, top: (cur.top + py) * (s1 / s0) - py };
    scaleRef.current = s1;
    setScale(s1);
  };
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (el && pendingScroll.current) {
      el.scrollLeft = pendingScroll.current.left;
      el.scrollTop = pendingScroll.current.top;
      pendingScroll.current = null;
    }
  }, [scale]);

  const fit = () => {
    const el = wrapRef.current;
    if (!el) return;
    const sw = (el.clientWidth - 2) / plan.width;
    const sh = el.clientHeight > 240 ? (el.clientHeight - 2) / plan.height : Infinity;
    const s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.min(sw, sh)));
    scaleRef.current = s;
    pendingScroll.current = { left: 0, top: 0 };
    setScale(s);
  };

  /** Acerca el plano hasta que el elemento ocupe buena parte de la pantalla. */
  const zoomToItem = (item: SitePlanItem) => {
    const el = wrapRef.current;
    if (!el) return;
    const s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.min(el.clientWidth / (item.w + 12), el.clientHeight / (item.h + 12), 30)));
    scaleRef.current = s;
    pendingScroll.current = {
      left: (item.x + item.w / 2) * s - el.clientWidth / 2,
      top: (item.y + item.h / 2) * s - el.clientHeight / 2,
    };
    setScale(s);
  };

  // Al ampliar o reducir el editor se vuelve a encuadrar el plano; Esc cierra el modo ampliado.
  useEffect(() => {
    const t = setTimeout(() => fit(), 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);
  useEffect(() => {
    if (!full) return;
    const onEsc = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [full]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || view !== "2d") return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [view, planQ.isSuccess, meLoading, farmId]);
  // Teclado: Supr elimina, flechas mueven (solo fuera de campos de texto)
  useEffect(() => {
    if (!editable) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [role=combobox], [role=dialog]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
      if (view === "2d" && (e.key === "+" || e.key === "=")) { e.preventDefault(); zoomAt(1.25); return; }
      if (view === "2d" && (e.key === "-" || e.key === "_")) { e.preventDefault(); zoomAt(1 / 1.25); return; }
      if (view === "2d" && e.key === "0") { e.preventDefault(); fit(); return; }
      if (!selected) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); removeSelected(); return; }
      const d: Record<string, [number, number]> = { ArrowLeft: [-snap, 0], ArrowRight: [snap, 0], ArrowUp: [0, -snap], ArrowDown: [0, snap] };
      const v = d[e.key];
      if (v && view === "2d") {
        e.preventDefault();
        patchItem(selected.id, { x: Math.max(0, Math.min(plan.width - selected.w, selected.x + v[0])), y: Math.max(0, Math.min(plan.height - selected.h, selected.y + v[1])) });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!fitted.current && wrapRef.current && planQ.isSuccess) {
      fitted.current = true;
      fit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planQ.isSuccess, view, farmId]);

  const save = useMutation({
    mutationFn: () => saveSitePlan(farmId!, plan),
    onSuccess: (p) => {
      qc.setQueryData(["site-plan", farmId], p);
      setDraft(null);
      toast.success("Plano guardado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // ── Búsqueda: elementos del plano y jaulas (resalta el galpón que las contiene) ──
  const penQ = useQuery({
    queryKey: ["site-plan-pens", farmId],
    queryFn: () => listPens(farmId!),
    enabled: !!farmId && search.trim().length >= 2,
    staleTime: 60_000,
  });
  const { highlightIds, searchNote } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ids = new Set<string>();
    if (q.length < 1) return { highlightIds: ids, searchNote: null as string | null };
    for (const i of plan.items) {
      const name = (entityName(i.kind, i.refId) ?? "").toLowerCase();
      if (i.label.toLowerCase().includes(q) || name.includes(q) || KIND_META[i.kind].label.toLowerCase() === q) ids.add(i.id);
    }
    let note: string | null = null;
    const pens = (penQ.data ?? []).filter((p) => p.code.toLowerCase().includes(q));
    for (const p of pens.slice(0, 20)) {
      const it = plan.items.find((i) => i.kind === "BARN" && i.refId === p.barnId);
      if (it) {
        ids.add(it.id);
        if (pens.length === 1) note = `Jaula ${p.code}: fila ${p.row}, columna ${p.col} del galpón ${it.label}`;
      } else if (pens.length === 1) note = `Jaula ${p.code} está en un galpón que aún no está en el plano`;
    }
    return { highlightIds: ids, searchNote: note };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, plan.items, penQ.data, entities]);

  if (meLoading || planQ.isLoading) return <Skeleton className="h-96 w-full" />;
  if (!farmId) return <p className="py-12 text-center text-sm text-muted-foreground">Sin granja activa.</p>;

  const asideH = full ? "lg:max-h-[calc(100svh-6.5rem)]" : "lg:max-h-[calc(100svh-14rem)]";
  const canvasH = full ? "lg:h-[calc(100svh-6.5rem)]" : "lg:h-[calc(100svh-14rem)] lg:min-h-[520px]";
  const pendingAll = (["ENVIRONMENT", "BARN", "WAREHOUSE"] as const).flatMap((k) => entities[k].filter((e) => !placed(k, e.id)).map((e) => ({ k, e })));

  return (
    <Page>
      <div className={full ? "fixed inset-0 z-40 flex flex-col gap-3 overflow-auto bg-background p-4" : "contents"}>
      <PageHeader
        title="Plano de la granja"
        description="Ubica ambientes, galpones, almacenes, entradas y salidas. Edita en 2D y revisa en 3D."
        actions={
          editable ? (
            <>
              <Button type="button" variant="ghost" size="icon" className="size-9" disabled={hist.undo === 0} onClick={undo} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">
                <Undo2 className="size-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-9" disabled={hist.redo === 0} onClick={redo} title="Rehacer (Ctrl+Y)" aria-label="Rehacer">
                <Redo2 className="size-4" />
              </Button>
              {dirty && (
                <Button type="button" variant="ghost" onClick={() => { setDraft(null); setSelectedId(null); undoStack.current = []; redoStack.current = []; }}>
                  Descartar
                </Button>
              )}
              <Button type="button" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
                <Save className="size-3.5" />Guardar plano
              </Button>
            </>
          ) : undefined
        }
      />

      <DraftNotice draft={unsaved} />

      {/* Barra: vista, zoom, ajuste, búsqueda */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-md border p-0.5">
          {(["2d", "3d"] as const).map((v) => (
            <Button key={v} type="button" variant="ghost" size="sm" className={cn("h-7 px-3 text-xs", view === v && "bg-accent text-foreground")} onClick={() => setView(v)}>
              {v === "2d" ? "Plano 2D" : "Vista 3D"}
            </Button>
          ))}
        </div>
        {view === "2d" && (
          <>
            <Select value={String(snap)} onValueChange={(v) => setSnap(Number(v))}>
              <SelectTrigger className="h-8 w-36 text-xs" title="Los elementos saltan de a este paso al moverlos"><Grid3x3 className="size-3.5" /><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0.5">Ajuste 0,5 m</SelectItem>
                <SelectItem value="1">Ajuste 1 m</SelectItem>
                <SelectItem value="2">Ajuste 2 m</SelectItem>
                <SelectItem value="5">Ajuste 5 m</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}
        <Button type="button" variant="outline" size="sm" className="ml-auto h-8" onClick={() => setFull((f) => !f)} title={full ? "Reducir (Esc)" : "Ampliar el editor a toda la pantalla"}>
          {full ? <Shrink className="size-3.5" /> : <Expand className="size-3.5" />}{full ? "Reducir" : "Ampliar"}
        </Button>
        <div className="relative w-full min-w-0 sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ubicar galpón, almacén, jaula…" className="pl-8" />
          {search && (
            <button type="button" aria-label="Borrar" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
          )}
        </div>
      </div>
      {search.trim() && (
        <p className="-mt-2 text-xs text-muted-foreground">
          {highlightIds.size === 0 ? "Sin coincidencias en el plano." : (searchNote ?? `${highlightIds.size} elemento${highlightIds.size !== 1 ? "s" : ""} resaltado${highlightIds.size !== 1 ? "s" : ""}.`)}
        </p>
      )}

      <div className="grid gap-3 lg:grid-cols-[216px_minmax(0,1fr)_240px]">
        {/* ── Paleta ── */}
        <aside className={cn("flex flex-col gap-3 lg:overflow-y-auto", asideH)}>
          {editable ? (
            <>
              <section className="space-y-2.5 rounded-lg border p-2.5">
                <p className="text-xs font-medium">Agregar</p>
                {PALETTE_GROUPS.map((g) => (
                  <div key={g.title}>
                    <p className="mb-1 text-[11px] text-muted-foreground">{g.title}</p>
                    <div className="grid grid-cols-2 gap-1">
                      {g.kinds.map((k) => {
                        const Icon = KIND_ICON[k];
                        return (
                          <Button key={k} type="button" variant="outline" size="sm" className="h-8 justify-start gap-1.5 px-1.5 text-xs font-normal" title={`Agregar ${KIND_META[k].label.toLowerCase()}`} onClick={() => addItem(k)}>
                            <Icon className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{KIND_META[k].label}</span>
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <p className="text-[11px] leading-snug text-muted-foreground">Las puertas y portones se pegan solos a la pared más cercana.</p>
              </section>
              {pendingAll.length > 0 && (
                <section className="rounded-lg border p-2.5">
                  <p className="mb-1.5 text-xs font-medium">Por ubicar <span className="text-muted-foreground">({pendingAll.length})</span></p>
                  <ul className="space-y-1">
                    {pendingAll.map(({ k, e }) => {
                      const Icon = KIND_ICON[k];
                      return (
                        <li key={`${k}-${e.id}`}>
                          <button type="button" onClick={() => addItem(k, e)} className="flex w-full cursor-pointer items-center gap-2 rounded-md border border-dashed px-2 py-1 text-left text-xs transition-colors hover:bg-accent">
                            <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="min-w-0 flex-1 truncate">{e.name}</span>
                            <Plus className="size-3 shrink-0 text-muted-foreground" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <section className="rounded-lg border p-2.5 text-xs text-muted-foreground">
              Solo lectura: necesitas el permiso de administrar instalaciones para editar el plano.
            </section>
          )}
        </aside>

        {/* ── Lienzo ── */}
        <div className="min-w-0">
          {view === "2d" ? (
            <div className="relative">
              <div ref={wrapRef} className={cn("overflow-auto overscroll-contain rounded-md border bg-muted/20", canvasH)}>
                <PlanCanvas
                  plan={plan}
                  scale={scale}
                  snap={snap}
                  editable={editable}
                  selectedId={selectedId}
                  highlightIds={highlightIds}
                  barnGrid={barnGrid}
                  onSelect={setSelectedId}
                  onChangeItem={patchItem}
                  onZoomTo={zoomToItem}
                />
              </div>
              <div className="absolute bottom-3 right-3 flex items-center gap-0.5 rounded-lg border bg-card/95 p-0.5 shadow-sm backdrop-blur">
                <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => zoomAt(1 / 1.25)} aria-label="Alejar" title="Alejar (-)"><Minus className="size-3.5" /></Button>
                <span className="w-11 text-center text-xs tabular-nums text-muted-foreground">{Math.round(scale * 10)}%</span>
                <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => zoomAt(1.25)} aria-label="Acercar" title="Acercar (+)"><Plus className="size-3.5" /></Button>
                <span className="mx-0.5 h-5 w-px bg-border" />
                <Button type="button" variant="ghost" size="icon" className="size-8" onClick={fit} aria-label="Ver todo" title="Ver todo (0)"><Maximize2 className="size-3.5" /></Button>
                <Button type="button" variant="ghost" size="icon" className="size-8" disabled={!selected} onClick={() => selected && zoomToItem(selected)} aria-label="Enfocar selección" title="Enfocar selección (doble clic)"><ScanSearch className="size-3.5" /></Button>
              </div>
              {plan.items.length === 0 && editable && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
                  <div className="pointer-events-auto max-w-sm rounded-2xl border bg-card p-5 text-center shadow-lg">
                    <p className="text-base font-semibold">Dibuja tu granja</p>
                    {(barnsQ.data?.length ?? 0) > 0 ? (
                      <>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Ubicamos tus galpones y almacenes por ti. Después arrastras lo que quieras mover.
                        </p>
                        <Button type="button" className="mt-4" onClick={arrangeAll}>Acomodar todo solo</Button>
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">
                        Agrega ambientes y galpones desde el panel izquierdo y arrástralos para ubicarlos.
                      </p>
                    )}
                  </div>
                </div>
              )}
              <p className="pointer-events-none absolute bottom-3 left-3 hidden rounded-md bg-card/90 px-2 py-1 text-[11px] text-muted-foreground backdrop-blur md:block">
                Rueda: zoom · Arrastra el fondo: mover · Alt: sin imán
              </p>
            </div>
          ) : (
            <PlanView3D plan={plan} selectedId={selectedId} highlightIds={highlightIds} onSelect={setSelectedId} className={canvasH} />
          )}
        </div>

        {/* ── Propiedades ── */}
        <aside className={cn("flex flex-col gap-3 lg:overflow-y-auto", asideH)}>
          {selected ? (
            <section className="space-y-3 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                <StatusBadge tone={KIND_META[selected.kind].tone}>{KIND_META[selected.kind].label}</StatusBadge>
                <button type="button" aria-label="Cerrar" onClick={() => setSelectedId(null)} className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
              </div>

              <div className="space-y-1.5">
                <Label>Nombre</Label>
                <Input value={selected.label} disabled={!editable} onChange={(e) => patchItem(selected.id, { label: e.target.value })} />
              </div>

              {KIND_META[selected.kind].linkable && (
                <div className="space-y-1.5">
                  <Label>Registro vinculado</Label>
                  <Select
                    value={selected.refId ?? "none"}
                    disabled={!editable}
                    onValueChange={(v) => {
                      const ent = entities[selected.kind as "ENVIRONMENT" | "BARN" | "WAREHOUSE"].find((e) => e.id === v);
                      patchItem(selected.id, { refId: v === "none" ? null : v, ...(ent && (!selected.label || selected.label === KIND_META[selected.kind].label) ? { label: ent.name } : {}) });
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin vincular</SelectItem>
                      {entities[selected.kind as "ENVIRONMENT" | "BARN" | "WAREHOUSE"].map((e) => (
                        <SelectItem key={e.id} value={e.id} disabled={placed(selected.kind, e.id) && e.id !== selected.refId}>{e.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {WALL_KINDS.includes(selected.kind) ? (
                <DoorControls
                  item={selected}
                  editable={editable}
                  onPatch={(patch) => patchItem(selected.id, patch)}
                  onStick={() => {
                    const r = snapToWall(plan, selected, selected.x + selected.w / 2, selected.y + selected.h / 2, 1000);
                    if (r) patchItem(selected.id, r);
                    else toast.info("No hay paredes en el plano: agrega un galpón, almacén u oficina.");
                  }}
                />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {([["w", "Ancho (m)"], ["h", "Largo (m)"]] as const).map(([key, label]) => (
                    <div key={key} className="space-y-1">
                      <Label>{label}</Label>
                      <Input type="number" step={snap} min={0.5} disabled={!editable} value={selected[key]} onChange={(e) => patchItem(selected.id, { [key]: Math.max(0.5, num(e.target.value, selected[key])) })} />
                    </div>
                  ))}
                </div>
              )}

              <details className="group rounded-md border px-2.5 py-1.5 text-xs">
                <summary className="cursor-pointer select-none text-muted-foreground group-open:mb-2">Posición y detalles</summary>
                <div className="space-y-2.5 pb-1">
                  <div className="grid grid-cols-2 gap-2">
                    {([["x", "X (m)"], ["y", "Y (m)"]] as const).map(([key, label]) => (
                      <div key={key} className="space-y-1">
                        <Label>{label}</Label>
                        <Input type="number" step={snap} min={0} disabled={!editable} value={Math.round(selected[key] * 100) / 100} onChange={(e) => patchItem(selected.id, { [key]: Math.max(0, num(e.target.value, selected[key])) })} />
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1">
                    <Label>Altura en 3D (m)</Label>
                    <Input type="number" step={0.5} min={0} max={40} disabled={!editable} value={itemHeight(selected)} onChange={(e) => patchItem(selected.id, { heightM: Math.max(0, num(e.target.value, itemHeight(selected))) })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Notas</Label>
                    <Textarea rows={2} disabled={!editable} value={selected.notes ?? ""} onChange={(e) => patchItem(selected.id, { notes: e.target.value || null })} />
                  </div>
                </div>
              </details>

              {editable && HOST_KINDS.includes(selected.kind) && (
                <div className="space-y-1.5">
                  <Label>Agregar a este edificio</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => addItem("DOOR")}><DoorClosed className="size-3.5" />Puerta</Button>
                    <Button type="button" variant="outline" size="sm" className="text-xs" onClick={() => addItem("GATE")}><Construction className="size-3.5" />Portón</Button>
                  </div>
                </div>
              )}

              {selected.kind === "BARN" && selected.refId && (
                <Button type="button" variant="outline" className="w-full" onClick={() => setLayoutBarn(selected.refId!)}>
                  <Box className="size-3.5" />{editable ? "Editar distribución interna" : "Ver distribución interna"}
                </Button>
              )}

              {editable && (
                <div className="flex flex-wrap gap-1.5 border-t pt-3">
                  <Button type="button" variant="outline" size="sm" onClick={() => patchItem(selected.id, { w: selected.h, h: selected.w, facing: null })}>
                    <RotateCw className="size-3.5" />Girar 90°
                  </Button>
                  {!selected.refId && (
                    <Button type="button" variant="outline" size="sm" onClick={duplicateSelected}><Copy className="size-3.5" />Duplicar</Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={removeSelected}>
                    <Trash2 className="size-3.5" />{selected.refId ? "Quitar del plano" : "Eliminar"}
                  </Button>
                </div>
              )}
            </section>
          ) : (
            <section className="space-y-3 rounded-lg border p-3">
              <p className="text-xs font-medium text-muted-foreground">Terreno</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>Ancho (m)</Label>
                  <Input type="number" min={10} max={5000} disabled={!editable} value={plan.width} onChange={(e) => edit((p) => ({ ...p, width: Math.max(10, num(e.target.value, p.width)) }))} />
                </div>
                <div className="space-y-1">
                  <Label>Largo (m)</Label>
                  <Input type="number" min={10} max={5000} disabled={!editable} value={plan.height} onChange={(e) => edit((p) => ({ ...p, height: Math.max(10, num(e.target.value, p.height)) }))} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Toca un elemento para editarlo. Flechas: mover · Supr: quitar · Ctrl+Z: deshacer.
              </p>
            </section>
          )}
        </aside>
      </div>

      </div>

      {layoutBarn && farmId && <BarnLayoutEditor farmId={farmId} barnId={layoutBarn} onClose={() => setLayoutBarn(null)} />}
    </Page>
  );
}

const SIDE_ICON: Record<Side, LucideIcon> = { N: ArrowUp, S: ArrowDown, E: ArrowRight, W: ArrowLeft };

/** Opciones propias de puertas y portones: hacia dónde abren, bisagra, ancho y pegar a la pared. */
function DoorControls({
  item,
  editable,
  onPatch,
  onStick,
}: {
  item: SitePlanItem;
  editable: boolean;
  onPatch: (patch: Partial<SitePlanItem>) => void;
  onStick: () => void;
}) {
  const horizontal = item.w >= item.h;
  const sides: Side[] = horizontal ? ["N", "S"] : ["W", "E"];
  const current: Side = item.facing && sides.includes(item.facing) ? item.facing : horizontal ? "N" : "E";
  const len = Math.max(item.w, item.h);
  const thick = Math.min(item.w, item.h);
  const flow = item.kind === "ENTRANCE" || item.kind === "EXIT";
  return (
    <div className="space-y-3">
      {flow && (
        <p className="text-xs text-muted-foreground">
          {item.kind === "ENTRANCE" ? "La flecha apunta hacia adentro de la pared." : "La flecha apunta hacia afuera de la pared."} Arrástrala por el borde del terreno o de un edificio.
        </p>
      )}
      <div className={cn("space-y-1.5", flow && "hidden")}>
        <Label>Se abre hacia</Label>
        <div className="grid grid-cols-2 gap-1.5">
          {sides.map((sd) => {
            const Icon = SIDE_ICON[sd];
            const text = { N: "Arriba", S: "Abajo", E: "Derecha", W: "Izquierda" }[sd];
            return (
              <Button key={sd} type="button" variant="outline" size="sm" disabled={!editable} className={cn("text-xs", current === sd && "border-primary-strong bg-accent")} onClick={() => onPatch({ facing: sd })}>
                <Icon className="size-3.5" />{text}
              </Button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <div className="space-y-1">
          <Label>{flow ? "Ancho (m)" : "Ancho de la abertura (m)"}</Label>
          <Input
            type="number"
            step={0.1}
            min={0.5}
            disabled={!editable}
            value={Math.round(len * 100) / 100}
            onChange={(e) => {
              const v = Math.max(0.5, num(e.target.value, len));
              onPatch(horizontal ? { w: v, h: thick } : { w: thick, h: v });
            }}
          />
        </div>
        <Button type="button" variant="outline" size="icon" className={cn("size-9", flow && "hidden")} disabled={!editable} onClick={() => onPatch({ flip: !item.flip })} title="Cambiar el lado de la bisagra" aria-label="Cambiar bisagra">
          <FlipHorizontal2 className="size-4" />
        </Button>
      </div>
      {editable && (
        <Button type="button" variant="outline" size="sm" className="w-full text-xs" onClick={onStick}>
          <Magnet className="size-3.5" />Pegar a la pared más cercana
        </Button>
      )}
    </div>
  );
}
