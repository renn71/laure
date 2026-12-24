"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { DataSurface, RowActions, SectionHeading } from "@/components/ds";
import { Switch } from "@/components/ui/switch";
import { useAccess } from "@/features/access/hooks/use-access";
import { cn } from "@/lib/utils";
import { TARGET_LABELS, deleteHealthProtocol, describeSchedule, updateHealthProtocol, type HealthProtocol, type HealthTargetType } from "../lib/api";

/** Protocolos agrupados por a quién se aplican, con encendido, edición y baja. */
export function ProtocolList({ farmId, protocols, onEdit }: { farmId: string; protocols: HealthProtocol[]; onEdit: (p: HealthProtocol) => void }) {
  const qc = useQueryClient();
  const { canAny } = useAccess();
  const canManage = canAny(["medicine.calendar.edit"]);
  const refresh = () => qc.invalidateQueries({ queryKey: ["health-protocols", farmId] });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updateHealthProtocol(farmId, id, { isActive }),
    onSuccess: (_d, v) => { void refresh(); toast.success(v.isActive ? "Protocolo encendido" : "Protocolo pausado: no crea más tareas"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteHealthProtocol(farmId, id),
    onSuccess: () => { void refresh(); toast.success("Protocolo eliminado"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const groups = (Object.keys(TARGET_LABELS) as HealthTargetType[])
    .map((t) => ({ t, rows: protocols.filter((p) => p.targetType === t) }))
    .filter((g) => g.rows.length > 0);

  return (
    <div className="flex flex-col gap-5">
      {groups.map((g) => (
        <section key={g.t} className="flex flex-col gap-2">
          <SectionHeading title={TARGET_LABELS[g.t]} />
          <DataSurface className="bg-card">
            <ul className="divide-y">
              {g.rows.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-3 pl-4 pr-2">
                  <div className={cn("grid min-w-0 flex-1 gap-x-4 gap-y-0.5 md:grid-cols-[1fr_16rem] md:items-center", !p.isActive && "opacity-55")}>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{p.name}</p>
                      {p.notes && <p className="text-xs text-muted-foreground">{p.notes}</p>}
                    </div>
                    <p className="text-[13px] text-muted-foreground">{describeSchedule(p)}{!p.isActive && " · Pausado"}</p>
                  </div>
                  {canManage && (
                    <Switch
                      checked={p.isActive}
                      disabled={toggle.isPending && toggle.variables?.id === p.id}
                      onCheckedChange={(v) => toggle.mutate({ id: p.id, isActive: v })}
                      aria-label={`${p.name}: ${p.isActive ? "activo" : "pausado"}`}
                    />
                  )}
                  <RowActions
                    actions={[
                      { label: "Editar", icon: <Pencil />, primary: true, permission: "medicine.calendar.edit", onSelect: () => onEdit(p) },
                      {
                        label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "medicine.calendar.delete", onSelect: () => remove.mutate(p.id),
                        confirm: { title: "Eliminar protocolo", description: `Se eliminará "${p.name}". Las tareas ya creadas se conservan.` },
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          </DataSurface>
        </section>
      ))}
    </div>
  );
}
