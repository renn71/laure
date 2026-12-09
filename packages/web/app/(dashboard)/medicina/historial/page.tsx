"use client";

import { useAccess } from "@/features/access/hooks/use-access";
import { Callout, DataSurface, MobileList, Page, PageHeader, StatusBadge, Toolbar } from "@/components/ds";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Pill } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { EmptyState, TableSkeleton } from "@/components/ui/data-table-helpers";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { AttachPhotoButton } from "@/components/attach-photo-button";
import { PhotoThumbs } from "@/components/photo-thumbs";
import { TreatmentPlansCard } from "@/features/medicine/components/treatment-plans-card";
import { listTreatmentPlans } from "@/features/medicine/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { MeResponse } from "@/features/auth/types";
import { ANIMAL_TYPE_LABELS } from "@/features/animals/types";

// ── Types ─────────────────────────────────────────────────────────────────────

type TreatmentRow = {
  id: string;
  animalId: string | null;
  userId: string | null;
  quantity: number;
  notes: string | null;
  diagnosis: string | null;
  recordedAt: string;
  item: { id: string; name: string; unit: string; category: string };
  batch: { id: string; code: string } | null;
  lotNumber: string | null;
  animal: { id: string; earTag: string; type: string } | null;
  user: { id: string; firstName: string; lastName: string } | null;
  photos?: { id: string }[];
};

// ── API helpers ───────────────────────────────────────────────────────────────

async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new Error("Unauthorized");
  return res.json() as Promise<MeResponse>;
}

async function fetchTreatments(
  farmId: string,
  params: { dateFrom?: string; dateTo?: string },
): Promise<TreatmentRow[]> {
  const qs = new URLSearchParams();
  // Con la hora explícita la fecha se lee en hora local; sin ella sería UTC y en Bolivia "hasta hoy" cortaba en ayer.
  if (params.dateFrom) qs.set("dateFrom", new Date(`${params.dateFrom}T00:00:00`).toISOString());
  if (params.dateTo) qs.set("dateTo", new Date(`${params.dateTo}T23:59:59.999`).toISOString());
  const q = qs.toString();
  const res = await apiFetch(`/farms/${farmId}/treatments${q ? `?${q}` : ""}`);
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error((j as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<TreatmentRow[]>;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

const CATEGORY_LABELS: Record<string, string> = {
  MEDICINE: "Medicamento",
  TOOL: "Herramienta",
  FOOD: "Alimento",
  OTHER: "Otro",
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default function TreatmentHistoryPage() {
  const localDay = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const today = localDay(new Date());
  const monthAgo = localDay(new Date(Date.now() - 30 * 86400_000));

  const [dateFrom, setDateFrom] = useState(monthAgo);
  const [dateTo, setDateTo] = useState(today);
  const [applied, setApplied] = useState({ dateFrom: monthAgo, dateTo: today });
  const { isOn } = useAccess();

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? "";

  const { data, isLoading, error, refetch } = useQuery<TreatmentRow[], Error>({
    queryKey: ["farm-treatments", farmId, applied.dateFrom, applied.dateTo],
    queryFn: () => fetchTreatments(farmId, applied),
    enabled: !!farmId,
  });

  function applyFilters() {
    if (!dateFrom || !dateTo) return;
    if (dateFrom > dateTo) {
      toast.error("La fecha de inicio debe ser anterior a la de fin");
      return;
    }
    setApplied({ dateFrom, dateTo });
  }

  const showPlans = isOn("treatmentPlans");
  // Misma clave que la tarjeta de programados: comparten la respuesta.
  const { data: plans = [] } = useQuery({ queryKey: ["treatment-plans", farmId], queryFn: () => listTreatmentPlans(farmId), enabled: !!farmId && showPlans });
  const activePlans = plans.filter((p) => !p.cancelledAt && p.tasks.some((t) => t.status === "PENDING" || t.status === "IN_PROGRESS")).length;

  const rows = data ?? [];
  const animalLabel = (t: TreatmentRow) =>
    t.animal
      ? `${t.animal.earTag} · ${ANIMAL_TYPE_LABELS[t.animal.type as keyof typeof ANIMAL_TYPE_LABELS] ?? t.animal.type}`
      : t.batch
        ? `Lote ${t.batch.code}`
        : "—";
  const userLabel = (t: TreatmentRow) => (t.user ? `${t.user.firstName} ${t.user.lastName}` : "—");

  return (
    <Page>
      <PageHeader
        title="Historial de tratamientos"
        description="Medicamentos aplicados a animales y lotes, con envase usado, diagnóstico y responsable"
      />

      <Tabs defaultValue="applied" className="gap-4">
      {showPlans && (
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="applied">
            Aplicados
            {data && <span className="ml-1.5 rounded-full bg-muted px-1.5 text-[10px] font-medium tabular-nums text-muted-foreground">{rows.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="plans">
            Programados
            {activePlans > 0 && <span className="ml-1.5 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-medium tabular-nums text-amber-700 dark:text-amber-400">{activePlans}</span>}
          </TabsTrigger>
        </TabsList>
      )}
      {showPlans && (
        <TabsContent value="plans">
          <TreatmentPlansCard />
        </TabsContent>
      )}
      <TabsContent value="applied" className="flex flex-col gap-4">
      <Toolbar className="flex-wrap">
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Desde</Label>
          <Input type="date" className="w-40" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <Label className="text-xs text-muted-foreground">Hasta</Label>
          <Input type="date" className="w-40" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
        <Button variant="outline" onClick={applyFilters} disabled={isLoading}>
          {isLoading && <Loader2 className="size-3.5 animate-spin" />}
          Filtrar
        </Button>
        {data && (
          <span className="ml-auto text-xs text-muted-foreground tabular-nums">
            {rows.length} tratamiento{rows.length !== 1 ? "s" : ""}
          </span>
        )}
      </Toolbar>

      {error && <Callout tone="danger">Error cargando tratamientos: {error.message}</Callout>}

      {isLoading ? (
        <TableSkeleton cols={6} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Pill}
          title="Sin tratamientos"
          description="No hay tratamientos registrados en el período seleccionado."
          hasFilters={false}
          onClear={() => {}}
        />
      ) : (
        <>
          <MobileList>
            {rows.map((t) => (
              <li key={t.id} className="px-3.5 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold">{t.item.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatDate(t.recordedAt)}</span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {t.quantity} {t.item.unit} · {animalLabel(t)}
                  {t.diagnosis ? ` · ${t.diagnosis}` : ""}
                </p>
              </li>
            ))}
          </MobileList>

          <DataSurface className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Fecha</TableHead>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Animal o lote</TableHead>
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Diagnóstico</TableHead>
                  <TableHead>Registrado por</TableHead>
                  {isOn("photos") && <TableHead>Fotos</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(t.recordedAt)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{t.item.name}</span>
                        {t.lotNumber && <span className="text-xs text-muted-foreground">envase {t.lotNumber}</span>}
                        <StatusBadge>{CATEGORY_LABELS[t.item.category] ?? t.item.category}</StatusBadge>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">{animalLabel(t)}</TableCell>
                    <TableCell className="tabular-nums">{t.quantity} {t.item.unit}</TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground" title={t.notes ?? undefined}>{t.diagnosis ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{userLabel(t)}</TableCell>
                    {isOn("photos") && (
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <PhotoThumbs farmId={farmId} photos={t.photos} />
                          <AttachPhotoButton farmId={farmId} movementId={t.id} onUploaded={() => void refetch()} />
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataSurface>
        </>
      )}
      </TabsContent>
      </Tabs>
    </Page>
  );
}
