"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { toast } from "sonner";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { Page, PageHeader } from "@/components/ds/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RowActions } from "@/components/ds";
import { Can } from "@/components/can";
import { listBatches } from "@/features/batches/lib/api";
import { listCashAccounts } from "@/features/finance/lib/api";
import { PAYMENT_METHOD_LABELS } from "@/features/finance/types";
import { useAuth } from "@/hooks/use-auth";

import { createQuickSale, listCustomers, listQuickSales, voidQuickSale } from "../lib/api";
import type { PaymentMethod } from "../types";

type Mode = "LIVE_WEIGHT" | "PER_HEAD" | "FIXED_TOTAL";
const MODE_LABELS: Record<Mode, string> = { LIVE_WEIGHT: "Por kilo", PER_HEAD: "Por cabeza", FIXED_TOTAL: "Monto total" };
const PRICE_LABELS: Record<Mode, string> = { LIVE_WEIGHT: "Precio por kg (Bs)", PER_HEAD: "Precio por cabeza (Bs)", FIXED_TOTAL: "Total (Bs)" };

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const bob = (n: number) => `Bs ${n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const EMPTY = { batchId: "", heads: "", weight: "", mode: "LIVE_WEIGHT" as Mode, price: "", customer: "", date: today(), paid: true, method: "CASH" as PaymentMethod, account: "", due: "", notes: "" };

/** Venta en un paso para quien no usa pedidos, despachos y liquidaciones. */
export function QuickSalePage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();
  const [f, setF] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [voiding, setVoiding] = useState<{ id: string; reason: string } | null>(null);
  const set = (patch: Partial<typeof EMPTY>) => setF((prev) => ({ ...prev, ...patch }));

  const draft = useFormDraft("sales.quick", { open, fields: { f: [f, setF] } });

  const { data: batches = [] } = useQuery({ queryKey: ["batches", farmId, "ACTIVE"], queryFn: () => listBatches(farmId, { status: "ACTIVE" }), enabled: !!farmId });
  const { data: customers = [] } = useQuery({ queryKey: ["customers", farmId], queryFn: () => listCustomers(farmId), enabled: !!farmId });
  const { data: accounts = [] } = useQuery({ queryKey: ["cash-accounts", farmId], queryFn: () => listCashAccounts(farmId), enabled: !!farmId, retry: false });
  const { data: sales = [], refetch } = useQuery({ queryKey: ["quick-sales", farmId], queryFn: () => listQuickSales(farmId), enabled: !!farmId });

  const available = batches.filter((b) => b.currentQuantity > 0);
  const batch = available.find((b) => b.id === f.batchId);
  const heads = parseInt(f.heads, 10) || 0;
  const weight = parseFloat(f.weight) || 0;
  const price = parseFloat(f.price) || 0;
  const total = f.mode === "LIVE_WEIGHT" ? price * weight * heads : f.mode === "PER_HEAD" ? price * heads : price;
  const blocked = useMemo(() => {
    if (!batch) return null;
    const now = new Date();
    if (batch.withdrawalUntil && new Date(batch.withdrawalUntil) > now) return `En retiro sanitario hasta el ${new Date(batch.withdrawalUntil).toLocaleDateString("es-BO")}`;
    if (batch.quarantineUntil && new Date(batch.quarantineUntil) > now) return `En cuarentena hasta el ${new Date(batch.quarantineUntil).toLocaleDateString("es-BO")}`;
    return null;
  }, [batch]);
  const valid = !!batch && heads > 0 && heads <= batch.currentQuantity && price > 0 && (f.mode !== "LIVE_WEIGHT" || weight > 0);

  const refresh = async () => {
    await refetch();
    await qc.invalidateQueries({ queryKey: ["batches", farmId] });
    await qc.invalidateQueries({ queryKey: ["customers", farmId] });
    await qc.invalidateQueries({ queryKey: ["cash-accounts", farmId] });
  };

  const save = useMutation({
    mutationFn: () => {
      const known = customers.find((c) => c.name.toLowerCase() === f.customer.trim().toLowerCase());
      return createQuickSale(farmId, {
        batchId: f.batchId,
        headCount: heads,
        ...(weight > 0 ? { avgWeightKg: weight } : {}),
        pricingMode: f.mode,
        price,
        ...(known ? { customerId: known.id } : f.customer.trim() ? { customerName: f.customer.trim() } : {}),
        soldAt: `${f.date}T12:00:00Z`,
        paid: f.paid,
        ...(f.paid ? { paymentMethod: f.method, ...(f.account ? { cashAccountId: f.account } : {}) } : f.due ? { dueDate: `${f.due}T12:00:00Z` } : {}),
        ...(f.notes.trim() ? { notes: f.notes.trim() } : {}),
      });
    },
    onSuccess: async () => {
      draft.clear();
      toast.success(f.paid ? "Venta registrada y cobrada" : "Venta registrada; queda en cuentas por cobrar");
      setF({ ...EMPTY, date: f.date });
      setOpen(false);
      await refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cancel = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => voidQuickSale(farmId, id, reason),
    onSuccess: async () => {
      setVoiding(null);
      toast.success("Venta anulada: las cabezas volvieron al lote y el cobro salió de caja");
      await refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Page>
      <PageHeader
        title="Venta simple"
        description="Cuántos, de qué lote, a qué precio y si ya cobraste. Queda en caja, márgenes y cuentas por cobrar."
        actions={
          <Can permission="sales.quick.create">
            <Button onClick={() => setOpen(true)}><DraftLabel form="sales.quick">Nueva venta</DraftLabel></Button>
          </Can>
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nueva venta</DialogTitle>
            <DialogDescription>El costo del lote se calcula solo para mostrar el margen.</DialogDescription>
          </DialogHeader>
          <DraftNotice draft={draft} />
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Lote</Label>
                <Select value={f.batchId} onValueChange={(v) => set({ batchId: v, weight: String(available.find((b) => b.id === v)?.avgCurrentWeightKg ?? "") })}>
                  <SelectTrigger><SelectValue placeholder="Elegir lote…" /></SelectTrigger>
                  <SelectContent>
                    {available.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.code} · {b.currentQuantity} cab.{b.avgCurrentWeightKg ? ` · ${b.avgCurrentWeightKg.toFixed(0)} kg` : ""}{b.environment?.name ? ` · ${b.environment.name}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {blocked && <p className="text-xs text-amber-600">{blocked}: no se puede vender todavía.</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Fecha</Label>
                <Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Cabezas</Label>
                <Input type="number" min="1" max={batch?.currentQuantity} value={f.heads} onChange={(e) => set({ heads: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Cobro</Label>
                <Select value={f.mode} onValueChange={(v) => set({ mode: v as Mode })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(MODE_LABELS) as Mode[]).map((m) => <SelectItem key={m} value={m}>{MODE_LABELS[m]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Peso promedio (kg){f.mode === "LIVE_WEIGHT" ? "" : " · opcional"}</Label>
                <Input type="number" min="0" step="0.1" value={f.weight} onChange={(e) => set({ weight: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>{PRICE_LABELS[f.mode]}</Label>
                <Input type="number" min="0" step="0.01" value={f.price} onChange={(e) => set({ price: e.target.value })} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Cliente · opcional</Label>
                <Input list="quick-sale-customers" value={f.customer} placeholder="Venta directa" onChange={(e) => set({ customer: e.target.value })} />
                <datalist id="quick-sale-customers">
                  {customers.map((c) => <option key={c.id} value={c.name} />)}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label>¿Ya cobraste?</Label>
                <Select value={f.paid ? "yes" : "no"} onValueChange={(v) => set({ paid: v === "yes" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Sí, cobrado</SelectItem>
                    <SelectItem value="no">No, queda por cobrar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {f.paid ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label>Forma</Label>
                    <Select value={f.method} onValueChange={(v) => set({ method: v as PaymentMethod })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {accounts.filter((a) => a.isActive).length > 1 && (
                    <div className="space-y-1.5">
                      <Label>Entra a</Label>
                      <Select value={f.account || "__default__"} onValueChange={(v) => set({ account: v === "__default__" ? "" : v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__default__">Cuenta principal</SelectItem>
                          {accounts.filter((a) => a.isActive).map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Fecha de cobro · opcional</Label>
                  <Input type="date" value={f.due} onChange={(e) => set({ due: e.target.value })} />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Nota · opcional</Label>
              <Input value={f.notes} onChange={(e) => set({ notes: e.target.value })} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-sm">
                Total: <span className="text-lg font-semibold tabular-nums">{bob(total)}</span>
                {batch && heads > batch.currentQuantity && <span className="ml-2 text-xs text-destructive">El lote tiene {batch.currentQuantity} cabezas</span>}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button disabled={!valid || !!blocked || save.isPending} onClick={() => save.mutate()}>Registrar venta</Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Cliente</TableHead>
            <TableHead>Lote</TableHead>
            <TableHead className="text-right">Cabezas</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead className="text-right">Margen</TableHead>
            <TableHead>Cobro</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {sales.length === 0 ? (
            <TableRow><TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">Todavía no hay ventas simples.</TableCell></TableRow>
          ) : (
            sales.map((s) => {
              const totalBob = Number(s.settlement?.finalAmountBob ?? s.estimatedAmountBob);
              const paid = s.installments.reduce((a, i) => a + Number(i.paidAmountBob), 0);
              const margin = s.lines?.reduce((a, l) => a + Number(l.costSnapshot?.marginBob ?? 0), 0);
              return (
                <TableRow key={s.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{new Date(s.executedAt).toLocaleDateString("es-BO")}</TableCell>
                  <TableCell>{s.customer.name}</TableCell>
                  <TableCell className="tabular-nums">{s.lines?.map((l) => l.batch.code).join(", ")}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.farmHeadCount}</TableCell>
                  <TableCell className="text-right tabular-nums">{bob(totalBob)}</TableCell>
                  <TableCell className={`text-right tabular-nums ${margin != null && margin < 0 ? "text-destructive" : ""}`}>{margin != null ? bob(margin) : "—"}</TableCell>
                  <TableCell>
                    {paid >= totalBob - 0.01 ? <Badge variant="secondary">Cobrado</Badge> : <Badge variant="outline">Por cobrar {bob(totalBob - paid)}</Badge>}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      actions={[
                        { label: "Anular venta", icon: <Ban />, destructive: true, permission: "sales.quick.delete", disabled: cancel.isPending, onSelect: () => setVoiding({ id: s.id, reason: "" }) },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <Dialog open={!!voiding} onOpenChange={(o) => !o && setVoiding(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anular venta</DialogTitle>
            <DialogDescription>Las cabezas vuelven al lote y, si se cobró, el monto sale de caja como contrapartida.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Motivo</Label>
            <Input autoFocus value={voiding?.reason ?? ""} onChange={(e) => setVoiding((v) => (v ? { ...v, reason: e.target.value } : v))} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVoiding(null)}>Volver</Button>
            <Button
              variant="destructive"
              disabled={!voiding || voiding.reason.trim().length < 3 || cancel.isPending}
              onClick={() => voiding && cancel.mutate({ id: voiding.id, reason: voiding.reason.trim() })}
            >
              Anular venta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
