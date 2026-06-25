"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Pill } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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

  const { data, isLoading, error } = useQuery({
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Historial de tratamientos</h1>
        <p className="text-muted-foreground text-sm">Todos los tratamientos aplicados en la granja</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5">
              <Label>Desde</Label>
              <Input
                type="date"
                className="w-40"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Hasta</Label>
              <Input
                type="date"
                className="w-40"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <Button onClick={applyFilters} disabled={isLoading}>
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Filtrar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {error && (
        <p className="text-sm text-destructive">Error cargando tratamientos: {(error as Error).message}</p>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : data?.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
          <Pill className="h-8 w-8" />
          <p className="text-sm">Sin tratamientos en el período seleccionado</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data && (
            <p className="text-sm text-muted-foreground">
              {data.length} tratamiento{data.length !== 1 ? "s" : ""} encontrado{data.length !== 1 ? "s" : ""}
            </p>
          )}
          <div className="divide-y border rounded-lg overflow-hidden bg-card">
            {data?.map((t) => (
              <div key={t.id} className="flex items-start gap-4 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{t.item.name}</span>
                    <Badge variant="outline" className="text-xs">
                      {CATEGORY_LABELS[t.item.category] ?? t.item.category}
                    </Badge>
                    {t.animal && (
                      <span className="text-xs text-muted-foreground">
                        · {t.animal.earTag}
                        {" "}
                        <span className="text-muted-foreground">
                          ({ANIMAL_TYPE_LABELS[t.animal.type as keyof typeof ANIMAL_TYPE_LABELS] ?? t.animal.type})
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                    <span>{t.quantity} {t.item.unit}</span>
                    {t.diagnosis && <span>Diagnóstico: {t.diagnosis}</span>}
                    {t.notes && <span>Notas: {t.notes}</span>}
                    {t.user && <span>Por: {t.user.firstName} {t.user.lastName}</span>}
                  </div>
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                  {formatDate(t.recordedAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
