"use client";

import { useQuery } from "@tanstack/react-query";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { getBenchmark, type BenchmarkKey } from "../lib/api";

const LABELS: Record<BenchmarkKey, { label: string; unit: string }> = {
  avgBornAlive: { label: "Nacidos vivos por parto", unit: "" },
  avgWeaned: { label: "Destetados por parto", unit: "" },
  preWeaningMortalityPct: { label: "Mortalidad pre-destete", unit: "%" },
  avgNonProductiveDays: { label: "Días vacía (destete → servicio)", unit: " d" },
  weanedPerMotherPerYear: { label: "Destetados por madre al año", unit: "" },
};

function fmt(v: number | null, unit: string) {
  return v == null ? "—" : `${v}${unit}`;
}

export function BenchmarkCard() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data, isLoading } = useQuery({
    queryKey: ["benchmark", farmId],
    queryFn: () => getBenchmark(farmId),
    enabled: !!farmId,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Comparativo con otras granjas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading || !data ? (
          <Skeleton className="h-32 w-full" />
        ) : !data.comparable ? (
          <p className="text-sm text-muted-foreground">
            {data.reason === "FARM_HAS_FEW_FARROWINGS"
              ? `Registra al menos ${data.minFarrowings} partos para comparar tu granja con la red.`
              : `Aún no hay suficientes granjas con datos (se necesitan ${data.minFarms} más) para mostrar un promedio sin exponer a ninguna.`}
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Indicador</TableHead>
                  <TableHead className="text-right">Tu granja</TableHead>
                  <TableHead className="text-right">Promedio de la red</TableHead>
                  <TableHead className="text-right">Posición</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.metrics.map((m) => {
                  const { label, unit } = LABELS[m.key];
                  const better =
                    m.farm != null && m.network != null ? (m.lowerIsBetter ? m.farm < m.network : m.farm > m.network) : null;
                  return (
                    <TableRow key={m.key}>
                      <TableCell>{label}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt(m.farm, unit)}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt(m.network, unit)}</TableCell>
                      <TableCell className="text-right">
                        {m.rank != null ? (
                          <Badge variant={better ? "success" : "secondary"}>
                            {m.rank}° de {data.farmsInNetwork}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground">
              Compara solo promedios anónimos de {data.farmsInNetwork - 1} granjas; nunca se muestran datos de una granja en particular.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
