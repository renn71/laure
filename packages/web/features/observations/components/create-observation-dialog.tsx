"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { useAccess } from "@/features/access/hooks/use-access";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { fileToPhoto } from "@/lib/photo";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listAnimals, listPens } from "@/features/animals/lib/api";
import { OBSERVATION_TYPES, OBSERVATION_TYPE_LABELS } from "../types";
import type { ObservationType } from "../types";
import { createObservation } from "../lib/api";

type Props = { farmId: string };

export function CreateObservationDialog({ farmId }: Props) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  const [type, setType] = useState<ObservationType>("GENERAL");
  const [animalId, setAnimalId] = useState("");
  const [penId, setPenId] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  // La foto no se guarda en el borrador: hay que volver a elegirla.
  const draft = useFormDraft("observations.new", { open, fields: { type: [type, setType], animalId: [animalId, setAnimalId], penId: [penId, setPenId], notes: [notes, setNotes] } });
  const { isOn } = useAccess();

  const { data: animals = [] } = useQuery({
    enabled: open,
    queryKey: ["animals", farmId],
    queryFn: () => listAnimals(farmId),
  });

  const { data: pens = [] } = useQuery({
    enabled: open,
    queryKey: ["pens", farmId],
    queryFn: () => listPens(farmId),
  });

  const save = useMutation({
    mutationFn: async () =>
      createObservation(farmId, {
        type,
        ...(file ? { photo: await fileToPhoto(file) } : {}),
        ...(animalId ? { animalId } : {}),
        ...(penId ? { penId } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      }),
    onSuccess: async () => {
      draft.clear();
      await qc.invalidateQueries({ queryKey: ["observations", farmId] });
      await qc.invalidateQueries({ queryKey: ["alerts", farmId] });
      toast.success("Observación registrada");
      setOpen(false);
      reset();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setType("GENERAL"); setAnimalId(""); setPenId(""); setNotes(""); setFile(null);
  }

  const aliveAnimals = animals.filter((a) => a.status === "ALIVE");

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button size="sm"><Plus className="size-3.5" /><DraftLabel form="observations.new">Nueva observación</DraftLabel></Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Registrar observación</DialogTitle>
          <DialogDescription>Registra lo observado en un animal o jaula.</DialogDescription>
        </DialogHeader>
        <DraftNotice draft={draft} note="Si tenías una foto, vuelve a elegirla." />
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Tipo *</Label>
            <Select value={type} onValueChange={(v) => setType(v as ObservationType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {OBSERVATION_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{OBSERVATION_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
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
            <Label>Jaula (opcional)</Label>
            <Select value={penId || "__none__"} onValueChange={(v) => setPenId(v === "__none__" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="Sin jaula específica" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Sin jaula específica</SelectItem>
                {pens.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.code}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe lo observado…"
            />
          </div>
          {isOn("photos") && (
            <div className="space-y-1.5">
              <Label>Foto (opcional)</Label>
              <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>Registrar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
