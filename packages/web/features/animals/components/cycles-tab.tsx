"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  listCycles,
  getActiveCycle,
  createCycle,
  patchCycle,
  type ReproductiveCycle,
  type CycleStatus,
  type ServiceType,
} from "../lib/cycles-api";

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<CycleStatus, string> = {
  OPEN:      "Abierto",
  GESTATING: "Gestación",
  LACTATING: "Lactancia",
  WEANED:    "Destetado",
  FAILED:    "Fallido",
};

const STATUS_VARIANT: Record<CycleStatus, "default" | "secondary" | "success" | "outline" | "destructive"> = {
  OPEN:      "secondary",
  GESTATING: "default",
  LACTATING: "success",
  WEANED:    "outline",
  FAILED:    "destructive",
};

const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  NATURAL: "Monta natural",
  AI:      "Inseminación artificial",
};

function fmt(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function CycleStatusBadge({ status }: { status: CycleStatus }) {
  return <Badge variant={STATUS_VARIANT[status]}>{STATUS_LABELS[status]}</Badge>;
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right">{value ?? <span className="text-muted-foreground">—</span>}</span>
    </div>
  );
}

// ── Active cycle form for advancing status ────────────────────────────────────

function ActiveCyclePanel({
  farmId,
  animalId,
  cycle,
}: {
  farmId: string;
  animalId: string;
  cycle: ReproductiveCycle;
}) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  const patch = useMutation({
    mutationFn: (body: Parameters<typeof patchCycle>[3]) =>
      patchCycle(farmId, animalId, cycle.id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cycles", farmId, animalId] });
      qc.invalidateQueries({ queryKey: ["active-cycle", farmId, animalId] });
      setShowForm(false);
      setForm({});
    },
  });

  function field(key: string, label: string, type: "date" | "number" | "text" = "text") {
    return (
      <div className="flex flex-col gap-1">
        <label className="text-xs text-muted-foreground">{label}</label>
        <input
          type={type}
          value={form[key] ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          className="border rounded px-2 py-1 text-sm w-full bg-background"
        />
      </div>
    );
  }

  function toIso(val: string) {
    return val ? new Date(val).toISOString() : undefined;
  }

  function handleSubmit() {
    const body: Parameters<typeof patchCycle>[3] = {};
    if (cycle.status === "OPEN") {
      if (form.serviceDate) body.serviceDate = toIso(form.serviceDate);
      if (form.serviceType) body.serviceType = form.serviceType as ServiceType;
      if (form.boarAnimalId) body.boarAnimalId = form.boarAnimalId;
    } else if (cycle.status === "GESTATING") {
      if (form.actualFarrowDate) body.actualFarrowDate = toIso(form.actualFarrowDate);
      if (form.bornAlive) body.bornAlive = Number(form.bornAlive);
      if (form.bornDead) body.bornDead = Number(form.bornDead);
    } else if (cycle.status === "LACTATING") {
      if (form.weaningDate) body.weaningDate = toIso(form.weaningDate);
      if (form.weanedCount) body.weanedCount = Number(form.weanedCount);
      if (form.avgWeaningWeightKg) body.avgWeaningWeightKg = Number(form.avgWeaningWeightKg);
    }
    if (Object.keys(body).length) patch.mutate(body);
  }

  function markFailed() {
    patch.mutate({ status: "FAILED" });
  }

  const nextAction =
    cycle.status === "OPEN"      ? "Registrar servicio" :
    cycle.status === "GESTATING" ? "Registrar parto"    :
    cycle.status === "LACTATING" ? "Registrar destete"  : null;

  return (
    <div className="border rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">Ciclo #{cycle.cycleNumber}</span>
          <CycleStatusBadge status={cycle.status} />
        </div>
        {nextAction && (
          <Button size="sm" variant="outline" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Cancelar" : nextAction}
          </Button>
        )}
      </div>

      <div className="divide-y">
        {cycle.serviceDate && (
          <InfoRow label="Servicio" value={`${fmt(cycle.serviceDate)}${cycle.serviceType ? ` · ${SERVICE_TYPE_LABELS[cycle.serviceType]}` : ""}`} />
        )}
        {cycle.boar && <InfoRow label="Verraco" value={<span className="font-mono">{cycle.boar.earTag}</span>} />}
        {cycle.expectedFarrowDate && <InfoRow label="Parto esperado" value={fmt(cycle.expectedFarrowDate)} />}
        {cycle.actualFarrowDate && <InfoRow label="Fecha de parto" value={fmt(cycle.actualFarrowDate)} />}
        {cycle.bornAlive != null && <InfoRow label="Nacidos vivos" value={cycle.bornAlive} />}
        {cycle.bornDead != null && <InfoRow label="Nacidos muertos" value={cycle.bornDead} />}
        {cycle.avgBirthWeightKg != null && (
          <InfoRow label="Peso prom. al nacer" value={`${cycle.avgBirthWeightKg.toFixed(2)} kg`} />
        )}
        {cycle.weaningDate && <InfoRow label="Destete" value={fmt(cycle.weaningDate)} />}
        {cycle.weanedCount != null && <InfoRow label="Destetados" value={cycle.weanedCount} />}
        {cycle.avgWeaningWeightKg != null && (
          <InfoRow label="Peso prom. al destete" value={`${cycle.avgWeaningWeightKg.toFixed(1)} kg`} />
        )}
        {cycle.notes && <InfoRow label="Notas" value={cycle.notes} />}
      </div>

      {showForm && (
        <div className="space-y-3 pt-2 border-t">
          {cycle.status === "OPEN" && (
            <>
              {field("serviceDate", "Fecha de servicio", "date")}
              <div className="flex flex-col gap-1">
                <label className="text-xs text-muted-foreground">Tipo de servicio</label>
                <select
                  value={form.serviceType ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, serviceType: e.target.value }))}
                  className="border rounded px-2 py-1 text-sm bg-background"
                >
                  <option value="">Seleccionar...</option>
                  <option value="NATURAL">Monta natural</option>
                  <option value="AI">Inseminación artificial</option>
                </select>
              </div>
              {field("boarAnimalId", "ID del verraco (opcional)")}
            </>
          )}
          {cycle.status === "GESTATING" && (
            <>
              {field("actualFarrowDate", "Fecha de parto", "date")}
              {field("bornAlive", "Nacidos vivos", "number")}
              {field("bornDead", "Nacidos muertos", "number")}
            </>
          )}
          {cycle.status === "LACTATING" && (
            <>
              {field("weaningDate", "Fecha de destete", "date")}
              {field("weanedCount", "Cantidad destetada", "number")}
              {field("avgWeaningWeightKg", "Peso promedio al destete (kg)", "number")}
            </>
          )}
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={handleSubmit} disabled={patch.isPending}>
              {patch.isPending ? <RefreshCw className="size-3.5 animate-spin mr-1.5" /> : null}
              Guardar
            </Button>
            {(cycle.status === "OPEN" || cycle.status === "GESTATING") && (
              <Button size="sm" variant="ghost" className="text-destructive" onClick={markFailed} disabled={patch.isPending}>
                Marcar como fallido
              </Button>
            )}
          </div>
          {patch.isError && (
            <p className="text-xs text-destructive">{(patch.error as Error).message}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Historical cycle row ───────────────────────────────────────────────────────

function HistoryCycleRow({ cycle }: { cycle: ReproductiveCycle }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-2">
          {open ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />}
          <span className="font-medium">Ciclo #{cycle.cycleNumber}</span>
          <CycleStatusBadge status={cycle.status} />
        </div>
        <div className="flex items-center gap-3 text-muted-foreground text-xs">
          {cycle.actualFarrowDate && <span>Parto: {fmt(cycle.actualFarrowDate)}</span>}
          {cycle.bornAlive != null && <span>Vivos: {cycle.bornAlive}</span>}
          {cycle.weanedCount != null && <span>Dest.: {cycle.weanedCount}</span>}
        </div>
      </button>
      {open && (
        <div className="px-4 pb-3 divide-y border-t">
          <InfoRow label="Servicio" value={cycle.serviceDate ? `${fmt(cycle.serviceDate)}${cycle.serviceType ? ` · ${SERVICE_TYPE_LABELS[cycle.serviceType]}` : ""}` : null} />
          {cycle.boar && <InfoRow label="Verraco" value={<span className="font-mono">{cycle.boar.earTag}</span>} />}
          <InfoRow label="Parto esperado" value={fmt(cycle.expectedFarrowDate)} />
          <InfoRow label="Fecha de parto" value={fmt(cycle.actualFarrowDate)} />
          <InfoRow label="Nacidos vivos" value={cycle.bornAlive} />
          <InfoRow label="Nacidos muertos" value={cycle.bornDead} />
          <InfoRow label="Peso prom. al nacer" value={cycle.avgBirthWeightKg != null ? `${cycle.avgBirthWeightKg.toFixed(2)} kg` : null} />
          <InfoRow label="Destete" value={fmt(cycle.weaningDate)} />
          <InfoRow label="Destetados" value={cycle.weanedCount} />
          <InfoRow label="Peso prom. al destete" value={cycle.avgWeaningWeightKg != null ? `${cycle.avgWeaningWeightKg.toFixed(1)} kg` : null} />
          {cycle.notes && <InfoRow label="Notas" value={cycle.notes} />}
        </div>
      )}
    </div>
  );
}

// ── Main tab component ────────────────────────────────────────────────────────

export function CyclesTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const qc = useQueryClient();

  const { data: cycles, isLoading: loadingAll } = useQuery({
    queryKey: ["cycles", farmId, animalId],
    queryFn: () => listCycles(farmId, animalId),
  });

  const { data: activeCycle, isLoading: loadingActive } = useQuery({
    queryKey: ["active-cycle", farmId, animalId],
    queryFn: () => getActiveCycle(farmId, animalId),
  });

  const create = useMutation({
    mutationFn: () => createCycle(farmId, animalId, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cycles", farmId, animalId] });
      qc.invalidateQueries({ queryKey: ["active-cycle", farmId, animalId] });
    },
  });

  if (loadingAll || loadingActive) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  const historyCycles = (cycles ?? []).filter((c) => c.id !== activeCycle?.id);

  return (
    <div className="space-y-4">
      {/* Summary stats */}
      {(cycles?.length ?? 0) > 0 && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md border p-2">
            <p className="text-lg font-bold">{cycles!.length}</p>
            <p className="text-xs text-muted-foreground">Ciclos totales</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-lg font-bold">
              {cycles!.filter((c) => c.bornAlive != null).reduce((s, c) => s + (c.bornAlive ?? 0), 0)}
            </p>
            <p className="text-xs text-muted-foreground">Total nacidos</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-lg font-bold">
              {cycles!.filter((c) => c.weanedCount != null).reduce((s, c) => s + (c.weanedCount ?? 0), 0)}
            </p>
            <p className="text-xs text-muted-foreground">Total destetados</p>
          </div>
        </div>
      )}

      {/* Active cycle */}
      {activeCycle ? (
        <ActiveCyclePanel farmId={farmId} animalId={animalId} cycle={activeCycle} />
      ) : (
        <div className="border-dashed border-2 rounded-lg p-6 text-center space-y-2">
          <p className="text-sm text-muted-foreground">Sin ciclo activo</p>
          <Button
            size="sm"
            onClick={() => create.mutate()}
            disabled={create.isPending}
          >
            <Plus className="size-3.5 mr-1.5" />
            Iniciar nuevo ciclo
          </Button>
          {create.isError && (
            <p className="text-xs text-destructive">{(create.error as Error).message}</p>
          )}
        </div>
      )}

      {/* History */}
      {historyCycles.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Historial ({historyCycles.length})
          </p>
          {historyCycles.map((c) => (
            <HistoryCycleRow key={c.id} cycle={c} />
          ))}
        </div>
      )}

      {!activeCycle && cycles?.length === 0 && (
        <p className="text-xs text-muted-foreground text-center">
          Los eventos (observaciones, pesos, tratamientos, alimento) se vincularán automáticamente al ciclo activo.
        </p>
      )}
    </div>
  );
}
