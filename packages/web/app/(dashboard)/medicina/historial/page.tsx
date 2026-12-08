"use client";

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
  animal: { id: string; earTag: string; type: string } | null;
  user: { id: string; firstName: string; lastName: string } | null;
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
  if (params.dateFrom) qs.set("dateFrom", new Date(params.dateFrom).toISOString());
  if (params.dateTo) {
    const d = new Date(params.dateTo);
    d.setHours(23, 59, 59, 999);
    qs.set("dateTo", d.toISOString());
  }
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
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);

  const [dateFrom, setDateFrom] = useState(monthAgo);
  const [dateTo, setDateTo] = useState(today);
  const [applied, setApplied] = useState({ dateFrom: monthAgo, dateTo: today });

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? "";

  const { data, isLoading, error } = useQuery<TreatmentRow[], Error>({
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

  const rows = data ?? [];
  const animalLabel = (t: TreatmentRow) =>
    t.animal
      ? `${t.animal.earTag} · ${ANIMAL_TYPE_LABELS[t.animal.type as keyof typeof ANIMAL_TYPE_LABELS] ?? t.animal.type}`
      : "—";
  const userLabel = (t: TreatmentRow) => (t.user ? `${t.user.firstName} ${t.user.lastName}` : "—");

  return (
    <Page>
      <PageHeader
        title="Historial de tratamientos"
        description="Medicamentos y tratamientos aplicados a los animales, con diagnóstico y responsable"
      />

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
                  <TableHead>Animal</TableHead>
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Diagnóstico</TableHead>
                  <TableHead>Registrado por</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(t.recordedAt)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{t.item.name}</span>
                        <StatusBadge>{CATEGORY_LABELS[t.item.category] ?? t.item.category}</StatusBadge>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">{animalLabel(t)}</TableCell>
                    <TableCell className="tabular-nums">{t.quantity} {t.item.unit}</TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground" title={t.notes ?? undefined}>{t.diagnosis ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{userLabel(t)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataSurface>
        </>
      )}
    </Page>
  );
}
