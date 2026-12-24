"use client";

import { useQuery } from "@tanstack/react-query";
import { PiggyBank } from "lucide-react";

import { Panel } from "@/components/ds";
import { useAuth } from "@/hooks/use-auth";
import { getBoarPerformance, type BoarPerformanceRow } from "../lib/api";
import { BarList, FactRow, num, ReportState, ReportTable, type ReportColumn } from "./report-kit";

const lineOf = (b: BoarPerformanceRow) => [b.line, b.breed].filter(Boolean).join(" · ");

const COLUMNS: ReportColumn<BoarPerformanceRow>[] = [
  { key: "earTag", title: "Arete", text: true, value: (b) => b.earTag, cell: (b) => <span className="font-medium">{b.earTag}</span> },
  { key: "line", title: "Línea / raza", text: true, value: (b) => lineOf(b) || null },
  { key: "services", title: "Servicios", value: (b) => b.services },
  { key: "farrowings", title: "Partos", value: (b) => b.farrowings },
  { key: "rate", title: "% parición", value: (b) => b.farrowingRatePct, cell: (b) => num(b.farrowingRatePct, "%") },
  { key: "alive", title: "Vivos/parto", value: (b) => b.avgBornAlive, cell: (b) => num(b.avgBornAlive) },
  { key: "dead", title: "Muertos/parto", value: (b) => b.avgBornDead, cell: (b) => num(b.avgBornDead) },
  { key: "weaned", title: "Destetados/parto", value: (b) => b.avgWeaned, cell: (b) => num(b.avgWeaned) },
  { key: "offspring", title: "Crías registradas", value: (b) => b.registeredOffspring },
];
const searchBy = (b: BoarPerformanceRow) => [b.earTag, b.line, b.breed];

export function BoarPerformance() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data, error, refetch } = useQuery({
    queryKey: ["boar-performance", farmId],
    queryFn: () => getBoarPerformance(farmId),
    enabled: !!farmId,
  });
  if (!data || data.length === 0) {
    return <ReportState loading={!data} error={error} onRetry={() => void refetch()} icon={PiggyBank} title="Sin verracos registrados" description="Registra tus verracos y sus servicios para comparar cuál rinde mejor." />;
  }

  const sum = (f: (b: BoarPerformanceRow) => number) => data.reduce((s, b) => s + f(b), 0);
  const farrowings = sum((b) => b.farrowings);
  const known = farrowings + sum((b) => b.failedServices);
  const rated = data.filter((b) => b.farrowingRatePct != null).sort((a, b) => b.farrowingRatePct! - a.farrowingRatePct!).slice(0, 8);
  const litters = data.filter((b) => b.avgBornAlive != null).sort((a, b) => b.avgBornAlive! - a.avgBornAlive!).slice(0, 8);

  return (
    <>
      <FactRow items={[
        { label: "Verracos activos", value: num(data.filter((b) => b.status === "ALIVE").length) },
        { label: "Servicios", value: num(sum((b) => b.services)) },
        { label: "Partos", value: num(farrowings) },
        { label: "Servicios que llegan a parto", value: known ? num((farrowings / known) * 100, "%") : "—", hint: "De los que ya tienen resultado" },
      ]} />
      {(rated.length > 0 || litters.length > 0) && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="Quién preña mejor" description="% de servicios que llegan a parto">
            <BarList max={100} bars={rated.map((b) => ({ key: b.boarId, label: b.earTag, value: b.farrowingRatePct!, display: num(b.farrowingRatePct, "%"), detail: `${b.farrowings} partos de ${b.services} servicios` }))} />
          </Panel>
          <Panel title="Camadas más grandes" description="Nacidos vivos por parto">
            <BarList bars={litters.map((b) => ({ key: b.boarId, label: b.earTag, value: b.avgBornAlive!, display: num(b.avgBornAlive), detail: `promedio de ${b.farrowings} partos` }))} />
          </Panel>
        </div>
      )}
      <ReportTable
        title="Verraco por verraco" description="En gris, los que ya no están en la granja"
        rows={data} columns={COLUMNS} rowKey={(b) => b.boarId} searchBy={searchBy} searchPlaceholder="Buscar arete, línea o raza…"
        dim={(b) => b.status !== "ALIVE"} defaultSort={{ id: "services", desc: true }}
      />
    </>
  );
}
