"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Can } from "@/components/can";
import { ConfirmDialog } from "@/components/ds";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { useAccess } from "../hooks/use-access";
import { createRole, deleteRole, getRoles, updateRole } from "../lib/api";
import type { AccessScope, RoleDto, RolesPayload } from "../types";
import { PermissionMatrix } from "./permission-matrix";

type Draft = { id: string | null; name: string; description: string; isAdmin: boolean; permissions: string[] };

const emptyDraft = (): Draft => ({ id: null, name: "", description: "", isAdmin: false, permissions: [] });
const fromRole = (r: RoleDto): Draft => ({
  id: r.id,
  name: r.name,
  description: r.description ?? "",
  isAdmin: r.isAdmin,
  permissions: r.permissions,
});
const same = (a: Draft, b: Draft) =>
  a.name === b.name && a.description === b.description && a.isAdmin === b.isAdmin && [...a.permissions].sort().join() === [...b.permissions].sort().join();

/** Puestos de una granja: nombre y qué pantallas puede ver, crear, editar o eliminar cada uno. */
export function RolesManager({ farmId, scope }: { farmId: string; scope: AccessScope }) {
  const { data, isLoading, error } = useQuery({ queryKey: ["access", "roles", scope, farmId], queryFn: () => getRoles(scope, farmId) });
  if (error) return <p className="text-sm text-destructive">{(error as Error).message}</p>;
  if (isLoading || !data) return <Skeleton className="h-72 w-full" />;
  return <Manager key={farmId} farmId={farmId} scope={scope} data={data} />;
}

function Manager({ farmId, scope, data }: { farmId: string; scope: AccessScope; data: RolesPayload }) {
  const qc = useQueryClient();
  const { can, isAdmin: actorIsAdmin } = useAccess();
  // `null` = aún no se tocó nada: se muestra el primer puesto tal como está guardado.
  const [edited, setDraft] = useState<Draft | null>(null);
  const [next, setNext] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState(false);

  const draft = edited ?? (data.roles[0] ? fromRole(data.roles[0]) : emptyDraft());
  const current = data.roles.find((r) => r.id === draft.id) ?? null;
  const dirty = current ? !same(fromRole(current), draft) : draft.name.trim().length > 0 || draft.permissions.length > 0;

  const mayWrite = draft.id ? can("settings.roles.edit") : can("settings.roles.create");
  // Solo un administrador cambia un puesto con acceso total (la API también lo exige).
  const locked = !mayWrite || (!actorIsAdmin && !!current?.isAdmin);

  const go = (d: Draft) => (dirty ? setNext(d) : setDraft(d));

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["access", "roles"] });
    void qc.invalidateQueries({ queryKey: ["farmMemberships"] });
    void qc.invalidateQueries({ queryKey: ["auth", "me"] });
    void qc.invalidateQueries({ queryKey: ["me"] });
  };

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const body = { name: d.name.trim(), description: d.description.trim() || null, permissions: d.permissions, isAdmin: d.isAdmin };
      return d.id ? updateRole(scope, farmId, d.id, body) : createRole(scope, farmId, body);
    },
    onSuccess: (role) => {
      toast.success("Puesto guardado");
      setDraft(fromRole(role));
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteRole(scope, farmId, id),
    onSuccess: () => {
      toast.success("Puesto eliminado");
      setDeleting(false);
      setDraft(null);
      refresh();
    },
    onError: (e: Error) => { setDeleting(false); toast.error(e.message); },
  });

  const modules = data.modules.filter((m) => m.views.length > 0);
  const granted = new Set(draft.permissions);
  const screens = modules.flatMap((m) => m.views).filter((v) => granted.has(`${v.key}.view`)).length;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <div className="min-w-0 space-y-3 lg:sticky lg:top-0">
        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {data.roles.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={draft.id === r.id}
              onClick={() => { if (draft.id !== r.id) go(fromRole(r)); }}
              className={cn(
                "flex shrink-0 items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors",
                draft.id === r.id ? "border-primary-strong bg-primary/20 font-medium" : "hover:bg-muted/50",
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5">
                {r.isAdmin && <ShieldCheck className="size-3.5 shrink-0 text-primary-strong" />}
                <span className="truncate">{r.name}</span>
              </span>
              <span className="text-xs tabular-nums text-muted-foreground" title="Personas con este puesto">{r.members}</span>
            </button>
          ))}
        </div>
        <Can permission="settings.roles.create">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            <Button type="button" variant="outline" size="sm" onClick={() => go(emptyDraft())}>
              <Plus className="size-3.5" /> Nuevo puesto
            </Button>
            <Select
              value=""
              onValueChange={(key) => {
                const t = data.templates.find((x) => x.key === key);
                if (t) go({ id: null, name: t.name, description: t.description, isAdmin: t.isAdmin, permissions: t.permissions });
              }}
            >
              <SelectTrigger className="h-8 text-xs" aria-label="Empezar con un ejemplo">
                <SelectValue placeholder="Usar un ejemplo…" />
              </SelectTrigger>
              <SelectContent>
                {data.templates.filter((t) => actorIsAdmin || !t.isAdmin).map((t) => (
                  <SelectItem key={t.key} value={t.key}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Can>
      </div>

      <Card className="min-w-0">
        <CardContent className="space-y-5 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Nombre del puesto</Label>
              <Input id="role-name" disabled={locked} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ej.: Jefe de maternidad" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-description">Descripción</Label>
              <Input id="role-description" disabled={locked} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Qué hace en la granja" />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <span>
              <span className="block text-sm font-medium">Acceso total</span>
              <span className="block text-xs text-muted-foreground">Ve y hace todo en la granja, también lo que se agregue después. Dáselo solo al dueño o administrador.</span>
            </span>
            <Switch checked={draft.isAdmin} disabled={locked || !actorIsAdmin} onCheckedChange={(v) => setDraft({ ...draft, isAdmin: v })} />
          </label>

          {!draft.isAdmin && (
            <div className="space-y-3">
              <div>
                <p className="text-sm font-medium">Qué puede ver y hacer</p>
                <p className="text-xs text-muted-foreground">
                  {screens === 0 ? "Por ahora no ve ninguna pantalla. " : `Ve ${screens} ${screens === 1 ? "pantalla" : "pantallas"}. `}
                  Lo que no marques no le aparece en la web ni en el celular.
                </p>
              </div>
              <PermissionMatrix
                modules={modules}
                value={draft.permissions}
                onChange={(permissions) => setDraft({ ...draft, permissions })}
                canGrant={(k) => actorIsAdmin || can(k)}
                disabled={locked}
              />
            </div>
          )}

          <div className="sticky -bottom-4 -mx-4 md:-bottom-6 -mb-4 flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t bg-card px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {dirty ? <span className="font-medium text-foreground">Cambios sin guardar</span> : (
                <>
                  {current?.isSystem && <Badge variant="secondary">Puesto base</Badge>}
                  {current && <span>{current.members === 1 ? "1 persona" : `${current.members} personas`}</span>}
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {current && !current.isSystem && !locked && can("settings.roles.delete") && (
                <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setDeleting(true)}>
                  <Trash2 className="size-3.5" /> Eliminar
                </Button>
              )}
              {current && !dirty && !current.isAdmin && can("settings.roles.create") && (
                <Button type="button" variant="outline" onClick={() => setDraft({ ...draft, id: null, name: `${draft.name} (copia)` })}>
                  <Copy className="size-3.5" /> Duplicar
                </Button>
              )}
              {dirty && (
                <Button type="button" variant="outline" onClick={() => setDraft(current ? fromRole(current) : null)}>Descartar</Button>
              )}
              {!locked && (
                <Button type="button" disabled={!dirty || draft.name.trim().length < 2 || save.isPending} onClick={() => save.mutate(draft)}>
                  Guardar
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {next && (
        <ConfirmDialog
          title="Tienes cambios sin guardar"
          description={`Si sigues, se pierde lo que cambiaste en “${draft.name.trim() || "el puesto nuevo"}”.`}
          confirmLabel="Salir sin guardar"
          onConfirm={() => { setDraft(next); setNext(null); }}
          onClose={() => setNext(null)}
        />
      )}
      {deleting && current && (
        <ConfirmDialog
          title={`¿Eliminar el puesto “${current.name}”?`}
          description="Solo se puede si nadie lo tiene asignado."
          confirmLabel="Eliminar"
          pending={remove.isPending}
          onConfirm={() => remove.mutate(current.id)}
          onClose={() => setDeleting(false)}
        />
      )}
    </div>
  );
}
