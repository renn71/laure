"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fmtQty } from "@/lib/format";
import { receiveTransfer } from "../lib/api";
import type { InventoryTransfer } from "../types";

/** Recibir una transferencia corrigiendo lo que llegó de menos. */
export function ReceiveTransferDialog({ farmId, transfer: t, onClose }: { farmId: string; transfer: InventoryTransfer; onClose: () => void }) {
  const qc = useQueryClient();
  const [arrived, setArrived] = useState<Record<string, string>>(() => Object.fromEntries(t.lines.map((l) => [l.itemId, String(l.quantity)])));
  const invalid = (l: InventoryTransfer["lines"][number]) => arrived[l.itemId] === "" || !(Number(arrived[l.itemId]) >= 0) || Number(arrived[l.itemId]) > l.quantity;
  const short = t.lines.filter((l) => !invalid(l) && Number(arrived[l.itemId]) < l.quantity);

  const save = useMutation({
    mutationFn: () => receiveTransfer(farmId, t.id, short.map((l) => ({ itemId: l.itemId, quantity: Number(arrived[l.itemId]) }))),
    onSuccess: async () => {
      await Promise.all(["transfers", "inventory", "warehouses", "warehouse", "kardex", "food-bags", "food-projection", "inventory-lots"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success(short.length ? `T-${t.number} recibida; el faltante quedó registrado como baja` : `T-${t.number} recibida en ${t.toWarehouse.name}`);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Recibir T-{t.number}</DialogTitle>
          <DialogDescription>Entra a {t.toWarehouse.name}. Si llegó menos, corrige la cantidad.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y rounded-lg border">
          {t.lines.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{l.item.name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Salieron {fmtQty(l.quantity)} {l.item.unit}
                  {short.includes(l) && <span className="text-destructive"> · faltan {fmtQty(l.quantity - Number(arrived[l.itemId]))}</span>}
                </p>
              </div>
              <Input
                type="number" min="0" max={l.quantity} step="any" inputMode="decimal" className="w-28 shrink-0"
                aria-label={`Llegó de ${l.item.name}`} aria-invalid={invalid(l)}
                value={arrived[l.itemId]} onChange={(e) => setArrived({ ...arrived, [l.itemId]: e.target.value })}
              />
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Volver</Button>
          <Button type="button" disabled={save.isPending || t.lines.some(invalid)} onClick={() => save.mutate()}>Confirmar recepción</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
