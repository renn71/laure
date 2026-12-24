"use client";

import { fmtQty } from "@/lib/format";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccess } from "@/features/access/hooks/use-access";
import { AddMovementDialog } from "@/features/inventory/components/add-movement-dialog";
import { listInventory } from "@/features/inventory/lib/api";
import { WarehouseSelect } from "@/features/warehouses/components/warehouse-select";
import { useWarehouses } from "@/features/warehouses/hooks/use-warehouses";
import type { InventoryCategory } from "@/features/inventory/types";
import { useAuth } from "@/hooks/use-auth";
import { createLot, listLots, type InventoryLot } from "../lib/api";

const EMPTY = { itemId: "", lotNumber: "", expiresAt: "", quantity: "", warehouseId: "" };

export function ExpiryLotsCard({ category }: { category?: InventoryCategory }) {
  const featureOn = useAccess().isOn("lots");
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { canAny } = useAccess();
  const canAdd = canAny(["warehouse.stock.create"]);
  const canDiscard = canAny(["warehouse.movements.create"]);
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [discard, setDiscard] = useState<InventoryLot | null>(null);
  const { active: warehouses, defaultWarehouse } = useWarehouses(farmId);
  const severalWarehouses = warehouses.length > 1;
  const formWarehouseId = form.warehouseId || defaultWarehouse?.id || "";

  const { data: allLots = [] } = useQuery({ queryKey: ["inventory-lots", farmId], queryFn: () => listLots(farmId), enabled: !!farmId });
  const { data: items = [] } = useQuery({
    queryKey: ["inventory", farmId, "for-lots"],
    queryFn: () => listInventory(farmId),
    enabled: !!farmId,
  });
  const eligible = items.filter((i) => (category ? i.category === category : i.category !== "TOOL"));
  const lots = allLots.filter((l) => l.quantity > 0 && eligible.some((i) => i.id === l.itemId));
  const discardItem = items.find((i) => i.id === discard?.itemId);
  const refresh = () => qc.invalidateQueries({ queryKey: ["inventory-lots", farmId] });
  const onError = (e: Error) => toast.error(e.message);
  const add = useMutation({
    mutationFn: () => createLot(farmId, { ...form, warehouseId: formWarehouseId || undefined, quantity: Number(form.quantity), expiresAt: `${form.expiresAt}T12:00:00Z` }),
    onSuccess: () => {
      setForm(EMPTY);
      refresh();
    },
    onError,
  });

  if (!featureOn) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Lotes y vencimientos</CardTitle>
        <CardDescription>
          Las compras y entradas con lote aparecen solas y se descuentan al usarlas. Aquí también puedes ponerle lote a lo que ya tenías.
          Se avisa 30 días antes de vencer.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {canAdd && (
          <div className={`grid items-end gap-3 ${severalWarehouses ? "sm:grid-cols-6" : "sm:grid-cols-5"}`}>
            <div className="space-y-1.5">
              <Label>Producto</Label>
              <Select value={form.itemId} onValueChange={(itemId) => setForm({ ...form, itemId })}>
                <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                <SelectContent>
                  {eligible.map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {severalWarehouses && (
              <div className="space-y-1.5">
                <Label>Almacén</Label>
                <WarehouseSelect warehouses={warehouses} value={formWarehouseId} onChange={(warehouseId) => setForm({ ...form, warehouseId })} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Nº de lote</Label>
              <Input value={form.lotNumber} onChange={(e) => setForm({ ...form, lotNumber: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Vence</Label>
              <Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Cantidad</Label>
              <Input type="number" min="0" step="any" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </div>
            <Button disabled={add.isPending || !form.itemId || !form.lotNumber.trim() || !form.expiresAt || !(Number(form.quantity) > 0)} onClick={() => add.mutate()}>
              Agregar
            </Button>
          </div>
        )}
        {lots.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin lotes registrados.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {lots.map((l) => {
              const days = Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 86400000);
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    {l.item.name} · lote {l.lotNumber} · {fmtQty(l.quantity)} {l.item.unit}
                    {severalWarehouses && l.warehouse ? ` · ${l.warehouse.name}` : ""}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={days < 0 ? "text-destructive" : days <= 30 ? "text-amber-600" : "text-muted-foreground"}>
                      {new Date(l.expiresAt).toLocaleDateString("es-BO")}
                      {days < 0 ? " (vencido)" : ""}
                    </span>
                    {canDiscard && (
                      <Button size="sm" variant={days < 0 ? "destructive" : "outline"} onClick={() => setDiscard(l)}>Dar de baja</Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
      {discard && discardItem && (
        <AddMovementDialog
          key={discard.id}
          farmId={farmId}
          item={discardItem}
          warehouseId={discard.warehouse?.id}
          isAdmin={canDiscard}
          open
          onOpenChange={(v) => {
            if (!v) {
              setDiscard(null);
              refresh();
            }
          }}
          initial={{ type: "DISCARD", lotId: discard.id, quantity: discard.quantity }}
        />
      )}
    </Card>
  );
}
