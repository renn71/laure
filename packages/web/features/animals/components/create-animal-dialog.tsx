"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { Input } from "@/components/ui/input";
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
import { useAccess } from "@/features/access/hooks/use-access";
import { ANIMAL_TYPE_LABELS, ANIMAL_TYPES, animalView } from "../types";
import type { AnimalType } from "../types";

type Props = { farmId: string; onCreated: () => void };

export function CreateAnimalDialog({ farmId, onCreated }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const [earTag, setEarTag] = useState("");
  const { can } = useAccess();
  const types = ANIMAL_TYPES.filter((t) => can(`${animalView(t)}.create`));
  const [pickedType, setType] = useState<AnimalType>("PIGLET");
  const type = types.includes(pickedType) ? pickedType : (types[0] ?? pickedType);
  const [penId, setPenId] = useState<string>("");
  const [breed, setBreed] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");
  const [purchased, setPurchased] = useState(false);
  const [purchaseCost, setPurchaseCost] = useState("");
  const [originFarmName, setOriginFarmName] = useState("");
  const [entryGmaNumber, setEntryGmaNumber] = useState("");

  const draft = useFormDraft("animals.new", {
    open,
    fields: {
      earTag: [earTag, setEarTag], type: [pickedType, setType], penId: [penId, setPenId], breed: [breed, setBreed], birthDate: [birthDate, setBirthDate], weight: [weight, setWeight], notes: [notes, setNotes],
      purchased: [purchased, setPurchased], purchaseCost: [purchaseCost, setPurchaseCost], originFarmName: [originFarmName, setOriginFarmName], entryGmaNumber: [entryGmaNumber, setEntryGmaNumber],
    },
  });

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
        ...(purchased
          ? {
              origin: "PURCHASED" as const,
              ...(Number(purchaseCost) > 0 ? { purchaseCostBob: Number(purchaseCost) } : {}),
              ...(originFarmName.trim() ? { originFarmName } : {}),
              ...(entryGmaNumber.trim() ? { entryGmaNumber } : {}),
            }
          : {}),
      }),
    onSuccess: async () => {
      draft.clear();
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
    setPurchased(false); setPurchaseCost(""); setOriginFarmName(""); setEntryGmaNumber("");
  }

  const availablePens = pens.filter((p) => p.status !== "maintenance");

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="size-3.5" /><DraftLabel form="animals.new">Nuevo animal</DraftLabel></Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Registrar animal</DialogTitle>
          <DialogDescription>Ingresa los datos del nuevo animal. El número de oreja debe ser único en esta granja.</DialogDescription>
        </DialogHeader>
        <DraftNotice draft={draft} />
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Nº oreja *</Label>
              <Input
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
                  {types.map((t) => (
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
              <Input
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder="Ej. Landrace"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peso inicial (kg)</Label>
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
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={purchased} onChange={(e) => setPurchased(e.target.checked)} className="size-4 accent-primary" />
              Comprado (no nació en la granja)
            </label>
            {purchased && (
              <div className="space-y-1.5">
                <Label>Costo de compra (Bs)</Label>
                <Input type="number" min="0" step="0.01" value={purchaseCost} onChange={(e) => setPurchaseCost(e.target.value)} placeholder="0.00" />
              </div>
            )}
            {purchased && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Granja de origen</Label>
                  <Input value={originFarmName} onChange={(e) => setOriginFarmName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Nº de guía (GMA)</Label>
                  <Input value={entryGmaNumber} onChange={(e) => setEntryGmaNumber(e.target.value)} />
                </div>
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Observaciones</Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas adicionales…"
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
