"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { createBatch, createWeaning } from "@/features/batches/lib/api";
import type { PendingWeaning } from "@/features/batches/types";
import type { EnvironmentType, PenRow } from "@/features/infrastructure/types";
import { monitorBatchDefaults } from "../lib/pending-weaning";

type Props = {
  farmId: string;
  environmentId: string;
  environmentType: EnvironmentType;
  pen: PenRow;
  pendingWeanings: PendingWeaning[];
  onClose: () => void;
};

export function MonitorNewBatchDialog({
  farmId,
  environmentId,
  environmentType,
  pen,
  pendingWeanings,
  onClose,
}: Props) {
  const qc = useQueryClient();
  const isNursery = environmentType === "NURSERY";
  const defaults = monitorBatchDefaults(pendingWeanings);

  const [code, setCode] = useState(defaults.code);
  const [quantity, setQuantity] = useState(defaults.quantity);
  const [avgWeight, setAvgWeight] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedWeaningId, setSelectedWeaningId] = useState<string>(
    pendingWeanings.length === 1 ? pendingWeanings[0]!.id : "none",
  );

  useEffect(() => {
    setCode(defaults.code);
    setQuantity(defaults.quantity);
    if (pendingWeanings.length === 1) setSelectedWeaningId(pendingWeanings[0]!.id);
  }, [defaults.code, defaults.quantity, pendingWeanings]);

  const selectedWeaning =
    selectedWeaningId !== "none"
      ? pendingWeanings.find((w) => w.id === selectedWeaningId) ?? null
      : null;

  const mut = useMutation({
    mutationFn: () => {
      const qty = parseInt(quantity, 10);
      const wt = avgWeight ? parseFloat(avgWeight) : undefined;
      if (isNursery) {
        return createWeaning(farmId, {
          code: code.trim(),
          environmentId,
          penId: pen.id,
          quantity: qty,
          avgWeightKg: wt,
          notes: notes.trim() || undefined,
          motherAnimalId: selectedWeaning?.mother.id,
        });
      }
      return createBatch(farmId, {
        code: code.trim(),
        environmentId,
        penId: pen.id,
        origin: "EXTERNAL",
        initialQuantity: qty,
        avgEntryWeightKg: wt,
        notes: notes.trim() || undefined,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["batches", farmId] });
      qc.invalidateQueries({ queryKey: ["pending-weanings", farmId] });
      qc.invalidateQueries({ queryKey: ["barn", farmId] });
      toast.success("Lote creado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = code.trim() !== "" && parseInt(quantity, 10) > 0;

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo lote · {pen.code}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {isNursery && pendingWeanings.length > 0 && (
            <div className="space-y-1.5">
              <Label>Destete pendiente</Label>
              <Select value={selectedWeaningId} onValueChange={setSelectedWeaningId}>
                <SelectTrigger>
                  <SelectValue placeholder="Vincular a camada..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin vincular</SelectItem>
                  {pendingWeanings.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.mother.earTag} · {w.remainingCount} sin lote
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Código del lote *</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Cantidad *</Label>
              <Input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Peso prom. (kg)</Label>
              <Input
                type="number"
                step="0.1"
                value={avgWeight}
                onChange={(e) => setAvgWeight(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={!valid || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Creando..." : "Crear lote"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
