"use client";

import { fmtQty } from "@/lib/format";
import { useAccess } from "@/features/access/hooks/use-access";
import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { apiFetch, readJson } from "@/lib/api";

type RationRow = {
  batchId: string;
  code: string;
  section: string | null;
  heads: number;
  expectedKgDay: number;
  actualKgDay: number;
  deviationPct: number | null;
};

/** `showEmpty`: dentro de una pestaña, muestra la tarjeta aunque todavía no haya datos. */
export function RationCard({ showEmpty }: { showEmpty?: boolean } = {}) {
  const featureOn = useAccess().isOn("ration");
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data = [] } = useQuery({
    queryKey: ["food-ration", farmId],
    queryFn: async () => readJson<RationRow[]>(await apiFetch(`/farms/${farmId}/food/ration`)),
    enabled: !!farmId,
  });
  if (!featureOn) return null;
  if (data.length === 0 && !showEmpty) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Ración esperada y real</CardTitle>
        <CardDescription>
          Promedio de los últimos 7 días por lote, contra la ración de referencia de su sección (se ajusta en Configuración).
        </CardDescription>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? <p className="text-sm text-muted-foreground">Sin lotes activos con consumo registrado en los últimos 7 días.</p> : (
        <ul className="divide-y rounded-lg border">
          {data.map((r) => (
            <li key={r.batchId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <span>
                {r.code} · {r.section} · {r.heads} cabezas
              </span>
              <span className="tabular-nums">
                {fmtQty(r.actualKgDay)} de {fmtQty(r.expectedKgDay)} kg/día{" "}
                {r.deviationPct == null ? (
                  <span className="text-muted-foreground">(sin registros)</span>
                ) : (
                  <span className={Math.abs(r.deviationPct) > 15 ? "text-amber-600" : "text-muted-foreground"}>
                    ({r.deviationPct > 0 ? "+" : ""}
                    {r.deviationPct}%)
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
        )}
      </CardContent>
    </Card>
  );
}
