"use client";

import { fmtQty } from "@/lib/format";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, ArrowRightLeft, Baby, Calendar, ChevronRight, Clock,
  Hash, MapPin, Pill, Scale, ScrollText, Stethoscope,
  TrendingDown, TrendingUp, Utensils,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { listObservations } from "@/features/observations/lib/api";
import { listConsumptions } from "@/features/food/lib/api";
import { OBSERVATION_TYPE_LABELS } from "@/features/observations/types";

import { listWeights, listLocationHistory, listAnimalTreatments, listAnimalActivity } from "../lib/api";
import { ANIMAL_STATUS_LABELS } from "../types";
import type { AnimalActivityAction, AnimalRow } from "../types";
import type { LucideIcon } from "lucide-react";
import { useAccess } from "@/features/access/hooks/use-access";
import { CyclesTab } from "./cycles-tab";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));
}
function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}
function calcAge(birthDate: string | null | undefined): string | null {
  if (!birthDate) return null;
  const days = Math.floor((Date.now() - new Date(birthDate).getTime()) / 86400000);
  if (days < 30) return `${days} días`;
  const months = Math.floor(days / 30);
  if (months < 24) return `${months} meses`;
  return `${Math.floor(months / 12)} años`;
}

// ── Shared components ─────────────────────────────────────────────────────────

function StatCard({
  icon, label, value, accentClass,
}: { icon: React.ReactNode; label: string; value: React.ReactNode; accentClass?: string }) {
  return (
    <div className={`rounded-md border bg-card px-2.5 py-1.5 space-y-0 ${accentClass ?? ""}`}>
      <div className="flex items-center gap-1.5 text-muted-foreground">
        {icon}
        <span className="text-[11px] font-medium">{label}</span>
      </div>
      <div className="text-sm font-semibold leading-tight">
        {value ?? <span className="text-muted-foreground font-normal">—</span>}
      </div>
    </div>
  );
}

function SectionSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 py-1">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-lg" />
      ))}
    </div>
  );
}

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
      <div className="size-12 rounded-full bg-muted flex items-center justify-center opacity-40">
        {icon}
      </div>
      <p className="text-sm">{message}</p>
    </div>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────────────────

function BasicTab({ animal }: { animal: AnimalRow }) {
  const age = calcAge(animal.birthDate);
  const statusVariant =
    animal.status === "ALIVE" ? "success" : animal.status === "DEAD" ? "outline" : "secondary";

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1.5">
        <StatCard
          icon={<Hash className="size-3.5" />}
          label="Nº de oreja"
          value={<span className="tabular-nums">{animal.earTag}</span>}
        />
        <StatCard
          icon={<Activity className="size-3.5" />}
          label="Estado"
          value={
            <Badge variant={statusVariant} className="text-xs">
              {ANIMAL_STATUS_LABELS[animal.status]}
            </Badge>
          }
        />
        <StatCard
          icon={<MapPin className="size-3.5" />}
          label="Jaula actual"
          value={animal.pen ? <span className="tabular-nums">{animal.pen.code}</span> : null}
        />
        <StatCard
          icon={<Scale className="size-3.5" />}
          label="Peso actual"
          value={animal.weight != null ? `${animal.weight} kg` : null}
        />
        {animal.birthDate && (
          <StatCard
            icon={<Calendar className="size-3.5" />}
            label="Nacimiento"
            value={`${formatDate(animal.birthDate)}${age ? `  ·  ${age}` : ""}`}
          />
        )}
        {animal.breed && (
          <StatCard icon={<Hash className="size-3.5" />} label="Raza" value={animal.breed} />
        )}
      </div>

      {animal.notes && (
        <div className="rounded-md border bg-muted/30 px-2.5 py-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground mb-1">Notas</p>
          <p className="text-sm">{animal.notes}</p>
        </div>
      )}

      <div className="rounded-md border bg-muted/20 px-2.5 py-1 divide-y text-xs">
        <div className="flex justify-between py-1.5">
          <span className="text-muted-foreground">Fecha de ingreso</span>
          <span className="font-medium">{formatDateTime(animal.createdAt)}</span>
        </div>
        <div className="flex justify-between py-1.5">
          <span className="text-muted-foreground">Última actualización</span>
          <span className="font-medium">{formatDateTime(animal.updatedAt)}</span>
        </div>
      </div>
    </div>
  );
}

function WeightsTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["weights", farmId, animalId],
    queryFn: () => listWeights(farmId, animalId),
  });

  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return <EmptyState icon={<Scale className="size-6" />} message="Sin registros de peso" />;

  return (
    <div className="space-y-2">
      {data.map((w, i) => {
        const prev = data[i + 1];
        const delta = prev != null ? w.weight - prev.weight : null;
        return (
          <div key={w.id} className="flex items-center gap-3 rounded-md border bg-card px-2.5 py-1.5">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="size-3 shrink-0" />
                <span>{formatDateTime(w.recordedAt)}</span>
              </div>
              {w.notes && (
                <p className="text-xs text-muted-foreground truncate mt-0.5">{w.notes}</p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-xl font-bold leading-none">
                {w.weight} <span className="text-sm font-normal text-muted-foreground">kg</span>
              </p>
              {delta !== null && (
                <p
                  className={`text-xs flex items-center justify-end gap-0.5 mt-0.5 ${
                    delta >= 0 ? "text-success-soft-foreground" : "text-danger-soft-foreground"
                  }`}
                >
                  {delta >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
                  {delta >= 0 ? "+" : ""}
                  {delta.toFixed(1)} kg
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function LocationTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["location-history", farmId, animalId],
    queryFn: () => listLocationHistory(farmId, animalId),
  });

  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return <EmptyState icon={<MapPin className="size-6" />} message="Sin historial de ubicaciones" />;

  return (
    <div className="space-y-2">
      {data.map((h) => (
        <div key={h.id} className="rounded-md border bg-card px-2.5 py-1.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="tabular-nums font-bold text-base">{h.pen.code}</span>
              <Badge variant="outline" className="text-xs">{h.pen.barn.name}</Badge>
            </div>
            {!h.exitedAt && <Badge variant="success" className="text-xs">Actual</Badge>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Calendar className="size-3" />
              <span>Ingreso: {formatDate(h.enteredAt)}</span>
            </div>
            {h.exitedAt && (
              <div className="flex items-center gap-1">
                <ChevronRight className="size-3" />
                <span>Salida: {formatDate(h.exitedAt)}</span>
              </div>
            )}
          </div>
          {h.notes && <p className="text-xs text-muted-foreground">{h.notes}</p>}
        </div>
      ))}
    </div>
  );
}

function ObservationsTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["observations", farmId, "animal", animalId],
    queryFn: () => listObservations(farmId, { animalId }),
  });

  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return (
    <EmptyState icon={<ScrollText className="size-6" />} message="Sin observaciones registradas" />
  );

  return (
    <div className="space-y-2">
      {data.map((o) => (
        <div key={o.id} className="rounded-md border bg-card px-2.5 py-1.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="outline" className="text-xs">{OBSERVATION_TYPE_LABELS[o.type]}</Badge>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" />
              <span>{formatDateTime(o.recordedAt)}</span>
            </div>
          </div>
          {o.notes && <p className="text-sm">{o.notes}</p>}
        </div>
      ))}
    </div>
  );
}

function TreatmentsTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["treatments", farmId, animalId],
    queryFn: () => listAnimalTreatments(farmId, animalId),
  });

  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return (
    <EmptyState icon={<Pill className="size-6" />} message="Sin tratamientos ni vacunas registrados" />
  );

  return (
    <div className="space-y-2">
      {data.map((t) => (
        <div key={t.id} className="rounded-md border bg-card px-2.5 py-1.5 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-sm leading-tight">{t.item.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                <span className="capitalize">{t.item.category.toLowerCase()}</span>
                <span>·</span>
                <span className="font-semibold text-foreground">{fmtQty(t.quantity)} {t.item.unit}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
              <Clock className="size-3" />
              <span className="whitespace-nowrap">{formatDateTime(t.recordedAt)}</span>
            </div>
          </div>
          {t.diagnosis && (
            <div className="flex items-start gap-2 rounded-md bg-warning-soft border border-border px-3 py-2">
              <Stethoscope className="size-3.5 text-warning-soft-foreground mt-0.5 shrink-0" />
              <span className="text-xs text-warning-soft-foreground">
                <span className="font-semibold">Diagnóstico:</span> {t.diagnosis}
              </span>
            </div>
          )}
          {t.notes && <p className="text-xs text-muted-foreground">{t.notes}</p>}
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

  if (!penId) return (
    <EmptyState icon={<Utensils className="size-6" />} message="El animal no está asignado a ninguna jaula" />
  );
  if (isLoading) return <SectionSkeleton />;
  if (!data?.length) return (
    <EmptyState icon={<Utensils className="size-6" />} message="Sin registros de alimento para esta jaula" />
  );

  const totalKg = data.reduce((acc, c) => acc + c.quantityKg, 0);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1.5">
        <StatCard
          icon={<Scale className="size-3.5" />}
          label="Total registrado"
          value={`${totalKg.toFixed(2)} kg`}
          accentClass="border-l-4 border-l-emerald-500"
        />
        <StatCard
          icon={<Utensils className="size-3.5" />}
          label="Entregas"
          value={`${data.length} registros`}
        />
      </div>
      <div className="space-y-2">
        {data.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-md border bg-card px-2.5 py-1.5">
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm truncate">{c.bag?.item?.name ?? "—"}</p>
              {c.notes && (
                <p className="text-xs text-muted-foreground truncate mt-0.5">{c.notes}</p>
              )}
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Clock className="size-3 shrink-0" />
                <span>{formatDateTime(c.recordedAt)}</span>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xl font-bold leading-none">
                {fmtQty(c.quantityKg)} <span className="text-sm font-normal text-muted-foreground">kg</span>
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Activity timeline ─────────────────────────────────────────────────────────

const ACTION_ICON: Record<AnimalActivityAction, React.ReactNode> = {
  REGISTERED:        <Hash className="size-3.5 text-info-soft-foreground" />,
  STATUS_CHANGE:     <ArrowRightLeft className="size-3.5 text-danger-soft-foreground" />,
  PEN_MOVE:          <MapPin className="size-3.5 text-info-soft-foreground" />,
  PEN_REMOVED:       <MapPin className="size-3.5 text-muted-foreground" />,
  WEIGHT_RECORDED:   <Scale className="size-3.5 text-success-soft-foreground" />,
  WEIGHT_DELETED:    <Scale className="size-3.5 text-muted-foreground" />,
  FOOD_GIVEN:        <Utensils className="size-3.5 text-warning-soft-foreground" />,
  OBSERVATION_ADDED: <ScrollText className="size-3.5 text-warning-soft-foreground" />,
  TREATMENT_APPLIED: <Pill className="size-3.5 text-danger-soft-foreground" />,
  UPDATED:           <Hash className="size-3.5 text-muted-foreground" />,
};

const ACTION_BG: Record<AnimalActivityAction, string> = {
  REGISTERED:        "bg-info-soft",
  STATUS_CHANGE:     "bg-danger-soft",
  PEN_MOVE:          "bg-info-soft",
  PEN_REMOVED:       "bg-muted",
  WEIGHT_RECORDED:   "bg-success-soft",
  WEIGHT_DELETED:    "bg-muted",
  FOOD_GIVEN:        "bg-warning-soft",
  OBSERVATION_ADDED: "bg-warning-soft",
  TREATMENT_APPLIED: "bg-danger-soft",
  UPDATED:           "bg-muted",
};

function actionTitle(action: AnimalActivityAction, details: Record<string, unknown> | null): string {
  const d = details ?? {};
  switch (action) {
    case "REGISTERED":        return `Registrada${d.penCode ? ` en jaula ${d.penCode}` : ""}`;
    case "STATUS_CHANGE":     return `Estado → ${STATUS_ES[d.to as string] ?? d.to}`;
    case "PEN_MOVE":          return `Movida${d.fromPenCode ? ` de ${d.fromPenCode}` : ""} → jaula ${d.toPenCode ?? "—"}`;
    case "PEN_REMOVED":       return `Retirada de jaula ${d.fromPenCode ?? "—"}`;
    case "WEIGHT_RECORDED":   return `Peso: ${d.weight} kg${d.prevWeight != null ? ` (antes: ${d.prevWeight} kg)` : ""}`;
    case "WEIGHT_DELETED":    return "Registro de peso eliminado";
    case "FOOD_GIVEN":        return `${fmtQty(d.quantityKg)} kg${d.itemName ? ` de ${d.itemName}` : ""}`;
    case "OBSERVATION_ADDED": return `Obs: ${OBS_ES[d.type as string] ?? d.type}`;
    case "TREATMENT_APPLIED": return `${d.itemName} — ${fmtQty(d.quantity)} ${d.itemUnit}`;
    case "UPDATED":           return "Información actualizada";
    default:                  return action;
  }
}

const STATUS_ES: Record<string, string> = {
  DEAD: "Muerto", SOLD: "Vendido", DISCARDED: "Descartado",
};
const OBS_ES: Record<string, string> = {
  GENERAL: "General", DEATH: "Muerte", DISEASE: "Enfermedad",
  BEHAVIOR: "Comportamiento", FEEDING: "Alimentación",
};

function ActivityTab({ farmId, animalId }: { farmId: string; animalId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ["activity", farmId, animalId],
    queryFn: () => listAnimalActivity(farmId, animalId),
  });

  if (isLoading) return <SectionSkeleton rows={5} />;
  if (!data?.length) return (
    <EmptyState icon={<Activity className="size-6" />} message="Sin actividad registrada" />
  );

  let lastMonth = "";

  return (
    <div className="relative pl-6">
      <div className="absolute left-[19px] top-0 bottom-0 w-px bg-border" />
      {data.map((ev) => {
        const date = new Date(ev.recordedAt);
        const month = date.toLocaleDateString("es", { month: "long", year: "numeric" });
        const showMonth = month !== lastMonth;
        lastMonth = month;
        const title = actionTitle(ev.action, ev.details);
        const userName = ev.user ? `${ev.user.firstName} ${ev.user.lastName}` : null;
        const diagnosisStr =
          ev.action === "TREATMENT_APPLIED" && ev.details
            ? String((ev.details as Record<string, unknown>).diagnosis ?? "")
            : null;

        return (
          <div key={ev.id}>
            {showMonth && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground capitalize pt-5 pb-2 first:pt-1 pl-3">
                {month}
              </p>
            )}
            <div className="relative flex gap-3 pb-3">
              <div
                className={`absolute -left-6 size-[22px] rounded-full border-2 border-background flex items-center justify-center z-10 ${ACTION_BG[ev.action]}`}
              >
                {ACTION_ICON[ev.action]}
              </div>
              <div className="ml-1 flex-1 rounded-lg border bg-card px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium leading-snug">{title}</p>
                  <div className="flex items-center gap-1 text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                    <Clock className="size-3" />
                    {date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 mt-0.5 text-xs text-muted-foreground">
                  {userName && <span>{userName}</span>}
                  {ev.notes && <span className="truncate">· {ev.notes}</span>}
                  {diagnosisStr && <span>· Dx: {diagnosisStr}</span>}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main dialog ───────────────────────────────────────────────────────────────

const TABS = [
  { value: "cycles",       icon: Baby,       label: "Ciclos" },
  { value: "activity",     icon: Activity,   label: "Actividad" },
  { value: "basic",        icon: Hash,       label: "Datos" },
  { value: "weights",      icon: Scale,      label: "Pesos" },
  { value: "locations",    icon: MapPin,     label: "Ubicaciones" },
  { value: "observations", icon: ScrollText, label: "Observaciones", need: ["observations.notes.view"] },
  { value: "treatments",   icon: Pill,       label: "Tratamientos", need: ["animals.mothers.view", "medicine.treatments.view"] },
  { value: "food",         icon: Utensils,   label: "Alimento", need: ["warehouse.food.view", "warehouse.food.feed"] },
] as { value: string; icon: LucideIcon; label: string; need?: string[] }[];

export function MotherDetailDialog({
  animal,
  farmId,
  onClose,
}: {
  animal: AnimalRow;
  farmId: string;
  onClose: () => void;
}) {
  const { canAny } = useAccess();
  const age = calcAge(animal.birthDate);
  const statusVariant =
    animal.status === "ALIVE" ? "success" : animal.status === "DEAD" ? "outline" : "secondary";

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-4xl sm:max-w-4xl w-full h-[90vh] flex flex-col gap-0 p-0 overflow-hidden">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <DialogHeader className="px-3 pt-2.5 pb-2 border-b shrink-0 space-y-0">
          <div className="flex items-start gap-3">
            <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Baby className="size-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-base leading-tight">
                <span className="tabular-nums">{animal.earTag}</span>
                <Badge variant="default" className="text-xs">Madre</Badge>
                <Badge variant={statusVariant} className="text-xs">
                  {ANIMAL_STATUS_LABELS[animal.status]}
                </Badge>
              </DialogTitle>
              {animal.breed && (
                <p className="text-sm text-muted-foreground mt-0.5">{animal.breed}</p>
              )}
            </div>
          </div>

          {/* Quick stats */}
          <div className="grid grid-cols-3 gap-1.5 mt-2">
            <div className="rounded-md bg-muted/50 px-2 py-1 text-center">
              <p className="text-[11px] text-muted-foreground">Jaula actual</p>
              <p className="text-[13px] font-semibold tabular-nums">{animal.pen?.code ?? "—"}</p>
            </div>
            <div className="rounded-md bg-muted/50 px-2 py-1 text-center">
              <p className="text-[11px] text-muted-foreground">Peso actual</p>
              <p className="text-[13px] font-semibold">
                {animal.weight != null ? `${animal.weight} kg` : "—"}
              </p>
            </div>
            <div className="rounded-md bg-muted/50 px-2 py-1 text-center">
              <p className="text-[11px] text-muted-foreground">Edad</p>
              <p className="text-[13px] font-semibold">{age ?? "—"}</p>
            </div>
          </div>
          <DialogDescription className="sr-only">Detalle de la madre {animal.earTag}</DialogDescription>
        </DialogHeader>

        {/* ── Tabs ───────────────────────────────────────────────────────── */}
        <Tabs defaultValue="cycles" className="flex-1 flex flex-col overflow-hidden min-h-0">
          <div className="border-b shrink-0 overflow-x-auto">
            <TabsList className="h-auto p-0 bg-transparent gap-0 w-max min-w-full px-2">
              {TABS.filter((t) => !t.need || canAny(t.need)).map(({ value, icon: Icon, label }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-none border-b-2 border-transparent
                    data-[state=active]:border-primary data-[state=active]:bg-transparent
                    data-[state=active]:shadow-none data-[state=active]:font-semibold
                    whitespace-nowrap text-muted-foreground data-[state=active]:text-foreground"
                >
                  <Icon className="size-3.5" />
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2 min-h-0">
            <TabsContent value="cycles" className="mt-0 focus-visible:outline-none">
              <CyclesTab farmId={farmId} animalId={animal.id} />
            </TabsContent>
            <TabsContent value="activity" className="mt-0 focus-visible:outline-none">
              <ActivityTab farmId={farmId} animalId={animal.id} />
            </TabsContent>
            <TabsContent value="basic" className="mt-0 focus-visible:outline-none">
              <BasicTab animal={animal} />
            </TabsContent>
            <TabsContent value="weights" className="mt-0 focus-visible:outline-none">
              <WeightsTab farmId={farmId} animalId={animal.id} />
            </TabsContent>
            <TabsContent value="locations" className="mt-0 focus-visible:outline-none">
              <LocationTab farmId={farmId} animalId={animal.id} />
            </TabsContent>
            <TabsContent value="observations" className="mt-0 focus-visible:outline-none">
              <ObservationsTab farmId={farmId} animalId={animal.id} />
            </TabsContent>
            <TabsContent value="treatments" className="mt-0 focus-visible:outline-none">
              <TreatmentsTab farmId={farmId} animalId={animal.id} />
            </TabsContent>
            <TabsContent value="food" className="mt-0 focus-visible:outline-none">
              <FoodTab farmId={farmId} penId={animal.penId} />
            </TabsContent>
          </div>
        </Tabs>

      </DialogContent>
    </Dialog>
  );
}
