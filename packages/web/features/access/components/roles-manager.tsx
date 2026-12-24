"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { createRole, deleteRole, getRoles, updateRole } from "../lib/api";
import type { AccessScope, RoleDto } from "../types";

type Draft = { id: string | null; name: string; description: string; isAdmin: boolean; permissions: string[] };

const emptyDraft = (): Draft => ({ id: null, name: "", description: "", isAdmin: false, permissions: [] });
const fromRole = (r: RoleDto): Draft => ({
  id: r.id,
  name: r.name,
  description: r.description ?? "",
  isAdmin: r.isAdmin,
  permissions: r.permissions,
});

/** Crea y edita los roles (puestos) de una granja: nombre, acceso total o permisos por módulo. */
export function RolesManager({ farmId, scope }: { farmId: string; scope: AccessScope }) {
  const qc = useQueryClient();
  const queryKey = ["access", "roles", scope, farmId];
  const { data, isLoading } = useQuery({ queryKey, queryFn: () => getRoles(scope, farmId) });
  const [draft, setDraft] = useState<Draft | null>(null);

  // Selecciona el primer rol al cargar o al cambiar de granja.
  useEffect(() => {
    setDraft(null);
  }, [farmId]);
  useEffect(() => {
    if (data && !draft) setDraft(data.roles[0] ? fromRole(data.roles[0]) : emptyDraft());
  }, [data, draft]);

  const current = data?.roles.find((r) => r.id === draft?.id) ?? null;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["access", "roles"] });
    qc.invalidateQueries({ queryKey: ["farmMemberships"] });
    qc.invalidateQueries({ queryKey: ["auth", "me"] });
  };

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const body = { name: d.name, description: d.description || null, permissions: d.permissions, isAdmin: d.isAdmin };
      return d.id ? updateRole(scope, farmId, d.id, body) : createRole(scope, farmId, body);
    },
    onSuccess: (role) => {
      toast.success("Rol guardado");
      setDraft(fromRole(role));
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteRole(scope, farmId, id),
    onSuccess: () => {
      toast.success("Rol eliminado");
      setDraft(null);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dirty = useMemo(() => {
    if (!draft) return false;
    if (!current) return draft.name.trim().length > 0;
    return (
      current.name !== draft.name ||
      (current.description ?? "") !== draft.description ||
      current.isAdmin !== draft.isAdmin ||
      current.permissions.slice().sort().join() !== draft.permissions.slice().sort().join()
    );
  }, [current, draft]);

  if (isLoading || !data || !draft) return <Skeleton className="h-72 w-full" />;

  const perms = new Set(draft.permissions);
  const setPerms = (next: Set<string>) => setDraft({ ...draft, permissions: [...next] });
  const togglePerm = (key: string, on: boolean) => {
    const next = new Set(perms);
    if (on) next.add(key);
    else next.delete(key);
    setPerms(next);
  };
  const toggleModule = (keys: string[], on: boolean) => {
    const next = new Set(perms);
    keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
    setPerms(next);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
      <div className="space-y-2">
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={() => setDraft(emptyDraft())}>
          <Plus className="size-3.5" /> Nuevo rol
        </Button>
        <div className="space-y-1">
          {data.roles.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setDraft(fromRole(r))}
              className={cn(
                "flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors",
                draft.id === r.id ? "border-primary-strong bg-primary/20" : "hover:bg-muted/50",
              )}
            >
              <span className="flex items-center gap-1.5 truncate">
                {r.isAdmin && <ShieldCheck className="size-3.5 shrink-0 text-primary-strong" />}
                <span className="truncate">{r.name}</span>
              </span>
              <span className="text-xs text-muted-foreground">{r.members}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1 pt-2">
          <Label className="text-xs text-muted-foreground">Crear desde plantilla</Label>
          <Select
            value=""
            onValueChange={(key) => {
              const t = data.templates.find((x) => x.key === key);
              if (t) setDraft({ id: null, name: t.name, description: t.description, isAdmin: t.isAdmin, permissions: t.permissions });
            }}
          >
            <SelectTrigger className="h-8 text-xs">
              <SelectValue placeholder="Elegir plantilla…" />
            </SelectTrigger>
            <SelectContent>
              {data.templates.map((t) => (
                <SelectItem key={t.key} value={t.key}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-5 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nombre del rol</Label>
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Ej.: Jefe de maternidad" />
            </div>
            <div className="space-y-1.5">
              <Label>Descripción</Label>
              <Textarea rows={1} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="min-h-9" />
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <span>
              <span className="block text-sm font-medium">Acceso total</span>
              <span className="block text-xs text-muted-foreground">
                Puede hacer todo en los módulos de la granja, incluidos los que se agreguen después.
              </span>
            </span>
            <Switch checked={draft.isAdmin} onCheckedChange={(v) => setDraft({ ...draft, isAdmin: v })} />
          </label>

          {draft.isAdmin ? (
            <p className="text-sm text-muted-foreground">Este rol no necesita permisos sueltos: lo puede todo.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-medium">Permisos por módulo</p>
              {data.modules
                .filter((m) => m.permissions.length > 0)
                .map((m) => {
                  const keys = m.permissions.map((p) => p.key);
                  const all = keys.every((k) => perms.has(k));
                  const some = keys.some((k) => perms.has(k));
                  return (
                    <div key={m.key} className="rounded-lg border p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-semibold">{m.label}</span>
                        <button
                          type="button"
                          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                          onClick={() => toggleModule(keys, !all)}
                        >
                          {all ? "Quitar todo" : some ? "Marcar todo" : "Marcar todo"}
                        </button>
                      </div>
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {m.permissions.map((p) => (
                          <label key={p.key} className="flex cursor-pointer items-center gap-2 text-sm">
                            <Checkbox checked={perms.has(p.key)} onCheckedChange={(c) => togglePerm(p.key, c === true)} />
                            {p.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {current?.isSystem && <Badge variant="secondary">Rol base</Badge>}
              {current && <span>{current.members} usuario(s)</span>}
            </div>
            <div className="flex gap-2">
              {current && !current.isSystem && (
                <Button type="button" variant="outline" disabled={remove.isPending} onClick={() => remove.mutate(current.id)}>
                  <Trash2 className="size-3.5" /> Eliminar
                </Button>
              )}
              <Button type="button" disabled={!dirty || draft.name.trim().length < 2 || save.isPending} onClick={() => save.mutate(draft)}>
                Guardar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
