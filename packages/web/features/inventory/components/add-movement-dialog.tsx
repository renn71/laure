"use client";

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
import { MOVEMENT_TYPES, MOVEMENT_TYPE_LABELS } from "../types";
import type { InventoryItem, MovementType } from "../types";
import { addMovement } from "../lib/api";

type Props = { farmId: string; item: InventoryItem; isAdmin: boolean };

export function AddMovementDialog({ farmId, item, isAdmin }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const [type, setType] = useState<MovementType>("ENTRY");
  const [quantity, setQuantity] = useState("");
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
        ...(diagnosis.trim() ? { diagnosis: diagnosis.trim() } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(item.category === "FOOD" && type === "ENTRY" && bagCount ? { bagCount: parseInt(bagCount, 10) } : {}),
        ...(item.category === "FOOD" && type === "ENTRY" && weightPerBag ? { weightPerBag: parseFloat(weightPerBag) } : {}),
        ...(type === "ENTRY" && unitCostBob ? { unitCostBob: parseFloat(unitCostBob) } : {}),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["inventory", farmId] });
      await qc.invalidateQueries({ queryKey: ["movements", farmId, item.id] });
      toast.success("Movimiento registrado");
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setType("ENTRY"); setQuantity(""); setAnimalId(""); setDiagnosis(""); setNotes(""); setBagCount(""); setWeightPerBag(""); setUnitCostBob("");
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><PackagePlus className="mr-1 size-3.5" />Movimiento</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Registrar movimiento</DialogTitle>
          <DialogDescription>{item.name} � Stock actual: {item.stock} {item.unit}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Tipo *</Label>
            <Select value={type} onValueChange={(v) => { setType(v as MovementType); setAnimalId(""); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {availableTypes.map((t) => (
                  <SelectItem key={t} value={t}>{MOVEMENT_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Cantidad ({item.unit}) *</Label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Ej. 5"
            />
          </div>
          {item.category === "FOOD" && type === "ENTRY" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>N° de bolsas</Label>
                <input
                  type="number" min="1" step="1"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={bagCount}
                  onChange={(e) => setBagCount(e.target.value)}
                  placeholder="Ej. 10"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Kg por bolsa</Label>
                <input
                  type="number" min="0.1" step="0.1"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={weightPerBag}
                  onChange={(e) => setWeightPerBag(e.target.value)}
                  placeholder="Ej. 40"
                />
              </div>
            </div>
          )}
          {type === "ENTRY" && (
            <div className="space-y-1.5">
              <Label>Costo unitario (Bs/{item.unit})</Label>
              <input
                type="number" min="0" step="0.01"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={unitCostBob}
                onChange={(e) => setUnitCostBob(e.target.value)}
                placeholder="Para margen de ventas"
              />
            </div>
          )}
          {type === "ANIMAL_TREATMENT" && (
            <>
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
              <div className="space-y-1.5">
                <Label>Diagnóstico</Label>
                <input
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Ej. Infección respiratoria"
                />
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            disabled={!quantity || isNaN(parseFloat(quantity)) || save.isPending}
            onClick={() => save.mutate()}
          >
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
