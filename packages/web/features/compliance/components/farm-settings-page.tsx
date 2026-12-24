"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/features/access/hooks/use-access";
import { EditOnly } from "@/components/edit-only";
import { PageTabs } from "@/components/page-tabs";
import {
  downloadFarmCsv,
  getProductionSettings,
  getProfile,
  saveProductionSettings,
  saveProfile,
  type FarmProfile,
  type ProductionSettings,
} from "../lib/api";

const TEXT_FIELDS = [
  ["name", "Nombre de la granja"],
  ["ownerName", "Titular o razón social"],
  ["nit", "NIT"],
  ["senasagCode", "Código de registro SENASAG"],
  ["city", "Municipio o ciudad"],
  ["address", "Dirección o referencia"],
  ["vetName", "Veterinario responsable"],
  ["vetAccreditation", "Nº de acreditación del veterinario"],
] as const;

function ProfileForm({ farmId, profile }: { farmId: string; profile: FarmProfile }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>(() => ({
    ...Object.fromEntries(TEXT_FIELDS.map(([k]) => [k, profile[k] ?? ""])),
    department: profile.department ?? "",
    senasagExpiresAt: profile.senasagExpiresAt?.slice(0, 10) ?? "",
    latitude: profile.latitude?.toString() ?? "",
    longitude: profile.longitude?.toString() ?? "",
  }));
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () =>
      saveProfile(farmId, {
        ...Object.fromEntries(TEXT_FIELDS.map(([k]) => [k, form[k]])),
        department: form.department || null,
        senasagExpiresAt: form.senasagExpiresAt ? `${form.senasagExpiresAt}T12:00:00Z` : null,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["farm-profile", farmId] });
      toast.success("Datos guardados");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Datos de la granja</CardTitle>
        <CardDescription>
          Se usan en las guías de movimiento (GMA) y en los reportes para SENASAG.
          {profile.category ? ` Categoría por ${profile.sows} madres: ${profile.category.category}, ${profile.category.label}.` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {TEXT_FIELDS.map(([k, label]) => (
            <div key={k} className="space-y-1.5">
              <Label>{label}</Label>
              <Input value={form[k]} onChange={(e) => set(k, e.target.value)} />
            </div>
          ))}
          <div className="space-y-1.5">
            <Label>Departamento</Label>
            <Select value={form.department} onValueChange={(v) => set("department", v)}>
              <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
              <SelectContent>
                {profile.departments.map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Vence el registro SENASAG</Label>
            <Input type="date" value={form.senasagExpiresAt} onChange={(e) => set("senasagExpiresAt", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Latitud</Label>
            <Input type="number" step="any" placeholder="-17.78" value={form.latitude} onChange={(e) => set("latitude", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Longitud</Label>
            <Input type="number" step="any" placeholder="-63.18" value={form.longitude} onChange={(e) => set("longitude", e.target.value)} />
          </div>
        </div>
        <Button disabled={save.isPending || !form.name?.trim()} onClick={() => save.mutate()}>Guardar datos</Button>
      </CardContent>
    </Card>
  );
}

type Field = { path: string; label: string; step?: string };

const GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: "Reproducción",
    fields: [
      { path: "gestationDays", label: "Días de gestación" },
      { path: "weaningTaskDays", label: "Programar destete desde (días de lactancia)" },
      { path: "weaningUrgentDays", label: "Destete urgente desde (días)" },
      { path: "idleMotherDays", label: "Avisar madre vacía tras (días)" },
      { path: "giltServiceAgeDays", label: "Edad de primer servicio de primerizas (días)" },
      { path: "ironDay", label: "Hierro a lechones al día (0 = no avisar)" },
      { path: "castrationDay", label: "Castración al día (0 = no avisar)" },
    ],
  },
  {
    title: "Lotes y venta",
    fields: [
      { path: "weighEveryDays", label: "Pesar cada (días)" },
      { path: "saleWeightKg", label: "Peso de venta (kg)", step: "0.5" },
      { path: "maxStayDays.NURSERY", label: "Estancia máxima en destete (días)" },
      { path: "maxStayDays.REARING", label: "Estancia máxima en recría (días)" },
      { path: "maxStayDays.GROWING", label: "Estancia máxima en crecimiento (días)" },
      { path: "maxStayDays.FINISHING", label: "Estancia máxima en engorde (días)" },
      { path: "quarantineDays", label: "Cuarentena de animales comprados (días)" },
    ],
  },
  {
    title: "Ración de referencia (kg por cabeza al día)",
    fields: [
      { path: "rationKgPerDay.NURSERY", label: "Destete", step: "0.05" },
      { path: "rationKgPerDay.REARING", label: "Recría", step: "0.05" },
      { path: "rationKgPerDay.GROWING", label: "Crecimiento", step: "0.05" },
      { path: "rationKgPerDay.FINISHING", label: "Engorde", step: "0.05" },
      { path: "rationKgPerDay.GESTATION", label: "Madre vacía o en gestación", step: "0.1" },
      { path: "rationKgPerDay.LACTATION", label: "Madre en lactancia", step: "0.1" },
    ],
  },
  {
    title: "Metas de la granja",
    fields: [
      { path: "targets.weanedPerMotherPerYear", label: "Destetados por madre al año", step: "0.1" },
      { path: "targets.farrowingRatePct", label: "Tasa de parición (%)", step: "0.1" },
      { path: "targets.preWeaningMortalityPct", label: "Mortalidad pre-destete máxima (%)", step: "0.1" },
      { path: "targets.nonProductiveDays", label: "Días vacía máximos", step: "0.1" },
      { path: "targets.farrowingIntervalDays", label: "Intervalo entre partos máximo (días)" },
    ],
  },
];

const FIELDS = GROUPS.flatMap((g) => g.fields);

const PHASES = [["NURSERY", "Destete"], ["REARING", "Recría"], ["GROWING", "Crecimiento"], ["FINISHING", "Engorde"]] as const;

const read = (s: ProductionSettings, path: string) =>
  path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], s) as number;

const toForm = (s: ProductionSettings) => Object.fromEntries(FIELDS.map((f) => [f.path, String(read(s, f.path))]));

function SettingsForm({ farmId, settings, defaults }: { farmId: string; settings: ProductionSettings; defaults: ProductionSettings }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Record<string, string>>(() => toForm(settings));
  const [phases, setPhases] = useState(settings.activePhases);

  const save = useMutation({
    mutationFn: () => {
      const body = structuredClone(settings) as unknown as Record<string, Record<string, number> | number>;
      for (const f of FIELDS) {
        const [a, b] = f.path.split(".");
        if (b) (body[a] as Record<string, number>)[b] = Number(form[f.path]);
        else body[a] = Number(form[f.path]);
      }
      return saveProductionSettings(farmId, { ...(body as unknown as ProductionSettings), activePhases: PHASES.map(([p]) => p).filter((p) => phases.includes(p)) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["production-settings", farmId] });
      qc.invalidateQueries({ queryKey: ["mother-productivity", farmId] });
      toast.success("Parámetros guardados");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Parámetros productivos y metas</CardTitle>
        <CardDescription>
          Definen cuándo salen las alertas y tareas, y contra qué se comparan los indicadores. Las metas iniciales son el
          promedio de granjas bolivianas del informe Agriness 2025.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {GROUPS.map((g) => (
          <div key={g.title} className="space-y-2">
            <p className="text-sm font-medium">{g.title}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.fields.map((f) => (
                <div key={f.path} className="space-y-1.5">
                  <Label className="text-xs">{f.label}</Label>
                  <Input type="number" step={f.step ?? "1"} value={form[f.path]} onChange={(e) => setForm((v) => ({ ...v, [f.path]: e.target.value }))} />
                </div>
              ))}
            </div>
          </div>
        ))}
        <div className="space-y-2">
          <p className="text-sm font-medium">Fases que usa la granja</p>
          <div className="flex flex-wrap gap-4">
            {PHASES.map(([phase, label]) => (
              <label key={phase} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={phases.includes(phase)}
                  onChange={(e) => setPhases((list) => (e.target.checked ? [...list, phase] : list.filter((p) => p !== phase)))}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Button disabled={save.isPending || phases.length === 0} onClick={() => save.mutate()}>Guardar parámetros</Button>
          <Button variant="outline" onClick={() => { setForm(toForm(defaults)); setPhases(defaults.activePhases); }}>Restaurar estándar</Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Descarga de todos los datos: son del cliente y se los puede llevar. */
function ExportCard({ farmId }: { farmId: string }) {
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState(true);
  async function run() {
    setBusy(true);
    try {
      await downloadFarmCsv(farmId, `/export${photos ? "" : "?photos=0"}`, `desa-datos-${new Date().toISOString().slice(0, 10)}.zip`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tus datos</CardTitle>
        <CardDescription>
          Descarga todo lo registrado en la granja: un archivo de Excel (CSV) por cada registro, una copia completa para pasar a otro
          sistema y las fotos. Los datos son tuyos.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <Button variant="outline" disabled={busy} onClick={() => void run()}>{busy ? "Preparando…" : "Descargar todos los datos"}</Button>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} />
          Incluir fotos
        </label>
      </CardContent>
    </Card>
  );
}

export function FarmSettingsPage() {
  const { isAdmin } = useAccess();
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const profile = useQuery({ queryKey: ["farm-profile", farmId], queryFn: () => getProfile(farmId), enabled: !!farmId });
  const production = useQuery({ queryKey: ["production-settings", farmId], queryFn: () => getProductionSettings(farmId), enabled: !!farmId });

  return (
    <PageTabs
      tabs={[
        { value: "datos", label: "Datos de la granja", content: profile.data ? <EditOnly permission="settings.farm.edit"><ProfileForm farmId={farmId} profile={profile.data} /></EditOnly> : <Skeleton className="h-64 w-full" /> },
        {
          value: "parametros",
          label: "Parámetros y metas",
          content: production.data ? (
<EditOnly permission="settings.farm.edit"><SettingsForm farmId={farmId} settings={production.data.settings} defaults={production.data.defaults} /></EditOnly>
          ) : (
            <Skeleton className="h-64 w-full" />
          ),
        },
        { value: "exportar", label: "Tus datos", hidden: !isAdmin || !farmId, content: <ExportCard farmId={farmId} /> },
      ]}
    />
  );
}
