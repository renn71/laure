"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { addWeight, deleteWeight, listWeights } from "../lib/api";
import type { WeightRecord } from "../types";

type Props = { farmId: string; animalId: string; isAdmin: boolean };

export function AnimalWeightHistory({ farmId, animalId, isAdmin }: Props) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");

  const { data: records = [], isLoading } = useQuery<WeightRecord[]>({
    queryKey: ["weights", farmId, animalId],
    queryFn: () => listWeights(farmId, animalId),
  });

  const add = useMutation({
    mutationFn: () => addWeight(farmId, animalId, { weight: parseFloat(weight), notes: notes.trim() || undefined }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["weights", farmId, animalId] });
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      toast.success("Peso registrado");
      setWeight(""); setNotes(""); setShowForm(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: (wid: string) => deleteWeight(farmId, animalId, wid),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["weights", farmId, animalId] });
      await qc.invalidateQueries({ queryKey: ["animals", farmId] });
      toast.success("Peso eliminado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" /> Cargando pesos…
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {records.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin registros de peso.</p>
      ) : (
        <div className="divide-y rounded-md border text-sm">
          {records.map((r) => (
            <div key={r.id} className="flex items-center justify-between px-3 py-1.5">
              <div>
                <span className="font-medium">{r.weight} kg</span>
                {r.notes && <span className="ml-2 text-xs text-muted-foreground">{r.notes}</span>}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {new Date(r.recordedAt).toLocaleDateString("es-BO")}
                </span>
                {isAdmin && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 w-6 p-0"
                    disabled={del.isPending}
                    onClick={() => del.mutate(r.id)}
                  >
                    <Trash2 className="size-3 text-destructive" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm ? (
        <div className="space-y-2 rounded-md border bg-muted/30 p-3">
          <div className="space-y-1">
            <Label className="text-xs">Peso (kg) *</Label>
            <input
              type="number"
              step="0.1"
              min="0"
              className="w-full rounded border border-input bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="Ej. 85.5"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Notas (opcional)</Label>
            <input
              className="w-full rounded border border-input bg-background px-2 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. pesado antes del destete"
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!weight || isNaN(parseFloat(weight)) || add.isPending}
              onClick={() => add.mutate()}
            >
              {add.isPending ? <Loader2 className="size-3 animate-spin" /> : "Guardar"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowForm(false); setWeight(""); setNotes(""); }}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setShowForm(true)}>
          <Plus className="mr-1 size-3" /> Registrar peso
        </Button>
      )}
    </div>
  );
}
