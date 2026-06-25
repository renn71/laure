"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { INVENTORY_CATEGORIES, INVENTORY_CATEGORY_LABELS } from "../types";
import type { InventoryCategory } from "../types";
import { createInventoryItem } from "../lib/api";

type Props = { farmId: string };

export function CreateItemDialog({ farmId }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<InventoryCategory>("MEDICINE");
  const [unit, setUnit] = useState("");
  const [minStock, setMinStock] = useState("");
  const [notes, setNotes] = useState("");

  const save = useMutation({
    mutationFn: () =>
      createInventoryItem(farmId, {
        name: name.trim(),
        category,
        unit: unit.trim(),
        ...(minStock ? { minStock: parseFloat(minStock) } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["inventory", farmId] });
      toast.success("Ítem creado");
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setName(""); setCategory("MEDICINE"); setUnit(""); setMinStock(""); setNotes("");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="mr-1 size-4" />Nuevo ítem</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Crear ítem de inventario</DialogTitle>
          <DialogDescription>Agrega un nuevo producto al inventario de la granja.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Nombre *</Label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Amoxicilina 500mg"
            />
          </div>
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
            <Label>Unidad *</Label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Ej. ml, kg, unidad"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Stock mínimo (alerta)</Label>
            <input
              type="number"
              min="0"
              step="0.1"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              placeholder="Opcional � genera alerta al llegar a este nivel"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <textarea
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Información adicional⬦"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            type="button"
            disabled={!name.trim() || !unit.trim() || save.isPending}
            onClick={() => save.mutate()}
          >
            Crear
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
