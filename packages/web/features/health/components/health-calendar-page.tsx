"use client";

import { Can } from "@/components/can";
import { PageHeader } from "@/components/ds";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAccess } from "@/features/access/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { listInventory } from "@/features/inventory/lib/api";

import {
  ANCHORS_BY_TARGET,
  ANCHOR_LABELS,
  TARGET_LABELS,
  createHealthProtocol,
  deleteHealthProtocol,
  describeSchedule,
  listHealthProtocols,
  updateHealthProtocol,
  type HealthAnchor,
  type HealthTargetType,
} from "../lib/api";

const selectClass = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-[13px]";

function NewProtocolDialog({ farmId, onClose }: { farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [targetType, setTargetType] = useState<HealthTargetType>("MOTHER");
  const [anchor, setAnchor] = useState<HealthAnchor>("DAYS_AFTER_SERVICE");
  const [offsetDays, setOffsetDays] = useState("");
  const [itemId, setItemId] = useState("");
  const [notes, setNotes] = useState("");

  const { data: items = [] } = useQuery({
    queryKey: ["inventory", farmId, "MEDICINE"],
    queryFn: () => listInventory(farmId, "MEDICINE"),
  });

  const create = useMutation({
    mutationFn: () =>
      createHealthProtocol(farmId, {
        name: name.trim(),
        targetType,
        anchor,
        offsetDays: parseInt(offsetDays, 10),
        inventoryItemId: itemId || null,
        notes: notes.trim() || null,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["health-protocols", farmId] });
      toast.success("Protocolo creado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function changeTarget(t: HealthTargetType) {
    setTargetType(t);
    setAnchor(ANCHORS_BY_TARGET[t][0]);
  }

  const days = parseInt(offsetDays, 10);
  const valid = name.trim().length >= 2 && !isNaN(days) && days >= (anchor === "EVERY_N_DAYS" ? 1 : 0);

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo protocolo sanitario</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nombre *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej: Vacuna parvovirus" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Se aplica a</Label>
              <select className={selectClass} value={targetType} onChange={(e) => changeTarget(e.target.value as HealthTargetType)}>
                {(Object.keys(TARGET_LABELS) as HealthTargetType[]).map((t) => (
                  <option key={t} value={t}>{TARGET_LABELS[t]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Cuándo</Label>
              <select className={selectClass} value={anchor} onChange={(e) => setAnchor(e.target.value as HealthAnchor)}>
                {ANCHORS_BY_TARGET[targetType].map((a) => (
                  <option key={a} value={a}>{ANCHOR_LABELS[a]}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{anchor === "EVERY_N_DAYS" ? "Cada cuántos días *" : "Días *"}</Label>
            <Input type="number" min={anchor === "EVERY_N_DAYS" ? 1 : 0} value={offsetDays} onChange={(e) => setOffsetDays(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Producto del almacén (opcional)</Label>
            <select className={selectClass} value={itemId} onChange={(e) => setItemId(e.target.value)}>
              <option value="">Sin producto</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Indicaciones</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Dosis, vía, observaciones del veterinario…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid || create.isPending} onClick={() => create.mutate()}>Crear</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function HealthCalendarPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { can } = useAccess();
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);

  const { data = [], isLoading } = useQuery({
    queryKey: ["health-protocols", farmId],
    queryFn: () => listHealthProtocols(farmId),
    enabled: !!farmId,
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateHealthProtocol(farmId, id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["health-protocols", farmId] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteHealthProtocol(farmId, id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["health-protocols", farmId] });
      toast.success("Protocolo eliminado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Calendario sanitario"
        description="Define vacunas y desparasitaciones: el sistema crea la tarea para el cuidador cuando se acerca la fecha (hasta 7 días antes). Los protocolos los define tu veterinario."
        actions={<Can permission="medicine.calendar.create"><Button onClick={() => setCreating(true)}>
          <Plus className="size-3.5" /> Nuevo protocolo
        </Button></Can>}
      />

      {isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
          <CalendarClock className="h-8 w-8" />
          <p className="text-sm">Aún no hay protocolos. Crea el primero para recibir las tareas automáticamente.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {data.map((p) => (
            <Card key={p.id} className={p.isActive ? "" : "opacity-60"}>
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{p.name}</span>
                    <Badge variant="outline">{TARGET_LABELS[p.targetType]}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{describeSchedule(p)}</p>
                  {p.notes && <p className="text-xs text-muted-foreground">{p.notes}</p>}
                </div>
                <Switch
                  checked={p.isActive}
                  disabled={!can("medicine.calendar.edit")}
                  onCheckedChange={(v) => toggle.mutate({ id: p.id, isActive: v })}
                  aria-label="Activo"
                />
                {can("medicine.calendar.delete") && <Button
                  size="icon"
                  variant="ghost"
                  title="Eliminar"
                  onClick={() => {
                    if (window.confirm(`¿Eliminar el protocolo "${p.name}"? Las tareas ya creadas se conservan.`)) remove.mutate(p.id);
                  }}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {creating && <NewProtocolDialog farmId={farmId} onClose={() => setCreating(false)} />}
    </div>
  );
}
