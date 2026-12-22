"use client";

import { useState } from "react";
import { Lock, LockOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { InventorySettingKey, InventorySettings } from "../types";

type Option<V extends string> = { value: V; label: string; hint: string };

type FieldDef =
  | { key: InventorySettingKey; kind: "choice"; title: string; description: string; options: Option<string>[] }
  | { key: InventorySettingKey; kind: "toggle"; title: string; description: string };

const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Operación",
    fields: [
      {
        key: "mobileWarehouseMode",
        kind: "choice",
        title: "Almacén en la app móvil",
        description: "De qué almacén descuentan los tratamientos y salidas registrados por los operarios.",
        options: [
          { value: "DEFAULT", label: "Siempre el principal", hint: "Lo más simple: todo sale del almacén principal." },
          { value: "ASSIGNED", label: "El asignado al usuario", hint: "Usa el almacén donde el operario está asignado." },
          { value: "CHOOSE", label: "Lo elige el usuario", hint: "La app muestra un selector con sus almacenes." },
        ],
      },
      {
        key: "restrictToAssignedWarehouses",
        kind: "toggle",
        title: "Permisos por almacén",
        description: "Quien no es administrador solo puede mover stock de los almacenes que tiene asignados.",
      },
      {
        key: "transferMode",
        kind: "choice",
        title: "Transferencias",
        description: "Cómo llega el stock al almacén de destino.",
        options: [
          { value: "INSTANT", label: "Instantáneas", hint: "Sale y entra en el mismo momento." },
          { value: "WITH_RECEIPT", label: "Con recepción", hint: "Queda en tránsito hasta que el destino confirma." },
        ],
      },
      {
        key: "allowNegativeStock",
        kind: "toggle",
        title: "Permitir stock negativo",
        description: "Si está apagado, se rechazan las salidas que dejarían el almacén en negativo.",
      },
    ],
  },
  {
    title: "Alimento",
    fields: [
      {
        key: "foodStockMode",
        kind: "choice",
        title: "Control del alimento",
        description: "Cómo se relacionan las bolsas con el stock del insumo.",
        options: [
          { value: "DEDUCT_ON_CONSUMPTION", label: "Descontar al dar de comer (recomendado)", hint: "Lo que se registra en el celular baja el stock: en kg resta los kg; por bolsa, resta 1 al vaciarla." },
          { value: "BAGS_ONLY", label: "Solo por bolsas", hint: "El consumo queda en la bolsa y el stock del almacén no baja: las salidas se cargan a mano." },
        ],
      },
    ],
  },
  {
    title: "Valorización",
    fields: [
      {
        key: "valuationMethod",
        kind: "choice",
        title: "Método de costo",
        description: "Con qué costo unitario se calcula el valor del inventario.",
        options: [
          { value: "AVERAGE", label: "Costo promedio", hint: "Promedio ponderado de todas las entradas con costo." },
          { value: "LAST_COST", label: "Último costo", hint: "Costo de la compra o entrada más reciente." },
        ],
      },
      {
        key: "showValuation",
        kind: "toggle",
        title: "Mostrar valor del inventario",
        description: "Muestra el valor en Bs en Existencias y Almacenes (para quien gestiona almacén o finanzas).",
      },
    ],
  },
];

/**
 * Formulario de configuración de inventario.
 * - mode "tenant": la granja edita; las claves bloqueadas por la plataforma aparecen deshabilitadas.
 * - mode "admin": el superadmin edita cualquier clave y decide cuáles bloquear.
 * El estado inicial sale de las props: el padre debe pasar un `key` que cambie cuando lleguen datos nuevos.
 */
export function InventorySettingsForm({
  mode,
  settings,
  locks,
  saving,
  onSave,
}: {
  mode: "tenant" | "admin";
  settings: InventorySettings;
  locks: InventorySettingKey[];
  saving?: boolean;
  onSave: (next: { settings: Partial<InventorySettings>; locks?: InventorySettingKey[] }) => void;
}) {
  const [values, setValues] = useState(settings);
  const [lockSet, setLockSet] = useState<InventorySettingKey[]>(locks);

  const changedKeys = (Object.keys(values) as InventorySettingKey[]).filter((k) => values[k] !== settings[k]);
  const locksChanged = lockSet.slice().sort().join() !== locks.slice().sort().join();
  const dirty = changedKeys.length > 0 || (mode === "admin" && locksChanged);

  function set<K extends InventorySettingKey>(key: K, value: InventorySettings[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }
  function toggleLock(key: InventorySettingKey) {
    setLockSet((l) => (l.includes(key) ? l.filter((k) => k !== key) : [...l, key]));
  }

  function save() {
    const patch = Object.fromEntries(changedKeys.map((k) => [k, values[k]])) as Partial<InventorySettings>;
    onSave(mode === "admin" ? { settings: patch, locks: lockSet } : { settings: patch });
  }

  return (
    <div className="space-y-6">
      {SECTIONS.map((section) => (
        <section key={section.title} className="space-y-3">
          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{section.title}</h3>
          <div className="divide-y rounded-lg border">
            {section.fields.map((field) => {
              const locked = lockSet.includes(field.key);
              const disabled = mode === "tenant" && locked;
              return (
                <div key={field.key} className={cn("space-y-3 p-4", disabled && "opacity-70")}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[13px] font-medium">
                        {field.title}
                        {disabled && <Lock className="size-3 text-muted-foreground" aria-label="Fijado por la plataforma" />}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {field.description}
                        {disabled && " Esta opción la fija la plataforma."}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {mode === "admin" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={cn("size-8", locked && "bg-accent text-foreground")}
                          onClick={() => toggleLock(field.key)}
                          title={locked ? "Bloqueado: la granja no puede cambiarlo" : "Libre: la granja puede cambiarlo"}
                          aria-pressed={locked}
                        >
                          {locked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
                        </Button>
                      )}
                      {field.kind === "toggle" && (
                        <Switch
                          checked={values[field.key] as boolean}
                          onCheckedChange={(v) => set(field.key, v as never)}
                          disabled={disabled}
                        />
                      )}
                    </div>
                  </div>
                  {field.kind === "choice" && (
                    <div className={cn("grid gap-2", field.options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
                      {field.options.map((opt) => {
                        const selected = values[field.key] === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={disabled}
                            onClick={() => set(field.key, opt.value as never)}
                            className={cn(
                              "rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed",
                              selected ? "border-foreground/40 bg-accent" : "hover:border-foreground/20",
                            )}
                            aria-pressed={selected}
                          >
                            <span className="block text-[13px] font-medium">{opt.label}</span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <div className="flex items-center justify-end gap-2">
        {dirty && (
          <Button type="button" variant="ghost" onClick={() => { setValues(settings); setLockSet(locks); }}>
            Descartar
          </Button>
        )}
        <Button type="button" disabled={!dirty || saving} onClick={save}>Guardar cambios</Button>
      </div>
    </div>
  );
}
