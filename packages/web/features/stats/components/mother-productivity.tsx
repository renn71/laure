"use client";

import { useQuery } from "@tanstack/react-query";
import { PiggyBank } from "lucide-react";

import { Panel } from "@/components/ds";
import { useAuth } from "@/hooks/use-auth";
import { getMotherProductivity, type MotherProductivityRow } from "../lib/api";
import { BarList, bob, FactRow, GoalTile, num, ReportState, ReportTable, type ReportColumn } from "./report-kit";

const LOSS_LABEL = {
  RETURN_TO_HEAT: "Repetición de celo",
  ABORTION: "Abortos",
  NOT_PREGNANT: "No preñadas",
  MOTHER_DEATH: "Muerte de la madre",
  OTHER: "Otras",
} as const;

const COLUMNS: ReportColumn<MotherProductivityRow>[] = [
  { key: "earTag", title: "Arete", text: true, value: (m) => m.earTag, cell: (m) => <span className="font-medium">{m.earTag}</span> },
  { key: "farrowings", title: "Partos", value: (m) => m.farrowings },
  { key: "born", title: "Vivos/parto", value: (m) => m.avgBornAlive, cell: (m) => num(m.avgBornAlive) },
  { key: "weaned", title: "Destetados/parto", value: (m) => m.avgWeaned, cell: (m) => num(m.avgWeaned) },
  { key: "mortality", title: "Mort. pre-destete", value: (m) => m.preWeaningMortalityPct, cell: (m) => num(m.preWeaningMortalityPct, "%") },
  { key: "lactation", title: "Lactancia", value: (m) => m.avgLactationDays, cell: (m) => num(m.avgLactationDays, " d") },
  { key: "empty", title: "Días vacía", value: (m) => m.avgNonProductiveDays, cell: (m) => num(m.avgNonProductiveDays, " d") },
  { key: "perYear", title: "Partos/año", value: (m) => m.farrowingsPerYear, cell: (m) => num(m.farrowingsPerYear) },
];
const searchBy = (m: MotherProductivityRow) => [m.earTag];

export function MotherProductivity() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data, error, refetch } = useQuery({
    queryKey: ["mother-productivity", farmId],
    queryFn: () => getMotherProductivity(farmId),
    enabled: !!farmId,
  });
  if (!data || data.mothers.length === 0) {
    return <ReportState loading={!data} error={error} onRetry={() => void refetch()} icon={PiggyBank} title="Sin madres registradas" description="Cuando registres madres y partos, aquí verás cómo rinde cada una." />;
  }

  const { farm, targets, mothers } = data;
  const losses = (Object.entries(farm.losses) as [keyof typeof LOSS_LABEL, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const lost = losses.reduce((s, [, v]) => s + v, 0);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <GoalTile label="Destetados por madre al año" value={farm.weanedPerMotherPerYear} goal={targets.weanedPerMotherPerYear} />
        <GoalTile label="Servicios que llegan a parto" value={farm.farrowingRatePct} suffix="%" goal={targets.farrowingRatePct} />
        <GoalTile label="Mortalidad antes del destete" value={farm.preWeaningMortalityPct} suffix="%" goal={targets.preWeaningMortalityPct} lowerIsBetter />
        <GoalTile label="Días vacía, en promedio" value={farm.avgNonProductiveDays} suffix=" d" goal={targets.nonProductiveDays} lowerIsBetter />
        <GoalTile label="Días entre partos" value={farm.farrowingIntervalDays} suffix=" d" goal={targets.farrowingIntervalDays} lowerIsBetter />
      </div>

      <FactRow items={[
        { label: "Partos registrados", value: num(farm.farrowings) },
        { label: "Nacidos vivos por parto", value: num(farm.avgBornAlive) },
        { label: "Destetados por parto", value: num(farm.avgWeaned) },
        { label: "Costo por lechón destetado", value: bob(farm.costPerWeanedBob) },
        { label: "Costo por kg destetado", value: bob(farm.costPerKgWeanedBob) },
      ]} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Por qué se pierden preñeces" description={lost ? `${lost} pérdidas registradas` : undefined}>
          {losses.length ? (
            <BarList bars={losses.map(([k, v]) => ({ key: k, label: LOSS_LABEL[k], value: v, display: String(v), detail: `${v} de ${lost} (${Math.round((v / lost) * 100)}%)` }))} />
          ) : <p className="text-[13px] text-muted-foreground">Sin pérdidas registradas.</p>}
        </Panel>
        <Panel title="Movimiento del plantel" description="Últimos 12 meses">
          <dl className="divide-y text-[13px]">
            {([
              ["Madres activas hoy", num(farm.activeMothers)],
              ["Madres que ingresaron", num(farm.entriesLast12m)],
              ["Madres que salieron", num(farm.exitsLast12m)],
              ["Tasa de reemplazo", num(farm.replacementRatePct, "%")],
              ["Destetes antes de 21 días", num(farm.earlyWeanings)],
            ] as const).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <ReportTable
        title="Madre por madre" description="En gris, las que ya no están en la granja"
        rows={mothers} columns={COLUMNS} rowKey={(m) => m.motherId} searchBy={searchBy} searchPlaceholder="Buscar arete…"
        dim={(m) => m.status !== "ALIVE"} defaultSort={{ id: "farrowings", desc: true }}
      />
    </>
  );
}
