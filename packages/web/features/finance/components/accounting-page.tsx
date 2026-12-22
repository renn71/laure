"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Download, Lock, LockOpen, Plus } from "lucide-react";
import { toast } from "sonner";

import { Callout, DataSurface, FormField, FormGrid, PageHeader, Panel, StatGrid, StatTile, StatusBadge } from "@/components/ds";
import { Can } from "@/components/can";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LoadingTable, SimpleEmpty } from "@/components/ui/panel-states";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";

import {
  closePeriod,
  createSalesInvoice,
  downloadTaxBook,
  fetchBalanceSheet,
  fetchPurchaseBook,
  fetchSalesBook,
  fetchVatSummary,
  listPeriods,
  reopenPeriod,
  voidSalesInvoice,
  type AccountingPeriod,
} from "../lib/api";
import { bob, shortDate, toDateInput } from "../lib/format";

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const CATEGORY_LABELS: Record<string, string> = { FOOD: "Alimento", MEDICINE: "Medicamentos", TOOL: "Herramientas", OTHER: "Otros" };

function previousMonth() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

function errMsg(e: unknown) {
  return e instanceof Error ? e.message : "Ocurrió un error";
}

function MonthPicker({ year, month, onChange }: { year: number; month: number; onChange: (y: number, m: number) => void }) {
  const value = `${year}-${String(month).padStart(2, "0")}`;
  return (
    <Input
      type="month"
      className="w-44"
      value={value}
      max={toDateInput(new Date()).slice(0, 7)}
      onChange={(e) => {
        const [y, m] = e.target.value.split("-").map(Number);
        if (y && m) onChange(y, m);
      }}
      aria-label="Mes"
    />
  );
}

export function AccountingPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const init = previousMonth();
  const [year, setYear] = useState(init.year);
  const [month, setMonth] = useState(init.month);
  const label = `${MONTHS[month - 1]} ${year}`;

  const periods = useQuery({ queryKey: ["finance", farmId, "periods"], queryFn: () => listPeriods(farmId), enabled: !!farmId });
  const current = periods.data?.find((p) => p.year === year && p.month === month);
  const closed = current?.status === "CLOSED";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Contabilidad"
        description="Libros de Compras y Ventas (IVA), estado de situación y cierre de mes."
        actions={
          <div className="flex items-center gap-2">
            {closed && (
              <StatusBadge tone="neutral">
                <Lock className="mr-1 inline size-3" />
                Cerrado
              </StatusBadge>
            )}
            <MonthPicker year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
          </div>
        }
      />
      <Callout tone="info">
        Piara lleva el registro de tus facturas; no las emite. Los libros siguen las columnas del Registro de Compras y Ventas del SIN:
        revísalos con tu contador antes de declarar.
      </Callout>
      <Tabs defaultValue="vat">
        <TabsList className="flex-wrap">
          <TabsTrigger value="vat">IVA del mes</TabsTrigger>
          <TabsTrigger value="purchases">Libro de Compras</TabsTrigger>
          <TabsTrigger value="sales">Libro de Ventas</TabsTrigger>
          <TabsTrigger value="balance">Estado de situación</TabsTrigger>
          <TabsTrigger value="close">Cierre de mes</TabsTrigger>
        </TabsList>
        <TabsContent value="vat" className="mt-4">
          <VatTab farmId={farmId} year={year} month={month} label={label} />
        </TabsContent>
        <TabsContent value="purchases" className="mt-4">
          <PurchaseBookTab farmId={farmId} year={year} month={month} />
        </TabsContent>
        <TabsContent value="sales" className="mt-4">
          <SalesBookTab farmId={farmId} year={year} month={month} closed={closed} />
        </TabsContent>
        <TabsContent value="balance" className="mt-4">
          <BalanceTab farmId={farmId} />
        </TabsContent>
        <TabsContent value="close" className="mt-4">
          <CloseTab farmId={farmId} year={year} month={month} label={label} periods={periods.data ?? []} current={current} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── IVA ───────────────────────────────────────────────────────────────────────

function VatTab({ farmId, year, month, label }: { farmId: string; year: number; month: number; label: string }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["finance", farmId, "vat", year, month],
    queryFn: () => fetchVatSummary(farmId, year, month),
    enabled: !!farmId,
  });
  if (isLoading) return <LoadingTable />;
  if (isError || !data) return <Callout tone="danger">{errMsg(error)}</Callout>;
  return (
    <div className="space-y-4">
      <StatGrid>
        <StatTile label="Débito fiscal (ventas)" value={bob(data.debitBob)} hint={`${data.salesInvoices} facturas emitidas`} />
        <StatTile label="Crédito fiscal (compras)" value={bob(data.creditBob)} hint={`${data.purchaseInvoices} facturas recibidas`} />
        {data.balanceBob >= 0 ? (
          <StatTile label="IVA a pagar" value={bob(data.payableBob)} tone={data.payableBob > 0 ? "warning" : undefined} hint={label} />
        ) : (
          <StatTile label="Saldo a favor" value={bob(data.creditCarryBob)} tone="success" hint="Se arrastra al mes siguiente" />
        )}
        <StatTile label="Base imponible ventas" value={bob(data.salesBaseBob)} hint={`Compras: ${bob(data.purchasesBaseBob)}`} />
      </StatGrid>
      {data.incompletePurchaseInvoices > 0 && (
        <Callout tone="warning">
          {data.incompletePurchaseInvoices} factura(s) de compra no tienen NIT o código de autorización. Complétalas en Compras o Gastos
          para que el crédito fiscal sea válido.
        </Callout>
      )}
      <p className="text-xs text-muted-foreground">
        Resultado del mes sin el saldo a favor de meses anteriores ni el IT (3 % sobre ingresos brutos), que se liquida aparte en el
        Formulario 400.
      </p>
    </div>
  );
}

// ── Libro de Compras ──────────────────────────────────────────────────────────

function PurchaseBookTab({ farmId, year, month }: { farmId: string; year: number; month: number }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["finance", farmId, "purchase-book", year, month],
    queryFn: () => fetchPurchaseBook(farmId, year, month),
    enabled: !!farmId,
  });
  const [busy, setBusy] = useState(false);
  if (isLoading) return <LoadingTable />;
  if (isError || !data) return <Callout tone="danger">{errMsg(error)}</Callout>;
  return (
    <Panel
      title={`${data.totals.count} facturas recibidas`}
      description="Compras y gastos del mes que tienen número de factura."
      actions={
        <Button
          size="sm"
          variant="outline"
          disabled={busy || data.rows.length === 0}
          onClick={async () => {
            setBusy(true);
            try {
              await downloadTaxBook(farmId, "compras", year, month);
            } catch (e) {
              toast.error(errMsg(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download className="size-4" /> CSV
        </Button>
      }
    >
      {data.rows.length === 0 ? (
        <SimpleEmpty title="Sin facturas de compra" description="Carga el número de factura al registrar una compra o un gasto." />
      ) : (
        <DataSurface className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>NIT</TableHead>
                <TableHead>Razón social</TableHead>
                <TableHead>Factura</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">No sujeto</TableHead>
                <TableHead className="text-right">Desc.</TableHead>
                <TableHead className="text-right">Base CF</TableHead>
                <TableHead className="text-right">Crédito fiscal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r) => (
                <TableRow key={`${r.source}-${r.sourceId}`}>
                  <TableCell>{r.n}</TableCell>
                  <TableCell>{shortDate(r.date)}</TableCell>
                  <TableCell>{r.nit || <span className="text-destructive">falta</span>}</TableCell>
                  <TableCell className="max-w-48 truncate">
                    {r.name}
                    <span className="ml-1 text-xs text-muted-foreground">({r.source === "PURCHASE" ? "compra" : "gasto"})</span>
                  </TableCell>
                  <TableCell>
                    {r.invoiceNumber}
                    {r.missing.length > 0 && <p className="text-xs text-destructive">Falta {r.missing.join(" y ")}</p>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{bob(r.totalBob)}</TableCell>
                  <TableCell className="text-right tabular-nums">{bob(r.nonTaxableBob)}</TableCell>
                  <TableCell className="text-right tabular-nums">{bob(r.discountBob)}</TableCell>
                  <TableCell className="text-right tabular-nums">{bob(r.baseBob)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{bob(r.creditBob)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={5}>Totales</TableCell>
                <TableCell className="text-right tabular-nums">{bob(data.totals.totalBob)}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(data.totals.nonTaxableBob)}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(data.totals.discountBob)}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(data.totals.baseBob)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{bob(data.totals.creditBob)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </DataSurface>
      )}
    </Panel>
  );
}

// ── Libro de Ventas ───────────────────────────────────────────────────────────

function SalesBookTab({ farmId, year, month, closed }: { farmId: string; year: number; month: number; closed: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["finance", farmId, "sales-book", year, month],
    queryFn: () => fetchSalesBook(farmId, year, month),
    enabled: !!farmId,
  });
  const [creating, setCreating] = useState(false);
  const [voiding, setVoiding] = useState<{ id: string; number: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["finance", farmId] });

  if (isLoading) return <LoadingTable />;
  if (isError || !data) return <Callout tone="danger">{errMsg(error)}</Callout>;
  return (
    <Panel
      title={`${data.totals.count} facturas emitidas${data.totals.voided ? ` · ${data.totals.voided} anuladas` : ""}`}
      description="Registra aquí las facturas que emites en el SIAT o en talonario."
      actions={
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || data.rows.length === 0}
            onClick={async () => {
              setBusy(true);
              try {
                await downloadTaxBook(farmId, "ventas", year, month);
              } catch (e) {
                toast.error(errMsg(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download className="size-4" /> CSV
          </Button>
          <Can permission="accounting.manage">
            <Button size="sm" disabled={closed} onClick={() => setCreating(true)}>
              <Plus className="size-4" /> Registrar factura
            </Button>
          </Can>
        </div>
      }
    >
      {data.rows.length === 0 ? (
        <SimpleEmpty title="Sin facturas de venta" description="Las ventas de cerdos con factura aparecen aquí al registrarlas." />
      ) : (
        <DataSurface className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nº</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Factura</TableHead>
                <TableHead>NIT/CI</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Base DF</TableHead>
                <TableHead className="text-right">Débito fiscal</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.n}</TableCell>
                  <TableCell>{shortDate(r.date)}</TableCell>
                  <TableCell>{r.invoiceNumber}</TableCell>
                  <TableCell>
                    {r.nit}
                    {r.complement ? `-${r.complement}` : ""}
                  </TableCell>
                  <TableCell className="max-w-48 truncate">{r.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{bob(r.totalBob)}</TableCell>
                  <TableCell className="text-right tabular-nums">{bob(r.baseBob)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{bob(r.debitBob)}</TableCell>
                  <TableCell>
                    {r.status === "V" ? <StatusBadge tone="success">Válida</StatusBadge> : <StatusBadge tone="danger">Anulada</StatusBadge>}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.status === "V" && !closed && (
                      <Can permission="accounting.manage">
                        <Button size="sm" variant="ghost" onClick={() => setVoiding({ id: r.id, number: r.invoiceNumber })}>
                          <Ban className="size-4" /> Anular
                        </Button>
                      </Can>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={5}>Totales</TableCell>
                <TableCell className="text-right tabular-nums">{bob(data.totals.totalBob)}</TableCell>
                <TableCell className="text-right tabular-nums">{bob(data.totals.baseBob)}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{bob(data.totals.debitBob)}</TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          </Table>
        </DataSurface>
      )}
      {creating && <InvoiceDialog farmId={farmId} year={year} month={month} onClose={() => setCreating(false)} onDone={refresh} />}
      {voiding && <VoidInvoiceDialog farmId={farmId} invoice={voiding} onClose={() => setVoiding(null)} onDone={refresh} />}
    </Panel>
  );
}

function InvoiceDialog({
  farmId,
  year,
  month,
  onClose,
  onDone,
}: {
  farmId: string;
  year: number;
  month: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const today = toDateInput(new Date());
  const lastDay = toDateInput(new Date(year, month, 0));
  const [issuedAt, setIssuedAt] = useState(today.slice(0, 7) === `${year}-${String(month).padStart(2, "0")}` ? today : lastDay);
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [authCode, setAuthCode] = useState("");
  const [buyerNit, setBuyerNit] = useState("");
  const [buyerComplement, setBuyerComplement] = useState("");
  const [buyerName, setBuyerName] = useState("");
  const [total, setTotal] = useState("");
  const [discount, setDiscount] = useState("");
  const [nonTaxable, setNonTaxable] = useState("");
  const totalNum = Number(total);
  const base = Math.max(totalNum - (Number(discount) || 0) - (Number(nonTaxable) || 0), 0);
  const valid = invoiceNumber.trim() && buyerNit.trim() && buyerName.trim() && totalNum > 0 && issuedAt;

  const m = useMutation({
    mutationFn: () =>
      createSalesInvoice(farmId, {
        invoiceNumber: invoiceNumber.trim(),
        authCode: authCode.trim() || undefined,
        issuedAt: new Date(`${issuedAt}T12:00:00`).toISOString(),
        buyerNit: buyerNit.trim(),
        buyerComplement: buyerComplement.trim() || undefined,
        buyerName: buyerName.trim(),
        totalBob: totalNum,
        discountBob: Number(discount) || 0,
        nonTaxableBob: Number(nonTaxable) || 0,
      }),
    onSuccess: () => {
      toast.success("Factura registrada");
      onDone();
      onClose();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar factura de venta</DialogTitle>
          <DialogDescription>Copia los datos de la factura que emitiste. El débito fiscal es el 13 % del importe base.</DialogDescription>
        </DialogHeader>
        <FormGrid>
          <FormField label="Fecha" required>
            <Input type="date" value={issuedAt} max={today} onChange={(e) => setIssuedAt(e.target.value)} />
          </FormField>
          <FormField label="Nº de factura" required>
            <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
          </FormField>
          <FormField label="Código de autorización / CUF" className="sm:col-span-2">
            <Input value={authCode} onChange={(e) => setAuthCode(e.target.value)} />
          </FormField>
          <FormField label="NIT / CI del cliente" required>
            <Input value={buyerNit} onChange={(e) => setBuyerNit(e.target.value)} />
          </FormField>
          <FormField label="Complemento" hint="Solo CI duplicados">
            <Input value={buyerComplement} maxLength={5} onChange={(e) => setBuyerComplement(e.target.value)} />
          </FormField>
          <FormField label="Nombre o razón social" required className="sm:col-span-2">
            <Input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
          </FormField>
          <FormField label="Importe total (Bs)" required>
            <Input type="number" min={0} step="0.01" value={total} onChange={(e) => setTotal(e.target.value)} />
          </FormField>
          <FormField label="Descuentos (Bs)">
            <Input type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          </FormField>
          <FormField label="No sujeto a IVA (Bs)" hint="ICE, tasas, exentos">
            <Input type="number" min={0} step="0.01" value={nonTaxable} onChange={(e) => setNonTaxable(e.target.value)} />
          </FormField>
          <FormField label="Débito fiscal">
            <p className="pt-2 text-sm font-medium tabular-nums">{bob(Math.round(base * 0.13 * 100) / 100)}</p>
          </FormField>
        </FormGrid>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!valid || m.isPending} onClick={() => m.mutate()}>
            {m.isPending ? "Guardando…" : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VoidInvoiceDialog({
  farmId,
  invoice,
  onClose,
  onDone,
}: {
  farmId: string;
  invoice: { id: string; number: string };
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const m = useMutation({
    mutationFn: () => voidSalesInvoice(farmId, invoice.id, reason.trim()),
    onSuccess: () => {
      toast.success("Factura anulada");
      onDone();
      onClose();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Anular factura {invoice.number}</DialogTitle>
          <DialogDescription>Anúlala también en el SIAT. En el libro queda con estado A e importes en cero.</DialogDescription>
        </DialogHeader>
        <FormField label="Motivo" required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="destructive" disabled={reason.trim().length < 3 || m.isPending} onClick={() => m.mutate()}>
            {m.isPending ? "Anulando…" : "Anular"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Estado de situación ───────────────────────────────────────────────────────

function Line({ label, value, sub }: { label: string; value: number; sub?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1.5 text-sm ${sub ? "pl-4 text-muted-foreground" : ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{bob(value)}</span>
    </div>
  );
}

function BalanceTab({ farmId }: { farmId: string }) {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["finance", farmId, "balance-sheet"],
    queryFn: () => fetchBalanceSheet(farmId),
    enabled: !!farmId,
  });
  if (isLoading) return <LoadingTable />;
  if (isError || !data) return <Callout tone="danger">{errMsg(error)}</Callout>;
  const a = data.assets;
  return (
    <div className="space-y-4">
      <StatGrid className="sm:grid-cols-3">
        <StatTile label="Activos" value={bob(a.totalBob)} />
        <StatTile label="Pasivos" value={bob(data.liabilities.totalBob)} />
        <StatTile label="Patrimonio" value={bob(data.equityBob)} tone={data.equityBob >= 0 ? "success" : "danger"} />
      </StatGrid>
      <div className="grid gap-4 md:grid-cols-2">
        <Panel title="Activos" description={`Al ${shortDate(data.asOf)}`}>
          <div className="divide-y">
            <Line label="Caja y bancos" value={a.cashBob} />
            {a.accounts.map((acc) => (
              <Line key={acc.id} label={acc.name} value={acc.balanceBob} sub />
            ))}
            <Line label="Cuentas por cobrar" value={a.receivableBob} />
            <Line label="Inventario de insumos (costo promedio)" value={a.inventoryBob} />
            {Object.entries(a.inventoryByCategory).map(([k, v]) => (
              <Line key={k} label={CATEGORY_LABELS[k] ?? k} value={v} sub />
            ))}
            <Line label={`Cerdos en producción (${a.activeBatches} lotes, costo acumulado)`} value={a.biologicalBob} />
            <div className="flex justify-between py-2 text-sm font-semibold">
              <span>Total activos</span>
              <span className="tabular-nums">{bob(a.totalBob)}</span>
            </div>
          </div>
        </Panel>
        <Panel title="Pasivos y patrimonio">
          <div className="divide-y">
            <Line label="Cuentas por pagar (compras a crédito)" value={data.liabilities.payableBob} />
            <Line label="Gastos pendientes de pago" value={data.liabilities.unpaidExpensesBob} />
            <div className="flex justify-between py-2 text-sm font-semibold">
              <span>Total pasivos</span>
              <span className="tabular-nums">{bob(data.liabilities.totalBob)}</span>
            </div>
            <div className="flex justify-between py-2 text-sm font-semibold">
              <span>Patrimonio (activos − pasivos)</span>
              <span className="tabular-nums">{bob(data.equityBob)}</span>
            </div>
          </div>
        </Panel>
      </div>
      <p className="text-xs text-muted-foreground">
        Estado simplificado: no incluye activos fijos (galpones, equipos), reproductores ni préstamos, porque el sistema no los registra.
        {a.itemsWithoutCost > 0 && ` ${a.itemsWithoutCost} insumo(s) con stock no tienen costo de compra y no suman al inventario.`}
      </p>
    </div>
  );
}

// ── Cierre de mes ─────────────────────────────────────────────────────────────

function CloseTab({
  farmId,
  year,
  month,
  label,
  periods,
  current,
}: {
  farmId: string;
  year: number;
  month: number;
  label: string;
  periods: AccountingPeriod[];
  current?: AccountingPeriod;
}) {
  const qc = useQueryClient();
  const [notes, setNotes] = useState("");
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState("");
  const closed = current?.status === "CLOSED";
  const now = new Date();
  const finished = year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
  const history = useMemo(() => periods.filter((p) => p.closedAt || p.reopenedAt), [periods]);

  const close = useMutation({
    mutationFn: () => closePeriod(farmId, { year, month, notes: notes.trim() || undefined }),
    onSuccess: () => {
      toast.success(`${label} cerrado`);
      setNotes("");
      qc.invalidateQueries({ queryKey: ["finance", farmId] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  const reopen = useMutation({
    mutationFn: () => reopenPeriod(farmId, { year, month, reason: reason.trim() }),
    onSuccess: () => {
      toast.success(`${label} reabierto`);
      setReopening(false);
      setReason("");
      qc.invalidateQueries({ queryKey: ["finance", farmId] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const s = current?.summary;
  return (
    <div className="space-y-4">
      <Panel
        title={label}
        description={
          closed
            ? `Cerrado el ${shortDate(current!.closedAt)}. No se pueden registrar ni cambiar compras, gastos, caja, ventas ni facturas de este mes.`
            : "Al cerrar se guarda una foto del resultado, el IVA y los saldos, y se bloquean los documentos con fecha en este mes."
        }
      >
        {closed && s ? (
          <div className="space-y-3">
            <StatGrid>
              <StatTile label="Ingresos" value={bob(s.revenueBob)} hint={`${s.headsSold} cabezas`} />
              <StatTile label="Costo + gastos" value={bob(s.cogsBob + s.expensesBob)} />
              <StatTile label="Resultado" value={bob(s.netProfitBob)} tone={s.netProfitBob >= 0 ? "success" : "danger"} />
              <StatTile label="IVA" value={bob(Math.abs(s.vat.balanceBob))} hint={s.vat.balanceBob >= 0 ? "a pagar" : "saldo a favor"} />
            </StatGrid>
            {s.notes && <p className="text-sm text-muted-foreground">Nota: {s.notes}</p>}
            <Can permission="accounting.manage">
              {reopening ? (
                <div className="space-y-2">
                  <FormField label="Motivo de la reapertura" required>
                    <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                  </FormField>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setReopening(false)}>
                      Cancelar
                    </Button>
                    <Button disabled={reason.trim().length < 3 || reopen.isPending} onClick={() => reopen.mutate()}>
                      <LockOpen className="size-4" /> Reabrir
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="outline" onClick={() => setReopening(true)}>
                  <LockOpen className="size-4" /> Reabrir mes
                </Button>
              )}
            </Can>
          </div>
        ) : !finished ? (
          <Callout tone="info">El mes todavía no terminó; podrás cerrarlo a partir del día 1 del mes siguiente.</Callout>
        ) : (
          <Can permission="accounting.manage" fallback={<p className="text-sm text-muted-foreground">Abierto.</p>}>
            <div className="space-y-3">
              <FormField label="Nota (opcional)">
                <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: revisado con el contador" />
              </FormField>
              <Button disabled={close.isPending} onClick={() => close.mutate()}>
                <Lock className="size-4" /> {close.isPending ? "Cerrando…" : `Cerrar ${label}`}
              </Button>
            </div>
          </Can>
        )}
      </Panel>
      {history.length > 0 && (
        <Panel title="Historial">
          <DataSurface>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mes</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Resultado</TableHead>
                  <TableHead>Detalle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="capitalize">{p.label}</TableCell>
                    <TableCell>
                      {p.status === "CLOSED" ? <StatusBadge tone="neutral">Cerrado</StatusBadge> : <StatusBadge tone="warning">Reabierto</StatusBadge>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{p.summary ? bob(p.summary.netProfitBob) : "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.status === "CLOSED" ? `Cerrado ${shortDate(p.closedAt)}` : `Reabierto ${shortDate(p.reopenedAt)}: ${p.reopenReason ?? ""}`}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataSurface>
        </Panel>
      )}
    </div>
  );
}
