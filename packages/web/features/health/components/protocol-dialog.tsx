"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";

import { Callout, FormField, FormGrid } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { listInventory } from "@/features/inventory/lib/api";
import {
  ANCHORS_BY_TARGET, ANCHOR_LABELS, TARGET_LABELS, createHealthProtocol, describeSchedule, updateHealthProtocol,
  type HealthAnchor, type HealthProtocol, type HealthTargetType,
} from "../lib/api";

const EACH: Record<HealthTargetType, string> = { MOTHER: "cada madre", BOAR: "cada verraco", BATCH: "cada lote" };
// Radix avisa "" cuando la lista cambia y el valor elegido todavía no está en ella: hay que ignorarlo.
const NO_ITEM = "none";

/** Alta y edición de un protocolo. Montarlo solo mientras está abierto. */
export function ProtocolDialog({ farmId, protocol, onClose }: { farmId: string; protocol?: HealthProtocol; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(protocol?.name ?? "");
  const [targetType, setTargetType] = useState<HealthTargetType>(protocol?.targetType ?? "MOTHER");
  const [anchor, setAnchor] = useState<HealthAnchor>(protocol?.anchor ?? "DAYS_AFTER_SERVICE");
  const [offsetDays, setOffsetDays] = useState(protocol ? String(protocol.offsetDays) : "");
  const [itemId, setItemId] = useState(protocol?.inventoryItemId ?? "");
  const [notes, setNotes] = useState(protocol?.notes ?? "");

  const { data: items = [] } = useQuery({
    queryKey: ["inventory", farmId, "MEDICINE"],
    queryFn: () => listInventory(farmId, "MEDICINE"),
  });

  const days = Number(offsetDays);
  const repeats = anchor === "EVERY_N_DAYS";
  const validDays = offsetDays !== "" && Number.isInteger(days) && days >= (repeats ? 1 : 0) && days <= 1000;
  const valid = name.trim().length >= 2 && validDays;

  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), targetType, anchor, offsetDays: days, inventoryItemId: itemId || null, notes: notes.trim() || null };
      return protocol ? updateHealthProtocol(farmId, protocol.id, body) : createHealthProtocol(farmId, body);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["health-protocols", farmId] });
      toast.success(protocol ? "Protocolo guardado" : "Protocolo creado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function changeTarget(t: HealthTargetType) {
    setTargetType(t);
    if (!ANCHORS_BY_TARGET[t].includes(anchor)) setAnchor(ANCHORS_BY_TARGET[t][0]);
  }

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{protocol ? "Editar protocolo" : "Nuevo protocolo"}</DialogTitle>
          <DialogDescription>Qué se aplica, a quién y cuándo. Las tareas se crean solas.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid && !save.isPending) save.mutate(); }}>
          <FormField label="Nombre" required htmlFor="protocol-name">
            <Input id="protocol-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Vacuna parvovirus" />
          </FormField>
          <FormGrid>
            <FormField label="Se aplica a" htmlFor="protocol-target">
              <Select value={targetType} onValueChange={(v) => changeTarget(v as HealthTargetType)}>
                <SelectTrigger id="protocol-target"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(TARGET_LABELS) as HealthTargetType[]).map((t) => <SelectItem key={t} value={t}>{TARGET_LABELS[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Producto" htmlFor="protocol-item" hint="Se descuenta del almacén al aplicarlo.">
              <Select value={itemId || NO_ITEM} onValueChange={(v) => { if (v) setItemId(v === NO_ITEM ? "" : v); }}>
                <SelectTrigger id="protocol-item" className="[&>span]:text-left"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ITEM}>Sin producto</SelectItem>
                  {items.map((i) => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
          </FormGrid>
          <div className="grid gap-4 sm:grid-cols-[7rem_1fr]">
            <FormField label={repeats ? "Cada" : "Días"} required htmlFor="protocol-days">
              <Input id="protocol-days" type="number" inputMode="numeric" min={repeats ? 1 : 0} max={1000} value={offsetDays} onChange={(e) => setOffsetDays(e.target.value)} />
            </FormField>
            <FormField label="Cuándo" htmlFor="protocol-anchor">
              <Select value={anchor} onValueChange={(v) => { if (v) setAnchor(v as HealthAnchor); }}>
                <SelectTrigger id="protocol-anchor"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ANCHORS_BY_TARGET[targetType].map((a) => <SelectItem key={a} value={a}>{ANCHOR_LABELS[a]}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
          </div>
          {validDays && (
            <Callout tone="info" icon={<CalendarClock />}>
              Una tarea para {EACH[targetType]}: <strong className="font-semibold">{describeSchedule({ anchor, offsetDays: days }).toLowerCase()}</strong>.
            </Callout>
          )}
          <FormField label="Indicaciones" htmlFor="protocol-notes">
            <Textarea id="protocol-notes" rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Dosis, vía, observaciones del veterinario…" />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={!valid || save.isPending}>{save.isPending ? "Guardando…" : protocol ? "Guardar" : "Crear protocolo"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
