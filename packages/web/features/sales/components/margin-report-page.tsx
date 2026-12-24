"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";

import { ClearFiltersButton, DateRangeFilter, Panel } from "@/components/ds";
import { EmptyState } from "@/components/ui/data-table-helpers";
import { BarList, bob, bobShort, FactRow, num, ReportState, ReportTable, type ReportColumn } from "@/features/stats/components/report-kit";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { getBatchMarginReport } from "../lib/api";
import type { BatchMarginRow } from "../types";

const customer = (r: BatchMarginRow) => r.saleExecutionLine.saleExecution.customer.name;
const pctOf = (r: BatchMarginRow) => (r.revenueBob > 0 ? (r.marginBob / r.revenueBob) * 100 : null);
/** Lo que el margen descuenta además de alimento y medicina. */
const otherCost = (r: BatchMarginRow) => Math.max(0, r.revenueBob - r.foodCostBob - r.medicineCostBob - r.marginBob);

const COLUMNS: ReportColumn<BatchMarginRow>[] = [
  { key: "batch", title: "Lote", text: true, value: (r) => r.batch.code, cell: (r) => <span className="font-medium">{r.batch.code}</span> },
  { key: "customer", title: "Cliente", text: true, value: customer },
  { key: "date", title: "Venta", text: true, value: (r) => r.saleExecutionLine.saleExecution.executedAt, cell: (r) => new Date(r.saleExecutionLine.saleExecution.executedAt).toLocaleDateString("es-BO") },
  { key: "revenue", title: "Ingreso", value: (r) => r.revenueBob, cell: (r) => bob(r.revenueBob) },
  { key: "food", title: "Alimento", value: (r) => r.foodCostBob, cell: (r) => bob(r.foodCostBob) },
  { key: "medicine", title: "Medicina", value: (r) => r.medicineCostBob, cell: (r) => bob(r.medicineCostBob) },
  { key: "margin", title: "Margen", value: (r) => r.marginBob, cell: (r) => <span className={cn("font-semibold", r.marginBob < 0 && "text-destructive")}>{bob(r.marginBob)}</span> },
  { key: "pct", title: "% margen", value: pctOf, cell: (r) => num(pctOf(r), "%") },
  { key: "perHead", title: "Por cabeza", value: (r) => r.marginPerHeadBob, cell: (r) => bob(r.marginPerHeadBob) },
];
const searchBy = (r: BatchMarginRow) => [r.batch.code, customer(r)];

/** En qué se va cada boliviano vendido. */
function RevenueSplit({ parts, total }: { parts: { label: string; value: number; color: string }[]; total: number }) {
  const shown = parts.filter((p) => p.value > 0);
  return (
    <>
      <div className="flex h-7 gap-0.5" role="img" aria-label={shown.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}>
        {shown.map((p) => {
          const pct = (p.value / total) * 100;
          return (
            <div key={p.label} title={`${p.label}: ${bob(p.value)}`} className="flex min-w-1 items-center rounded px-2 text-xs font-semibold text-white" style={{ width: `${pct}%`, background: p.color, paddingInline: pct < 9 ? 0 : undefined }}>
              {pct >= 9 ? `${Math.round(pct)}%` : null}
            </div>
          );
        })}
      </div>
      <dl className="mt-4 divide-y text-[13px]">
        {shown.map((p) => (
          <div key={p.label} className="flex items-center gap-2 py-2 last:pb-0">
            <span className="size-2.5 rounded-[3px]" style={{ background: p.color }} aria-hidden />
            <dt className="flex-1 text-muted-foreground">{p.label}</dt>
            <dd className="font-medium tabular-nums">{bob(p.value)}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function MarginReportPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const fromIso = from ? new Date(`${from}T00:00:00`).toISOString() : undefined;
  const toIso = to ? new Date(`${to}T23:59:59`).toISOString() : undefined;
  const setRange = (f: string, t: string) => { setFrom(f); setTo(t); };

  const { data: rows, error, refetch, isPreviousData } = useQuery<BatchMarginRow[]>({
    queryKey: ["batch-margin", farmId, from, to],
    queryFn: () => getBatchMarginReport(farmId, fromIso, toIso),
    enabled: !!farmId,
    keepPreviousData: true,
  });

  const total = useMemo(() => {
    const sum = (f: (r: BatchMarginRow) => number) => (rows ?? []).reduce((s, r) => s + f(r), 0);
    return { revenue: sum((r) => r.revenueBob), food: sum((r) => r.foodCostBob), medicine: sum((r) => r.medicineCostBob), other: sum(otherCost), margin: sum((r) => r.marginBob) };
  }, [rows]);
  // Un lote puede venderse en varias entregas: en el gráfico va una barra por lote.
  const byBatch = useMemo(() => {
    const m = new Map<string, { margin: number; revenue: number }>();
    for (const r of rows ?? []) {
      const b = m.get(r.batch.code) ?? { margin: 0, revenue: 0 };
      m.set(r.batch.code, { margin: b.margin + r.marginBob, revenue: b.revenue + r.revenueBob });
    }
    return [...m].sort((a, b) => b[1].margin - a[1].margin);
  }, [rows]);
  // Con muchos lotes se muestran los extremos: los que más dejan y los que menos.
  const bars = byBatch.length > 8 ? [...byBatch.slice(0, 5), ...byBatch.slice(-3)] : byBatch;

  const filtered = !!from || !!to;
  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <DateRangeFilter optional from={from} to={to} onChange={setRange} />
      {filtered && <ClearFiltersButton onClick={() => setRange("", "")} />}
    </div>
  );
  if (!rows) return <ReportState loading error={error} onRetry={() => void refetch()} icon={BarChart3} title="" description="" />;
  if (rows.length === 0) {
    return (
      <>
        {filtered && toolbar}
        <EmptyState icon={BarChart3} title="Sin ventas liquidadas" description="Cuando confirmes la liquidación de una venta, aquí verás cuánto dejó cada lote." hasFilters={filtered} onClear={() => setRange("", "")} />
      </>
    );
  }

  const cost = total.revenue - total.margin;
  return (
    <>
      {toolbar}
      <div className={cn("flex flex-col gap-4 transition-opacity", isPreviousData && "opacity-50")}>
        <FactRow items={[
          { label: "Margen total", value: bob(total.margin), tone: total.margin < 0 ? "danger" : undefined, hint: total.revenue > 0 ? `${num((total.margin / total.revenue) * 100, "%")} de lo vendido` : undefined },
          { label: "Vendido", value: bob(total.revenue) },
          { label: "Costos", value: bob(cost) },
          { label: "Lotes vendidos", value: num(byBatch.length), hint: byBatch.some(([, b]) => b.margin < 0) ? `${byBatch.filter(([, b]) => b.margin < 0).length} con pérdida` : "Ninguno con pérdida" },
        ]} />
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title={byBatch.length > 8 ? "Lotes que más y menos dejan" : "Margen por lote"} description="Ingreso menos costos, en bolivianos">
            <BarList bars={bars.map(([code, b]) => ({ key: code, label: code, value: b.margin, display: bobShort(b.margin), detail: `${bob(b.margin)} de ${bob(b.revenue)} vendidos` }))} />
          </Panel>
          <Panel title="En qué se va lo vendido" description={`De ${bob(total.revenue)}`}>
            <RevenueSplit
              total={Math.max(total.revenue, total.food + total.medicine + total.other)}
              parts={[
                { label: "Margen", value: total.margin, color: "var(--viz-1)" },
                { label: "Alimento", value: total.food, color: "var(--viz-2)" },
                { label: "Medicina", value: total.medicine, color: "var(--viz-3)" },
                { label: "Otros costos", value: total.other > 1 ? total.other : 0, color: "var(--viz-rest)" },
              ]}
            />
            {total.margin < 0 && <p className="mt-3 text-[13px] text-destructive">Los costos superan lo vendido por {bob(-total.margin)}.</p>}
          </Panel>
        </div>
        <ReportTable
          title="Venta por venta" description="Costos contra el ingreso real, después de la liquidación"
          rows={rows} columns={COLUMNS} rowKey={(r) => r.id} searchBy={searchBy} searchPlaceholder="Buscar lote o cliente…" defaultSort={{ id: "date", desc: true }}
        />
      </div>
    </>
  );
}
