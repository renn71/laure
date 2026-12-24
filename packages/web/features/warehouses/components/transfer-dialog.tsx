"use client";

import { DraftNotice } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { fmtQty } from "@/lib/format";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listInventory } from "@/features/inventory/lib/api";
import { createTransfer } from "../lib/api";
import { useInventoryContext, useWarehouses } from "../hooks/use-warehouses";
import { WarehouseSelect } from "./warehouse-select";

type Line = { itemId: string; quantity: string };

/** Traslado de uno o varios insumos entre dos almacenes. */
export function TransferDialog({
  farmId,
  open,
  onOpenChange,
  initialFromId,
  initialItemId,
}: {
  farmId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFromId?: string;
  initialItemId?: string;
}) {
  const qc = useQueryClient();
  const { active, defaultWarehouse } = useWarehouses(farmId);
  const { context } = useInventoryContext(farmId);
  // Con restricción por almacén, solo se puede despachar desde los almacenes asignados.
  const origins = context?.restricted ? active.filter((w) => context.warehouses.some((c) => c.id === w.id)) : active;
  const withReceipt = context?.settings.transferMode === "WITH_RECEIPT";

  const [fromId, setFromId] = useState(initialFromId ?? "");
  const [toId, setToId] = useState("");
  const [lines, setLines] = useState<Line[]>([{ itemId: initialItemId ?? "", quantity: "" }]);
  const [notes, setNotes] = useState("");

  const draft = useFormDraft("warehouse.transfer", { open, fields: { fromId: [fromId, setFromId], toId: [toId, setToId], lines: [lines, setLines], notes: [notes, setNotes] } });

  const origin = fromId || (origins.some((w) => w.id === defaultWarehouse?.id) ? defaultWarehouse?.id : origins[0]?.id) || "";

  const { data: items = [] } = useQuery({
    enabled: open && !!origin,
    queryKey: ["inventory", farmId, "warehouse", origin],
    queryFn: () => listInventory(farmId, undefined, origin),
  });
  const available = useMemo(() => items.filter((i) => (i.warehouseStock ?? 0) > 0), [items]);

  const lineErrors = lines.map((l) => {
    if (!l.itemId || !l.quantity) return null;
    const item = items.find((i) => i.id === l.itemId);
    const q = Number(l.quantity);
    if (!(q > 0)) return "Cantidad inválida";
    if (item && q > (item.warehouseStock ?? 0)) return `Máx. ${fmtQty(item.warehouseStock)} ${item.unit}`;
    return null;
  });
  const validLines = lines.filter((l, i) => l.itemId && Number(l.quantity) > 0 && !lineErrors[i]);
  const canSubmit = !!origin && !!toId && origin !== toId && validLines.length === lines.length && lines.length > 0;

  const save = useMutation({
    mutationFn: () =>
      createTransfer(farmId, {
        fromWarehouseId: origin,
        toWarehouseId: toId,
        lines: validLines.map((l) => ({ itemId: l.itemId, quantity: Number(l.quantity) })),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }),
    onSuccess: async (t) => {
      draft.clear();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["inventory", farmId] }),
        qc.invalidateQueries({ queryKey: ["warehouses", farmId] }),
        qc.invalidateQueries({ queryKey: ["warehouse", farmId] }),
        qc.invalidateQueries({ queryKey: ["kardex", farmId] }),
        qc.invalidateQueries({ queryKey: ["food-bags"] }),
        qc.invalidateQueries({ queryKey: ["transfers", farmId] }),
      ]);
      toast.success(t.status === "IN_TRANSIT" ? `T-${t.number} enviada: queda en tránsito hasta que el destino la reciba` : `Transferencia T-${t.number} registrada`);
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function setLine(i: number, patch: Partial<Line>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  const usedIds = new Set(lines.map((l) => l.itemId).filter(Boolean));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Transferir entre almacenes</DialogTitle>
          <DialogDescription>
            {withReceipt
              ? "El stock sale del origen ahora y entra al destino cuando lo reciban."
              : "El stock sale del origen y entra al destino en un solo paso."}
          </DialogDescription>
        </DialogHeader>
        <DraftNotice draft={draft} />

        <div className="grid gap-4 py-1">
          <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <div className="space-y-1.5">
              <Label>Origen</Label>
              <WarehouseSelect
                warehouses={origins}
                value={origin}
                onChange={(v) => { setFromId(v); if (v === toId) setToId(""); setLines([{ itemId: "", quantity: "" }]); }}
              />
            </div>
            <ArrowRight className="mx-auto mb-2.5 hidden size-4 text-muted-foreground sm:block" />
            <div className="space-y-1.5">
              <Label>Destino</Label>
              <WarehouseSelect warehouses={active} value={toId} onChange={setToId} exclude={origin} placeholder="Elegir destino" />
            </div>
          </div>

          {active.length < 2 && (
            <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
              Necesitas al menos dos almacenes activos para transferir. Créalos en Almacén → Almacenes.
            </p>
          )}

          <div className="space-y-2">
            <Label>Insumos</Label>
            {lines.map((line, i) => {
              const item = items.find((it) => it.id === line.itemId);
              return (
                <div key={i} className="grid grid-cols-[1fr_110px_auto] items-start gap-2">
                  <Select value={line.itemId} onValueChange={(v) => setLine(i, { itemId: v })}>
                    <SelectTrigger><SelectValue placeholder={available.length ? "Elegir insumo" : "Sin stock en el origen"} /></SelectTrigger>
                    <SelectContent>
                      {available.filter((it) => it.id === line.itemId || !usedIds.has(it.id)).map((it) => (
                        <SelectItem key={it.id} value={it.id}>
                          {it.name} <span className="text-muted-foreground">· {fmtQty(it.warehouseStock)} {it.unit}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div>
                    <Input
                      type="number" min="0" step="any" inputMode="decimal"
                      value={line.quantity}
                      onChange={(e) => setLine(i, { quantity: e.target.value })}
                      placeholder={item ? item.unit : "Cant."}
                      aria-invalid={!!lineErrors[i]}
                    />
                    {lineErrors[i] && <p className="mt-1 text-[11px] text-destructive">{lineErrors[i]}</p>}
                  </div>
                  <Button
                    type="button" variant="ghost" size="icon" className="size-9"
                    disabled={lines.length === 1}
                    onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                    aria-label="Quitar insumo"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              );
            })}
            <Button
              type="button" variant="ghost" size="sm" className="-ml-2"
              disabled={lines.length >= available.length}
              onClick={() => setLines((prev) => [...prev, { itemId: "", quantity: "" }])}
            >
              <Plus className="size-3.5" />Agregar insumo
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tr-notes">Notas</Label>
            <Input id="tr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Motivo o referencia (opcional)" />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="button" disabled={!canSubmit || save.isPending} onClick={() => save.mutate()}>Transferir</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
