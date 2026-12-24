"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";

import { FilterSelect, Panel } from "@/components/ds";
import { MORTALITY_CAUSE_LABELS, type MortalityCause } from "@/features/animals/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { getMortalityRegister, type MortalityRegister as Register } from "../lib/api";
import { BarList, FactRow, num, ReportState, ReportTable, TimeColumns, type ReportColumn } from "./report-kit";

type Days = "30" | "90" | "365";
type Entry = Register["entries"][number];

const causeLabel = (c: string | null) => (c ? MORTALITY_CAUSE_LABELS[c as MortalityCause] ?? c : "Desconocida");
const nameOf = (e: Entry) => (e.kind === "BATCH" ? e.batch?.code : e.animal?.earTag) ?? "—";
const KIND = { ANIMAL: "Reproductor", BATCH: "Lote", LITTER: "Camada" } as const;

const COLUMNS: ReportColumn<Entry>[] = [
  { key: "date", title: "Fecha", text: true, value: (e) => e.date, cell: (e) => <span className="whitespace-nowrap">{new Date(e.date).toLocaleDateString("es-BO")}</span> },
  { key: "name", title: "Animal o lote", text: true, value: nameOf, cell: (e) => <span className="font-medium">{nameOf(e)}</span> },
  { key: "kind", title: "Tipo", text: true, value: (e) => KIND[e.kind] },
  { key: "heads", title: "Cabezas", value: (e) => e.heads },
  { key: "cause", title: "Causa", text: true, value: (e) => causeLabel(e.cause) },
  { key: "notes", title: "Notas", text: true, value: (e) => e.notes, cell: (e) => <span className="block max-w-72 truncate text-muted-foreground" title={e.notes ?? undefined}>{e.notes || "—"}</span> },
];
const searchBy = (e: Entry) => [nameOf(e), causeLabel(e.cause), KIND[e.kind], e.notes];

/** Bajas en el tiempo: por semana en periodos cortos y por mes en el año. Los tramos sin bajas también se muestran. */
function timeline(data: Register, days: number) {
  if (days > 90) {
    const now = new Date();
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1));
      const text = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString("es-BO", { timeZone: "UTC", ...o });
      return { key: d.toISOString(), label: text({ month: "short" }), title: text({ month: "long", year: "numeric" }), value: data.byMonth[d.toISOString().slice(0, 7)] ?? 0 };
    });
  }
  const week = 7 * 86_400_000;
  const end = new Date();
  end.setHours(24, 0, 0, 0);
  const count = Math.ceil((days * 86_400_000) / week);
  const short = (t: number) => new Date(t).toLocaleDateString("es-BO", { day: "numeric", month: "numeric" });
  return Array.from({ length: count }, (_, i) => {
    const from = end.getTime() - (count - i) * week;
    const value = data.entries.filter((e) => { const t = new Date(e.date).getTime(); return t >= from && t < from + week; }).reduce((s, e) => s + e.heads, 0);
    return { key: String(from), label: short(from), title: `Del ${short(from)} al ${short(from + week - 1)}`, value };
  });
}

/** Registro de mortalidad: reproductores, lotes y lechones juntos, con resumen por causa. */
export function MortalityRegister() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [days, setDays] = useState<Days>("90");
  const { data, error, refetch, isPreviousData } = useQuery({
    queryKey: ["mortality-register", farmId, days],
    queryFn: async () => ({ ...(await getMortalityRegister(farmId, Number(days))), days: Number(days) }),
    enabled: !!farmId,
    keepPreviousData: true,
  });
  const points = useMemo(() => (data ? timeline(data, data.days) : []), [data]);
  const causes = Object.entries(data?.byCause ?? {}).sort((a, b) => b[1] - a[1]);
  const pct = (n: number) => Math.round((n / (data?.totalHeads || 1)) * 100);

  return (
    <>
      <div className="flex">
        <FilterSelect
          label="Período" value={days} onChange={(v) => v && setDays(v)}
          options={[{ value: "30", label: "Últimos 30 días" }, { value: "90", label: "Últimos 90 días" }, { value: "365", label: "Último año" }]}
        />
      </div>
      {!data || data.totalHeads === 0 ? (
        <ReportState loading={!data} error={error} onRetry={() => void refetch()} icon={ShieldCheck} title="Sin bajas en este periodo" description="No se registraron muertes. Prueba con un periodo más largo." />
      ) : (
        <div className={cn("flex flex-col gap-4 transition-opacity", isPreviousData && "opacity-50")}>
          <FactRow items={[
            { label: "Bajas en total", value: num(data.totalHeads), hint: "cabezas" },
            { label: "Lechones en lactancia", value: num(data.litterHeads ?? 0), hint: `${pct(data.litterHeads ?? 0)}% del total` },
            { label: "En lotes", value: num(data.batchHeads), hint: `${pct(data.batchHeads)}% del total` },
            { label: "Reproductores", value: num(data.breedingDeaths), hint: `${pct(data.breedingDeaths)}% del total` },
          ]} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={data.days > 90 ? "Bajas por mes" : "Bajas por semana"} description="Cabezas" className="pb-9">
              <TimeColumns points={points} unit="cabezas" />
            </Panel>
            <Panel title="Causas" description="Cabezas por causa">
              <BarList bars={causes.map(([c, n]) => ({ key: c, label: causeLabel(c === "UNKNOWN" ? null : c), value: n, display: String(n), detail: `${n} cabezas, ${pct(n)}% del total` }))} />
            </Panel>
          </div>
          <ReportTable
            title="Registro de bajas" rows={data.entries} columns={COLUMNS} rowKey={(e, i) => `${e.date}-${i}`}
            searchBy={searchBy} searchPlaceholder="Buscar arete, lote o causa…" defaultSort={{ id: "date", desc: true }}
          />
        </div>
      )}
    </>
  );
}
