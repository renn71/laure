"use client";

import { matchesSearch } from "@/lib/search";
import { Can } from "@/components/can";
import { DateRangeFilter, FilterBar, FilterSelect, PageHeader, RowActions, SearchField, Toolbar, usePagedRows } from "@/components/ds";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { useAuth } from "@/hooks/use-auth";
import {
  createExpense, deleteExpense, downloadCsv, listCashAccounts, listExpenses, listSuppliers, payExpense,
} from "../lib/api";
import { bob, dateInputToIso, monthStartInput, shortDate, todayInput } from "../lib/format";
import {
  EXPENSE_TYPE_LABELS, PAYMENT_METHOD_LABELS, TERMS_LABELS,
  type ExpenseType, type PaymentMethod, type PaymentTerms,
} from "../types";

const TYPES = Object.keys(EXPENSE_TYPE_LABELS) as ExpenseType[];
const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

export function ExpensesPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const [from, setFrom] = useState(monthStartInput());
  const [to, setTo] = useState(todayInput());
  const [typeFilter, setTypeFilter] = useState<ExpenseType | "">("");
  const [paidFilter, setPaidFilter] = useState<"paid" | "pending" | "">("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const [type, setType] = useState<ExpenseType>("PAYROLL");
  const [concept, setConcept] = useState("");
  const [amountBob, setAmountBob] = useState("");
  const [incurredAt, setIncurredAt] = useState(todayInput());
  const [terms, setTerms] = useState<PaymentTerms>("CASH");
  const [dueDate, setDueDate] = useState(todayInput());
  const [supplierId, setSupplierId] = useState("");
  const [cashAccountId, setCashAccountId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [documentRef, setDocumentRef] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceAuthCode, setInvoiceAuthCode] = useState("");
  const [invoiceNit, setInvoiceNit] = useState("");
  const [invoiceName, setInvoiceName] = useState("");
  const [notes, setNotes] = useState("");

  const fromIso = dateInputToIso(from);
  const toIso = dateInputToIso(to, true);

  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ["finance", "expenses", farmId, fromIso, toIso, typeFilter],
    queryFn: () =>
      listExpenses(farmId, { from: fromIso, to: toIso, type: typeFilter || undefined }),
    enabled: Boolean(farmId),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["finance", "suppliers", farmId],
    queryFn: () => listSuppliers(farmId),
    enabled: Boolean(farmId),
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ["finance", "cash-accounts", farmId],
    queryFn: () => listCashAccounts(farmId),
    enabled: Boolean(farmId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["finance"] });

  const createMutation = useMutation({
    mutationFn: () =>
      createExpense(farmId, {
        type,
        concept: concept.trim(),
        amountBob: Number(amountBob),
        incurredAt: dateInputToIso(incurredAt),
        terms,
        dueDate: terms === "CREDIT" ? dateInputToIso(dueDate) : undefined,
        supplierId: supplierId || undefined,
        cashAccountId: terms === "CASH" ? cashAccountId || undefined : undefined,
        paymentMethod: terms === "CASH" ? paymentMethod : undefined,
        documentRef: documentRef.trim() || undefined,
        ...(invoiceNumber.trim()
          ? {
              invoiceNumber: invoiceNumber.trim(),
              invoiceAuthCode: invoiceAuthCode.trim() || undefined,
              invoiceNit: invoiceNit.trim() || undefined,
              invoiceName: invoiceName.trim() || undefined,
            }
          : {}),
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Gasto registrado");
      setOpen(false);
      setConcept("");
      setAmountBob("");
      setDocumentRef("");
      setInvoiceNumber("");
      setInvoiceAuthCode("");
      setInvoiceNit("");
      setInvoiceName("");
      setNotes("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const payMutation = useMutation({
    mutationFn: (id: string) => payExpense(farmId, id, { paymentMethod: "TRANSFER" }),
    onSuccess: () => {
      toast.success("Gasto pagado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteExpense(farmId, id),
    onSuccess: () => {
      toast.success("Gasto eliminado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = expenses.filter(
    (e) => matchesSearch(search, e.concept, e.supplier?.name) && (!paidFilter || e.isPaid === (paidFilter === "paid")),
  );
  const { pageRows, pager } = usePagedRows(filtered);
  const filterCount = [typeFilter, paidFilter].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setTypeFilter(""); setPaidFilter(""); };

  const total = filtered.reduce((a, e) => a + e.amountBob, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Gastos"
        description="Sueldos, servicios, transporte y demás egresos que no son insumos."
        actions={<><Button
            variant="outline"
            onClick={() => downloadCsv(farmId, "expenses", { from: fromIso, to: toIso }).catch((e: Error) => toast.error(e.message))}
          >
            <Download className="size-3.5" />
            CSV
          </Button>
          <Can permission="finance.manage"><Button onClick={() => setOpen(true)}>
            <Plus className="size-3.5" />
            Nuevo gasto
          </Button></Can></>}
      />

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por concepto o proveedor…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <DateRangeFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
          <FilterSelect label="Rubro" allLabel="Todos" value={typeFilter} onChange={setTypeFilter} options={TYPES.map((t) => ({ value: t, label: EXPENSE_TYPE_LABELS[t] }))} />
          <FilterSelect label="Estado" allLabel="Todos" value={paidFilter} onChange={setPaidFilter} options={[{ value: "paid", label: "Pagados" }, { value: "pending", label: "Pendientes" }]} />
        </FilterBar>
      </Toolbar>

      {isLoading ? (
        <LoadingTable />
      ) : filtered.length === 0 ? (
        <SimpleEmpty title="Sin gastos" description="No hay gastos con esos filtros en el periodo." />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Rubro</TableHead>
                <TableHead>Concepto</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Condición</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((e) => (
                <TableRow key={e.id}>
                  <TableCell>{shortDate(e.incurredAt)}</TableCell>
                  <TableCell>{EXPENSE_TYPE_LABELS[e.type]}</TableCell>
                  <TableCell className="font-medium">{e.concept}</TableCell>
                  <TableCell>{e.supplier?.name ?? "—"}</TableCell>
                  <TableCell>
                    {e.isPaid ? (
                      <Badge variant="success">Pagado</Badge>
                    ) : (
                      <Badge variant="secondary">
                        {TERMS_LABELS[e.terms]}
                        {e.dueDate ? ` · vence ${shortDate(e.dueDate)}` : ""}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{bob(e.amountBob)}</TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      actions={[
                        {
                          label: "Marcar como pagado", icon: <Check />, primary: true, permission: "finance.manage", hidden: e.isPaid,
                          onSelect: () => payMutation.mutate(e.id),
                          confirm: { title: "¿Marcar como pagado?", description: `${bob(e.amountBob)} saldrán de caja.` },
                        },
                        {
                          label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "finance.manage", hidden: e.isPaid,
                          onSelect: () => deleteMutation.mutate(e.id),
                          confirm: { title: "¿Eliminar este gasto?", description: "No se puede deshacer." },
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pager}
          <div className="flex justify-end text-sm">
            <span className="text-muted-foreground">Total del periodo:&nbsp;</span>
            <span className="font-semibold tabular-nums">{bob(total)}</span>
          </div>
        </>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nuevo gasto</DialogTitle>
            <DialogDescription>Al contado sale de caja al instante; a crédito queda por pagar.</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Rubro</Label>
              <Select value={type} onValueChange={(v) => setType(v as ExpenseType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => <SelectItem key={t} value={t}>{EXPENSE_TYPE_LABELS[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Monto (Bs) *</Label>
              <Input type="number" min={0} step="0.01" value={amountBob} onChange={(e) => setAmountBob(e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Concepto *</Label>
              <Input value={concept} onChange={(e) => setConcept(e.target.value)} placeholder="Ej. Sueldo cuidador — septiembre" />
            </div>
            <div className="space-y-1.5">
              <Label>Fecha</Label>
              <Input type="date" value={incurredAt} onChange={(e) => setIncurredAt(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Condición</Label>
              <Select value={terms} onValueChange={(v) => setTerms(v as PaymentTerms)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Contado</SelectItem>
                  <SelectItem value="CREDIT">Crédito</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {terms === "CREDIT" ? (
              <div className="space-y-1.5">
                <Label>Vence</Label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>Cuenta</Label>
                  <Select value={cashAccountId} onValueChange={setCashAccountId}>
                    <SelectTrigger><SelectValue placeholder="Predeterminada" /></SelectTrigger>
                    <SelectContent>
                      {accounts.filter((a) => a.isActive).map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Forma de pago</Label>
                  <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {METHODS.map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div className="space-y-1.5">
              <Label>Proveedor</Label>
              <Select value={supplierId || "none"} onValueChange={(v) => setSupplierId(v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Ninguno" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Ninguno</SelectItem>
                  {suppliers.filter((s) => s.isActive).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Documento</Label>
              <Input value={documentRef} onChange={(e) => setDocumentRef(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Nº de factura</Label>
              <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="Para el Libro de Compras" />
            </div>
            {invoiceNumber.trim() && (
              <>
                <div className="space-y-1.5">
                  <Label>Código de autorización / CUF</Label>
                  <Input value={invoiceAuthCode} onChange={(e) => setInvoiceAuthCode(e.target.value)} />
                </div>
                {!supplierId && (
                  <>
                    <div className="space-y-1.5">
                      <Label>NIT del emisor</Label>
                      <Input value={invoiceNit} onChange={(e) => setInvoiceNit(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Razón social del emisor</Label>
                      <Input value={invoiceName} onChange={(e) => setInvoiceName(e.target.value)} />
                    </div>
                  </>
                )}
              </>
            )}
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Notas</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!concept.trim() || !Number(amountBob) || createMutation.isPending}
            >
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
