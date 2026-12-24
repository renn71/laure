"use client";

import { useAccess } from "@/features/access/hooks/use-access";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WarehouseSelect } from "@/features/warehouses/components/warehouse-select";
import { useWarehouses } from "@/features/warehouses/hooks/use-warehouses";
import { receivePurchase } from "../lib/api";
import { bob } from "../lib/format";
import { PAYMENT_METHOD_LABELS, type PaymentMethod, type Purchase } from "../types";

type Props = {
  farmId: string;
  order: Purchase;
  accounts: { id: string; name: string; balanceBob: number | null; isActive: boolean }[];
  medicineIds: Set<string>;
  onClose: () => void;
  onReceived: () => void;
};

export function ReceiveOrderDialog({ farmId, order, accounts, medicineIds, onClose, onReceived }: Props) {
  const { isOn } = useAccess();
  const { active: warehouses, defaultWarehouse } = useWarehouses(farmId);
  const [warehouseId, setWarehouseId] = useState(order.warehouseId ?? "");
  const [cashAccountId, setCashAccountId] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [invoiceNumber, setInvoiceNumber] = useState(order.invoiceNumber ?? "");
  const [invoiceAuthCode, setInvoiceAuthCode] = useState("");
  const [lines, setLines] = useState(() =>
    order.lines.map((l) => ({
      id: l.id,
      itemId: l.itemId,
      description: l.description,
      unit: l.unit,
      quantity: String(l.quantity),
      unitCostBob: String(l.unitCostBob),
      lotNumber: "",
      expiresAt: "",
    })),
  );
  const edit = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  const total =
    lines.reduce((a, l) => a + (Number(l.quantity) || 0) * (Number(l.unitCostBob) || 0), 0) -
    Number(order.discountBob) +
    Number(order.taxBob);
  const isCash = order.terms === "CASH";

  const receive = useMutation({
    mutationFn: () =>
      receivePurchase(farmId, order.id, {
        warehouseId: warehouseId || defaultWarehouse?.id || undefined,
        cashAccountId: isCash ? cashAccountId || undefined : undefined,
        paymentMethod: method,
        invoiceNumber: invoiceNumber.trim() || undefined,
        invoiceAuthCode: invoiceAuthCode.trim() || undefined,
        lines: lines.map((l) => ({
          id: l.id,
          quantity: Number(l.quantity),
          unitCostBob: Number(l.unitCostBob) || 0,
          ...(l.lotNumber.trim() && l.expiresAt ? { lotNumber: l.lotNumber.trim(), expiresAt: `${l.expiresAt}T12:00:00Z` } : {}),
        })),
      }),
    onSuccess: () => {
      toast.success("Pedido recibido: ya está en el almacén");
      onReceived();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Recibir pedido de {order.supplier.name}</DialogTitle>
          <DialogDescription>
            Corrige lo que haya llegado distinto. Al confirmar entra al almacén y {isCash ? "se descuenta de caja" : "se generan las cuotas"}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {lines.map((l, i) => (
            <div key={l.id} className="grid items-end gap-2 rounded-md border p-2 sm:grid-cols-4">
              <p className="text-sm font-medium sm:col-span-4">{l.description}</p>
              <div className="space-y-1">
                <Label className="text-xs">Llegó ({l.unit})</Label>
                <Input type="number" min="0" step="any" value={l.quantity} onChange={(e) => edit(i, { quantity: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Costo unitario</Label>
                <Input type="number" min="0" step="0.01" value={l.unitCostBob} onChange={(e) => edit(i, { unitCostBob: e.target.value })} />
              </div>
              {isOn("lots") && l.itemId && medicineIds.has(l.itemId) && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">Nº de lote</Label>
                    <Input value={l.lotNumber} onChange={(e) => edit(i, { lotNumber: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Vence</Label>
                    <Input type="date" value={l.expiresAt} onChange={(e) => edit(i, { expiresAt: e.target.value })} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {warehouses.length > 1 && (
            <div className="space-y-1.5">
              <Label>Ingresa al almacén</Label>
              <WarehouseSelect warehouses={warehouses} value={warehouseId || defaultWarehouse?.id || ""} onChange={setWarehouseId} />
            </div>
          )}
          {isCash && (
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
                <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                      <SelectItem key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label>Nº de factura</Label>
            <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
          </div>
          {invoiceNumber.trim() && (
            <div className="space-y-1.5">
              <Label>Código de autorización / CUF</Label>
              <Input value={invoiceAuthCode} onChange={(e) => setInvoiceAuthCode(e.target.value)} />
            </div>
          )}
        </div>

        <DialogFooter className="items-center">
          <span className="mr-auto text-sm font-semibold tabular-nums">Total {bob(total)}</span>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={receive.isPending || lines.some((l) => !(Number(l.quantity) > 0))} onClick={() => receive.mutate()}>
            Recibir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
