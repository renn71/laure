"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DoorOpen, MonitorIcon, Package } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { fetchMe } from "@/features/auth/lib/fetch-me";
import { listEnvironments, listBarns, getBarn } from "@/features/infrastructure/lib/api";
import {
  ENV_TYPE_LABELS, ENV_TYPES, PEN_STATUS_LABELS,
  type EnvironmentType, type PenRow,
} from "@/features/infrastructure/types";

import { listBatches, listPendingWeanings } from "@/features/batches/lib/api";
import { BatchDetailDialog } from "@/features/batches/components/batch-detail-dialog";
import { BATCH_ORIGIN_LABELS } from "@/features/batches/types";
import type { BatchRow } from "@/features/batches/types";

import { listAnimals } from "../lib/api";
import { ANIMAL_STATUS_LABELS } from "../types";
import type { AnimalRow } from "../types";
import { MotherDetailDialog } from "./mother-detail-dialog";
import { PendingWeaningsBanner } from "./pending-weanings-banner";
import { MonitorNewBatchDialog } from "./monitor-new-batch-dialog";

const BATCH_SECTION_TYPES: EnvironmentType[] = ["NURSERY", "REARING", "FINISHING"];

// ── Mother cycle styling ──────────────────────────────────────────────────────

const PEN_CELL_STYLES: Record<string, string> = {
  motherAlive:     "bg-green-50 border-green-300 hover:bg-green-100 cursor-pointer dark:bg-green-950/40 dark:border-green-700 dark:hover:bg-green-900/50",
  motherGestating: "bg-amber-50 border-amber-300 hover:bg-amber-100 cursor-pointer dark:bg-amber-950/40 dark:border-amber-700 dark:hover:bg-amber-900/50",
  motherLactating: "bg-blue-50 border-blue-300 hover:bg-blue-100 cursor-pointer dark:bg-blue-950/40 dark:border-blue-700 dark:hover:bg-blue-900/50",
  motherWeanReady: "bg-violet-50 border-violet-300 hover:bg-violet-100 cursor-pointer dark:bg-violet-950/40 dark:border-violet-700 dark:hover:bg-violet-900/50",
  motherOther:     "bg-rose-50 border-rose-300 hover:bg-rose-100 cursor-pointer dark:bg-rose-950/40 dark:border-rose-700 dark:hover:bg-rose-900/50",
  occupied:        "bg-blue-50 border-blue-200 hover:bg-blue-100 cursor-pointer dark:bg-blue-950/30 dark:border-blue-800 dark:hover:bg-blue-900/40",
  emptyClickable:  "bg-slate-50 border-slate-200 hover:bg-slate-100 cursor-pointer dark:bg-slate-900/40 dark:border-slate-700 dark:hover:bg-slate-800/60",
  empty:           "bg-slate-50 border-slate-200 dark:bg-slate-900/40 dark:border-slate-700",
  maintenance:     "bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-700",
};

const CYCLE_LABEL_COLORS: Record<string, string> = {
  motherAlive:     "text-green-700 dark:text-green-400",
  motherGestating: "text-amber-700 dark:text-amber-400",
  motherLactating: "text-blue-700 dark:text-blue-400",
  motherWeanReady: "text-violet-700 dark:text-violet-400",
  motherOther:     "text-rose-700 dark:text-rose-400",
};

function getMotherStyleKey(mother: AnimalRow): string {
  if (mother.status !== "ALIVE") return "motherOther";
  const cycle = mother.reproductiveCycles?.[0];
  if (!cycle || cycle.status === "OPEN") return "motherAlive";
  if (cycle.status === "GESTATING") return "motherGestating";
  if (cycle.status === "LACTATING") {
    const days = cycle.actualFarrowDate
      ? Math.floor((Date.now() - new Date(cycle.actualFarrowDate).getTime()) / 86_400_000)
      : 0;
    return days >= 21 ? "motherWeanReady" : "motherLactating";
  }
  return "motherAlive";
}

function getMotherCycleLabel(mother: AnimalRow): string | null {
  if (mother.status !== "ALIVE") return null;
  const cycle = mother.reproductiveCycles?.[0];
  if (!cycle || cycle.status === "OPEN") return null;
  if (cycle.status === "GESTATING") {
    if (cycle.expectedFarrowDate) {
      const days = Math.ceil((new Date(cycle.expectedFarrowDate).getTime() - Date.now()) / 86_400_000);
      return days > 0 ? `~${days}d` : "parto!";
    }
    return "gest.";
  }
  if (cycle.status === "LACTATING" && cycle.actualFarrowDate) {
    const days = Math.floor((Date.now() - new Date(cycle.actualFarrowDate).getTime()) / 86_400_000);
    return days >= 21 ? "DESTETAR" : `lact.${days}d`;
  }
  return null;
}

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
        "flex flex-col items-start justify-between rounded-md border p-2 text-left transition-colors min-h-[88px] w-full",
        PEN_CELL_STYLES[styleKey],
        !isClickable && "cursor-default",
      ].join(" ")}
    >
      <span className="font-mono text-xs font-semibold text-foreground/80">{pen.code}</span>

      <div className="flex-1 flex flex-col justify-center w-full py-1">
        {showMotherData && mother ? (
          <>
            <span className="font-mono text-sm font-bold leading-tight">{mother.earTag}</span>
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
            <span className="font-mono text-xs font-bold leading-tight truncate w-full">{batch.code}</span>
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
              <p className="font-mono font-semibold text-sm truncate">{b.code}</p>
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
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground">{occupied}</span>/{total} jaulas ocupadas
        </span>
        {withMother !== null && (
          <span className="text-muted-foreground">
            <span className="font-semibold text-green-600">{withMother}</span> madres activas
          </span>
        )}
        {weanReady > 0 && (
          <span className="text-muted-foreground">
            <span className="font-semibold text-violet-600">{weanReady}</span> destetar
          </span>
        )}
        {withBatch !== null && (
          <span className="text-muted-foreground">
            <span className="font-semibold text-blue-600">{withBatch}</span> lotes en jaula
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {showMotherData && (
          <>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-green-50 border-green-300 dark:bg-green-950/40 dark:border-green-700" />
              S/ciclo
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:border-amber-700" />
              Gestando
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-blue-50 border-blue-300 dark:bg-blue-950/40 dark:border-blue-700" />
              Lactando
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-violet-50 border-violet-300 dark:bg-violet-950/40 dark:border-violet-700" />
              Destetar
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm border bg-rose-50 border-rose-300 dark:bg-rose-950/40 dark:border-rose-700" />
              Madre baja
            </span>
          </>
        )}
        {showBatchData && (
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm border bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800" />
            Con lote
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border bg-slate-50 border-slate-200 dark:bg-slate-900/40 dark:border-slate-700" />
          Vacía
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-700" />
          Mantenimiento
        </span>
      </div>

      <div className="rounded-lg border-2 border-muted bg-muted/20 p-4 overflow-x-auto">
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

        <div className="space-y-2">
          {grid.map((rowPens, ri) => {
            const showAisle = ri === midRow - 1 && barn.rows > 1;
            return (
              <div key={ri}>
                <div className="flex items-center gap-2">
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
                          className="min-h-[88px] rounded-md border border-dashed border-slate-200 dark:border-slate-700"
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
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

type NewBatchTarget = { pen: PenRow; environmentId: string };

export function MonitorPage() {
  const [selectedType, setSelectedType] = useState<EnvironmentType>("MATERNITY");
  const [selectedEnvId, setSelectedEnvId] = useState<string | null>(null);
  const [selectedBarnId, setSelectedBarnId] = useState<string | null>(null);
  const [motherTarget, setMotherTarget] = useState<AnimalRow | null>(null);
  const [batchTarget, setBatchTarget] = useState<BatchRow | null>(null);
  const [newBatchTarget, setNewBatchTarget] = useState<NewBatchTarget | null>(null);

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;

  const { data: environments, isLoading: envsLoading } = useQuery({
    enabled: !!farmId,
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId!),
  });

  const { data: barns, isLoading: barnsLoading } = useQuery({
    enabled: !!farmId && !!selectedEnvId,
    queryKey: ["barns", farmId, selectedEnvId],
    queryFn: () => listBarns(farmId!, selectedEnvId!),
  });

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

  const filteredEnvs = useMemo(
    () => (environments ?? []).filter((e) => e.type === selectedType),
    [environments, selectedType],
  );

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

  const showMotherData = selectedType === "MATERNITY";
  const showBatchData = isBatchSection;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center gap-3">
        <MonitorIcon className="size-5 text-muted-foreground" />
        <h1 className="text-xl font-semibold">Monitor</h1>
      </div>

      <Tabs value={selectedType} onValueChange={(v) => handleTypeChange(v as EnvironmentType)}>
        <TabsList className="flex-wrap h-auto gap-1">
          {ENV_TYPES.map((t) => (
            <TabsTrigger key={t} value={t} className="text-xs">
              {ENV_TYPE_LABELS[t]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div>
        <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wider font-medium">
          Ambientes · {ENV_TYPE_LABELS[selectedType]}
        </p>

        {envsLoading ? (
          <div className="flex gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-40 rounded-lg" />
            ))}
          </div>
        ) : filteredEnvs.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4">
            No hay ambientes de {ENV_TYPE_LABELS[selectedType].toLowerCase()} registrados.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {filteredEnvs.map((env) => (
              <Card
                key={env.id}
                onClick={() => handleEnvSelect(env.id)}
                className={[
                  "w-44 cursor-pointer transition-all hover:shadow-md",
                  selectedEnvId === env.id
                    ? "border-primary ring-2 ring-primary/20"
                    : "hover:border-primary/40",
                ].join(" ")}
              >
                <CardContent className="px-4 py-3 space-y-1">
                  <p className="font-semibold text-sm truncate">{env.name ?? env.code}</p>
                  <p className="font-mono text-xs text-muted-foreground">{env.code}</p>
                  <p className="text-xs text-muted-foreground">
                    {env.barns.length} {env.barns.length === 1 ? "galpón" : "galpones"}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {selectedType === "NURSERY" && selectedEnvId && pendingWeanings.length > 0 && (
        <PendingWeaningsBanner items={pendingWeanings} />
      )}

      {selectedEnvId && (
        <div>
          <p className="text-xs text-muted-foreground mb-3 uppercase tracking-wider font-medium">
            Galpones{selectedEnv ? ` · ${selectedEnv.name ?? selectedEnv.code}` : ""}
          </p>

          {barnsLoading ? (
            <div className="flex gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-24 rounded-md" />
              ))}
            </div>
          ) : !barns?.length ? (
            <p className="text-sm text-muted-foreground py-2">
              Este ambiente no tiene galpones registrados.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {barns.map((barn) => (
                <button
                  key={barn.id}
                  type="button"
                  onClick={() => setSelectedBarnId(barn.id)}
                  className={[
                    "rounded-md border px-4 py-1.5 text-sm font-medium transition-colors",
                    selectedBarnId === barn.id
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-input hover:bg-accent hover:text-accent-foreground",
                  ].join(" ")}
                >
                  {barn.name ?? barn.code}
                  <span className="ml-1.5 text-xs opacity-60">({barn._count.pens})</span>
                </button>
              ))}
            </div>
          )}
        </div>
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
