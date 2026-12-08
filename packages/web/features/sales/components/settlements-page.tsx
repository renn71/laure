"use client";

import { Can } from "@/components/can";
import { PageHeader } from "@/components/ds";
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
import { confirmSettlement, createSettlement, listExecutions, voidExecution } from "../lib/api";

export function SettlementsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const [activeId, setActiveId] = useState<string | null>(null);
  const [voidId, setVoidId] = useState<string | null>(null);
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
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Liquidación matadero"
        description="Peso oficial y monto final de cobro"
      />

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
              <Can permission="sales.settle">
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setVoidId(e.id)}>Anular</Button>
                <Button onClick={() => setActiveId(e.id)}>Registrar peso matadero</Button>
              </div>
              </Can>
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
      {voidId && <VoidDialog farmId={farmId} executionId={voidId} onClose={() => setVoidId(null)} />}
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

function VoidDialog({ farmId, executionId, onClose }: { farmId: string; executionId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [reason, setReason] = useState("");
  const mut = useMutation({
    mutationFn: () => voidExecution(farmId, executionId, reason.trim()),
    onSuccess: () => {
      ["sale-executions", "sales-orders", "batches", "batch-detail"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      toast.success("Despacho anulado: las cabezas volvieron a sus lotes");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Anular despacho</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">
          Las cabezas vuelven a sus lotes y el pedido queda listo para despachar de nuevo. Si un lote se había cerrado
          por esta venta, vuelve a estar activo sin jaula asignada.
        </p>
        <div className="space-y-1.5">
          <Label htmlFor="void-reason">Motivo *</Label>
          <Input id="void-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej. cantidad mal cargada" maxLength={300} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button variant="destructive" disabled={reason.trim().length < 3 || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Anulando…" : "Anular despacho"}
          </Button>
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
      <Can permission="sales.settle">
        <Button size="sm" disabled={mut.isPending} onClick={() => mut.mutate()}>Confirmar liquidación</Button>
      </Can>
    </div>
  );
}
