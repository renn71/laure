"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listPens, moveAnimal } from "../lib/api";
import type { AnimalRow } from "../types";

type Props = { animal: AnimalRow; farmId: string; onClose: () => void; historyOpen: boolean };

export function MoveToPenDialog({ animal, farmId, onClose, historyOpen }: Props) {
  const qc = useQueryClient();
  const [penId, setPenId] = useState<string>(animal.penId ?? "");
  const [notes, setNotes] = useState("");

  const { data: pens = [], isLoading: pensLoading } = useQuery({
    queryKey: ["pens", farmId],
    queryFn: () => listPens(farmId),
  });

  const save = useMutation({
    mutationFn: () =>
      moveAnimal(farmId, animal.id, {
        penId: penId || null,
        ...(notes ? { notes } : {}),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      await qc.invalidateQueries({ queryKey: ["barn", farmId] });
      if (historyOpen) await qc.invalidateQueries({ queryKey: ["animalLocationHistory", farmId, animal.id] });
      toast.success("Animal movido");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const availablePens = pens.filter((p) => p.status !== "maintenance");

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Mover {animal.earTag}</DialogTitle>
          <DialogDescription>
            {animal.pen ? <>Jaula actual: <strong>{animal.pen.code}</strong>. Selecciona el destino.</> : "Selecciona una jaula de destino."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Jaula destino</Label>
            {pensLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-3 animate-spin" />Cargando jaulas⬦</div>
            ) : (
              <Select value={penId || "__none__"} onValueChange={(v) => setPenId(v === "__none__" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Sin jaula" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sin jaula</SelectItem>
                  {availablePens.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.code} {p.status === "occupied" ? "· Ocupada" : "· Vacía"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Motivo del traslado (opcional)</Label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Destete, cambio de etapa⬦"
            />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>Mover</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
