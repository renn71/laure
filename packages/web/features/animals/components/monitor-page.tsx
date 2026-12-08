"use client";

import { PageHeader } from "@/components/ds";
import { canMe } from "@/features/access/lib/can";
import { getSitePlan } from "@/features/site-plan/lib/api";
import { SiteMapExplorer, type OpenBarnTarget } from "@/features/site-plan";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, DoorOpen, LayoutGrid, Map as MapIcon, MonitorIcon, Package } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listEnvironments, listBarns, getBarn } from "@/features/infrastructure/lib/api";
import {
  ENV_TYPE_LABELS, PEN_STATUS_LABELS,
  type EnvironmentType, type PenRow,
} from "@/features/infrastructure/types";

import { listBatches, listPendingWeanings } from "@/features/batches/lib/api";
import { BatchDetailDialog } from "@/features/batches/components/batch-detail-dialog";
import { BATCH_ORIGIN_LABELS } from "@/features/batches/types";
import type { BatchRow } from "@/features/batches/types";

import { listAnimals } from "../lib/api";
import { ANIMAL_STATUS_LABELS } from "../types";
import type { AnimalRow } from "../types";
import { getMotherCycleLabel, getMotherStyleKey } from "../lib/pen-occupancy";
import { MotherDetailDialog } from "./mother-detail-dialog";
import { PendingWeaningsBanner } from "./pending-weanings-banner";
import { MonitorNewBatchDialog } from "./monitor-new-batch-dialog";
import { Barn3D } from "./barn-3d";
import type { IsoKind, IsoPenInput } from "../lib/iso";
import { useEnvTypes } from "@/features/compliance/lib/use-env-types";

const BATCH_SECTION_TYPES: EnvironmentType[] = ["NURSERY", "REARING", "GROWING", "FINISHING"];

// ── Mother cycle styling ──────────────────────────────────────────────────────

const PEN_CELL_STYLES: Record<string, string> = {
  motherAlive:     "bg-success-soft border-border hover:brightness-95 cursor-pointer",
  motherGestating: "bg-warning-soft border-border hover:brightness-95 cursor-pointer",
  motherLactating: "bg-info-soft border-border hover:brightness-95 cursor-pointer",
  motherWeanReady: "bg-accent-soft border-border hover:brightness-95 cursor-pointer",
  motherOther:     "bg-danger-soft border-border hover:brightness-95 cursor-pointer",
  occupied:        "bg-info-soft border-border hover:brightness-95 cursor-pointer",
  emptyClickable:  "bg-muted border-border hover:bg-accent cursor-pointer",
  empty:           "bg-muted border-border",
  maintenance:     "bg-warning-soft border-border",
};

const CYCLE_LABEL_COLORS: Record<string, string> = {
  motherAlive:     "text-success-soft-foreground",
  motherGestating: "text-warning-soft-foreground",
  motherLactating: "text-info-soft-foreground",
  motherWeanReady: "text-accent-soft-foreground",
  motherOther:     "text-danger-soft-foreground",
};

// ── Pen cell ──────────────────────────────────────────────────────────────────

function PenCell({
  pen,
  mother,
  batch,
  showMotherData,
  showBatchData,
  allowEmptyBatchClick,
  onClick,
}: {
  pen: PenRow;
  mother: AnimalRow | null;
  batch: BatchRow | null;
  showMotherData: boolean;
  showBatchData: boolean;
  allowEmptyBatchClick: boolean;
  onClick: () => void;
}) {
  let styleKey: string;
  if (showMotherData && mother) {
    styleKey = getMotherStyleKey(mother);
  } else if (showBatchData && batch) {
    styleKey = "occupied";
  } else if (pen.status === "maintenance") {
    styleKey = "maintenance";
  } else if (showBatchData && allowEmptyBatchClick && pen.status === "empty") {
    styleKey = "emptyClickable";
  } else if (pen.status === "occupied") {
    styleKey = "occupied";
  } else {
    styleKey = "empty";
  }

  const isClickable =
    (showMotherData && !!mother) ||
    (showBatchData && !!batch) ||
    (showBatchData && allowEmptyBatchClick && pen.status === "empty");

  const cycleLabel = showMotherData && mother ? getMotherCycleLabel(mother) : null;

  return (
    <button
      type="button"
      disabled={!isClickable}
      onClick={isClickable ? onClick : undefined}
      title={pen.code}
      className={[
        "flex h-full min-h-[72px] w-full flex-col items-start justify-between rounded-md border p-2 text-left transition-colors",
        PEN_CELL_STYLES[styleKey],
        !isClickable && "cursor-default",
      ].join(" ")}
    >
      <span className="tabular-nums text-xs font-semibold text-foreground/80">{pen.code}</span>

      <div className="flex-1 flex flex-col justify-center w-full py-1">
        {showMotherData && mother ? (
          <>
            <span className="tabular-nums text-sm font-bold leading-tight">{mother.earTag}</span>
            {cycleLabel ? (
              <span className={`text-[10px] font-semibold mt-0.5 ${CYCLE_LABEL_COLORS[styleKey] ?? ""}`}>
                {cycleLabel}
              </span>
            ) : (
              <Badge
                variant={mother.status === "ALIVE" ? "success" : "outline"}
                className="mt-1 text-[10px] px-1.5 py-0 w-fit"
              >
                {ANIMAL_STATUS_LABELS[mother.status]}
              </Badge>
            )}
          </>
        ) : showBatchData && batch ? (
          <>
            <span className="tabular-nums text-xs font-bold leading-tight truncate w-full">{batch.code}</span>
            <span className="text-xs text-foreground/70 leading-tight">{batch.currentQuantity} animales</span>
            {batch.avgCurrentWeightKg != null && (
              <span className="text-[10px] text-muted-foreground">{batch.avgCurrentWeightKg.toFixed(1)} kg prom.</span>
            )}
          </>
        ) : (
          <span className="text-xs text-muted-foreground">
            {pen.status === "maintenance"
              ? PEN_STATUS_LABELS.maintenance
              : pen.status === "occupied"
              ? PEN_STATUS_LABELS.occupied
              : allowEmptyBatchClick && pen.status === "empty"
              ? "Clic → nuevo lote"
              : PEN_STATUS_LABELS.empty}
          </span>
        )}
      </div>

      <span className="text-[10px] text-muted-foreground/60">
        F{pen.row}·C{pen.col}
      </span>
    </button>
  );
}

// ── Unassigned batches panel ──────────────────────────────────────────────────

function UnassignedBatches({
  batches,
  onBatchClick,
}: {
  batches: BatchRow[];
  onBatchClick: (batch: BatchRow) => void;
}) {
  if (batches.length === 0) return null;
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium flex items-center gap-1.5">
        <Package className="size-3.5" /> Lotes sin jaula asignada
      </p>
      <div className="flex flex-wrap gap-3">
        {batches.map((b) => (
          <Card
            key={b.id}
            className="w-52 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => onBatchClick(b)}
          >
            <CardContent className="px-4 py-3 space-y-1">
              <p className="tabular-nums font-semibold text-sm truncate">{b.code}</p>
              <p className="text-xs text-muted-foreground">{BATCH_ORIGIN_LABELS[b.origin]}</p>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{b.currentQuantity} animales</span>
                {b.avgCurrentWeightKg != null && (
                  <span className="text-muted-foreground">{b.avgCurrentWeightKg.toFixed(1)} kg</span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ── Barn floor plan ───────────────────────────────────────────────────────────

function BarnFloorPlan({
  farmId,
  barnId,
  penMotherMap,
  penBatchMap,
  showMotherData,
  showBatchData,
  allowEmptyBatchClick,
  onPenClick,
}: {
  farmId: string;
  barnId: string;
  penMotherMap: Map<string, AnimalRow>;
  penBatchMap: Map<string, BatchRow>;
  showMotherData: boolean;
  showBatchData: boolean;
  allowEmptyBatchClick: boolean;
  onPenClick: (pen: PenRow) => void;
}) {
  const { data: barn, isLoading } = useQuery({
    queryKey: ["barn", farmId, barnId],
    queryFn: () => getBarn(farmId, barnId),
  });
  const [view, setView] = useState<"plano" | "3d">("plano");

  if (isLoading) {
    return (
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(4, minmax(0, 1fr))` }}>
        {Array.from({ length: 12 }).map((_, i) => (
          <Skeleton key={i} className="min-h-[88px] w-full rounded-md" />
        ))}
      </div>
    );
  }
  if (!barn) return null;

  const cols = barn.cols;
  const midRow = Math.ceil(barn.rows / 2);

  const isoPens: IsoPenInput[] = barn.pens.map((pen) => {
    const base = { id: pen.id, row: pen.row, col: pen.col, code: pen.code };
    const mother = showMotherData ? penMotherMap.get(pen.id) ?? null : null;
    const batch = showBatchData ? penBatchMap.get(pen.id) ?? null : null;
    if (mother) {
      return { ...base, kind: getMotherStyleKey(mother) as IsoKind, label: mother.earTag, sub: getMotherCycleLabel(mother) ?? pen.code, action: "Abrir ficha de la madre" };
    }
    if (batch) {
      return { ...base, kind: "occupied", label: batch.code, sub: batch.currentQuantity + " anim.", action: "Abrir lote" };
    }
    const kind: IsoKind = pen.status === "maintenance" ? "maintenance" : pen.status === "occupied" ? "occupied" : "empty";
    return { ...base, kind, label: pen.code, sub: null, action: allowEmptyBatchClick && pen.status === "empty" ? "Crear lote aquí" : null };
  });

  const grid: (PenRow | null)[][] = Array.from({ length: barn.rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const row = r + 1;
      const col = c + 1;
      return barn.pens.find((p) => p.row === row && p.col === col) ?? null;
    }),
  );

  const total = barn.pens.filter((p) => p.status !== "maintenance").length;
  const occupied = barn.pens.filter((p) => p.status === "occupied").length;
  const withMother = showMotherData
    ? barn.pens.filter((p) => penMotherMap.has(p.id)).length
    : null;
  const withBatch = showBatchData
    ? barn.pens.filter((p) => penBatchMap.has(p.id)).length
    : null;
  const weanReady = showMotherData
    ? barn.pens.filter((p) => {
        const m = penMotherMap.get(p.id);
        return m != null && getMotherStyleKey(m) === "motherWeanReady";
      }).length
    : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>
            <span className="font-semibold tabular-nums text-foreground">{occupied}/{total}</span> jaulas ocupadas
          </span>
          {withMother !== null && (
            <span>
              <span className="font-semibold tabular-nums text-success-soft-foreground">{withMother}</span> madres
            </span>
          )}
          {weanReady > 0 && (
            <span>
              <span className="font-semibold tabular-nums text-accent-soft-foreground">{weanReady}</span> por destetar
            </span>
          )}
          {withBatch !== null && (
            <span>
              <span className="font-semibold tabular-nums text-info-soft-foreground">{withBatch}</span> lotes
            </span>
          )}
        </div>
        <span className="hidden h-4 w-px bg-border lg:block" />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {showMotherData && (
          <>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-success-soft border-border" />
              S/ciclo
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-warning-soft border-border" />
              Gestando
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-info-soft border-border" />
              Lactando
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-accent-soft border-border" />
              Destetar
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-danger-soft border-border" />
              Madre baja
            </span>
          </>
        )}
        {showBatchData && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm border bg-info-soft border-border" />
            Con lote
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border bg-muted border-border" />
          Vacía
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border bg-warning-soft border-border" />
          Mantenimiento
        </span>
      </div>

        <div className="ml-auto">
      <div className="inline-flex w-fit rounded-md border p-0.5 text-xs">
        {([["plano", "Plano"], ["3d", "Vista 3D"]] as const).map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={[
              "cursor-pointer rounded px-3 py-1 font-medium transition-colors",
              view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            ].join(" ")}
          >
            {label}
          </button>
        ))}
      </div>
        </div>
      </div>

      {view === "3d" ? (
        <Barn3D
          rows={barn.rows}
          cols={barn.cols}
          pens={isoPens}
          onPenClick={(id) => {
            const pen = barn.pens.find((p) => p.id === id);
            if (pen) onPenClick(pen);
          }}
        />
      ) : (
      <div className="flex min-h-[340px] flex-col overflow-x-auto rounded-lg border bg-muted/20 p-3 md:h-[calc(100svh-19rem)]">
        <div
          className="grid gap-2 mb-1 pl-8"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(80px, 1fr))` }}
        >
          {Array.from({ length: cols }, (_, c) => (
            <div key={c} className="text-center text-[10px] text-muted-foreground font-medium">
              C{c + 1}
            </div>
          ))}
        </div>

        <div className="flex flex-1 flex-col gap-2">
          {grid.map((rowPens, ri) => {
            const showAisle = ri === midRow - 1 && barn.rows > 1;
            return (
              <div key={ri} className="flex flex-1 flex-col">
                <div className="flex flex-1 items-stretch gap-2">
                  <div className="w-6 shrink-0 text-center text-[10px] text-muted-foreground font-medium">
                    F{ri + 1}
                  </div>
                  <div
                    className="grid gap-2 flex-1"
                    style={{ gridTemplateColumns: `repeat(${cols}, minmax(80px, 1fr))` }}
                  >
                    {rowPens.map((pen, ci) =>
                      pen ? (
                        <PenCell
                          key={pen.id}
                          pen={pen}
                          mother={penMotherMap.get(pen.id) ?? null}
                          batch={penBatchMap.get(pen.id) ?? null}
                          showMotherData={showMotherData}
                          showBatchData={showBatchData}
                          allowEmptyBatchClick={allowEmptyBatchClick}
                          onClick={() => onPenClick(pen)}
                        />
                      ) : (
                        <div
                          key={ci}
                          className="min-h-[72px] rounded-md border border-dashed border-border"
                        />
                      ),
                    )}
                  </div>
                </div>

                {showAisle && (
                  <div className="flex items-center gap-2 my-2 pl-8">
                    <div className="flex-1 border-t-2 border-dashed border-muted-foreground/20" />
                    <span className="text-[10px] text-muted-foreground/50 whitespace-nowrap px-2 uppercase tracking-widest">
                      Pasillo
                    </span>
                    <div className="flex-1 border-t-2 border-dashed border-muted-foreground/20" />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col items-center gap-1 text-muted-foreground/60">
          <DoorOpen className="size-5" />
          <span className="text-[10px] uppercase tracking-widest">Entrada</span>
        </div>
      </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

type NewBatchTarget = { pen: PenRow; environmentId: string };

export function MonitorPage() {
  const envTypes = useEnvTypes();
  const [selectedType, setSelectedType] = useState<EnvironmentType>("MATERNITY");
  const [pickedEnvId, setSelectedEnvId] = useState<string | null>(null);
  const [pickedBarnId, setSelectedBarnId] = useState<string | null>(null);
  const [motherTarget, setMotherTarget] = useState<AnimalRow | null>(null);
  const [batchTarget, setBatchTarget] = useState<BatchRow | null>(null);
  const [newBatchTarget, setNewBatchTarget] = useState<NewBatchTarget | null>(null);

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;

  // Vista: plano de la granja (si ya se dibujó) o por ambiente. Al abrir un galpón desde el plano se pasa a "ambientes".
  const [mode, setMode] = useState<"plano" | "ambientes" | null>(null);
  const [cameFromMap, setCameFromMap] = useState(false);
  const { data: sitePlan, isLoading: planLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["site-plan", farmId],
    queryFn: () => getSitePlan(farmId!),
  });
  const hasPlan = (sitePlan?.items.length ?? 0) > 0;
  const viewMode = mode ?? (hasPlan ? "plano" : "ambientes");

  function openBarnFromMap(t: OpenBarnTarget) {
    setSelectedType(t.environmentType);
    setSelectedEnvId(t.environmentId);
    setSelectedBarnId(t.barnId);
    setCameFromMap(true);
    setMode("ambientes");
  }

  const { data: environments, isLoading: envsLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId!),
  });

  const filteredEnvs = useMemo(
    () => (environments ?? []).filter((e) => e.type === selectedType),
    [environments, selectedType],
  );
  // Sin elección explícita se usa el primer ambiente del tipo (y el primer galpón): no hay que "volver a elegir".
  const selectedEnvId = filteredEnvs.find((e) => e.id === pickedEnvId)?.id ?? filteredEnvs[0]?.id ?? null;

  const { data: barns, isLoading: barnsLoading } = useQuery({
    enabled: !!farmId && !!selectedEnvId,
    queryKey: ["barns", farmId, selectedEnvId],
    queryFn: () => listBarns(farmId!, selectedEnvId!),
  });

  const selectedBarnId = barns?.find((b) => b.id === pickedBarnId)?.id ?? barns?.[0]?.id ?? null;

  const { data: mothers } = useQuery({
    enabled: !!farmId,
    queryKey: ["animals", farmId, "MOTHER"],
    queryFn: () => listAnimals(farmId!, { type: "MOTHER" }),
  });

  const isBatchSection = BATCH_SECTION_TYPES.includes(selectedType);

  const { data: batches } = useQuery({
    enabled: !!farmId && isBatchSection && !!selectedEnvId,
    queryKey: ["batches", farmId, "ACTIVE", selectedEnvId],
    queryFn: () => listBatches(farmId!, { status: "ACTIVE", environmentId: selectedEnvId! }),
  });

  const { data: pendingWeanings = [] } = useQuery({
    enabled: !!farmId && selectedType === "NURSERY",
    queryKey: ["pending-weanings", farmId],
    queryFn: () => listPendingWeanings(farmId!),
  });

  const penMotherMap = useMemo(() => {
    const map = new Map<string, AnimalRow>();
    for (const m of mothers ?? []) {
      if (m.penId) map.set(m.penId, m);
    }
    return map;
  }, [mothers]);

  const penBatchMap = useMemo(() => {
    const map = new Map<string, BatchRow>();
    for (const b of batches ?? []) {
      if (b.penId) map.set(b.penId, b);
    }
    return map;
  }, [batches]);

  const unassignedBatches = useMemo(
    () => (batches ?? []).filter((b) => !b.penId),
    [batches],
  );

  const selectedEnv = filteredEnvs.find((e) => e.id === selectedEnvId);

  function handleTypeChange(type: EnvironmentType) {
    setSelectedType(type);
    setSelectedEnvId(null);
    setSelectedBarnId(null);
    setNewBatchTarget(null);
  }

  function handleEnvSelect(envId: string) {
    setSelectedEnvId(envId);
    setSelectedBarnId(null);
    setNewBatchTarget(null);
  }

  function handlePenClick(pen: PenRow) {
    const mother = penMotherMap.get(pen.id) ?? null;
    const batch = penBatchMap.get(pen.id) ?? null;

    if (showMotherData && mother) {
      setMotherTarget(mother);
    } else if (showBatchData && batch) {
      setBatchTarget(batch);
    } else if (showBatchData && pen.status === "empty" && selectedEnvId) {
      setNewBatchTarget({ pen, environmentId: selectedEnvId });
    }
  }

  // Las madres viven en reproducción, cuarentena y maternidad (todo lo que no es sección de lotes).
  const showMotherData = !isBatchSection;
  const showBatchData = isBatchSection;

  return (
    <div className="flex flex-col gap-3">
      <PageHeader
        title="Monitor"
        description={viewMode === "plano" ? "Plano 3D de la granja: toca un ambiente o galpón para acercarte" : "Estado de las jaulas por ambiente"}
        actions={
          <div className="flex items-center gap-0.5 rounded-md border p-0.5">
            {([["plano", "Plano", MapIcon], ["ambientes", "Por ambiente", LayoutGrid]] as const).map(([m, label, Icon]) => (
              <Button
                key={m}
                type="button"
                variant="ghost"
                size="sm"
                className={["h-7 px-3 text-xs", viewMode === m ? "bg-accent text-foreground" : ""].join(" ")}
                onClick={() => { setMode(m); if (m === "plano") setCameFromMap(false); }}
              >
                <Icon className="size-3.5" />{label}
              </Button>
            ))}
          </div>
        }
      />

      {viewMode === "plano" ? (
        planLoading || !farmId ? (
          <Skeleton className="h-[60vh] w-full" />
        ) : (
          <SiteMapExplorer
            farmId={farmId}
            canEdit={canMe(me, "infrastructure.manage")}
            onOpenBarn={openBarnFromMap}
            onOpenMother={setMotherTarget}
            onOpenBatch={setBatchTarget}
          />
        )
      ) : (
      <>
      {cameFromMap && (
        <button
          type="button"
          onClick={() => { setMode("plano"); setCameFromMap(false); }}
          className="flex w-fit cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Volver al plano de la granja
        </button>
      )}

      <Tabs value={selectedType} onValueChange={(v) => handleTypeChange(v as EnvironmentType)}>
        <TabsList className="h-8 flex-wrap gap-0.5">
          {envTypes.map((t) => (
            <TabsTrigger key={t} value={t} className="text-xs">
              {ENV_TYPE_LABELS[t]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {envsLoading ? (
          <Skeleton className="h-7 w-48 rounded-md" />
        ) : filteredEnvs.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            No hay ambientes de {ENV_TYPE_LABELS[selectedType].toLowerCase()} registrados.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Ambiente</span>
            {filteredEnvs.length === 1 && (
              <span className="text-xs font-medium">{filteredEnvs[0].name ?? filteredEnvs[0].code}</span>
            )}
            {filteredEnvs.length > 1 && filteredEnvs.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => handleEnvSelect(env.id)}
                className={[
                  "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  selectedEnvId === env.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-accent",
                ].join(" ")}
              >
                {env.name ?? env.code}
              </button>
            ))}
          </div>
        )}

        {selectedEnvId && (
          <>
            <span className="hidden h-4 w-px bg-border sm:block" />
            {barnsLoading ? (
              <Skeleton className="h-7 w-32 rounded-md" />
            ) : !barns?.length ? (
              <p className="text-xs text-muted-foreground">Este ambiente no tiene galpones registrados.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Galpón</span>
                {barns.length === 1 && (
                  <span className="text-xs font-medium">
                    {barns[0].name ?? barns[0].code}
                    <span className="ml-1 text-muted-foreground">({barns[0]._count.pens})</span>
                  </span>
                )}
                {barns.length > 1 && barns.map((barn) => (
                  <button
                    key={barn.id}
                    type="button"
                    onClick={() => setSelectedBarnId(barn.id)}
                    className={[
                      "cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                      selectedBarnId === barn.id
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-accent",
                    ].join(" ")}
                  >
                    {barn.name ?? barn.code}
                    <span className="ml-1 opacity-60">({barn._count.pens})</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {selectedType === "NURSERY" && selectedEnvId && pendingWeanings.length > 0 && (
        <PendingWeaningsBanner items={pendingWeanings} />
      )}

      {selectedBarnId && farmId && (
        <BarnFloorPlan
          farmId={farmId}
          barnId={selectedBarnId}
          penMotherMap={penMotherMap}
          penBatchMap={penBatchMap}
          showMotherData={showMotherData}
          showBatchData={showBatchData}
          allowEmptyBatchClick={showBatchData}
          onPenClick={handlePenClick}
        />
      )}

      {selectedEnvId && showBatchData && (
        <UnassignedBatches batches={unassignedBatches} onBatchClick={setBatchTarget} />
      )}

      </>
      )}

      {motherTarget && farmId && (
        <MotherDetailDialog
          animal={motherTarget}
          farmId={farmId}
          onClose={() => setMotherTarget(null)}
        />
      )}

      {batchTarget && farmId && (
        <BatchDetailDialog
          batch={batchTarget}
          farmId={farmId}
          onClose={() => setBatchTarget(null)}
        />
      )}

      {newBatchTarget && farmId && selectedEnv && (
        <MonitorNewBatchDialog
          farmId={farmId}
          environmentId={newBatchTarget.environmentId}
          environmentType={selectedEnv.type}
          pen={newBatchTarget.pen}
          pendingWeanings={pendingWeanings}
          onClose={() => setNewBatchTarget(null)}
        />
      )}
    </div>
  );
}
