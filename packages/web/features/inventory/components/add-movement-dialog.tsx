"use client";

import { kgPerUnit } from "@greeet/shared";
import { fmtQty } from "@/lib/format";
import { useAccess } from "@/features/access/hooks/use-access";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackagePlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listAnimals } from "@/features/animals/lib/api";
import { listBatches } from "@/features/batches/lib/api";
import { listLots } from "@/features/compliance/lib/api";
import { useInventoryContext, useWarehouses } from "@/features/warehouses/hooks/use-warehouses";
import { WarehouseSelect } from "@/features/warehouses/components/warehouse-select";
import { MOVEMENT_TYPES, MOVEMENT_TYPE_LABELS } from "../types";
import type { InventoryItem, MovementType } from "../types";
import { addMovement } from "../lib/api";

type Props = {
  farmId: string;
  item: InventoryItem;
  isAdmin: boolean;
  /** Almacén preseleccionado (por defecto, el principal). */
  warehouseId?: string;
  /** Modo controlado: sin botón propio, lo abre el padre. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Valores con los que abre (p. ej. dar de baja un lote vencido). */
  initial?: { type: MovementType; lotId?: string; quantity?: number };
};

export function AddMovementDialog({ farmId, item, isAdmin, warehouseId: initialWarehouseId, open: controlledOpen, onOpenChange, initial }: Props) {
  const qc = useQueryClient();
  const [innerOpen, setInnerOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : innerOpen;
  const setOpen = (v: boolean) => { if (controlled) onOpenChange?.(v); else setInnerOpen(v); };

  const { active, defaultWarehouse } = useWarehouses(farmId);
  const { context } = useInventoryContext(farmId);
  // Con permisos por almacén solo se ofrecen los almacenes asignados al usuario.
  const warehouses = context?.restricted ? active.filter((w) => context.warehouses.some((c) => c.id === w.id)) : active;
  const [pickedWarehouse, setPickedWarehouse] = useState(initialWarehouseId ?? "");
  const fallbackId = context?.preferredWarehouseId ?? defaultWarehouse?.id ?? "";
  const warehouseId = (pickedWarehouse && warehouses.some((w) => w.id === pickedWarehouse) ? pickedWarehouse : "") || fallbackId;
  const warehouseStock = item.stocks?.find((st) => st.warehouseId === warehouseId)?.quantity ?? (item.stocks ? 0 : item.stock);

  const [type, setType] = useState<MovementType>(initial?.type ?? (isAdmin ? "ENTRY" : "EXIT"));
  const [quantity, setQuantity] = useState(initial?.quantity?.toString() ?? "");
  const [batchId, setBatchId] = useState("");
  const [lotId, setLotId] = useState(initial?.lotId ?? "");
  const [lotNumber, setLotNumber] = useState("");
  const [expires, setExpires] = useState("");
  const [animalId, setAnimalId] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [notes, setNotes] = useState("");
  const [bagCount, setBagCount] = useState("");
  const [weightPerBag, setWeightPerBag] = useState("");
  const [unitCostBob, setUnitCostBob] = useState("");

  const { data: animals = [] } = useQuery({
    enabled: open && type === "ANIMAL_TREATMENT",
    queryKey: ["animals", farmId],
    queryFn: () => listAnimals(farmId),
  });

  const { isOn } = useAccess();
  const usesLots = item.category !== "TOOL" && isOn("lots");
  const outgoing = type === "EXIT" || type === "DISCARD" || type === "ANIMAL_TREATMENT" || type === "BATCH_TREATMENT";
  const treatment = type === "ANIMAL_TREATMENT" || type === "BATCH_TREATMENT";

  const { data: batches = [] } = useQuery({
    enabled: open && type === "BATCH_TREATMENT",
    queryKey: ["batches", farmId, "ACTIVE"],
    queryFn: () => listBatches(farmId, { status: "ACTIVE" }),
  });
  const { data: allLots = [] } = useQuery({
    enabled: open && usesLots && outgoing,
    queryKey: ["inventory-lots", farmId],
    queryFn: () => listLots(farmId),
  });
  const lots = allLots.filter((l) => l.itemId === item.id && l.quantity > 0 && (!l.warehouse || l.warehouse.id === warehouseId));

  // Entrada de alimento con bolsas: la cantidad sale de ellas (en kg, o en bolsas si así se mide el insumo).
  const foodEntry = item.category === "FOOD" && type === "ENTRY" && isOn("feedBags");
  const perUnit = kgPerUnit(item.unit);
  function setBags(count: string, weight: string) {
    setBagCount(count); setWeightPerBag(weight);
    const n = parseInt(count, 10), kg = parseFloat(weight);
    if (n > 0 && kg > 0) setQuantity(String(perUnit ? Math.round((n * kg / perUnit) * 1000) / 1000 : n));
  }
  const bagsHalf = foodEntry && !bagCount !== !weightPerBag;

  const aliveAnimals = animals.filter((a) => a.status === "ALIVE");

  const availableTypes = isAdmin
    ? MOVEMENT_TYPES
    : MOVEMENT_TYPES.filter((t) => t !== "ENTRY" && t !== "ADJUSTMENT");

  const save = useMutation({
    mutationFn: () =>
      addMovement(farmId, item.id, {
        type,
        quantity: parseFloat(quantity),
        ...(animalId ? { animalId } : {}),
        ...(type === "BATCH_TREATMENT" ? { batchId } : {}),
        ...(outgoing && lotId ? { lotId } : {}),
        ...(type === "ENTRY" && lotNumber.trim() && expires ? { lotNumber: lotNumber.trim(), expiresAt: `${expires}T12:00:00Z` } : {}),
        ...(diagnosis.trim() ? { diagnosis: diagnosis.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(foodEntry && bagCount ? { bagCount: parseInt(bagCount, 10) } : {}),
        ...(foodEntry && weightPerBag ? { weightPerBag: parseFloat(weightPerBag) } : {}),
        ...(type === "ENTRY" && unitCostBob ? { unitCostBob: parseFloat(unitCostBob) } : {}),
        ...(warehouseId ? { warehouseId } : {}),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["inventory", farmId] });
      await qc.invalidateQueries({ queryKey: ["movements", farmId, item.id] });
      await qc.invalidateQueries({ queryKey: ["inventory-lots", farmId] });
      await qc.invalidateQueries({ queryKey: ["farm-treatments", farmId] });
      await qc.invalidateQueries({ queryKey: ["kardex", farmId] });
      await qc.invalidateQueries({ queryKey: ["food-bags", farmId] });
      await qc.invalidateQueries({ queryKey: ["food-projection", farmId] });
      await qc.invalidateQueries({ queryKey: ["warehouses", farmId] });
      await qc.invalidateQueries({ queryKey: ["warehouse", farmId] });
      toast.success("Movimiento registrado");
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setType(isAdmin ? "ENTRY" : "EXIT"); setQuantity(""); setAnimalId(""); setDiagnosis(""); setNotes(""); setBagCount(""); setWeightPerBag(""); setUnitCostBob(""); setPickedWarehouse(initialWarehouseId ?? "");
    setBatchId(""); setLotId(""); setLotNumber(""); setExpires("");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      {!controlled && (
        <DialogTrigger asChild>
          <Button size="sm" variant="outline"><PackagePlus className="size-3.5" />Movimiento</Button>
        </DialogTrigger>
      )}
      <DialogContent showCloseButton={false} className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar movimiento</DialogTitle>
          <DialogDescription>{item.name} · En este almacén: {fmtQty(warehouseStock)} {item.unit} · Total: {fmtQty(item.stock)} {item.unit}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {warehouses.length > 1 && (
            <div className="space-y-1.5">
              <Label>Almacén</Label>
              <WarehouseSelect warehouses={warehouses} value={warehouseId} onChange={(v) => { setPickedWarehouse(v); setLotId(""); }} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Tipo *</Label>
            <Select value={type} onValueChange={(v) => { setType(v as MovementType); setAnimalId(""); setBatchId(""); setLotId(""); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {availableTypes.map((t) => (
                  <SelectItem key={t} value={t}>{MOVEMENT_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {foodEntry && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>N° de bolsas</Label>
                <Input
                  type="number" min="1" step="1"
                  value={bagCount}
                  onChange={(e) => setBags(e.target.value, weightPerBag)}
                  placeholder="Ej. 10"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kg por bolsa</Label>
                <Input
                  type="number" min="0.1" step="0.1"
                  value={weightPerBag}
                  onChange={(e) => setBags(bagCount, e.target.value)}
                  placeholder="Ej. 40"
                />
              </div>
              <p className="col-span-2 text-xs text-muted-foreground">
                {bagsHalf ? "Completa las bolsas y el peso de cada una." : !bagCount ? "Sin bolsas entra al stock, pero no se podrá registrar cuánto comió cada corral." : "La cantidad se calcula con las bolsas."}
              </p>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>{type === "ADJUSTMENT" ? `Saldo real contado (${item.unit}) *` : `Cantidad (${item.unit}) *`}</Label>
            <Input
              type="number"
              min="0"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Ej. 5"
            />
          </div>
          {type === "ENTRY" && (
            <div className="space-y-1.5">
              <Label>Costo unitario (Bs/{item.unit})</Label>
              <Input
                type="number" min="0" step="0.01"
                value={unitCostBob}
                onChange={(e) => setUnitCostBob(e.target.value)}
                placeholder="Para margen de ventas"
              />
            </div>
          )}
          {type === "ENTRY" && usesLots && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nº de lote del envase</Label>
                <Input value={lotNumber} onChange={(e) => setLotNumber(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Vence</Label>
                <Input type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
              </div>
            </div>
          )}
          {outgoing && usesLots && lots.length > 0 && (
            <div className="space-y-1.5">
              <Label>Lote del producto</Label>
              <Select value={lotId || "__auto__"} onValueChange={(v) => setLotId(v === "__auto__" ? "" : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__auto__">Automático (el que vence primero)</SelectItem>
                  {lots.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.lotNumber} · {fmtQty(l.quantity)} {item.unit} · vence {new Date(l.expiresAt).toLocaleDateString("es-BO")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {type === "BATCH_TREATMENT" && (
            <div className="space-y-1.5">
              <Label>Lote de cerdos *</Label>
              <Select value={batchId} onValueChange={setBatchId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                <SelectContent>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.code} · {b.currentQuantity} cabezas</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {treatment && (
            <>
              {type === "ANIMAL_TREATMENT" && (
              <div className="space-y-1.5">
                <Label>Animal (opcional)</Label>
                <Select value={animalId || "__none__"} onValueChange={(v) => setAnimalId(v === "__none__" ? "" : v)}>
                  <SelectTrigger><SelectValue placeholder="Sin animal específico" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Sin animal específico</SelectItem>
                    {aliveAnimals.map((a) => (
                      <SelectItem key={a.id} value={a.id}>{a.earTag} · {a.type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              )}
              <div className="space-y-1.5">
                <Label>Diagnóstico</Label>
                <Input
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Ej. Infección respiratoria"
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Información adicional…"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            type="button"
            disabled={!quantity || bagsHalf || isNaN(parseFloat(quantity)) || (type === "BATCH_TREATMENT" && !batchId) || (type === "ENTRY" && !lotNumber.trim() !== !expires) || save.isPending}
            onClick={() => save.mutate()}
          >
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
