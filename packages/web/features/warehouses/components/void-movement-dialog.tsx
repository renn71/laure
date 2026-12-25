"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtQty } from "@/lib/format";
import { voidMovement } from "../lib/api";
import type { KardexMovement } from "../types";

export function VoidMovementDialog({ farmId, movement: m, onClose }: { farmId: string; movement: KardexMovement; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const treatment = m.type === "ANIMAL_TREATMENT" || m.type === "BATCH_TREATMENT";

  const save = useMutation({
    mutationFn: () => voidMovement(farmId, m.id, reason.trim() || undefined),
    onSuccess: async (r) => {
      // Cambia stock, bolsas, lotes, fichas y costos: se refresca todo.
      await qc.invalidateQueries();
      toast.success(r.stockChanged ? "Movimiento anulado y stock corregido" : "Movimiento anulado. El stock no cambió");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Anular movimiento</DialogTitle>
          <DialogDescription>
            {m.item.name} · {fmtQty(m.quantity)} {m.item.unit}. Queda a la vista como anulado y deja de contar en costos y reportes.
            {treatment && " También se corrige el período de retiro. Si venía de una tarea, la tarea sigue como hecha."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="void-reason">Motivo</Label>
          <Input id="void-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="Ej. cantidad mal escrita" />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Volver</Button>
          <Button type="button" variant="destructive" disabled={save.isPending} onClick={() => save.mutate()}>Anular movimiento</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
