"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Scale, Search, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/data-table-helpers";
import { useAuth } from "@/hooks/use-auth";
import { confirmSettlement, createSettlement, listExecutions } from "../lib/api";

export function SettlementsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const { data: executions = [], isLoading } = useQuery({
    queryKey: ["sale-executions", farmId],
    queryFn: () => listExecutions(farmId),
    enabled: !!farmId,
  });

  const pending = executions.filter((e) => e.status === "DISPATCHED" && !e.settlement);
  const awaitingConfirm = executions.filter((e) => e.settlement?.status === "PENDING");

  const q = search.trim().toLowerCase();
  const filteredPending = q ? pending.filter((e) => e.customer.name.toLowerCase().includes(q)) : pending;
  const filteredAwaiting = q ? awaitingConfirm.filter((e) => e.customer.name.toLowerCase().includes(q)) : awaitingConfirm;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Liquidación matadero</h1>
        <p className="text-sm text-muted-foreground">Peso oficial y monto final de cobro</p>
      </div>

      {(pending.length > 0 || awaitingConfirm.length > 0) && (
        <div className="relative max-w-sm">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          <Input placeholder="Buscar por cliente…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
          {search && <button type="button" onClick={() => setSearch("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-lg border divide-y">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-48" /></div>
              <Skeleton className="h-9 w-40" />
            </div>
          ))}
        </div>
      ) : filteredPending.length === 0 ? (
        <EmptyState
          icon={Scale}
          title={pending.length === 0 ? "Sin liquidaciones pendientes" : "Sin resultados"}
          description={pending.length === 0 ? "Los despachos sin liquidar aparecerán aquí." : "No hay coincidencias con tu búsqueda."}
          hasFilters={pending.length > 0}
          onClear={() => setSearch("")}
        />
      ) : (
        <div className="rounded-lg border divide-y">
          {filteredPending.map((e) => (
            <div key={e.id} className="p-4 flex justify-between items-center">
              <div>
                <p className="font-medium">{e.customer.name}</p>
                <p className="text-sm text-muted-foreground">
                  Granja: {e.farmHeadCount} cab · {e.farmNetWeightKg.toFixed(0)} kg neto · est. {e.estimatedAmountBob.toFixed(2)} Bs
                </p>
              </div>
              <Button onClick={() => setActiveId(e.id)}>Registrar peso matadero</Button>
            </div>
          ))}
        </div>
      )}

      {filteredAwaiting.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-medium">Pendientes de confirmar</h2>
          {filteredAwaiting.map((e) => (
            <ConfirmSettlementRow key={e.id} farmId={farmId} executionId={e.id} amount={e.settlement!.finalAmountBob} />
          ))}
        </div>
      )}
      {activeId && (
        <SettlementDialog farmId={farmId} executionId={activeId} open onClose={() => setActiveId(null)} />
      )}
    </div>
  );
}

function SettlementDialog({ farmId, executionId, open, onClose }: { farmId: string; executionId: string; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [grossKg, setGrossKg] = useState("");
  const [shrinkPct, setShrinkPct] = useState("0");
  const [pricePerKg, setPricePerKg] = useState("");

  const mut = useMutation({
    mutationFn: () => createSettlement(farmId, executionId, {
      settledAt: new Date().toISOString(),
      slaughterhouseGrossWeightKg: parseFloat(grossKg),
      shrinkPct: parseFloat(shrinkPct) || 0,
      officialPricePerKgBob: pricePerKg ? parseFloat(pricePerKg) : undefined,
    }),
    onSuccess: async () => {
      await confirmSettlement(farmId, executionId);
      qc.invalidateQueries({ queryKey: ["sale-executions", farmId] });
      qc.invalidateQueries({ queryKey: ["sales-receivables", farmId] });
      toast.success("Liquidación confirmada — plan de cobro generado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Peso en matadero</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Peso bruto total (kg) *</Label><Input type="number" value={grossKg} onChange={(e) => setGrossKg(e.target.value)} /></div>
          <div><Label>% desbaste matadero</Label><Input type="number" value={shrinkPct} onChange={(e) => setShrinkPct(e.target.value)} /></div>
          <div><Label>Bs/kg oficial (opcional)</Label><Input type="number" value={pricePerKg} onChange={(e) => setPricePerKg(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!grossKg || mut.isPending} onClick={() => mut.mutate()}>{mut.isPending ? "Guardando…" : "Confirmar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmSettlementRow({ farmId, executionId, amount }: { farmId: string; executionId: string; amount: number }) {
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: () => confirmSettlement(farmId, executionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sale-executions", farmId] });
      toast.success("Liquidación confirmada");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="flex justify-between items-center border rounded p-3 text-sm">
      <span>Monto: {amount.toFixed(2)} Bs</span>
      <Button size="sm" disabled={mut.isPending} onClick={() => mut.mutate()}>Confirmar liquidación</Button>
    </div>
  );
}
