"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Download, Landmark, PiggyBank, Wallet } from "lucide-react";
import { toast } from "sonner";

import { AccessLink } from "@/components/access-link";
import { Page, PageHeader, Panel, StatTile } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { downloadCsv, fetchCashFlow, fetchOverview, fetchPnl } from "../lib/api";
import { bob, dateInputToIso, parseDateKey, pct, shortDate, toDateInput } from "../lib/format";
import { CASH_SOURCE_LABELS, EXPENSE_TYPE_LABELS, PURCHASE_CATEGORY_LABELS } from "../types";
import type { CashFlow, ProfitAndLoss } from "../types";
import { CashFlowChart } from "./cash-flow-chart";

/* ───────────── Periodo ───────────── */

type PresetId = "month" | "last-month" | "quarter" | "year" | "custom";

const PRESETS: { id: Exclude<PresetId, "custom">; label: string }[] = [
  { id: "month", label: "Este mes" },
  { id: "last-month", label: "Mes anterior" },
  { id: "quarter", label: "3 meses" },
  { id: "year", label: "Este año" },
];

function presetRange(id: Exclude<PresetId, "custom">): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (id) {
    case "month":
      return { from: toDateInput(new Date(y, m, 1)), to: toDateInput(now) };
    case "last-month":
      return { from: toDateInput(new Date(y, m - 1, 1)), to: toDateInput(new Date(y, m, 0)) };
    case "quarter":
      return { from: toDateInput(new Date(y, m - 2, 1)), to: toDateInput(now) };
    case "year":
      return { from: toDateInput(new Date(y, 0, 1)), to: toDateInput(now) };
  }
}

function PeriodBar({
  preset,
  from,
  to,
  onPreset,
  onRange,
}: {
  preset: PresetId;
  from: string;
  to: string;
  onPreset: (id: Exclude<PresetId, "custom">) => void;
  onRange: (from: string, to: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPreset(p.id)}
            aria-pressed={preset === p.id}
            className={cn(
              "h-8 shrink-0 rounded-md px-3 text-[13px] transition-colors",
              preset === p.id ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <Input
          type="date"
          aria-label="Desde"
          value={from}
          max={to}
          onChange={(e) => e.target.value && onRange(e.target.value, to)}
          className="h-8 min-w-0 flex-1 text-[13px] sm:w-36 sm:flex-none"
        />
        <span className="text-xs text-muted-foreground">—</span>
        <Input
          type="date"
          aria-label="Hasta"
          value={to}
          min={from}
          onChange={(e) => e.target.value && onRange(from, e.target.value)}
          className="h-8 min-w-0 flex-1 text-[13px] sm:w-36 sm:flex-none"
        />
      </div>
    </div>
  );
}

/* ───────────── Piezas ───────────── */

/** Fila de un estado financiero: concepto a la izquierda, monto a la derecha. */
function StatementRow({
  label,
  hint,
  value,
  sign,
  total,
  tone,
}: {
  label: string;
  hint?: string;
  value: number;
  sign?: "+" | "−";
  total?: boolean;
  tone?: "positive" | "negative";
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2", total && "border-t")}>
      <div className="min-w-0">
        <p className={cn("text-[13px]", total ? "font-semibold" : "text-foreground/80")}>
          {sign && <span className="mr-1.5 inline-block w-2 text-muted-foreground">{sign}</span>}
          {label}
        </p>
        {hint && <p className={cn("text-xs text-muted-foreground", sign && "pl-3.5")}>{hint}</p>}
      </div>
      <p
        className={cn(
          "shrink-0 tabular-nums",
          total ? "text-[15px] font-semibold" : "text-[13px]",
          tone === "positive" && "text-success-soft-foreground",
          tone === "negative" && "text-destructive",
        )}
      >
        {sign === "−" && value !== 0 ? `(${bob(value)})` : bob(value)}
      </p>
    </div>
  );
}

/** Desglose con barra horizontal proporcional (un solo tono: la longitud es lo que se compara). */
function Breakdown({
  rows,
  empty,
  labels,
}: {
  rows: [string, number][];
  empty: string;
  labels: Record<string, string>;
}) {
  const sorted = rows.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = sorted.reduce((a, [, v]) => a + v, 0);
  if (sorted.length === 0) return <p className="py-6 text-center text-xs text-muted-foreground">{empty}</p>;
  const max = sorted[0][1];
  return (
    <ul className="space-y-3">
      {sorted.map(([key, value]) => (
        <li key={key} title={`${labels[key] ?? key}: ${bob(value)}`}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate">{labels[key] ?? key}</span>
            <span className="shrink-0 tabular-nums">
              {bob(value)}
              <span className="ml-1.5 inline-block w-9 text-right text-xs text-muted-foreground">{pct((value / total) * 100).replace(".0", "")}</span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-muted">
            <div className="h-full rounded-full bg-foreground/35" style={{ width: `${(value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function PanelLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <AccessLink href={href} className="flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground">
      {children}
      <ChevronRight className="size-3" />
    </AccessLink>
  );
}

function PnlPanel({ p }: { p: ProfitAndLoss }) {
  const net = p.result.netProfitBob;
  return (
    <Panel
      title="Estado de resultados"
      description="Ingresos menos el costo de lo consumido y los gastos operativos."
      actions={<PanelLink href="/finanzas/gastos">Gastos</PanelLink>}
    >
      <div className="mb-2 rounded-md bg-muted/50 px-3 py-2.5">
        <p className="text-xs text-muted-foreground">Utilidad neta</p>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <p className={cn("font-brand text-2xl font-semibold tabular-nums", net < 0 && "text-destructive")}>{bob(net)}</p>
          <p className="text-xs text-muted-foreground">
            Margen {pct(p.result.netMarginPct)}
            {p.revenue.headsSold > 0 && <> · {bob(p.result.profitPerHeadBob)} por cabeza</>}
          </p>
        </div>
      </div>
      <StatementRow
        label="Ingresos por ventas"
        value={p.revenue.totalBob}
        hint={
          p.revenue.headsSold > 0
            ? `${p.revenue.headsSold} cabezas · ${p.revenue.kgSold.toLocaleString("es-BO", { maximumFractionDigits: 0 })} kg · ${bob(p.revenue.avgPricePerKgBob)}/kg`
            : "Sin ventas en el periodo"
        }
      />
      <StatementRow
        sign="−"
        label="Alimento consumido"
        value={p.cogs.foodCostBob}
        hint={p.cogs.foodKg > 0 ? `${p.cogs.foodKg.toLocaleString("es-BO", { maximumFractionDigits: 0 })} kg` : undefined}
      />
      <StatementRow sign="−" label="Medicamentos aplicados" value={p.cogs.medicineCostBob} />
      <StatementRow total label="Utilidad bruta" value={p.result.grossProfitBob} hint={`Margen bruto ${pct(p.result.grossMarginPct)}`} />
      <StatementRow sign="−" label="Gastos operativos" value={p.expenses.totalBob} />
      <StatementRow total label="Utilidad neta" value={net} tone={net >= 0 ? "positive" : "negative"} />
    </Panel>
  );
}

function CashPanel({ f }: { f: CashFlow }) {
  return (
    <Panel title="Caja del periodo" actions={<PanelLink href="/finanzas/caja">Ver caja</PanelLink>}>
      <StatementRow label="Saldo inicial" value={f.openingBalanceBob} />
      <StatementRow sign="+" label="Entradas" value={f.inflowBob} />
      <StatementRow sign="−" label="Salidas" value={f.outflowBob} />
      <StatementRow total label="Saldo final" value={f.closingBalanceBob} hint={`Neto del periodo ${bob(f.netBob)}`} />

      {f.accounts.length > 0 && (
        <div className="mt-3 border-t pt-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Saldo actual por cuenta</p>
          <ul className="space-y-1.5">
            {f.accounts.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="flex min-w-0 items-center gap-2">
                  {a.type === "BANK" ? <Landmark className="size-3.5 shrink-0 text-muted-foreground" /> : <Wallet className="size-3.5 shrink-0 text-muted-foreground" />}
                  <span className="truncate">{a.name}</span>
                </span>
                <span className={cn("shrink-0 tabular-nums", a.balanceBob < 0 && "text-destructive")}>{bob(a.balanceBob)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function FlowPanel({ f, from, to }: { f: CashFlow; from: Date; to: Date }) {
  const [asTable, setAsTable] = useState(false);
  const toggle = (
    <div className="flex shrink-0 rounded-md border p-0.5 text-xs">
      {(["Gráfico", "Tabla"] as const).map((label, i) => (
        <button
          key={label}
          type="button"
          onClick={() => setAsTable(i === 1)}
          aria-pressed={asTable === (i === 1)}
          className={cn("rounded-[5px] px-2 py-0.5", asTable === (i === 1) ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground")}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <Panel title="Flujo de caja" actions={f.byDay.length > 0 ? toggle : undefined}>
      {f.byDay.length === 0 ? (
        <p className="py-10 text-center text-xs text-muted-foreground">Sin movimientos de caja en el periodo.</p>
      ) : asTable ? (
        <Table containerClassName="max-h-80">
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Entradas</TableHead>
              <TableHead className="text-right">Salidas</TableHead>
              <TableHead className="text-right">Neto</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {f.byDay.map((d) => (
              <TableRow key={d.date}>
                <TableCell>{shortDate(parseDateKey(d.date))}</TableCell>
                <TableCell className="text-right tabular-nums">{d.inBob ? bob(d.inBob) : "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{d.outBob ? bob(d.outBob) : "—"}</TableCell>
                <TableCell className={cn("text-right font-medium tabular-nums", d.netBob < 0 && "text-destructive")}>{bob(d.netBob)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <CashFlowChart flow={f} from={from} to={to} />
      )}
    </Panel>
  );
}

function SourcesPanel({ f }: { f: CashFlow }) {
  const rows = Object.entries(f.bySource).sort((a, b) => b[1].inBob + b[1].outBob - (a[1].inBob + a[1].outBob));
  return (
    <Panel title="Origen de los movimientos">
      {rows.length === 0 ? (
        <p className="py-6 text-center text-xs text-muted-foreground">Sin movimientos en el periodo.</p>
      ) : (
        <ul className="divide-y">
          {rows.map(([source, v]) => (
            <li key={source} className="flex items-center justify-between gap-3 py-2 text-[13px] first:pt-0 last:pb-0">
              <span className="truncate">{CASH_SOURCE_LABELS[source] ?? source}</span>
              <span className="flex shrink-0 flex-col items-end tabular-nums">
                {v.inBob > 0 && <span className="text-success-soft-foreground">+{bob(v.inBob)}</span>}
                {v.outBob > 0 && <span className="text-muted-foreground">−{bob(v.outBob)}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ───────────── Página ───────────── */

export function FinanceDashboardPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [preset, setPreset] = useState<PresetId>("month");
  const [range, setRange] = useState(() => presetRange("month"));

  const fromIso = dateInputToIso(range.from);
  const toIso = dateInputToIso(range.to, true);
  const fromDate = useMemo(() => parseDateKey(range.from), [range.from]);
  const toDate = useMemo(() => parseDateKey(range.to), [range.to]);

  const overview = useQuery({
    queryKey: ["finance", "overview", farmId],
    queryFn: () => fetchOverview(farmId),
    enabled: Boolean(farmId),
  });

  const pnl = useQuery({
    queryKey: ["finance", "pnl", farmId, fromIso, toIso],
    queryFn: () => fetchPnl(farmId, fromIso, toIso),
    enabled: Boolean(farmId),
    keepPreviousData: true,
  });

  const flow = useQuery({
    queryKey: ["finance", "cash-flow", farmId, fromIso, toIso],
    queryFn: () => fetchCashFlow(farmId, fromIso, toIso),
    enabled: Boolean(farmId),
    keepPreviousData: true,
  });

  async function exportMovements() {
    try {
      await downloadCsv(farmId, "cash-movements", { from: fromIso, to: toIso });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo exportar");
    }
  }

  const o = overview.data;
  const p = pnl.data;
  const f = flow.data;
  const refreshing = (pnl.isFetching && !pnl.isLoading) || (flow.isFetching && !flow.isLoading);

  return (
    <Page>
      <PageHeader
        title="Finanzas"
        description="Resultado, caja y capital de trabajo de la granja."
        actions={
          <Button variant="outline" onClick={exportMovements} disabled={!farmId}>
            <Download className="size-3.5" />
            <span className="hidden sm:inline">Exportar caja</span>
          </Button>
        }
      />

      {/* Posición a hoy: no depende del periodo */}
      {overview.isLoading || !o ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[84px] rounded-lg" />)}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AccessLink plain href="/finanzas/caja" className="rounded-lg [&>div]:transition-colors [&>div]:hover:border-foreground/20">
            <StatTile label="Efectivo disponible" value={bob(o.cashBob)} hint="Caja y bancos, hoy" icon={Wallet} />
          </AccessLink>
          <AccessLink plain href="/finanzas/cobranzas" className="rounded-lg [&>div]:transition-colors [&>div]:hover:border-foreground/20">
            <StatTile label="Por cobrar" value={bob(o.receivableBob)} hint="Ventas a crédito" icon={ArrowDownRight} />
          </AccessLink>
          <AccessLink plain href="/finanzas/por-pagar" className="rounded-lg [&>div]:transition-colors [&>div]:hover:border-foreground/20">
            <StatTile label="Por pagar" value={bob(o.payableBob)} hint="Compras a crédito" icon={ArrowUpRight} />
          </AccessLink>
          <StatTile
            label="Capital de trabajo"
            value={bob(o.workingCapitalBob)}
            hint="Efectivo + por cobrar − por pagar"
            icon={PiggyBank}
            tone={o.workingCapitalBob >= 0 ? "success" : "danger"}
          />
        </div>
      )}

      <div className="border-t pt-4">
        <PeriodBar
          preset={preset}
          from={range.from}
          to={range.to}
          onPreset={(id) => {
            setPreset(id);
            setRange(presetRange(id));
          }}
          onRange={(from, to) => {
            setPreset("custom");
            setRange({ from, to });
          }}
        />
      </div>

      <div className={cn("flex flex-col gap-4 transition-opacity", refreshing && "opacity-60")}>
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-3">{p ? <PnlPanel p={p} /> : <Skeleton className="h-[380px] rounded-lg" />}</div>
          <div className="lg:col-span-2">{f ? <CashPanel f={f} /> : <Skeleton className="h-[380px] rounded-lg" />}</div>
        </div>

        {f ? <FlowPanel f={f} from={fromDate} to={toDate} /> : <Skeleton className="h-64 rounded-lg" />}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {p ? (
            <>
              <Panel title="Gastos por rubro" actions={<PanelLink href="/finanzas/gastos">Ver gastos</PanelLink>}>
                <Breakdown rows={Object.entries(p.expenses.byType)} empty="Sin gastos en el periodo." labels={EXPENSE_TYPE_LABELS} />
              </Panel>
              <Panel title="Compras por categoría" actions={<PanelLink href="/finanzas/compras">Ver compras</PanelLink>}>
                <Breakdown rows={Object.entries(p.purchases.byCategory)} empty="Sin compras en el periodo." labels={PURCHASE_CATEGORY_LABELS} />
              </Panel>
            </>
          ) : (
            <>
              <Skeleton className="h-48 rounded-lg" />
              <Skeleton className="h-48 rounded-lg" />
            </>
          )}
          {f ? <SourcesPanel f={f} /> : <Skeleton className="h-48 rounded-lg" />}
        </div>
      </div>
    </Page>
  );
}
