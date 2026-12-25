"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccess } from "@/features/access/hooks/use-access";
import { fmtQty } from "@/lib/format";
import { useInventoryContext } from "../hooks/use-warehouses";
import { listPendingOrders, receiveOrder } from "../lib/api";
import type { PendingOrder } from "../types";
import { WarehouseSelect } from "./warehouse-select";

const orderItems = (o: PendingOrder) => o.lines.map((l) => `${l.item?.name ?? l.description}: ${fmtQty(l.quantity)} ${l.item?.unit ?? l.unit}`).join(" · ");

/** Compras pedidas que todavía no llegaron. El almacén las recibe sin ver precios; el pago queda para Finanzas. */
export function PendingOrders({ farmId }: { farmId: string }) {
  const { canAny } = useAccess();
  const canSee = canAny(["warehouse.orders.view"]);
  const [target, setTarget] = useState<PendingOrder | null>(null);
  const { data: orders = [] } = useQuery({ enabled: canSee, queryKey: ["pending-orders", farmId], queryFn: () => listPendingOrders(farmId) });
  if (orders.length === 0) return null;

  return (
    <section className="rounded-lg border">
      <h2 className="border-b px-3.5 py-2.5 text-sm font-semibold">Compras por recibir</h2>
      <ul className="divide-y">
        {orders.map((o) => (
          <li key={o.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{o.supplier.name}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{orderItems(o)}</p>
            </div>
            {canAny(["warehouse.orders.edit"]) && <Button type="button" size="sm" variant="outline" onClick={() => setTarget(o)}>Recibir</Button>}
          </li>
        ))}
      </ul>
      {target && <ReceiveDialog farmId={farmId} order={target} onClose={() => setTarget(null)} />}
    </section>
  );
}

function ReceiveDialog({ farmId, order, onClose }: { farmId: string; order: PendingOrder; onClose: () => void }) {
  const qc = useQueryClient();
  const { isOn } = useAccess();
  const { context } = useInventoryContext(farmId);
  const warehouses = context?.warehouses ?? [];
  const [picked, setPicked] = useState("");
  const usual = order.warehouse?.id && warehouses.some((w) => w.id === order.warehouse!.id) ? order.warehouse.id : context?.preferredWarehouseId ?? "";
  const warehouseId = picked || usual;
  const [lines, setLines] = useState(() => order.lines.map((l) => ({ ...l, arrived: String(l.quantity), lotNumber: "", expires: "" })));
  const edit = (id: string, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const usesLot = (l: (typeof lines)[number]) => isOn("lots") && !!l.item && l.item.category !== "TOOL";
  const bad = lines.some((l) => !(Number(l.arrived) > 0) || !l.lotNumber.trim() !== !l.expires);

  const save = useMutation({
    mutationFn: () =>
      receiveOrder(farmId, order.id, {
        warehouseId: warehouseId || undefined,
        lines: lines.map((l) => ({
          id: l.id,
          quantity: Number(l.arrived),
          ...(l.lotNumber.trim() && l.expires ? { lotNumber: l.lotNumber.trim(), expiresAt: `${l.expires}T12:00:00Z` } : {}),
        })),
      }),
    onSuccess: async (r) => {
      await Promise.all(["pending-orders", "inventory", "warehouses", "warehouse", "kardex", "food-bags", "food-projection", "inventory-lots", "finance", "valuation"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success(`Pedido recibido en ${r.warehouse.name}`);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Recibir pedido de {order.supplier.name}</DialogTitle>
          <DialogDescription>Corrige lo que haya llegado distinto. El pago queda pendiente en Finanzas.</DialogDescription>
        </DialogHeader>
        {warehouses.length > 1 && (
          <div className="space-y-1.5">
            <Label>Ingresa al almacén</Label>
            <WarehouseSelect warehouses={warehouses} value={warehouseId} onChange={setPicked} />
          </div>
        )}
        <div className="space-y-2">
          {lines.map((l) => (
            <div key={l.id} className="grid items-end gap-2 rounded-md border p-2.5 sm:grid-cols-3">
              <p className="text-sm font-medium sm:col-span-3">{l.item?.name ?? l.description}</p>
              <div className="space-y-1">
                <Label className="text-xs">Llegó ({l.item?.unit ?? l.unit})</Label>
                <Input type="number" min="0" step="any" value={l.arrived} onChange={(e) => edit(l.id, { arrived: e.target.value })} />
              </div>
              {usesLot(l) && (
                <>
                  <div className="space-y-1">
                    <Label className="text-xs">Nº de lote</Label>
                    <Input value={l.lotNumber} onChange={(e) => edit(l.id, { lotNumber: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Vence</Label>
                    <Input type="date" value={l.expires} onChange={(e) => edit(l.id, { expires: e.target.value })} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={bad || save.isPending} onClick={() => save.mutate()}>Recibir</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
