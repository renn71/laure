"use client";

import { useState } from "react";
import type { ComponentType } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Layers, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Separator } from "@/components/ui/separator";
import { apiFetch } from "@/lib/api";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import type { MeResponse } from "@/features/auth/types";
import {
  createBarn,
  createEnvironment,
  deleteBarn,
  deleteEnvironment,
  getBarn,
  listBarns,
  listEnvironments,
  updateBarn,
  updateEnvironment,
} from "@/features/infrastructure/lib/api";
import { PenMap } from "@/features/infrastructure/components/pen-map";
import type { BarnSummary, EnvironmentSummary, EnvironmentType } from "@/features/infrastructure/types";
import { ENV_TYPE_LABELS, ENV_TYPES } from "@/features/infrastructure/types";

type Tab = "environments" | "barns" | "map";

// ���� Confirm Delete Dialog ����������������������������������������������������������������������������������������������������������

function ConfirmDelete({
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
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>Cancelar</Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Eliminar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ���� Create/Edit Environment Dialog ����������������������������������������������������������������������������������������

function EnvDialog({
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
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<EnvironmentType>(initial?.type ?? "MATERNITY");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  function reset() { setName(initial?.name ?? ""); setType(initial?.type ?? "MATERNITY"); setNotes(initial?.notes ?? ""); }

  const save = useMutation({
    mutationFn: () =>
      initial
        ? updateEnvironment(farmId, initial.id, { name, type, notes: notes || undefined })
        : createEnvironment(farmId, { name, type, notes: notes || undefined }),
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
            <Label>Nombre</Label>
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
          <Button type="button" onClick={() => save.mutate()} disabled={!name || save.isPending}>
            {save.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            {initial ? "Guardar" : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ���� Create/Edit Barn Dialog ������������������������������������������������������������������������������������������������������

function BarnDialog({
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
  const [name, setName] = useState(initial?.name ?? "");
  const [envId, setEnvId] = useState(initial?.environmentId ?? environments[0]?.id ?? "");
  const [rows, setRows] = useState(initial?.rows ?? 4);
  const [cols, setCols] = useState(initial?.cols ?? 5);
  const [notes, setNotes] = useState(initial?.notes ?? "");

  function reset() {
    setName(initial?.name ?? "");
    setEnvId(initial?.environmentId ?? environments[0]?.id ?? "");
    setRows(initial?.rows ?? 4);
    setCols(initial?.cols ?? 5);
    setNotes(initial?.notes ?? "");
  }

  const isEdit = !!initial;

  const save = useMutation({
    mutationFn: () =>
      isEdit
        ? updateBarn(farmId, initial!.id, { name, notes: notes || undefined })
        : createBarn(farmId, { name, environmentId: envId, rows, cols, notes: notes || undefined }),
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
            <Label>Nombre</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Galpón 1⬦" />
          </div>
          {!isEdit && (
            <div className="space-y-1.5">
              <Label>Ambiente</Label>
              <Select value={envId} onValueChange={setEnvId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar⬦" /></SelectTrigger>
                <SelectContent>
                  {environments.map((e) => (
                    <SelectItem key={e.id} value={e.id}>{e.name} ({ENV_TYPE_LABELS[e.type]})</SelectItem>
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
          <Button type="button" onClick={() => save.mutate()} disabled={!name || (!isEdit && !envId) || save.isPending}>
            {save.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            {isEdit ? "Guardar" : "Crear"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ���� Main Page ����������������������������������������������������������������������������������������������������������������������������������

export function InfrastructurePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("environments");
  const [selectedBarnId, setSelectedBarnId] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<{ type: "env" | "barn"; id: string; name: string } | null>(null);

  const { data: me, isLoading: loadingMe } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;
  const isAdmin = !!me && (
    me.platformLevel === "superadmin" ||
    (!!farmId && me.memberships.some((m) => m.farmId === farmId && m.role === "FARM_ADMIN"))
  );

  const { data: environments = [], refetch: refetchEnvs } = useQuery({
    enabled: !!farmId,
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId!),
  });

  const { data: barns = [], refetch: refetchBarns } = useQuery({
    enabled: !!farmId,
    queryKey: ["barns", farmId],
    queryFn: () => listBarns(farmId!),
  });

  const { data: selectedBarn } = useQuery({
    enabled: !!farmId && !!selectedBarnId,
    queryKey: ["barn", farmId, selectedBarnId],
    queryFn: () => getBarn(farmId!, selectedBarnId!),
  });

  const delEnv = useMutation({
    mutationFn: (id: string) => deleteEnvironment(farmId!, id),
    onSuccess: async () => {
      toast.success("Ambiente eliminado");
      setConfirmDel(null);
      await refetchEnvs();
      await qc.invalidateQueries({ queryKey: ["barns", farmId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delBarn = useMutation({
    mutationFn: (id: string) => deleteBarn(farmId!, id),
    onSuccess: async () => {
      toast.success("Galpón eliminado");
      setConfirmDel(null);
      if (selectedBarnId === confirmDel?.id) { setSelectedBarnId(null); }
      await refetchBarns();
      await qc.invalidateQueries({ queryKey: ["environments", farmId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const refreshAll = () => {
    void refetchEnvs();
    void refetchBarns();
    void qc.invalidateQueries({ queryKey: ["barn", farmId] });
  };

  if (loadingMe) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Cargando⬦
      </div>
    );
  }

  if (!me) { router.replace("/login"); return null; }

  if (!farmId) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground text-sm">Sin granja activa. Selecciona una granja primero.</p>
        </CardContent>
      </Card>
    );
  }

  const tabs: { id: Tab; label: string; icon?: ComponentType<{ className?: string }> }[] = [
    { id: "environments", label: "Ambientes", icon: Layers },
    { id: "barns", label: "Galpones", icon: Building2 },
    { id: "map", label: "Mapa de jaulas" },
  ];

  return (
    <div className="mx-auto flex flex-col gap-6">

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Infraestructura</h1>
          <p className="text-muted-foreground text-sm">Ambientes, galpones y mapa de jaulas.</p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            {tab === "environments" && (
              <EnvDialog farmId={farmId} onDone={refreshAll}>
                <Button type="button"><Plus className="mr-2 size-4" /> Nuevo ambiente</Button>
              </EnvDialog>
            )}
            {tab === "barns" && (
              <BarnDialog farmId={farmId} environments={environments} onDone={refreshAll}>
                <Button type="button" disabled={environments.length === 0}>
                  <Plus className="mr-2 size-4" /> Nuevo galpón
                </Button>
              </BarnDialog>
            )}
          </div>
        )}
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b">
        {tabs.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            type="button"
            variant={tab === id ? "secondary" : "ghost"}
            size="sm"
            className="-mb-px rounded-b-none"
            onClick={() => setTab(id)}
          >
            {Icon && <Icon className="mr-1.5 size-4" />}
            {label}
          </Button>
        ))}
      </div>

      {/* ���� Environments ���� */}
      {tab === "environments" && (
        <div className="space-y-3">
          {environments.length === 0 && (
            <Card><CardContent className="pt-6">
              <p className="text-muted-foreground text-sm">Sin ambientes.{isAdmin ? " Crea el primero." : ""}</p>
            </CardContent></Card>
          )}
          {environments.map((env) => (
            <Card key={env.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
                <div>
                  <CardTitle className="text-base">{env.name}</CardTitle>
                  <CardDescription>{ENV_TYPE_LABELS[env.type]}</CardDescription>
                </div>
                {isAdmin && (
                  <div className="flex gap-1 shrink-0">
                    <EnvDialog farmId={farmId} initial={env} onDone={refreshAll}>
                      <Button type="button" variant="ghost" size="icon">
                        <Pencil className="size-4" />
                      </Button>
                    </EnvDialog>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setConfirmDel({ type: "env", id: env.id, name: env.name ?? "" })}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                )}
              </CardHeader>
              <CardContent className="text-sm">
                {env.notes && <p className="text-muted-foreground mb-2">{env.notes}</p>}
                <p>{env.barns.length} galpón(es)</p>
                {env.barns.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {env.barns.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => { setSelectedBarnId(b.id); setTab("map"); }}
                        className="rounded-md border bg-muted px-2 py-1 text-xs hover:bg-accent"
                      >
                        {b.name} ({b.rows}�{b.cols})
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ���� Barns ���� */}
      {tab === "barns" && (
        <div className="space-y-3">
          {environments.length === 0 && (
            <Card><CardContent className="pt-6">
              <p className="text-muted-foreground text-sm">Primero crea un ambiente en la pestaña "Ambientes".</p>
            </CardContent></Card>
          )}
          {environments.length > 0 && barns.length === 0 && (
            <Card><CardContent className="pt-6">
              <p className="text-muted-foreground text-sm">Sin galpones.{isAdmin ? " Crea el primero." : ""}</p>
            </CardContent></Card>
          )}
          {barns.map((barn) => (
            <Card key={barn.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
                <div>
                  <CardTitle className="text-base">{barn.name}</CardTitle>
                  <CardDescription>
                    {barn.environment.name} · {barn.rows} filas � {barn.cols} columnas · {barn._count.pens} jaulas
                  </CardDescription>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => { setSelectedBarnId(barn.id); setTab("map"); }}
                  >
                    Ver mapa
                  </Button>
                  {isAdmin && (
                    <>
                      <BarnDialog farmId={farmId} environments={environments} initial={barn} onDone={refreshAll}>
                        <Button type="button" variant="ghost" size="icon">
                          <Pencil className="size-4" />
                        </Button>
                      </BarnDialog>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setConfirmDel({ type: "barn", id: barn.id, name: barn.name ?? "" })}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </>
                  )}
                </div>
              </CardHeader>
              {barn.notes && (
                <CardContent className="pt-0 text-muted-foreground text-sm">{barn.notes}</CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* ���� Map ���� */}
      {tab === "map" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Label className="shrink-0">Galpón</Label>
            <Select value={selectedBarnId ?? ""} onValueChange={setSelectedBarnId}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Seleccionar galpón⬦" />
              </SelectTrigger>
              <SelectContent>
                {barns.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name} � {b.environment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Separator />
          {!selectedBarnId && (
            <p className="text-muted-foreground text-sm">Selecciona un galpón para ver el mapa de jaulas.</p>
          )}
          {selectedBarnId && !selectedBarn && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Cargando mapa⬦
            </div>
          )}
          {selectedBarn && (
            <div className="space-y-2">
              <p className="font-medium text-sm">
                {selectedBarn.name} · {selectedBarn.environment.name} ·{" "}
                {selectedBarn.rows} � {selectedBarn.cols} ({selectedBarn.pens.length} jaulas)
              </p>
              <PenMap barn={selectedBarn} farmId={farmId} />
            </div>
          )}
        </div>
      )}

      {/* Confirm delete dialog */}
      {confirmDel && (
        <ConfirmDelete
          open
          title={`Eliminar ${confirmDel.type === "env" ? "ambiente" : "galpón"}`}
          description={`¿Eliminar "${confirmDel.name}"? ${
            confirmDel.type === "env"
              ? "Se eliminarán todos sus galpones y jaulas."
              : "Se eliminarán todas sus jaulas."
          } Esta acción no se puede deshacer.`}
          onConfirm={() => {
            if (confirmDel.type === "env") delEnv.mutate(confirmDel.id);
            else delBarn.mutate(confirmDel.id);
          }}
          isPending={delEnv.isPending || delBarn.isPending}
          onClose={() => setConfirmDel(null)}
        />
      )}
    </div>
  );
}
