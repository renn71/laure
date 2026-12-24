"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAccess } from "@/features/access/hooks/use-access";
import { AddMovementDialog } from "@/features/inventory/components/add-movement-dialog";
import { listInventory } from "@/features/inventory/lib/api";
import { ApiError } from "@/lib/api";
import { completeTask, taskNeedsTreatment, type FarmTask, type TaskTreatment } from "../lib/api";

/**
 * Completar una tarea. Si es una vacunación con producto pide la cantidad, para descontarla del almacén y dejarla
 * en el historial; hay que dibujar `dialog` en la pantalla.
 */
export function useCompleteTask(farmId: string) {
  const qc = useQueryClient();
  const [task, setTask] = useState<FarmTask | null>(null);
  const [qty, setQty] = useState("");
  /** Mensaje de la API cuando el almacén no tiene lo que se aplicó. */
  const [shortage, setShortage] = useState<string | null>(null);
  const [loadingStock, setLoadingStock] = useState(false);
  const { can } = useAccess();
  const canLoad = can("warehouse.movements.create");
  const { data: items = [] } = useQuery({ queryKey: ["inventory", farmId], queryFn: () => listInventory(farmId), enabled: !!shortage && canLoad });
  const item = items.find((i) => i.id === task?.inventoryItem?.id);

  const close = () => {
    setTask(null);
    setQty("");
    setShortage(null);
  };

  const mutation = useMutation({
    mutationFn: ({ id, treatment }: { id: string; treatment?: TaskTreatment }) => completeTask(farmId, id, undefined, treatment),
    onSuccess: (_d, v) => {
      toast.success(v.treatment ? "Tarea completada y tratamiento registrado" : "Tarea completada");
      close();
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.code === "INSUFFICIENT_STOCK") setShortage(e.message);
      else toast.error(e.message);
    },
  });

  const complete = (t: FarmTask) => {
    if (!taskNeedsTreatment(t)) return mutation.mutate({ id: t.id });
    setQty(t.dose ? String(t.dose) : "");
    setTask(t);
  };

  const dialog = (
    <>
    <Dialog open={!!task} onOpenChange={(v) => { if (!v) close(); }}>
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
              <Input id="treat-qty" type="number" min="0" step="any" value={qty} onChange={(e) => { setQty(e.target.value); setShortage(null); }} />
            </div>
            {shortage && (
              <div role="alert" className="space-y-2 rounded-lg bg-warning-soft p-3 text-warning-soft-foreground">
                <p>
                  {shortage}. Si ya la aplicaste, regístrala sin descontar: queda en el historial y cuenta el tiempo de retiro.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ id: task.id, treatment: { quantity: Number(qty), withoutStock: true } })}
                  >
                    Registrar sin descontar
                  </Button>
                  {canLoad && (
                    <Button size="sm" variant="outline" disabled={!item} onClick={() => setLoadingStock(true)}>Cargar al almacén</Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={mutation.isPending} onClick={() => task && mutation.mutate({ id: task.id })}>
            Completar sin registrar
          </Button>
          <Button
            disabled={!(Number(qty) > 0) || !!shortage || mutation.isPending}
            onClick={() => task && mutation.mutate({ id: task.id, treatment: { quantity: Number(qty) } })}
          >
            {mutation.isPending ? "Guardando…" : "Completar y registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    {loadingStock && item && (
      <AddMovementDialog
        open
        onOpenChange={(v) => { if (!v) { setLoadingStock(false); setShortage(null); } }}
        farmId={farmId}
        item={item}
        isAdmin
        initial={{ type: "ENTRY" }}
      />
    )}
    </>
  );

  return { complete, pending: mutation.isPending, dialog };
}
