"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccess } from "@/features/access/hooks/use-access";
import { listInventory } from "@/features/inventory/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { closeLot, createLot, listLots } from "../lib/api";

const EMPTY = { itemId: "", lotNumber: "", expiresAt: "" };

export function ExpiryLotsCard() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { canAny } = useAccess();
  const canManage = canAny(["warehouse.manage"]);
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);

  const { data: lots = [] } = useQuery({ queryKey: ["inventory-lots", farmId], queryFn: () => listLots(farmId), enabled: !!farmId });
  const { data: items = [] } = useQuery({
    queryKey: ["inventory", farmId, "for-lots"],
    queryFn: () => listInventory(farmId),
    enabled: !!farmId && canManage,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["inventory-lots", farmId] });
  const onError = (e: Error) => toast.error(e.message);
  const add = useMutation({
    mutationFn: () => createLot(farmId, { ...form, expiresAt: `${form.expiresAt}T12:00:00Z` }),
    onSuccess: () => {
      setForm(EMPTY);
      refresh();
    },
    onError,
  });
  const close = useMutation({ mutationFn: (id: string) => closeLot(farmId, id), onSuccess: refresh, onError });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Vencimientos</CardTitle>
        <CardDescription>Lotes de medicamentos, vacunas y alimento. Se avisa 30 días antes de vencer.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {canManage && (
          <div className="grid items-end gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Producto</Label>
              <Select value={form.itemId} onValueChange={(itemId) => setForm({ ...form, itemId })}>
                <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                <SelectContent>
                  {items.filter((i) => i.category !== "TOOL").map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Nº de lote</Label>
              <Input value={form.lotNumber} onChange={(e) => setForm({ ...form, lotNumber: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Vence</Label>
              <Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </div>
            <Button disabled={add.isPending || !form.itemId || !form.lotNumber.trim() || !form.expiresAt} onClick={() => add.mutate()}>
              Agregar
            </Button>
          </div>
        )}
        {lots.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin lotes registrados.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {lots.map((l) => {
              const days = Math.ceil((new Date(l.expiresAt).getTime() - Date.now()) / 86400000);
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    {l.item.name} · lote {l.lotNumber}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={days < 0 ? "text-destructive" : days <= 30 ? "text-amber-600" : "text-muted-foreground"}>
                      {new Date(l.expiresAt).toLocaleDateString("es-BO")}
                      {days < 0 ? " (vencido)" : ""}
                    </span>
                    {canManage && (
                      <Button size="sm" variant="outline" disabled={close.isPending} onClick={() => close.mutate(l.id)}>Terminado</Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
