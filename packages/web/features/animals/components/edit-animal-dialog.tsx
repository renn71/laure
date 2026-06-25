"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { updateAnimal } from "../lib/api";
import type { AnimalRow } from "../types";
import { ANIMAL_TYPE_LABELS } from "../types";

type Props = { animal: AnimalRow; farmId: string; onClose: () => void };

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function EditAnimalDialog({ animal, farmId, onClose }: Props) {
  const qc = useQueryClient();
  const [breed, setBreed] = useState(animal.breed ?? "");
  const [birthDate, setBirthDate] = useState(toDateInput(animal.birthDate));
  const [weight, setWeight] = useState(animal.weight != null ? String(animal.weight) : "");
  const [notes, setNotes] = useState(animal.notes ?? "");

  useEffect(() => {
    setBreed(animal.breed ?? "");
    setBirthDate(toDateInput(animal.birthDate));
    setWeight(animal.weight != null ? String(animal.weight) : "");
    setNotes(animal.notes ?? "");
  }, [animal]);

  const save = useMutation({
    mutationFn: () =>
      updateAnimal(farmId, animal.id, {
        breed: breed || null,
        birthDate: birthDate ? new Date(birthDate).toISOString() : null,
        weight: weight ? parseFloat(weight) : null,
        notes: notes || null,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      toast.success("Animal actualizado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Editar {animal.earTag}</DialogTitle>
          <DialogDescription>{ANIMAL_TYPE_LABELS[animal.type]} � modifica los datos editables del animal.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="rounded-md bg-muted px-3 py-2 text-sm">
            <span className="text-muted-foreground">Nº oreja: </span><strong>{animal.earTag}</strong>
            <span className="ml-4 text-muted-foreground">Tipo: </span><strong>{ANIMAL_TYPE_LABELS[animal.type]}</strong>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Raza</Label>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder="Ej. Landrace"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peso (kg)</Label>
              <input
                type="number"
                min="0"
                step="0.1"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="0.0"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Fecha de nacimiento</Label>
            <input
              type="date"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Observaciones</Label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas adicionales⬦"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
