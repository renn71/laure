"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { useAccess } from "@/features/access/hooks/use-access";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useWarehouses } from "@/features/warehouses/hooks/use-warehouses";
import { WarehouseSelect } from "@/features/warehouses/components/warehouse-select";
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS } from "../types";
import type { InventoryCategory } from "../types";
import { createInventoryItem } from "../lib/api";
import { MedicineFields, type MedicineSpecs } from "./medicine-fields";

type Props = { farmId: string };
type StockLine = { warehouseId: string; quantity: string; unitCostBob: string };

export function CreateItemDialog({ farmId }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { active: warehouses, defaultWarehouse } = useWarehouses(open ? farmId : null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<InventoryCategory>("MEDICINE");
  const [unit, setUnit] = useState("");
  const [minStock, setMinStock] = useState("");
  const [withdrawalDays, setWithdrawalDays] = useState("");
  const [notes, setNotes] = useState("");
  const [stock, setStock] = useState<StockLine[]>([]);
  const [specs, setSpecs] = useState<MedicineSpecs>({});
  const [lot, setLot] = useState({ number: "", expires: "" });
  const draft = useFormDraft("inventory.item", {
    open,
    fields: { name: [name, setName], category: [category, setCategory], unit: [unit, setUnit], minStock: [minStock, setMinStock], withdrawalDays: [withdrawalDays, setWithdrawalDays], notes: [notes, setNotes], stock: [stock, setStock], specs: [specs, setSpecs], lot: [lot, setLot] },
  });
  const { isOn } = useAccess();
  const lotData = isOn("lots") && category !== "TOOL" && lot.number.trim() && lot.expires ? { lotNumber: lot.number.trim(), expiresAt: `${lot.expires}T12:00:00Z` } : {};

  const validStock = stock.filter((l) => l.warehouseId && Number(l.quantity) > 0);

  const save = useMutation({
    mutationFn: () =>
      createInventoryItem(farmId, {
        name: name.trim(),
        category,
        unit: unit.trim(),
        ...(minStock ? { minStock: parseFloat(minStock) } : {}),
        ...(category === "MEDICINE" && withdrawalDays ? { withdrawalDays: parseInt(withdrawalDays, 10) } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(category === "MEDICINE" ? { specs } : {}),
        ...(validStock.length > 0
          ? {
              initialStock: validStock.map((l) => ({
                warehouseId: l.warehouseId,
                quantity: Number(l.quantity),
                ...lotData,
                ...(l.unitCostBob ? { unitCostBob: Number(l.unitCostBob) } : {}),
              })),
            }
          : {}),
      }),
    onSuccess: async () => {
      draft.clear();
      await Promise.all(["inventory", "warehouses", "warehouse", "kardex", "valuation"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success("Insumo creado");
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setName(""); setCategory("MEDICINE"); setUnit(""); setMinStock(""); setNotes(""); setStock([]); setWithdrawalDays(""); setSpecs({}); setLot({ number: "", expires: "" });
  }

  function addStockLine() {
    const used = new Set(stock.map((l) => l.warehouseId));
    const next = warehouses.find((w) => !used.has(w.id)) ?? defaultWarehouse;
    setStock((s) => [...s, { warehouseId: next?.id ?? "", quantity: "", unitCostBob: "" }]);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button><Plus className="size-3.5" /><DraftLabel form="inventory.item">Nuevo<span className="hidden sm:inline"> insumo</span></DraftLabel></Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nuevo insumo</DialogTitle>
          <DialogDescription>Agrega un producto al inventario y, si quieres, su stock inicial en cada almacén.</DialogDescription>
        </DialogHeader>
        <DraftNotice draft={draft} />
        <div className="grid gap-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="item-name">Nombre *</Label>
            <Input id="item-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Amoxicilina 500mg" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Categoría *</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as InventoryCategory)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {INVENTORY_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{INVENTORY_CATEGORY_LABELS[c]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-unit">Unidad *</Label>
              <Input id="item-unit" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="ml, kg, unidad" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-min">Stock mínimo</Label>
              <Input id="item-min" type="number" min="0" step="any" value={minStock} onChange={(e) => setMinStock(e.target.value)} placeholder="Alerta" />
            </div>
            {category === "MEDICINE" && isOn("withdrawal") && (
              <div className="space-y-1.5">
                <Label htmlFor="item-withdrawal">Días de retiro</Label>
                <Input id="item-withdrawal" type="number" min="0" max="365" step="1" value={withdrawalDays} onChange={(e) => setWithdrawalDays(e.target.value)} placeholder="Ej. 28" />
                <p className="text-[11px] text-muted-foreground">El lote tratado no se podrá despachar a venta antes de cumplirlos.</p>
              </div>
            )}
          </div>

          {category === "MEDICINE" && <MedicineFields value={specs} onChange={setSpecs} />}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Stock inicial</Label>
              <Button type="button" variant="ghost" size="sm" className="-mr-2" onClick={addStockLine} disabled={stock.length >= warehouses.length}>
                <Plus className="size-3.5" />Agregar almacén
              </Button>
            </div>
            {stock.length === 0 ? (
              <p className="rounded-lg border border-dashed px-3 py-2.5 text-xs text-muted-foreground">
                Opcional. Se registra como una entrada en el almacén elegido.
              </p>
            ) : (
              stock.map((line, i) => (
                <div key={i} className="grid grid-cols-[1fr_90px_90px_auto] items-center gap-2">
                  <WarehouseSelect
                    warehouses={warehouses.filter((w) => w.id === line.warehouseId || !stock.some((l) => l.warehouseId === w.id))}
                    value={line.warehouseId}
                    onChange={(v) => setStock((s) => s.map((l, idx) => (idx === i ? { ...l, warehouseId: v } : l)))}
                  />
                  <Input
                    type="number" min="0" step="any" inputMode="decimal" placeholder={unit || "Cant."}
                    value={line.quantity}
                    onChange={(e) => setStock((s) => s.map((l, idx) => (idx === i ? { ...l, quantity: e.target.value } : l)))}
                  />
                  <Input
                    type="number" min="0" step="any" inputMode="decimal" placeholder="Bs/u"
                    value={line.unitCostBob}
                    onChange={(e) => setStock((s) => s.map((l, idx) => (idx === i ? { ...l, unitCostBob: e.target.value } : l)))}
                    aria-label="Costo unitario"
                  />
                  <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => setStock((s) => s.filter((_, idx) => idx !== i))} aria-label="Quitar">
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              ))
            )}
          </div>

          {stock.length > 0 && category !== "TOOL" && isOn("lots") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Nº de lote del envase</Label>
                <Input value={lot.number} onChange={(e) => setLot({ ...lot, number: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Vence</Label>
                <Input type="date" value={lot.expires} onChange={(e) => setLot({ ...lot, expires: e.target.value })} />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="item-notes">Notas</Label>
            <Textarea id="item-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Información adicional…" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="button" disabled={!name.trim() || !unit.trim() || (isOn("lots") && !lot.number.trim() !== !lot.expires) || save.isPending} onClick={() => save.mutate()}>
            Crear insumo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
