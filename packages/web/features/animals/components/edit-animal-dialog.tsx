"use client";

import { Input } from "@/components/ui/input";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { listAnimals, updateAnimal } from "../lib/api";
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
  const [line, setLine] = useState(animal.line ?? "");
  const [sireId, setSireId] = useState(animal.sireId ?? "");
  const [damId, setDamId] = useState(animal.damId ?? "");

  const { data: boars = [] } = useQuery({
    queryKey: ["animals", farmId, "BOAR", "ALIVE"],
    queryFn: () => listAnimals(farmId, { type: "BOAR", status: "ALIVE" }),
  });
  const { data: mothers = [] } = useQuery({
    queryKey: ["animals", farmId, "MOTHER", "ALIVE"],
    queryFn: () => listAnimals(farmId, { type: "MOTHER", status: "ALIVE" }),
  });

  useEffect(() => {
    setBreed(animal.breed ?? "");
    setBirthDate(toDateInput(animal.birthDate));
    setWeight(animal.weight != null ? String(animal.weight) : "");
    setNotes(animal.notes ?? "");
    setLine(animal.line ?? "");
    setSireId(animal.sireId ?? "");
    setDamId(animal.damId ?? "");
  }, [animal]);

  const save = useMutation({
    mutationFn: () =>
      updateAnimal(farmId, animal.id, {
        breed: breed || null,
        birthDate: birthDate ? new Date(birthDate).toISOString() : null,
        weight: weight ? parseFloat(weight) : null,
        notes: notes || null,
        line: line || null,
        sireId: sireId || null,
        damId: damId || null,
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
              <Input
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder="Ej. Landrace"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peso (kg)</Label>
              <Input
                type="number"
                min="0"
                step="0.1"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="0.0"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Fecha de nacimiento</Label>
            <Input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>
          <div className="rounded-md border p-3 space-y-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Genética</p>
            <div className="space-y-1.5">
              <Label>Línea genética</Label>
              <Input
                value={line}
                onChange={(e) => setLine(e.target.value)}
                placeholder="Ej. Línea materna F1"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Padre (verraco)</Label>
                <select className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                  value={sireId}
                  onChange={(e) => setSireId(e.target.value)}
                >
                  <option value="">Desconocido</option>
                  {boars.filter((b) => b.id !== animal.id).map((b) => (
                    <option key={b.id} value={b.id}>{b.earTag}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Madre</Label>
                <select className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
                  value={damId}
                  onChange={(e) => setDamId(e.target.value)}
                >
                  <option value="">Desconocida</option>
                  {mothers.filter((m) => m.id !== animal.id).map((m) => (
                    <option key={m.id} value={m.id}>{m.earTag}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Observaciones</Label>
            <Input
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
