"use client";

import { Input } from "@/components/ui/input";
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
  fosterPiglets,
  getCycleCost,
  LOSS_TYPE_LABELS,
  type ReproLossType,
  type ReproductiveCycle,
  type CycleStatus,
  type ServiceType,
} from "../lib/cycles-api";
import { useAccess } from "@/features/access/hooks/use-access";
import { listAnimals } from "../lib/api";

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
    <div className="flex justify-between gap-4 py-1 text-[13px]">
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
  const [showLoss, setShowLoss] = useState(false);
  const [lossType, setLossType] = useState<ReproLossType | "">("");
  const [showFoster, setShowFoster] = useState(false);
  const canCycle = useAccess().can("animals.mothers.cycles");
  const [nurseId, setNurseId] = useState("");
  const [fosterCount, setFosterCount] = useState("");
  const { data: lactatingMothers = [] } = useQuery({
    queryKey: ["animals", farmId, "MOTHER", "ALIVE", "nurse-candidates"],
    queryFn: () => listAnimals(farmId, { type: "MOTHER", status: "ALIVE" }),
    enabled: cycle.status === "LACTATING" && showFoster,
  });
  const nurseCandidates = lactatingMothers.filter(
    (m) => m.id !== animalId && m.reproductiveCycles?.some((c) => c.status === "LACTATING"),
  );
  const foster = useMutation({
    mutationFn: () => fosterPiglets(farmId, animalId, cycle.id, { toAnimalId: nurseId, count: parseInt(fosterCount, 10) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cycles", farmId, animalId] });
      qc.invalidateQueries({ queryKey: ["active-cycle", farmId, animalId] });
      setShowFoster(false);
      setNurseId("");
      setFosterCount("");
    },
  });
  const { data: boars = [] } = useQuery({
    queryKey: ["boars", farmId],
    queryFn: () => listAnimals(farmId, { type: "BOAR", status: "ALIVE" }),
    enabled: cycle.status === "OPEN",
  });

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
        <Input
          type={type}
          value={form[key] ?? ""}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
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
      if (form.bornMummified) body.bornMummified = Number(form.bornMummified);
    } else if (cycle.status === "LACTATING") {
      if (form.weaningDate) body.weaningDate = toIso(form.weaningDate);
      if (form.weanedCount) body.weanedCount = Number(form.weanedCount);
      if (form.preWeaningDeaths) body.preWeaningDeaths = Number(form.preWeaningDeaths);
      if (form.avgWeaningWeightKg) body.avgWeaningWeightKg = Number(form.avgWeaningWeightKg);
    }
    if (Object.keys(body).length) patch.mutate(body);
  }

  function markFailed() {
    if (!lossType) return;
    patch.mutate({ status: "FAILED", failureType: lossType });
  }

  const nextAction =
    cycle.status === "OPEN"      ? "Registrar servicio" :
    cycle.status === "GESTATING" ? "Registrar parto"    :
    cycle.status === "LACTATING" ? "Registrar destete"  : null;

  return (
    <div className="border rounded-md p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm">Ciclo #{cycle.cycleNumber}</span>
          <CycleStatusBadge status={cycle.status} />
        </div>
        {nextAction && canCycle && (
          <Button size="sm" variant="outline" onClick={() => setShowForm((v) => !v)}>
            {showForm ? "Cancelar" : nextAction}
          </Button>
        )}
      </div>

      {cycle.status === "LACTATING" && canCycle && (
        <div className="space-y-2">
          <Button size="sm" variant="outline" onClick={() => setShowFoster((v) => !v)}>
            {showFoster ? "Cancelar traspaso" : "Pasar lechones a una nodriza"}
          </Button>
          {showFoster && (
            <div className="rounded-md border p-2.5 space-y-1.5">
              <label className="text-xs text-muted-foreground">Madre que los recibe (en lactancia) *</label>
              <select
                value={nurseId}
                onChange={(e) => setNurseId(e.target.value)} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
              >
                <option value="">Seleccionar…</option>
                {nurseCandidates.map((m) => (
                  <option key={m.id} value={m.id}>{m.earTag}</option>
                ))}
              </select>
              {nurseCandidates.length === 0 && (
                <p className="text-xs text-muted-foreground">No hay otra madre en lactancia para recibirlos.</p>
              )}
              <label className="text-xs text-muted-foreground">Cantidad de lechones *</label>
              <Input
                type="number"
                min={1}
                value={fosterCount}
                onChange={(e) => setFosterCount(e.target.value)}
              />
              <Button size="sm" disabled={!nurseId || !(parseInt(fosterCount, 10) > 0) || foster.isPending} onClick={() => foster.mutate()}>
                Pasar lechones
              </Button>
              {foster.isError && <p className="text-xs text-destructive">{(foster.error as Error).message}</p>}
            </div>
          )}
        </div>
      )}

      <div className="divide-y">
        {cycle.serviceDate && (
          <InfoRow label="Servicio" value={`${fmt(cycle.serviceDate)}${cycle.serviceType ? ` · ${SERVICE_TYPE_LABELS[cycle.serviceType]}` : ""}`} />
        )}
        {cycle.boar && <InfoRow label="Verraco" value={<span className="tabular-nums">{cycle.boar.earTag}</span>} />}
        {cycle.expectedFarrowDate && <InfoRow label="Parto esperado" value={fmt(cycle.expectedFarrowDate)} />}
        {cycle.actualFarrowDate && <InfoRow label="Fecha de parto" value={fmt(cycle.actualFarrowDate)} />}
        {cycle.bornAlive != null && <InfoRow label="Nacidos vivos" value={cycle.bornAlive} />}
        {cycle.bornDead != null && <InfoRow label="Nacidos muertos" value={cycle.bornDead} />}
        {cycle.bornMummified != null && <InfoRow label="Momificados" value={cycle.bornMummified} />}
        {cycle.fosteredIn != null && <InfoRow label="Adoptados" value={cycle.fosteredIn} />}
        {cycle.fosteredOut != null && <InfoRow label="Cedidos" value={cycle.fosteredOut} />}
        {cycle.preWeaningDeaths != null && <InfoRow label="Muertos en lactancia" value={cycle.preWeaningDeaths} />}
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
                  onChange={(e) => setForm((f) => ({ ...f, serviceType: e.target.value }))} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                >
                  <option value="">Seleccionar...</option>
                  <option value="NATURAL">Monta natural</option>
                  <option value="AI">Inseminación artificial</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs text-muted-foreground">Verraco (opcional)</label>
                <select
                  value={form.boarAnimalId ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, boarAnimalId: e.target.value }))} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                >
                  <option value="">Sin verraco</option>
                  {boars.map((b) => (
                    <option key={b.id} value={b.id}>{b.earTag}</option>
                  ))}
                </select>
              </div>
            </>
          )}
          {cycle.status === "GESTATING" && (
            <>
              {field("actualFarrowDate", "Fecha de parto", "date")}
              {field("bornAlive", "Nacidos vivos", "number")}
              {field("bornDead", "Nacidos muertos", "number")}
              {field("bornMummified", "Momificados", "number")}
            </>
          )}
          {cycle.status === "LACTATING" && (
            <>
              {field("weaningDate", "Fecha de destete", "date")}
              {field("preWeaningDeaths", "Muertos en lactancia", "number")}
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
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setShowLoss((v) => !v)} disabled={patch.isPending}>
                Registrar pérdida
              </Button>
            )}
          </div>
          {showLoss && (cycle.status === "OPEN" || cycle.status === "GESTATING") && (
            <div className="rounded-md border border-destructive/30 p-3 space-y-2">
              <label className="text-xs text-muted-foreground">Tipo de pérdida *</label>
              <select
                value={lossType}
                onChange={(e) => setLossType(e.target.value as ReproLossType | "")} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
              >
                <option value="">Seleccionar…</option>
                {(Object.keys(LOSS_TYPE_LABELS) as ReproLossType[]).map((t) => (
                  <option key={t} value={t}>{LOSS_TYPE_LABELS[t]}</option>
                ))}
              </select>
              <Button size="sm" variant="destructive" disabled={!lossType || patch.isPending} onClick={markFailed}>
                Confirmar pérdida
              </Button>
              <p className="text-xs text-muted-foreground">La madre queda sin ciclo y empieza a contar como días vacía desde hoy.</p>
            </div>
          )}
          {patch.isError && (
            <p className="text-xs text-destructive">{(patch.error as Error).message}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Historical cycle row ───────────────────────────────────────────────────────

function HistoryCycleRow({ cycle, farmId, animalId }: { cycle: ReproductiveCycle; farmId: string; animalId: string }) {
  const { can } = useAccess();
  const [open, setOpen] = useState(false);

  return (
    <div className="border rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-2 text-[13px] hover:bg-muted/50 transition-colors"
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
        <div className="px-3 pb-2 divide-y border-t">
          <InfoRow label="Servicio" value={cycle.serviceDate ? `${fmt(cycle.serviceDate)}${cycle.serviceType ? ` · ${SERVICE_TYPE_LABELS[cycle.serviceType]}` : ""}` : null} />
          {cycle.boar && <InfoRow label="Verraco" value={<span className="tabular-nums">{cycle.boar.earTag}</span>} />}
          <InfoRow label="Parto esperado" value={fmt(cycle.expectedFarrowDate)} />
          <InfoRow label="Fecha de parto" value={fmt(cycle.actualFarrowDate)} />
          <InfoRow label="Nacidos vivos" value={cycle.bornAlive} />
          <InfoRow label="Nacidos muertos" value={cycle.bornDead} />
          <InfoRow label="Peso prom. al nacer" value={cycle.avgBirthWeightKg != null ? `${cycle.avgBirthWeightKg.toFixed(2)} kg` : null} />
          <InfoRow label="Destete" value={fmt(cycle.weaningDate)} />
          <InfoRow label="Destetados" value={cycle.weanedCount} />
          <InfoRow label="Peso prom. al destete" value={cycle.avgWeaningWeightKg != null ? `${cycle.avgWeaningWeightKg.toFixed(1)} kg` : null} />
          {cycle.notes && <InfoRow label="Notas" value={cycle.notes} />}
          {cycle.serviceGroup && <InfoRow label="Grupo de servicio" value={cycle.serviceGroup.code} />}
          {cycle.status === "FAILED" && cycle.failureType && (
            <InfoRow
              label="Pérdida"
              value={`${LOSS_TYPE_LABELS[cycle.failureType]}${cycle.failureDate ? ` · ${fmt(cycle.failureDate)}` : ""}`}
            />
          )}
          {cycle.bornMummified != null && <InfoRow label="Momificados" value={cycle.bornMummified} />}
          {cycle.preWeaningDeaths != null && <InfoRow label="Muertos en lactancia" value={cycle.preWeaningDeaths} />}
          {cycle.fosterOut?.map((f) => (
            <InfoRow key={f.id} label="Cedidos a" value={`${f.toCycle.mother.earTag} · ${f.count}`} />
          ))}
          {cycle.fosterIn?.map((f) => (
            <InfoRow key={f.id} label="Nodriza de" value={`${f.fromCycle.mother.earTag} · ${f.count} lechones`} />
          ))}
          {cycle.actualFarrowDate && cycle.weaningDate &&
            (new Date(cycle.weaningDate).getTime() - new Date(cycle.actualFarrowDate).getTime()) / 86_400_000 < 21 && (
              <InfoRow label="Destete" value={<Badge variant="outline">Temprano (&lt; 21 días)</Badge>} />
            )}
          {cycle.status === "WEANED" && open && can("animals.mothers.costs") && <CycleCostRows farmId={farmId} animalId={animalId} cycleId={cycle.id} />}
        </div>
      )}
    </div>
  );
}

function CycleCostRows({ farmId, animalId, cycleId }: { farmId: string; animalId: string; cycleId: string }) {
  const { data } = useQuery({
    queryKey: ["cycle-cost", farmId, cycleId],
    queryFn: () => getCycleCost(farmId, animalId, cycleId),
  });
  if (!data || data.totalCostBob <= 0) return null;
  return (
    <>
      <InfoRow label="Costo de la camada" value={`${data.totalCostBob.toFixed(2)} Bs (alimento ${data.foodCostBob.toFixed(2)} · medicina ${data.medicineCostBob.toFixed(2)})`} />
      {data.costPerWeanedBob != null && <InfoRow label="Costo por lechón destetado" value={`${data.costPerWeanedBob.toFixed(2)} Bs`} />}
      {data.costPerKgWeanedBob != null && <InfoRow label="Costo por kg destetado" value={`${data.costPerKgWeanedBob.toFixed(2)} Bs`} />}
      {data.missingUnitCosts && <p className="text-xs text-warning-soft-foreground pt-1">Faltan costos unitarios en almacén: el costo real puede ser mayor.</p>}
    </>
  );
}

// ── Main tab component ────────────────────────────────────────────────────────

export function CyclesTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const { can } = useAccess();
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
      <div className="space-y-2">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  const historyCycles = (cycles ?? []).filter((c) => c.id !== activeCycle?.id);

  return (
    <div className="space-y-2.5">
      {/* Summary stats */}
      {(cycles?.length ?? 0) > 0 && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md border p-2">
            <p className="text-base font-semibold tabular-nums">{cycles!.length}</p>
            <p className="text-xs text-muted-foreground">Ciclos totales</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-base font-semibold tabular-nums">
              {cycles!.filter((c) => c.bornAlive != null).reduce((s, c) => s + (c.bornAlive ?? 0), 0)}
            </p>
            <p className="text-xs text-muted-foreground">Total nacidos</p>
          </div>
          <div className="rounded-md border p-2">
            <p className="text-base font-semibold tabular-nums">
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
        <div className="border-dashed border-2 rounded-md p-4 text-center space-y-1.5">
          <p className="text-sm text-muted-foreground">Sin ciclo activo</p>
          {can("animals.mothers.cycles") && <Button
            size="sm"
            onClick={() => create.mutate()}
            disabled={create.isPending}
          >
            <Plus className="size-3.5 mr-1.5" />
            Iniciar nuevo ciclo
          </Button>}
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
            <HistoryCycleRow key={c.id} cycle={c} farmId={farmId} animalId={animalId} />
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
