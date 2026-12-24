"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { matchesSearch } from "@/lib/search";
import { useAccess } from "@/features/access/hooks/use-access";
import { Can } from "@/components/can";
import { DateRangeFilter, FilterBar, FilterSelect, PageHeader, RowActions, SearchField, Toolbar, usePagedRows } from "@/components/ds";
import { useWarehouses } from "@/features/warehouses/hooks/use-warehouses";
import { WarehouseSelect } from "@/features/warehouses/components/warehouse-select";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Download, PackageCheck, Pencil, Plus, Trash2, Wallet } from "lucide-react";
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
import { listInventory } from "@/features/inventory/lib/api";
import { EditPurchaseDialog } from "./edit-purchase-dialog";
import { ReceiveOrderDialog } from "./receive-order-dialog";
import {
  cancelPurchase, createPurchase, downloadCsv, listCashAccounts, listPurchases, listSuppliers, payPurchase,
} from "../lib/api";
import { bob, dateInputToIso, monthStartInput, shortDate, todayInput } from "../lib/format";
import {
  PAYMENT_METHOD_LABELS, PURCHASE_CATEGORY_LABELS, TERMS_LABELS,
  type PaymentMethod, type PaymentTerms, type Purchase, type PurchaseCategory,
} from "../types";

const CATEGORIES = Object.keys(PURCHASE_CATEGORY_LABELS) as PurchaseCategory[];
const METHODS = Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[];

type LineDraft = {
  itemId: string;
  description: string;
  quantity: string;
  unit: string;
  unitCostBob: string;
  bagWeightKg: string;
  lotNumber: string;
  expiresAt: string;
};

const EMPTY_LINE: LineDraft = { itemId: "", description: "", quantity: "1", unit: "u", unitCostBob: "0", bagWeightKg: "", lotNumber: "", expiresAt: "" };

type PurchaseState = "order" | "due" | "paid" | "cancelled";
const STATE_LABELS: Record<PurchaseState, string> = { order: "Por recibir", due: "Con saldo", paid: "Pagadas", cancelled: "Anuladas" };

function purchaseState(p: Purchase): PurchaseState {
  if (p.status === "CANCELLED") return "cancelled";
  if (p.status === "DRAFT") return "order";
  return p.totalBob - p.paidBob > 0.01 ? "due" : "paid";
}

export function PurchasesPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const [from, setFrom] = useState(monthStartInput());
  const [to, setTo] = useState(todayInput());
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<PurchaseCategory | "">("");
  const [stateFilter, setStateFilter] = useState<PurchaseState | "">("");
  const [open, setOpen] = useState(false);
  const [isOrder, setIsOrder] = useState(false);
  const { isOn } = useAccess();
  const [receiveTarget, setReceiveTarget] = useState<Purchase | null>(null);
  const [editTarget, setEditTarget] = useState<Purchase | null>(null);
  const [payTarget, setPayTarget] = useState<Purchase | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("TRANSFER");
  const [payReference, setPayReference] = useState("");

  const [supplierId, setSupplierId] = useState("");
  const [category, setCategory] = useState<PurchaseCategory>("FEED");
  const [purchasedAt, setPurchasedAt] = useState(todayInput());
  const [terms, setTerms] = useState<PaymentTerms>("CASH");
  const [creditDays, setCreditDays] = useState("30");
  const [installmentCount, setInstallmentCount] = useState("1");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceAuthCode, setInvoiceAuthCode] = useState("");
  const [invoiceNonTaxable, setInvoiceNonTaxable] = useState("");
  const [cashAccountId, setCashAccountId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [discountBob, setDiscountBob] = useState("0");
  const [taxBob, setTaxBob] = useState("0");
  const [notes, setNotes] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const { active: warehouses, defaultWarehouse } = useWarehouses(farmId);
  const [lines, setLines] = useState<LineDraft[]>([{ ...EMPTY_LINE }]);

  const draft = useFormDraft("finance.purchase", {
    open,
    fields: {
      isOrder: [isOrder, setIsOrder], supplierId: [supplierId, setSupplierId], category: [category, setCategory], purchasedAt: [purchasedAt, setPurchasedAt], terms: [terms, setTerms], creditDays: [creditDays, setCreditDays], installmentCount: [installmentCount, setInstallmentCount],
      invoiceNumber: [invoiceNumber, setInvoiceNumber], invoiceAuthCode: [invoiceAuthCode, setInvoiceAuthCode], invoiceNonTaxable: [invoiceNonTaxable, setInvoiceNonTaxable], cashAccountId: [cashAccountId, setCashAccountId], paymentMethod: [paymentMethod, setPaymentMethod],
      discountBob: [discountBob, setDiscountBob], taxBob: [taxBob, setTaxBob], notes: [notes, setNotes], warehouseId: [warehouseId, setWarehouseId], lines: [lines, setLines],
    },
  });

  const fromIso = dateInputToIso(from);
  const toIso = dateInputToIso(to, true);

  const { data: purchases = [], isLoading } = useQuery({
    queryKey: ["finance", "purchases", farmId, fromIso, toIso],
    queryFn: () => listPurchases(farmId, { from: fromIso, to: toIso }),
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

  const { data: items = [] } = useQuery({
    queryKey: ["inventory", "items", farmId],
    queryFn: () => listInventory(farmId),
    enabled: Boolean(farmId),
  });

  const subtotal = useMemo(
    () => lines.reduce((acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitCostBob) || 0), 0),
    [lines],
  );
  const total = subtotal - (Number(discountBob) || 0) + (Number(taxBob) || 0);

  function resetForm() {
    setIsOrder(false);
    setSupplierId("");
    setCategory("FEED");
    setPurchasedAt(todayInput());
    setTerms("CASH");
    setCreditDays("30");
    setInstallmentCount("1");
    setInvoiceNumber("");
    setInvoiceAuthCode("");
    setInvoiceNonTaxable("");
    setCashAccountId("");
    setDiscountBob("0");
    setTaxBob("0");
    setNotes("");
    setLines([{ ...EMPTY_LINE }]);
  }

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["finance"] });
    void qc.invalidateQueries({ queryKey: ["inventory"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createPurchase(farmId, {
        supplierId,
        category,
        isOrder,
        purchasedAt: dateInputToIso(purchasedAt),
        invoiceNumber: invoiceNumber.trim() || undefined,
        invoiceAuthCode: invoiceNumber.trim() ? invoiceAuthCode.trim() || undefined : undefined,
        invoiceNonTaxableBob: invoiceNumber.trim() ? Number(invoiceNonTaxable) || 0 : 0,
        terms,
        creditDays: terms === "CREDIT" ? Number(creditDays) || 0 : 0,
        installmentCount: terms === "CREDIT" ? Number(installmentCount) || 1 : 1,
        discountBob: Number(discountBob) || 0,
        taxBob: Number(taxBob) || 0,
        cashAccountId: terms === "CASH" ? cashAccountId || undefined : undefined,
        paymentMethod,
        warehouseId: warehouseId || defaultWarehouse?.id || undefined,
        notes: notes.trim() || undefined,
        lines: lines.map((l) => ({
          itemId: l.itemId || undefined,
          description: l.description.trim(),
          quantity: Number(l.quantity) || 0,
          unit: l.unit || "u",
          unitCostBob: Number(l.unitCostBob) || 0,
          bagWeightKg: l.bagWeightKg ? Number(l.bagWeightKg) : undefined,
          ...(l.itemId && l.lotNumber.trim() && l.expiresAt ? { lotNumber: l.lotNumber.trim(), expiresAt: `${l.expiresAt}T12:00:00Z` } : {}),
        })),
      }),
    onSuccess: () => {
      draft.clear();
      toast.success(isOrder ? "Pedido guardado. Recíbelo cuando llegue." : "Compra registrada");
      setOpen(false);
      resetForm();
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      payPurchase(farmId, payTarget!.id, {
        amountBob: Number(payAmount),
        paymentMethod: payMethod,
        paymentReference: payReference.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success("Pago registrado");
      setPayTarget(null);
      setPayAmount("");
      setPayReference("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelPurchase(farmId, id),
    onSuccess: () => {
      toast.success("Compra anulada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = purchases.filter(
    (p) =>
      matchesSearch(search, p.supplier.name, p.invoiceNumber, p.documentNumber) &&
      (!categoryFilter || p.category === categoryFilter) &&
      (!stateFilter || purchaseState(p) === stateFilter),
  );
  const { pageRows, pager } = usePagedRows(filtered);
  const filterCount = [categoryFilter, stateFilter].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setCategoryFilter(""); setStateFilter(""); };

  const canSave =
    Boolean(supplierId) &&
    lines.length > 0 &&
    lines.every((l) => l.description.trim() && Number(l.quantity) > 0) &&
    total > 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Compras"
        description="Al contado descuenta caja; a crédito genera cuotas por pagar. El stock se actualiza solo."
        actions={<><Button
            variant="outline"
            onClick={() => downloadCsv(farmId, "purchases", { from: fromIso, to: toIso }).catch((e: Error) => toast.error(e.message))}
          >
            <Download className="size-3.5" />
            CSV
          </Button>
          <Can permission="finance.purchases.create"><Button onClick={() => setOpen(true)}>
            <Plus className="size-3.5" />
            <DraftLabel form="finance.purchase">Nueva compra</DraftLabel>
          </Button></Can></>}
      />

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por proveedor o factura…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <DateRangeFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
          <FilterSelect
            label="Categoría"
            allLabel="Todas"
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={(Object.keys(PURCHASE_CATEGORY_LABELS) as PurchaseCategory[]).map((v) => ({ value: v, label: PURCHASE_CATEGORY_LABELS[v] }))}
          />
          <FilterSelect
            label="Estado"
            allLabel="Todos"
            value={stateFilter}
            onChange={setStateFilter}
            options={(Object.keys(STATE_LABELS) as PurchaseState[]).map((v) => ({ value: v, label: STATE_LABELS[v] }))}
          />
        </FilterBar>
      </Toolbar>

      {isLoading ? (
        <LoadingTable />
      ) : filtered.length === 0 ? (
        <SimpleEmpty title="Sin compras" description="No hay compras con esos filtros en el periodo." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Documento</TableHead>
              <TableHead>Condición</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((p) => {
              const saldo = p.totalBob - p.paidBob;
              return (
                <TableRow key={p.id} className={p.status === "CANCELLED" ? "opacity-50" : ""}>
                  <TableCell>{shortDate(p.purchasedAt)}</TableCell>
                  <TableCell className="font-medium">{p.supplier.name}</TableCell>
                  <TableCell>{PURCHASE_CATEGORY_LABELS[p.category]}</TableCell>
                  <TableCell>{p.status === "DRAFT" ? <Badge variant="secondary">Pedido</Badge> : (p.invoiceNumber ?? p.documentNumber ?? "—")}</TableCell>
                  <TableCell>
                    <Badge variant={p.terms === "CREDIT" ? "secondary" : "outline"}>{TERMS_LABELS[p.terms]}</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{bob(p.totalBob)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {p.status === "DRAFT" ? "—" : saldo > 0.01 ? <span className="text-destructive">{bob(saldo)}</span> : <Badge variant="success">Pagada</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      actions={[
                        p.status === "DRAFT"
                          ? { label: "Recibir", icon: <PackageCheck />, primary: true, permission: "finance.purchases.edit", onSelect: () => setReceiveTarget(p) }
                          : {
                              label: "Pagar", icon: <Wallet />, primary: true, permission: "finance.purchases.edit", hidden: p.status !== "RECEIVED" || saldo <= 0.01,
                              onSelect: () => { setPayTarget(p); setPayAmount(String(saldo.toFixed(2))); },
                            },
                        { label: "Editar documento", icon: <Pencil />, permission: "finance.purchases.edit", hidden: p.status === "CANCELLED", onSelect: () => setEditTarget(p) },
                        {
                          label: "Anular", icon: <Ban />, destructive: true, permission: "finance.purchases.delete", hidden: p.status === "CANCELLED",
                          onSelect: () => cancelMutation.mutate(p.id),
                          confirm: { title: "¿Anular esta compra?", description: `${p.supplier.name} · ${bob(p.totalBob)}.${p.status === "RECEIVED" ? " Se descuenta del stock lo que ingresó con ella." : ""}` },
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {!isLoading && pager}

      {receiveTarget && (
        <ReceiveOrderDialog
          farmId={farmId}
          order={receiveTarget}
          accounts={accounts}
          medicineIds={new Set(items.filter((i) => i.category === "MEDICINE").map((i) => i.id))}
          onClose={() => setReceiveTarget(null)}
          onReceived={invalidate}
        />
      )}

      {editTarget && <EditPurchaseDialog farmId={farmId} purchase={editTarget} onClose={() => setEditTarget(null)} onSaved={invalidate} />}

      {/* Alta de compra */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Nueva compra</DialogTitle>
            <DialogDescription>
              Las líneas ligadas a un insumo suman stock. Indique kg por bolsa para generar bolsas de alimento.
            </DialogDescription>
          </DialogHeader>
          <DraftNotice draft={draft} />

          {isOn("purchaseOrders") && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4" checked={isOrder} onChange={(e) => setIsOrder(e.target.checked)} />
              Es un pedido: todavía no llega (no mueve stock ni caja hasta recibirlo)
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Proveedor *</Label>
              <Select value={supplierId} onValueChange={setSupplierId}>
                <SelectTrigger><SelectValue placeholder="Seleccione…" /></SelectTrigger>
                <SelectContent>
                  {suppliers.filter((s) => s.isActive).map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Categoría</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as PurchaseCategory)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{PURCHASE_CATEGORY_LABELS[c]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Fecha</Label>
              <Input type="date" value={purchasedAt} onChange={(e) => setPurchasedAt(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Nº de factura</Label>
              <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="Vacío si no hay factura" />
            </div>
            {invoiceNumber.trim() && (
              <>
                <div className="space-y-1.5">
                  <Label>Código de autorización / CUF</Label>
                  <Input value={invoiceAuthCode} onChange={(e) => setInvoiceAuthCode(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>No sujeto a crédito fiscal (Bs)</Label>
                  <Input type="number" min={0} step="0.01" value={invoiceNonTaxable} onChange={(e) => setInvoiceNonTaxable(e.target.value)} placeholder="ICE, tasas, exentos" />
                </div>
              </>
            )}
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
              <>
                <div className="space-y-1.5">
                  <Label>Días de crédito</Label>
                  <Input type="number" min={0} value={creditDays} onChange={(e) => setCreditDays(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Nº de cuotas</Label>
                  <Input type="number" min={1} max={36} value={installmentCount} onChange={(e) => setInstallmentCount(e.target.value)} />
                </div>
                {warehouses.length > 1 ? (
                  <div className="space-y-1.5">
                    <Label>Ingresa al almacén</Label>
                    <WarehouseSelect warehouses={warehouses} value={warehouseId || defaultWarehouse?.id || ""} onChange={setWarehouseId} />
                  </div>
                ) : <div />}
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label>Cuenta de pago</Label>
                  <Select value={cashAccountId} onValueChange={setCashAccountId}>
                    <SelectTrigger><SelectValue placeholder="Predeterminada" /></SelectTrigger>
                    <SelectContent>
                      {accounts.filter((a) => a.isActive).map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.name}{a.balanceBob == null ? "" : ` · ${bob(a.balanceBob)}`}</SelectItem>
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
                {warehouses.length > 1 ? (
                  <div className="space-y-1.5">
                    <Label>Ingresa al almacén</Label>
                    <WarehouseSelect warehouses={warehouses} value={warehouseId || defaultWarehouse?.id || ""} onChange={setWarehouseId} />
                  </div>
                ) : <div />}
              </>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Detalle</Label>
              <Button variant="outline" size="sm" onClick={() => setLines([...lines, { ...EMPTY_LINE }])}>
                <Plus className="mr-1 h-3.5 w-3.5" />
                Línea
              </Button>
            </div>
            <div className="space-y-2">
              {lines.map((line, i) => (
                <div key={i} className="grid gap-2 rounded-md border p-2 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <Select
                      value={line.itemId || "none"}
                      onValueChange={(v) => {
                        const item = items.find((it) => it.id === v);
                        const next = [...lines];
                        next[i] = {
                          ...line,
                          itemId: v === "none" ? "" : v,
                          description: item ? item.name : line.description,
                          unit: item ? item.unit : line.unit,
                        };
                        setLines(next);
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Insumo" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin insumo (gasto directo)</SelectItem>
                        {items.map((it) => <SelectItem key={it.id} value={it.id}>{it.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    className="sm:col-span-3"
                    placeholder="Descripción"
                    value={line.description}
                    onChange={(e) => {
                      const next = [...lines];
                      next[i] = { ...line, description: e.target.value };
                      setLines(next);
                    }}
                  />
                  <Input
                    className="sm:col-span-1"
                    type="number"
                    min={0}
                    placeholder="Cant."
                    value={line.quantity}
                    onChange={(e) => {
                      const next = [...lines];
                      next[i] = { ...line, quantity: e.target.value };
                      setLines(next);
                    }}
                  />
                  <Input
                    className="sm:col-span-1"
                    placeholder="Unid."
                    value={line.unit}
                    onChange={(e) => {
                      const next = [...lines];
                      next[i] = { ...line, unit: e.target.value };
                      setLines(next);
                    }}
                  />
                  <Input
                    className="sm:col-span-2"
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="Costo unit."
                    value={line.unitCostBob}
                    onChange={(e) => {
                      const next = [...lines];
                      next[i] = { ...line, unitCostBob: e.target.value };
                      setLines(next);
                    }}
                  />
                  <Input
                    className="sm:col-span-1"
                    type="number"
                    min={0}
                    placeholder="kg/bolsa"
                    value={line.bagWeightKg}
                    onChange={(e) => {
                      const next = [...lines];
                      next[i] = { ...line, bagWeightKg: e.target.value };
                      setLines(next);
                    }}
                  />
                  <div className="flex items-center justify-end sm:col-span-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setLines(lines.filter((_, idx) => idx !== i))}
                      disabled={lines.length === 1}
                      aria-label="Quitar línea"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  {isOn("lots") && items.find((it) => it.id === line.itemId)?.category === "MEDICINE" && (
                    <div className="flex flex-wrap items-center gap-2 sm:col-span-12">
                      <Input
                        className="w-48"
                        placeholder="Nº de lote del envase"
                        value={line.lotNumber}
                        onChange={(e) => {
                          const next = [...lines];
                          next[i] = { ...line, lotNumber: e.target.value };
                          setLines(next);
                        }}
                      />
                      <span className="text-xs text-muted-foreground">Vence</span>
                      <Input
                        className="w-44"
                        type="date"
                        aria-label="Vencimiento"
                        value={line.expiresAt}
                        onChange={(e) => {
                          const next = [...lines];
                          next[i] = { ...line, expiresAt: e.target.value };
                          setLines(next);
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Descuento</Label>
              <Input type="number" min={0} step="0.01" value={discountBob} onChange={(e) => setDiscountBob(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Impuestos</Label>
              <Input type="number" min={0} step="0.01" value={taxBob} onChange={(e) => setTaxBob(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Total</Label>
              <div className="flex h-10 items-center rounded-md border bg-muted px-3 text-sm font-semibold tabular-nums">
                {bob(total)}
              </div>
            </div>
            <div className="space-y-1.5 sm:col-span-3">
              <Label>Notas</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => createMutation.mutate()} disabled={!canSave || createMutation.isPending}>
              {isOrder ? "Guardar pedido" : "Registrar compra"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pago a proveedor */}
      <Dialog open={Boolean(payTarget)} onOpenChange={(v) => !v && setPayTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pagar a {payTarget?.supplier.name}</DialogTitle>
            <DialogDescription>
              Saldo pendiente: {bob((payTarget?.totalBob ?? 0) - (payTarget?.paidBob ?? 0))}. El pago se imputa a las cuotas más antiguas.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label>Monto</Label>
              <Input type="number" min={0} step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Forma de pago</Label>
              <Select value={payMethod} onValueChange={(v) => setPayMethod(v as PaymentMethod)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {METHODS.map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Referencia</Label>
              <Input value={payReference} onChange={(e) => setPayReference(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayTarget(null)}>Cancelar</Button>
            <Button onClick={() => payMutation.mutate()} disabled={!Number(payAmount) || payMutation.isPending}>
              Registrar pago
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
