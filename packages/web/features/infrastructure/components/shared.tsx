"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  createBarn,
  createEnvironment,
  updateBarn,
  updateEnvironment,
} from "@/features/infrastructure/lib/api";
import type { BarnSummary, EnvironmentSummary, EnvironmentType } from "@/features/infrastructure/types";
import { ENV_TYPE_LABELS, ENV_TYPES } from "@/features/infrastructure/types";

// ���� Confirm Delete ������������������������������������������������������������������������������������������������������������������������

export function ConfirmDelete({
  open,
  title,
  description,
  onConfirm,
  isPending,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  onConfirm: () => void;
  isPending: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
            Cancelar
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Eliminar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ���� Environment Dialog ����������������������������������������������������������������������������������������������������������������

export function EnvDialog({
  farmId,
  initial,
  onDone,
  children,
}: {
  farmId: string;
  initial?: EnvironmentSummary;
  onDone: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(initial?.code ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<EnvironmentType>(initial?.type ?? "MATERNITY");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  function reset() {
    setCode(initial?.code ?? "");
    setName(initial?.name ?? "");
    setType(initial?.type ?? "MATERNITY");
    setNotes(initial?.notes ?? "");
  }

  const save = useMutation({
    mutationFn: () =>
      initial
        ? updateEnvironment(farmId, initial.id, { code, name: name || undefined, type, notes: notes || undefined })
        : createEnvironment(farmId, { code, name: name || undefined, type, notes: notes || undefined }),
    onSuccess: () => {
      toast.success(initial ? "Ambiente actualizado" : "Ambiente creado");
      setOpen(false);
      if (!initial) reset();
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{initial ? "Editar ambiente" : "Nuevo ambiente"}</DialogTitle>
          <DialogDescription>
            {initial ? "Actualiza el nombre, tipo o notas." : "Crea un área física de la granja."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Código</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="AMB-01⬦" maxLength={20} />
          </div>
          <div className="space-y-1.5">
            <Label>Nombre (opcional)</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Maternidad A⬦" />
          </div>
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <Select value={type} onValueChange={(v) => setType(v as EnvironmentType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ENV_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>{ENV_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Notas (opcional)</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Descripción⬦" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button type="button" onClick={() => save.mutate()} disabled={!code || save.isPending}>
            {save.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {initial ? "Guardar" : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ���� Barn Dialog ������������������������������������������������������������������������������������������������������������������������������

export function BarnDialog({
  farmId,
  environments,
  initial,
  onDone,
  children,
}: {
  farmId: string;
  environments: EnvironmentSummary[];
  initial?: BarnSummary;
  onDone: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(initial?.code ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [envId, setEnvId] = useState(initial?.environmentId ?? environments[0]?.id ?? "");
  const [rows, setRows] = useState(initial?.rows ?? 4);
  const [cols, setCols] = useState(initial?.cols ?? 5);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const isEdit = !!initial;

  function reset() {
    setCode(initial?.code ?? "");
    setName(initial?.name ?? "");
    setEnvId(initial?.environmentId ?? environments[0]?.id ?? "");
    setRows(initial?.rows ?? 4);
    setCols(initial?.cols ?? 5);
    setNotes(initial?.notes ?? "");
  }

  const save = useMutation({
    mutationFn: () =>
      isEdit
        ? updateBarn(farmId, initial!.id, { code, name: name || undefined, notes: notes || undefined })
        : createBarn(farmId, { code, name: name || undefined, environmentId: envId, rows, cols, notes: notes || undefined }),
    onSuccess: () => {
      toast.success(isEdit ? "Galpón actualizado" : `Galpón creado con ${rows * cols} jaulas`);
      setOpen(false);
      if (!isEdit) reset();
      onDone();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar galpón" : "Nuevo galpón"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Actualiza nombre o notas. Las jaulas no se modifican."
              : "Define filas y columnas para generar las jaulas automáticamente."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Código</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="GAL-01⬦" maxLength={20} />
          </div>
          <div className="space-y-1.5">
            <Label>Nombre (opcional)</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Galpón principal⬦" />
          </div>
          {!isEdit && (
            <div className="space-y-1.5">
              <Label>Ambiente</Label>
              <Select value={envId} onValueChange={setEnvId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar⬦" /></SelectTrigger>
                <SelectContent>
                  {environments.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.code}{e.name ? ` - ${e.name}` : ""} ({ENV_TYPE_LABELS[e.type]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {!isEdit && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Filas</Label>
                  <Input type="number" min={1} max={30} value={rows} onChange={(e) => setRows(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Columnas</Label>
                  <Input type="number" min={1} max={30} value={cols} onChange={(e) => setCols(Number(e.target.value))} />
                </div>
              </div>
              <p className="text-muted-foreground text-xs">
                Se crearán <strong>{rows * cols} jaulas</strong> ({rows} � {cols}) automáticamente.
              </p>
            </>
          )}
          <div className="space-y-1.5">
            <Label>Notas (opcional)</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Descripción⬦" />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button
            type="button"
            onClick={() => save.mutate()}
            disabled={!code || (!isEdit && !envId) || save.isPending}
          >
            {save.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            {isEdit ? "Guardar" : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
