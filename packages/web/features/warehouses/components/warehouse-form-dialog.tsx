"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import type { FarmMembershipRowDto } from "@/features/auth/types";
import { usersCollectionPath } from "@/features/users/lib/paths";
import { createWarehouse, updateWarehouse } from "../lib/api";
import type { Warehouse } from "../types";

const NO_ONE = "__none__";

/** Alta o edición de un almacén. Sin `warehouse` crea uno nuevo. */
export function WarehouseFormDialog({
  farmId,
  warehouse,
  open,
  onOpenChange,
}: {
  farmId: string;
  warehouse?: Warehouse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const qc = useQueryClient();
  const editing = !!warehouse;

  const [name, setName] = useState(warehouse?.name ?? "");
  const [code, setCode] = useState(warehouse?.code ?? "");
  const [location, setLocation] = useState(warehouse?.location ?? "");
  const [description, setDescription] = useState(warehouse?.description ?? "");
  const [responsibleId, setResponsibleId] = useState(warehouse?.responsibleId ?? NO_ONE);
  const [isDefault, setIsDefault] = useState(warehouse?.isDefault ?? false);
  const [memberIds, setMemberIds] = useState<string[]>(warehouse?.members.map((m) => m.id) ?? []);

  // La lista de miembros requiere permiso de usuarios; si no lo tiene, el campo se oculta.
  const { data: members = [] } = useQuery<FarmMembershipRowDto[]>({
    enabled: open,
    queryKey: ["farm", "members", farmId],
    queryFn: async () => {
      const res = await apiFetch(usersCollectionPath("tenant", farmId));
      if (!res.ok) return [];
      return res.json();
    },
  });

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        code: code.trim() || null,
        location: location.trim() || null,
        description: description.trim() || null,
        responsibleId: responsibleId === NO_ONE ? null : responsibleId,
        ...(members.length > 0 ? { memberIds } : {}),
        ...(isDefault && !warehouse?.isDefault ? { isDefault: true } : {}),
      };
      return editing ? updateWarehouse(farmId, warehouse!.id, body) : createWarehouse(farmId, body);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["warehouses", farmId] });
      await qc.invalidateQueries({ queryKey: ["warehouse", farmId] });
      toast.success(editing ? "Almacén actualizado" : "Almacén creado");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Editar almacén" : "Nuevo almacén"}</DialogTitle>
          <DialogDescription>
            {editing ? "Actualiza los datos del almacén." : "Un lugar físico donde guardas insumos, medicinas o alimento."}
          </DialogDescription>
        </DialogHeader>

        <form
          id="warehouse-form"
          className="grid gap-4 py-1"
          onSubmit={(e) => { e.preventDefault(); if (name.trim()) save.mutate(); }}
        >
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <div className="space-y-1.5">
              <Label htmlFor="wh-name">Nombre *</Label>
              <Input id="wh-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Bodega de alimento" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wh-code">Código</Label>
              <Input id="wh-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ALM-02" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wh-location">Ubicación</Label>
            <Input id="wh-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Ej. Galpón 2, sector norte" />
          </div>
          {members.length > 0 && (
            <div className="space-y-1.5">
              <Label>Responsable</Label>
              <Select value={responsibleId} onValueChange={setResponsibleId}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ONE}>Sin responsable</SelectItem>
                  {members.filter((m) => m.isActive).map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>{m.firstName} {m.lastName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {members.length > 0 && (
            <div className="space-y-1.5">
              <Label>Usuarios asignados</Label>
              <p className="text-xs text-muted-foreground">
                Definen el almacén que usa cada operario en la app y, si la granja activa permisos por almacén, dónde puede mover stock.
              </p>
              <div className="max-h-40 space-y-0.5 overflow-y-auto rounded-lg border p-1">
                {members.filter((m) => m.isActive).map((m) => {
                  const checked = memberIds.includes(m.userId);
                  return (
                    <label key={m.userId} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] hover:bg-muted">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) => setMemberIds((prev) => (v ? [...prev, m.userId] : prev.filter((x) => x !== m.userId)))}
                      />
                      <span className="flex-1">{m.firstName} {m.lastName}</span>
                      <span className="text-xs text-muted-foreground">{m.roles.map((r) => r.name).join(", ")}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="wh-desc">Descripción</Label>
            <Textarea id="wh-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Qué se guarda aquí (opcional)" />
          </div>
          {!warehouse?.isDefault && (
            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-3">
              <span>
                <span className="block text-[13px] font-medium">Almacén principal</span>
                <span className="block text-xs text-muted-foreground">Se usa por defecto en compras, movimientos y la app móvil.</span>
              </span>
              <Switch checked={isDefault} onCheckedChange={setIsDefault} />
            </label>
          )}
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="submit" form="warehouse-form" disabled={!name.trim() || save.isPending}>
            {editing ? "Guardar" : "Crear almacén"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
