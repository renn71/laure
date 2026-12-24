"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { completeTask, taskNeedsTreatment, type FarmTask, type TaskTreatment } from "../lib/api";

/**
 * Completar una tarea. Si es una vacunación con producto pide la cantidad, para descontarla del almacén y dejarla
 * en el historial; hay que dibujar `dialog` en la pantalla.
 */
export function useCompleteTask(farmId: string) {
  const qc = useQueryClient();
  const [task, setTask] = useState<FarmTask | null>(null);
  const [qty, setQty] = useState("");

  const mutation = useMutation({
    mutationFn: ({ id, treatment }: { id: string; treatment?: TaskTreatment }) => completeTask(farmId, id, undefined, treatment),
    onSuccess: (_d, v) => {
      toast.success(v.treatment ? "Tarea completada y tratamiento registrado" : "Tarea completada");
      setTask(null);
      setQty("");
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const complete = (t: FarmTask) => {
    if (!taskNeedsTreatment(t)) return mutation.mutate({ id: t.id });
    setQty(t.dose ? String(t.dose) : "");
    setTask(t);
  };

  const dialog = (
    <Dialog open={!!task} onOpenChange={(v) => { if (!v) setTask(null); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Registrar vacunación</DialogTitle></DialogHeader>
        {task && (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              {task.inventoryItem?.name} en {task.batch ? `el lote ${task.batch.code}` : `el animal ${task.animal?.earTag}`}.
              Se descuenta del almacén y queda en el historial sanitario.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="treat-qty">Cantidad aplicada ({task.inventoryItem?.unit}) *</Label>
              <Input id="treat-qty" type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={mutation.isPending} onClick={() => task && mutation.mutate({ id: task.id })}>
            Completar sin registrar
          </Button>
          <Button
            disabled={!(Number(qty) > 0) || mutation.isPending}
            onClick={() => task && mutation.mutate({ id: task.id, treatment: { quantity: Number(qty) } })}
          >
            {mutation.isPending ? "Guardando…" : "Completar y registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { complete, pending: mutation.isPending, dialog };
}
