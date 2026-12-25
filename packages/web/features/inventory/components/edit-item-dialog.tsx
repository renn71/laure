"use client";

import { useAccess } from "@/features/access/hooks/use-access";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateInventoryItem } from "../lib/api";
import type { InventoryItem } from "../types";
import { MedicineFields, specsToForm } from "./medicine-fields";

export function EditItemDialog({ farmId, item, onClose }: { farmId: string; item: InventoryItem; onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    name: item.name,
    unit: item.unit,
    minStock: item.minStock?.toString() ?? "",
    withdrawalDays: item.withdrawalDays?.toString() ?? "",
    notes: item.notes ?? "",
  });
  const [specs, setSpecs] = useState(() => specsToForm(item.specs));
  const medicine = item.category === "MEDICINE";
  const { isOn } = useAccess();

  const save = useMutation({
    mutationFn: () =>
      updateInventoryItem(farmId, item.id, {
        name: form.name.trim(),
        unit: form.unit.trim(),
        minStock: form.minStock === "" ? null : Number(form.minStock),
        notes: form.notes.trim() || null,
        ...(medicine
          ? { withdrawalDays: form.withdrawalDays === "" ? null : Number(form.withdrawalDays), specs: { ...item.specs, ...specs } }
          : {}),
      }),
    onSuccess: async () => {
      await Promise.all(["inventory", "warehouses", "warehouse"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success("Cambios guardados");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const field = (k: keyof typeof form, label: string, type = "text") => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} min={type === "number" ? 0 : undefined} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false} className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Editar {item.name}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-1">
          {field("name", "Nombre")}
          <div className="grid gap-4 sm:grid-cols-3">
            {field("unit", "Unidad")}
            {field("minStock", "Stock mínimo", "number")}
            {medicine && isOn("withdrawal") && field("withdrawalDays", "Días de retiro", "number")}
          </div>
          {medicine && <MedicineFields value={specs} onChange={setSpecs} />}
          {field("notes", "Notas")}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!form.name.trim() || !form.unit.trim() || save.isPending} onClick={() => save.mutate()}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
