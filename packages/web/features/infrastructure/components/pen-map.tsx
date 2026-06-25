"use client";

import { useState } from "react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { updatePen } from "@/features/infrastructure/lib/api";
import type { BarnDetail, PenRow, PenStatus } from "@/features/infrastructure/types";
import { PEN_STATUS_LABELS } from "@/features/infrastructure/types";

const STATUS_STYLES: Record<PenStatus, string> = {
  empty: "bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-700",
  occupied: "bg-green-100 border-green-400 hover:bg-green-200 text-green-900",
  maintenance: "bg-amber-100 border-amber-400 hover:bg-amber-200 text-amber-900",
};

type PenDialogProps = {
  pen: PenRow;
  farmId: string;
  onClose: () => void;
};

function PenDialog({ pen, farmId, onClose }: PenDialogProps) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<PenStatus>(pen.status);
  const [notes, setNotes] = useState(pen.notes ?? "");

  const save = useMutation({
    mutationFn: () => updatePen(farmId, pen.id, { status, notes: notes || null }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["barn", farmId, pen.barnId] });
      toast.success("Jaula actualizada");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Jaula {pen.code}</DialogTitle>
          <DialogDescription>Fila {pen.row} · Columna {pen.col} � actualiza estado u observaciones.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Estado</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as PenStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PEN_STATUS_LABELS) as PenStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>{PEN_STATUS_LABELS[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <input
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Observaciones⬦"
            />
          </div>
          <div className="rounded-md bg-muted px-3 py-2">
            <p className="font-mono text-xs">Código QR: <strong>{pen.code}</strong></p>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
          <Button type="button" onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type PenMapProps = {
  barn: BarnDetail;
  farmId: string;
};

export function PenMap({ barn, farmId }: PenMapProps) {
  const [selected, setSelected] = useState<PenRow | null>(null);

  const grid: (PenRow | null)[][] = Array.from({ length: barn.rows }, (_, r) =>
    Array.from({ length: barn.cols }, (_, c) => {
      const row = r + 1;
      const col = c + 1;
      return barn.pens.find((p) => p.row === row && p.col === col) ?? null;
    }),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        {(Object.entries(PEN_STATUS_LABELS) as [PenStatus, string][]).map(([s, label]) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-sm border ${STATUS_STYLES[s]}`} />
            {label}
          </span>
        ))}
      </div>

      <div className="overflow-x-auto">
        <div className="inline-block min-w-full">
          {grid.map((rowPens, ri) => (
            <div key={ri} className="flex gap-1 mb-1">
              {rowPens.map((pen, ci) =>
                pen ? (
                  <button
                    key={ci}
                    type="button"
                    title={`${pen.code} · ${PEN_STATUS_LABELS[pen.status]}`}
                    onClick={() => setSelected(pen)}
                    className={`flex h-12 w-16 flex-col items-center justify-center rounded border text-[10px] font-medium transition-colors ${STATUS_STYLES[pen.status]}`}
                  >
                    <span>R{pen.row}C{pen.col}</span>
                  </button>
                ) : (
                  <div key={ci} className="h-12 w-16 rounded border border-dashed border-slate-200" />
                ),
              )}
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <PenDialog pen={selected} farmId={farmId} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}
