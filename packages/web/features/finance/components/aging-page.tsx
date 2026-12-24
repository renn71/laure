"use client";

import { matchesSearch } from "@/lib/search";
import { PageTabs } from "@/components/page-tabs";
import { FilterBar, FilterSelect, PageHeader, RowActions, SearchField, StatGrid, StatTile, StatusBadge, type Tone, Toolbar, usePagedRows } from "@/components/ds";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { useAuth } from "@/hooks/use-auth";
import { downloadCsv, fetchCustomerStatement, fetchPayables, fetchReceivablesAging } from "../lib/api";
import { bob, shortDate } from "../lib/format";
import type { AgingTotals } from "../types";

function AgingSummary({ totals }: { totals: AgingTotals }) {
  const buckets: Array<{ label: string; value: number; tone?: Tone }> = [
    { label: "Por vencer", value: totals.aging.current },
    { label: "1–30 días", value: totals.aging.d1_30 },
    { label: "31–60 días", value: totals.aging.d31_60, tone: "warning" },
    { label: "61–90 días", value: totals.aging.d61_90, tone: "danger" },
    { label: "+90 días", value: totals.aging.d90plus, tone: "danger" },
  ];
  return (
    <StatGrid className="sm:grid-cols-3 lg:grid-cols-5">
      {buckets.map((b) => (
        <StatTile key={b.label} label={b.label} value={bob(b.value)} tone={b.value > 0 ? b.tone : undefined} />
      ))}
    </StatGrid>
  );
}

function overdueBadge(days: number) {
  if (days <= 0) return <StatusBadge tone="success">Al día</StatusBadge>;
  if (days <= 30) return <StatusBadge tone="warning">{days} d</StatusBadge>;
  return <StatusBadge tone="danger">{days} d</StatusBadge>;
}

export function PayablesPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [search, setSearch] = useState("");
  const [due, setDue] = useState<"overdue" | "current" | "">("");

  const { data, isLoading } = useQuery({
    queryKey: ["finance", "payables", farmId],
    queryFn: () => fetchPayables(farmId),
    enabled: Boolean(farmId),
  });
  const all = data?.rows ?? [];
  const rows = all.filter((r) => matchesSearch(search, r.supplierName, r.documentRef) && (!due || (due === "overdue" ? r.daysOverdue > 0 : r.daysOverdue <= 0)));
  const { pageRows, pager } = usePagedRows(rows);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Cuentas por pagar"
        description="Deuda con proveedores por antigüedad de saldos y cuotas pendientes de pago"
        actions={<><Button
          variant="outline"
          onClick={() => downloadCsv(farmId, "payables").catch((e: Error) => toast.error(e.message))}
        >
          <Download className="size-3.5" />
          CSV
        </Button></>}
      />

      {data ? <AgingSummary totals={data.totals} /> : null}

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por proveedor o documento…" />
        <FilterBar count={due ? 1 : 0} canClear={!!search.trim() || !!due} onClear={() => { setSearch(""); setDue(""); }}>
          <FilterSelect
            label="Vencimiento"
            allLabel="Todos"
            value={due}
            onChange={setDue}
            options={[
              { value: "overdue", label: "Vencido", count: all.filter((r) => r.daysOverdue > 0).length },
              { value: "current", label: "Al día" },
            ]}
          />
        </FilterBar>
      </Toolbar>

      {isLoading ? (
        <LoadingTable />
      ) : rows.length === 0 ? (
        <SimpleEmpty title={all.length > 0 ? "Sin resultados" : "Sin deudas"} description={all.length > 0 ? "Ninguna cuota coincide con los filtros." : "No hay cuotas pendientes con proveedores."} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Proveedor</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Cuota</TableHead>
              <TableHead>Vence</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead>Mora</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((r) => (
              <TableRow key={r.installmentId}>
                <TableCell className="font-medium">{r.supplierName}</TableCell>
                <TableCell>{r.documentRef ?? "—"}</TableCell>
                <TableCell className="tabular-nums">{r.installmentNumber}</TableCell>
                <TableCell>{shortDate(r.dueDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(r.amountBob)}</TableCell>
                <TableCell className="text-right tabular-nums font-medium">{bob(r.pendingBob)}</TableCell>
                <TableCell>{overdueBadge(r.daysOverdue)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {pager}
    </div>
  );
}

export function ReceivablesAgingPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [search, setSearch] = useState("");
  const [due, setDue] = useState<"overdue" | "current" | "">("");
  const [statementFor, setStatementFor] = useState<{ id: string; name: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["finance", "receivables-aging", farmId],
    queryFn: () => fetchReceivablesAging(farmId),
    enabled: Boolean(farmId),
  });
  const all = data?.rows ?? [];
  const rows = all.filter((r) => matchesSearch(search, r.customerName) && (!due || (due === "overdue" ? r.daysOverdue > 0 : r.daysOverdue <= 0)));
  const { pageRows, pager } = usePagedRows(rows);

  const statement = useQuery({
    queryKey: ["finance", "statement", farmId, statementFor?.id],
    queryFn: () => fetchCustomerStatement(farmId, statementFor!.id),
    enabled: Boolean(farmId && statementFor),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Cobranzas"
        description="Cuotas por cobrar a clientes, agrupadas por antigüedad de saldos"
        actions={
          <Button
            variant="outline"
            onClick={() => downloadCsv(farmId, "receivables").catch((e: Error) => toast.error(e.message))}
          >
            <Download className="size-3.5" />
            CSV
          </Button>
        }
      />

      {data ? <AgingSummary totals={data.totals} /> : null}

      <PageTabs
        tabs={[
          {
            value: "cuotas", label: "Por cuota", count: data?.rows.length,
            content: <>
      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por cliente…" />
        <FilterBar count={due ? 1 : 0} canClear={!!search.trim() || !!due} onClear={() => { setSearch(""); setDue(""); }}>
          <FilterSelect
            label="Vencimiento"
            allLabel="Todos"
            value={due}
            onChange={setDue}
            options={[
              { value: "overdue", label: "Vencido", count: all.filter((r) => r.daysOverdue > 0).length },
              { value: "current", label: "Al día" },
            ]}
          />
        </FilterBar>
      </Toolbar>
      {isLoading ? (
        <LoadingTable />
      ) : rows.length === 0 ? (
        <SimpleEmpty title={all.length > 0 ? "Sin resultados" : "Sin cobranzas pendientes"} description={all.length > 0 ? "Ninguna cuota coincide con los filtros." : "Todas las cuotas de venta están cobradas."} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead>Cuota</TableHead>
              <TableHead>Vence</TableHead>
              <TableHead className="text-right">Monto</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead>Mora</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((r) => (
              <TableRow key={r.installmentId}>
                <TableCell className="font-medium">{r.customerName}</TableCell>
                <TableCell className="tabular-nums">{r.installmentNumber}</TableCell>
                <TableCell>{shortDate(r.dueDate)}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(r.amountBob)}</TableCell>
                <TableCell className="text-right tabular-nums font-medium">{bob(r.pendingBob)}</TableCell>
                <TableCell>{overdueBadge(r.daysOverdue)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {pager}
            </>,
          },
          {
            value: "clientes", label: "Por cliente", count: data?.byCustomer.length, hidden: !data || data.byCustomer.length === 0,
            content: (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cliente</TableHead>
              <TableHead className="text-right">Pendiente</TableHead>
              <TableHead className="text-right">Vencido</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.byCustomer ?? []).map((c) => (
              <TableRow key={c.customerId}>
                <TableCell className="font-medium">{c.customerName}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(c.pendingBob)}</TableCell>
                <TableCell className="text-right tabular-nums text-destructive">{bob(c.overdueBob)}</TableCell>
                <TableCell className="text-right">
                  <RowActions
                    actions={[
                      { label: "Ver estado de cuenta", icon: <Eye />, primary: true, onSelect: () => setStatementFor({ id: c.customerId, name: c.customerName }) },
                    ]}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
            ),
          },
        ]}
      />

      <Dialog open={Boolean(statementFor)} onOpenChange={(v) => !v && setStatementFor(null)}>
        <DialogContent className="max-h-[85vh] sm:max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Estado de cuenta — {statementFor?.name}</DialogTitle>
            <DialogDescription>
              {statement.data
                ? `Ventas ${bob(statement.data.totals.totalSalesBob)} · Cobrado ${bob(statement.data.totals.totalPaidBob)} · Saldo ${bob(statement.data.totals.balanceBob)}`
                : "Cargando movimientos…"}
            </DialogDescription>
          </DialogHeader>

          {statement.data ? (
            <>
              {statement.data.totals.overLimit && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                  El saldo supera el límite de crédito de {bob(statement.data.customer.creditLimitBob)}.
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Concepto</TableHead>
                    <TableHead className="text-right">Debe</TableHead>
                    <TableHead className="text-right">Haber</TableHead>
                    <TableHead className="text-right">Saldo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statement.data.entries.map((e, i) => (
                    <TableRow key={`${e.date}-${i}`}>
                      <TableCell>{shortDate(e.date)}</TableCell>
                      <TableCell>{e.concept}</TableCell>
                      <TableCell className="text-right tabular-nums">{e.debitBob ? bob(e.debitBob) : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{e.creditBob ? bob(e.creditBob) : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium">{bob(e.balanceBob)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </>
          ) : (
            <LoadingTable />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
