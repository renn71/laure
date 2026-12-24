"use client";

import { fmtQty } from "@/lib/format";
import { useAccess } from "@/features/access/hooks/use-access";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Activity, ArrowRightLeft, Gauge, Hash, MapPin, Package2, Pill, Scale, ScrollText, Trash2, Utensils, TrendingUp,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { listObservations } from "@/features/observations/lib/api";
import { listConsumptions } from "@/features/food/lib/api";
import { OBSERVATION_TYPE_LABELS } from "@/features/observations/types";
import { ENV_TYPE_LABELS } from "@/features/infrastructure/types";

import { getBatch, deleteBatchWeight, listBatchWeights, listBatchActivity, getBatchPerformance } from "../lib/api";
import { getBatchEconomics } from "@/features/sales/lib/api";
import {
  BATCH_ORIGIN_LABELS,
  BATCH_STATUS_LABELS,
} from "../types";
import type { BatchActivityAction, BatchRow, BatchStatus } from "../types";

// ── helpers ───────────────────────────────────────────────────────────────────

const STATUS_VARIANT: Record<BatchStatus, "success" | "default" | "secondary" | "outline"> = {
  ACTIVE: "success",
  TRANSFERRED: "default",
  SOLD: "secondary",
  CLOSED: "outline",
};

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}
function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}
function daysAgo(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right">{value ?? <span className="text-muted-foreground">—</span>}</span>
    </div>
  );
}

function SectionSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 py-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-6 w-full" />
      ))}
    </div>
  );
}

function EmptyRows({ message }: { message: string }) {
  return <p className="py-6 text-center text-sm text-muted-foreground">{message}</p>;
}

// ── Tabs ──────────────────────────────────────────────────────────────────────

function BasicTab({ batch }: { batch: BatchRow }) {
  const { isOn } = useAccess();
  const days = daysAgo(batch.entryDate);
  return (
    <div className="divide-y">
      <InfoRow label="Código" value={<span className="font-mono">{batch.code}</span>} />
      <InfoRow label="Estado" value={
        <Badge variant={STATUS_VARIANT[batch.status]}>
          {BATCH_STATUS_LABELS[batch.status]}
        </Badge>
      } />
      <InfoRow label="Origen" value={BATCH_ORIGIN_LABELS[batch.origin]} />
      {isOn("quarantine") && batch.quarantineUntil && new Date(batch.quarantineUntil) > new Date() && (
        <InfoRow label="Cuarentena" value={<span className="text-amber-600">hasta el {new Date(batch.quarantineUntil).toLocaleDateString("es-BO")}</span>} />
      )}
      {isOn("withdrawal") && batch.withdrawalUntil && new Date(batch.withdrawalUntil) > new Date() && (
        <InfoRow label="Retiro sanitario" value={<span className="text-amber-600">hasta el {new Date(batch.withdrawalUntil).toLocaleDateString("es-BO")}</span>} />
      )}
      <InfoRow label="Sección" value={
        <span>{batch.environment.name ?? batch.environment.code}
          <span className="text-muted-foreground ml-1 text-xs">({ENV_TYPE_LABELS[batch.environment.type]})</span>
        </span>
      } />
      <InfoRow label="Jaula" value={batch.pen ? <span className="font-mono">{batch.pen.code}</span> : null} />
      <InfoRow label="Cantidad actual" value={
        <span>
          {batch.currentQuantity} animales
          {batch.currentQuantity !== batch.initialQuantity && (
            <span className="text-muted-foreground text-xs ml-1">(inicial: {batch.initialQuantity})</span>
          )}
        </span>
      } />
      <InfoRow label="Bajas" value={
        batch.initialQuantity - batch.currentQuantity > 0
          ? <span className="text-destructive">{batch.initialQuantity - batch.currentQuantity}</span>
          : "0"
      } />
      <InfoRow label="Peso prom. entrada" value={batch.avgEntryWeightKg != null ? `${batch.avgEntryWeightKg.toFixed(2)} kg` : null} />
      <InfoRow label="Peso prom. actual" value={batch.avgCurrentWeightKg != null ? `${batch.avgCurrentWeightKg.toFixed(2)} kg` : null} />
      <InfoRow label="Ganancia de peso" value={
        batch.avgEntryWeightKg != null && batch.avgCurrentWeightKg != null
          ? <span className="text-success-soft-foreground font-semibold">
              +{(batch.avgCurrentWeightKg - batch.avgEntryWeightKg).toFixed(2)} kg
            </span>
          : null
      } />
      <InfoRow label="Fecha de ingreso" value={
        <span>{formatDate(batch.entryDate)} <span className="text-muted-foreground text-xs">({days}d)</span></span>
      } />
      {batch.motherAnimal && (
        <InfoRow label="Madre (destete)" value={<span className="font-mono">{batch.motherAnimal.earTag}</span>} />
      )}
      {batch.sourceBatch && (
        <InfoRow label="Lote origen" value={<span className="font-mono">{batch.sourceBatch.code}</span>} />
      )}
      <InfoRow label="Notas" value={batch.notes} />
      <InfoRow label="Creado" value={formatDateTime(batch.createdAt)} />
      <InfoRow label="Última actualización" value={formatDateTime(batch.updatedAt)} />
    </div>
  );
}

function WeightsTab({ farmId, batchId }: { farmId: string; batchId: string }) {
  const { can } = useAccess();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["batch-weights", farmId, batchId],
    queryFn: () => listBatchWeights(farmId, batchId),
  });

  const del = useMutation({
    mutationFn: (wid: string) => deleteBatchWeight(farmId, batchId, wid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batch-weights", farmId, batchId] });
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      toast.success("Registro eliminado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return <EmptyRows message="Sin registros de peso" />;

  return (
    <div className="divide-y text-sm">
      {data.map((w) => (
        <div key={w.id} className="flex items-center justify-between gap-3 py-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold">{w.avgWeightKg.toFixed(2)} kg</span>
              <span className="text-muted-foreground text-xs">· {fmtQty(w.quantity)} animales</span>
            </div>
            {w.notes && <p className="text-xs text-muted-foreground truncate">{w.notes}</p>}
            {w.user && (
              <p className="text-xs text-muted-foreground">{w.user.firstName} {w.user.lastName}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(w.recordedAt)}</span>
            {can("batches.lots.weigh") && <Button
              size="icon"
              variant="ghost"
              className="h-6 w-6 text-muted-foreground hover:text-destructive"
              onClick={() => del.mutate(w.id)}
              disabled={del.isPending}
            >
              <Trash2 className="size-3" />
            </Button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function FoodTab({ farmId, penId }: { farmId: string; penId: string | null }) {
  const { data, isLoading } = useQuery({
    enabled: !!penId,
    queryKey: ["food-consumptions", farmId, penId],
    queryFn: () => listConsumptions(farmId, undefined, penId!),
  });

  if (!penId) return <EmptyRows message="El lote no está asignado a ninguna jaula" />;
  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return <EmptyRows message="Sin registros de alimento para esta jaula" />;

  const totalKg = data.reduce((acc, c) => acc + c.quantityKg, 0);

  return (
    <div className="space-y-3">
      <div className="rounded-md bg-muted/50 px-3 py-2 flex justify-between text-sm">
        <span className="text-muted-foreground">Total registrado (jaula actual)</span>
        <span className="font-semibold">{totalKg.toFixed(2)} kg</span>
      </div>
      <div className="divide-y text-sm">
        {data.map((c) => (
          <div key={c.id} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="font-medium truncate">{c.bag?.item?.name ?? "—"}</p>
              {c.notes && <p className="text-xs text-muted-foreground truncate">{c.notes}</p>}
            </div>
            <div className="text-right shrink-0">
              <p className="font-medium">{fmtQty(c.quantityKg)} kg</p>
              <p className="text-xs text-muted-foreground">{formatDate(c.recordedAt)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ObservationsTab({ farmId, penId }: { farmId: string; penId: string | null }) {
  const { data, isLoading } = useQuery({
    enabled: !!penId,
    queryKey: ["observations", farmId, "pen", penId],
    queryFn: () => listObservations(farmId, { penId: penId! }),
  });

  if (!penId) return <EmptyRows message="El lote no está asignado a ninguna jaula" />;
  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return <EmptyRows message="Sin observaciones registradas para esta jaula" />;

  return (
    <div className="divide-y text-sm">
      {data.map((o) => (
        <div key={o.id} className="py-2 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline" className="text-xs">{OBSERVATION_TYPE_LABELS[o.type]}</Badge>
            <span className="text-xs text-muted-foreground">{formatDate(o.recordedAt)}</span>
          </div>
          {o.notes && <p className="text-xs mt-1">{o.notes}</p>}
        </div>
      ))}
    </div>
  );
}

// ── Activity timeline ─────────────────────────────────────────────────────────

const ACTION_ICON: Record<BatchActivityAction, React.ReactNode> = {
  CREATED:           <Hash className="size-3.5 text-info-soft-foreground" />,
  WEIGHT_RECORDED:   <Scale className="size-3.5 text-success-soft-foreground" />,
  WEIGHT_DELETED:    <Scale className="size-3.5 text-muted-foreground" />,
  TRANSFERRED:       <ArrowRightLeft className="size-3.5 text-info-soft-foreground" />,
  TRANSFER_RECEIVED: <ArrowRightLeft className="size-3.5 text-info-soft-foreground" />,
  CLOSED:            <Package2 className="size-3.5 text-muted-foreground" />,
  SOLD:              <Package2 className="size-3.5 text-success-soft-foreground" />,
  QUANTITY_UPDATED:  <Hash className="size-3.5 text-danger-soft-foreground" />,
  PEN_ASSIGNED:      <MapPin className="size-3.5 text-info-soft-foreground" />,
  FOOD_GIVEN:        <Utensils className="size-3.5 text-warning-soft-foreground" />,
  OBSERVATION_ADDED: <ScrollText className="size-3.5 text-warning-soft-foreground" />,
  TREATMENT_APPLIED: <Pill className="size-3.5 text-danger-soft-foreground" />,
  UPDATED:           <Hash className="size-3.5 text-muted-foreground" />,
};

const CLOSED_STATUS_ES: Record<string, string> = {
  SOLD: "Vendido",
  CLOSED: "Cerrado",
  TRANSFERRED: "Transferido",
};

function actionTitle(action: BatchActivityAction, details: Record<string, unknown> | null): string {
  const d = details ?? {};
  switch (action) {
    case "CREATED":
      return `Lote creado${d.origin === "WEANING" ? " por destete" : d.origin === "EXTERNAL" ? " — compra externa" : ""}${d.penCode ? ` · jaula ${d.penCode}` : ""}`;
    case "WEIGHT_RECORDED":
      return `Peso registrado: ${d.avgWeightKg} kg · ${fmtQty(d.quantity)} animales${d.prevWeightKg != null ? ` (anterior: ${d.prevWeightKg} kg)` : ""}`;
    case "WEIGHT_DELETED":
      return `Registro de peso eliminado: ${d.avgWeightKg} kg`;
    case "TRANSFERRED":
      return `Lote transferido — ${fmtQty(d.quantity)} animales`;
    case "TRANSFER_RECEIVED":
      return `Lote recibido desde ${d.fromCode ?? "—"}${d.penCode ? ` · jaula ${d.penCode}` : ""}`;
    case "CLOSED":
      return `Lote cerrado: ${CLOSED_STATUS_ES[d.status as string] ?? d.status}`;
    case "QUANTITY_UPDATED":
      return `Cantidad actualizada: ${d.prev ?? "?"} → ${d.current ?? "?"}${d.deaths ? ` (bajas: ${d.deaths})` : ""}`;
    case "PEN_ASSIGNED":
      return `Asignado a jaula ${d.penCode ?? "—"}`;
    case "FOOD_GIVEN":
      return `Alimento: ${fmtQty(d.quantityKg)} kg${d.itemName ? ` — ${d.itemName}` : ""}`;
    case "OBSERVATION_ADDED":
      return `Observación registrada${d.type ? `: ${d.type}` : ""}`;
    case "TREATMENT_APPLIED":
      return `Tratamiento: ${d.itemName ?? "—"} — ${fmtQty(d.quantity)} ${d.itemUnit ?? ""}`;
    case "UPDATED":
      return "Información actualizada";
    default:
      return action;
  }
}

function ActivityTab({ farmId, batchId }: { farmId: string; batchId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["batch-activity", farmId, batchId],
    queryFn: () => listBatchActivity(farmId, batchId),
  });

  if (isLoading) return <SectionSkeleton rows={6} />;
  if (!data?.length) return <EmptyRows message="Sin actividad registrada" />;

  let lastMonth = "";

  return (
    <div className="space-y-0">
      {data.map((ev) => {
        const date = new Date(ev.recordedAt);
        const month = date.toLocaleDateString("es", { month: "long", year: "numeric" });
        const showMonth = month !== lastMonth;
        lastMonth = month;
        const title = actionTitle(ev.action, ev.details);
        const userName = ev.user ? `${ev.user.firstName} ${ev.user.lastName}` : null;

        return (
          <div key={ev.id}>
            {showMonth && (
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground pt-4 pb-1 first:pt-0">
                {month}
              </p>
            )}
            <div className="flex gap-3 py-2 border-l-2 border-muted pl-3 ml-1">
              <div className="mt-0.5 shrink-0 size-5 rounded-full bg-muted flex items-center justify-center">
                {ACTION_ICON[ev.action]}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium leading-snug">{title}</p>
                  <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                    {date.toLocaleDateString("es", { day: "numeric", month: "short" })}
                    {" "}
                    {date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                  {userName && <span>{userName}</span>}
                  {ev.notes && <span className="truncate">· {ev.notes}</span>}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EconomicsTab({ farmId, batchId }: { farmId: string; batchId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["batch-economics", farmId, batchId],
    queryFn: () => getBatchEconomics(farmId, batchId),
  });

  if (isLoading) return <SectionSkeleton rows={4} />;
  if (!data) return <EmptyRows message="Sin datos de economía" />;

  const { costs, sales } = data as {
    costs: { totalCostBob: number; foodCostBob: number; medicineCostBob: number; expenseCostBob: number; originCostBob?: number; costPerHeadBob: number | null; missingUnitCosts: boolean };
    sales: Array<{ revenueBob: number; marginBob: number; marginPerHeadBob: number | null; computedAt: string }>;
  };

  return (
    <div className="space-y-4 text-sm">
      {costs.missingUnitCosts && (
        <p className="text-warning-soft-foreground text-xs">Registre costos unitarios en almacén para cifras completas.</p>
      )}
      <div className="rounded-md border p-3 space-y-1">
        <p className="font-medium">Costos acumulados</p>
        <InfoRow label="Alimento" value={`${costs.foodCostBob.toFixed(2)} Bs`} />
        <InfoRow label="Medicina" value={`${costs.medicineCostBob.toFixed(2)} Bs`} />
        <InfoRow label="Gastos del lote" value={`${(costs.expenseCostBob ?? 0).toFixed(2)} Bs`} />
        <InfoRow label="Costo de la cría (madre)" value={`${(costs.originCostBob ?? 0).toFixed(2)} Bs`} />
        <InfoRow label="Total" value={`${costs.totalCostBob.toFixed(2)} Bs`} />
        <InfoRow label="Por cabeza" value={costs.costPerHeadBob != null ? `${costs.costPerHeadBob.toFixed(2)} Bs` : "—"} />
      </div>
      {sales.length > 0 ? (
        <div className="rounded-md border p-3 space-y-2">
          <p className="font-medium">Ventas</p>
          {sales.map((s, i) => (
            <div key={i} className="text-xs border-t pt-2 first:border-0 first:pt-0">
              <InfoRow label="Ingreso" value={`${s.revenueBob.toFixed(2)} Bs`} />
              <InfoRow label="Margen" value={`${s.marginBob.toFixed(2)} Bs`} />
              <InfoRow label="Fecha" value={formatDate(s.computedAt)} />
            </div>
          ))}
        </div>
      ) : (
        <EmptyRows message="Sin venta registrada para este lote" />
      )}
    </div>
  );
}

function DerivedTab({
  farmId,
  batchId,
}: {
  farmId: string;
  batchId: string;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["batch-detail", farmId, batchId],
    queryFn: () => getBatch(farmId, batchId),
  });

  if (isLoading) return <SectionSkeleton rows={2} />;
  if (!data?.derivedBatches?.length) return <EmptyRows message="Sin lotes derivados por transferencia" />;

  return (
    <div className="divide-y text-sm">
      {data.derivedBatches.map((b) => (
        <div key={b.id} className="flex items-center justify-between py-2">
          <span className="font-mono font-medium">{b.code}</span>
          <Badge variant={STATUS_VARIANT[b.status]}>{BATCH_STATUS_LABELS[b.status]}</Badge>
        </div>
      ))}
    </div>
  );
}

// ── Performance tab ──────────────────────────────────────────────────────────

function PerformanceTab({ farmId, batchId }: { farmId: string; batchId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["batch-performance", farmId, batchId],
    queryFn: () => getBatchPerformance(farmId, batchId),
  });
  if (isLoading) return <SectionSkeleton rows={3} />;
  if (isError || !data) return <EmptyRows message="No se pudo calcular el rendimiento" />;
  const fmt = (v: number | null, suffix = "", digits = 2) =>
    v == null ? "—" : `${v.toLocaleString("es-BO", { maximumFractionDigits: digits })}${suffix}`;
  const items: { label: string; value: string; hint?: string }[] = [
    { label: "Días en el lote", value: String(data.days) },
    { label: "Mortalidad", value: fmt(data.mortalityPct, " %"), hint: `${data.deaths} de ${data.initialQuantity}` },
    { label: "Ganancia diaria", value: fmt(data.adgGrams, " g/día", 0), hint: "promedio por cabeza" },
    { label: "Conversión alimenticia", value: fmt(data.feedConversion), hint: "kg alimento / kg ganado" },
    { label: "Alimento consumido", value: fmt(data.feedKg, " kg", 0) },
    { label: "Kg producidos", value: fmt(data.kgProduced, " kg", 0) },
    ...(data.totalCostBob == null ? [] : [
      { label: "Costo acumulado", value: `Bs ${fmt(data.totalCostBob)}` },
      { label: "Costo por kg producido", value: data.costPerKgProducedBob == null ? "—" : `Bs ${fmt(data.costPerKgProducedBob)}` },
    ]),
  ];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {items.map((i) => (
          <div key={i.label} className="rounded-lg border px-3 py-2">
            <p className="text-[11px] text-muted-foreground">{i.label}</p>
            <p className="text-base font-semibold tabular-nums">{i.value}</p>
            {i.hint && <p className="text-[10px] text-muted-foreground">{i.hint}</p>}
          </div>
        ))}
      </div>
      {(data.kgProduced == null || (data.costIncomplete && data.totalCostBob != null)) && (
        <p className="text-xs text-muted-foreground">
          {data.kgProduced == null ? "Registra el peso de entrada y pesajes para calcular ganancia y conversión. " : ""}
          {data.costIncomplete && data.totalCostBob != null ? "Faltan costos de alimento o medicamentos sin precio; el costo puede estar subestimado." : ""}
        </p>
      )}
    </div>
  );
}

// ── Main dialog ───────────────────────────────────────────────────────────────

export function BatchDetailDialog({
  batch,
  farmId,
  onClose,
}: {
  batch: BatchRow;
  farmId: string;
  onClose: () => void;
}) {
  const { can, canAny } = useAccess();
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <span className="font-mono text-lg">{batch.code}</span>
            <Badge variant={STATUS_VARIANT[batch.status]} className="text-xs">
              {BATCH_STATUS_LABELS[batch.status]}
            </Badge>
          </DialogTitle>
          <p className="text-sm text-muted-foreground mt-0.5">
            {batch.currentQuantity} animales · {batch.environment.name ?? batch.environment.code}
            {batch.pen && <span> · jaula {batch.pen.code}</span>}
          </p>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <Tabs defaultValue="activity">
            <TabsList className="w-full mb-4 flex-wrap h-auto gap-1">
              <TabsTrigger value="activity" className="flex items-center gap-1.5 text-xs">
                <Activity className="size-3" />Actividad
              </TabsTrigger>
              <TabsTrigger value="basic" className="flex items-center gap-1.5 text-xs">
                <Hash className="size-3" />Datos
              </TabsTrigger>
              <TabsTrigger value="weights" className="flex items-center gap-1.5 text-xs">
                <Scale className="size-3" />Pesos
              </TabsTrigger>
              {canAny(["warehouse.food.view", "warehouse.food.feed"]) && (
                <TabsTrigger value="food" className="flex items-center gap-1.5 text-xs">
                  <Utensils className="size-3" />Alimento
                </TabsTrigger>
              )}
              {can("observations.notes.view") && (
                <TabsTrigger value="observations" className="flex items-center gap-1.5 text-xs">
                  <ScrollText className="size-3" />Observaciones
                </TabsTrigger>
              )}
              <TabsTrigger value="derived" className="flex items-center gap-1.5 text-xs">
                <ArrowRightLeft className="size-3" />Transferencias
              </TabsTrigger>
              <TabsTrigger value="performance" className="flex items-center gap-1.5 text-xs">
                <Gauge className="size-3" />Rendimiento
              </TabsTrigger>
              {can("batches.lots.costs") && (
                <TabsTrigger value="economics" className="flex items-center gap-1.5 text-xs">
                  <TrendingUp className="size-3" />Economía
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="activity">
              <ActivityTab farmId={farmId} batchId={batch.id} />
            </TabsContent>
            <TabsContent value="basic">
              <BasicTab batch={batch} />
            </TabsContent>
            <TabsContent value="weights">
              <WeightsTab farmId={farmId} batchId={batch.id} />
            </TabsContent>
            <TabsContent value="food">
              <FoodTab farmId={farmId} penId={batch.penId} />
            </TabsContent>
            <TabsContent value="observations">
              <ObservationsTab farmId={farmId} penId={batch.penId} />
            </TabsContent>
            <TabsContent value="derived">
              <DerivedTab farmId={farmId} batchId={batch.id} />
            </TabsContent>
            <TabsContent value="performance">
              <PerformanceTab farmId={farmId} batchId={batch.id} />
            </TabsContent>
            <TabsContent value="economics">
              <EconomicsTab farmId={farmId} batchId={batch.id} />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
