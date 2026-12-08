"use client";

import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { getMotherProductivity } from "../lib/api";

const LOSS_LABEL = {
  RETURN_TO_HEAT: "Repetición de celo",
  ABORTION: "Abortos",
  NOT_PREGNANT: "No preñadas",
  MOTHER_DEATH: "Muerte de la madre",
  OTHER: "Otras",
} as const;

function n(v: number | null, suffix = "") {
  return v == null ? "—" : `${v}${suffix}`;
}

/** `goal`: meta de la granja; `lowerIsBetter` cuando el indicador debe quedar por debajo. */
function Kpi({ label, value, current, goal, lowerIsBetter }: { label: string; value: string; current?: number | null; goal?: number; lowerIsBetter?: boolean }) {
  const met = current != null && goal != null ? (lowerIsBetter ? current <= goal : current >= goal) : null;
  return (
    <div className="rounded-lg border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tabular-nums">{value}</p>
      {goal != null && (
        <p className={met == null ? "text-xs text-muted-foreground" : met ? "text-xs text-emerald-600" : "text-xs text-amber-600"}>
          {met == null ? "" : met ? "✓ " : "✗ "}Meta {lowerIsBetter ? "≤" : "≥"} {goal}
        </p>
      )}
    </div>
  );
}

export function MotherProductivity() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data, isLoading } = useQuery({
    queryKey: ["mother-productivity", farmId],
    queryFn: () => getMotherProductivity(farmId),
    enabled: !!farmId,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Productividad de madres</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading || !data ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Kpi label="Partos registrados" value={String(data.farm.farrowings)} />
              <Kpi label="Nacidos vivos / parto" value={n(data.farm.avgBornAlive)} />
              <Kpi label="Destetados / parto" value={n(data.farm.avgWeaned)} />
              <Kpi label="Mortalidad pre-destete" value={n(data.farm.preWeaningMortalityPct, "%")} current={data.farm.preWeaningMortalityPct} goal={data.targets.preWeaningMortalityPct} lowerIsBetter />
              <Kpi label="Destetados / madre / año" value={n(data.farm.weanedPerMotherPerYear)} current={data.farm.weanedPerMotherPerYear} goal={data.targets.weanedPerMotherPerYear} />
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Kpi label="% de parición" value={n(data.farm.farrowingRatePct, "%")} current={data.farm.farrowingRatePct} goal={data.targets.farrowingRatePct} />
              <Kpi label="Costo por lechón destetado" value={n(data.farm.costPerWeanedBob, " Bs")} />
              <Kpi label="Costo por kg destetado" value={n(data.farm.costPerKgWeanedBob, " Bs")} />
              <Kpi label="Días vacía (promedio)" value={n(data.farm.avgNonProductiveDays, " d")} current={data.farm.avgNonProductiveDays} goal={data.targets.nonProductiveDays} lowerIsBetter />
              <Kpi label="Destetes tempranos (<21 d)" value={String(data.farm.earlyWeanings)} />
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <Kpi label="Intervalo entre partos" value={n(data.farm.farrowingIntervalDays, " d")} current={data.farm.farrowingIntervalDays} goal={data.targets.farrowingIntervalDays} lowerIsBetter />
              <Kpi label="Tasa de reemplazo (12 meses)" value={n(data.farm.replacementRatePct, "%")} />
              <Kpi label="Salidas de madres (12 meses)" value={String(data.farm.exitsLast12m)} />
              <Kpi label="Ingresos de madres (12 meses)" value={String(data.farm.entriesLast12m)} />
              <Kpi label="Madres activas" value={String(data.farm.activeMothers)} />
            </div>
            {Object.values(data.farm.losses).some((v) => v > 0) && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Pérdidas reproductivas: </span>
                {(Object.entries(data.farm.losses) as [keyof typeof LOSS_LABEL, number][])
                  .filter(([, v]) => v > 0)
                  .map(([k, v]) => `${LOSS_LABEL[k]} ${v}`)
                  .join(" · ")}
              </p>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Arete</TableHead>
                  <TableHead className="text-right">Partos</TableHead>
                  <TableHead className="text-right">Vivos/parto</TableHead>
                  <TableHead className="text-right">Destetados/parto</TableHead>
                  <TableHead className="text-right">Mort. pre-destete</TableHead>
                  <TableHead className="text-right">Lactancia (d)</TableHead>
                  <TableHead className="text-right">Días vacía</TableHead>
                  <TableHead className="text-right">Partos/año</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.mothers.map((m) => (
                  <TableRow key={m.motherId} className={m.status === "ALIVE" ? "" : "opacity-60"}>
                    <TableCell className="font-mono">{m.earTag}</TableCell>
                    <TableCell className="text-right">{m.farrowings}</TableCell>
                    <TableCell className="text-right">{n(m.avgBornAlive)}</TableCell>
                    <TableCell className="text-right">{n(m.avgWeaned)}</TableCell>
                    <TableCell className="text-right">{n(m.preWeaningMortalityPct, "%")}</TableCell>
                    <TableCell className="text-right">{n(m.avgLactationDays)}</TableCell>
                    <TableCell className="text-right">{n(m.avgNonProductiveDays)}</TableCell>
                    <TableCell className="text-right">{n(m.farrowingsPerYear)}</TableCell>
                  </TableRow>
                ))}
                {data.mothers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">Sin madres registradas</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}
