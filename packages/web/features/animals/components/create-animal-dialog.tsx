"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createAnimal, listPens } from "../lib/api";
import { ANIMAL_TYPE_LABELS, ANIMAL_TYPES } from "../types";
import type { AnimalType } from "../types";

type Props = { farmId: string; onCreated: () => void };

export function CreateAnimalDialog({ farmId, onCreated }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const [earTag, setEarTag] = useState("");
  const [type, setType] = useState<AnimalType>("PIGLET");
  const [penId, setPenId] = useState<string>("");
  const [breed, setBreed] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");

  const { data: pens = [] } = useQuery({
    enabled: open,
    queryKey: ["pens", farmId],
    queryFn: () => listPens(farmId),
  });

  const save = useMutation({
    mutationFn: () =>
      createAnimal(farmId, {
        earTag,
        type,
        ...(penId ? { penId } : {}),
        ...(breed ? { breed } : {}),
        ...(birthDate ? { birthDate: new Date(birthDate).toISOString() } : {}),
        ...(weight ? { weight: parseFloat(weight) } : {}),
        ...(notes ? { notes } : {}),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      if (penId) await qc.invalidateQueries({ queryKey: ["barn", farmId] });
      toast.success("Animal registrado");
      setOpen(false);
      reset();
      onCreated();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setEarTag(""); setType("PIGLET"); setPenId(""); setBreed("");
    setBirthDate(""); setWeight(""); setNotes("");
  }

  const availablePens = pens.filter((p) => p.status !== "maintenance");

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="mr-1 size-4" />Nuevo animal</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Registrar animal</DialogTitle>
          <DialogDescription>Ingresa los datos del nuevo animal. El número de oreja debe ser único en esta granja.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Nº oreja *</Label>
              <input
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={earTag}
                onChange={(e) => setEarTag(e.target.value)}
                placeholder="Ej. M-001"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo *</Label>
              <Select value={type} onValueChange={(v) => setType(v as AnimalType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ANIMAL_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{ANIMAL_TYPE_LABELS[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Jaula (opcional)</Label>
            <Select value={penId || "__none__"} onValueChange={(v) => setPenId(v === "__none__" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Sin jaula asignada" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Sin jaula</SelectItem>
                {availablePens.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.code}</SelectItem>
                ))}
              </SelectContent>
            </Select>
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
              <Label>Peso inicial (kg)</Label>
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
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="button" disabled={!earTag.trim() || save.isPending} onClick={() => save.mutate()}>
            Registrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
