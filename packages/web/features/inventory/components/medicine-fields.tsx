"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Datos de la ficha de un medicamento (se guardan en `specs`). */
export const MEDICINE_FIELDS = [
  ["activeIngredient", "Principio activo", "Ej. Amoxicilina"],
  ["route", "Vía de aplicación", "Ej. Intramuscular"],
  ["dose", "Dosis indicada", "Ej. 1 ml por 10 kg"],
  ["registry", "Registro SENASAG del producto", ""],
] as const;

export type MedicineSpecs = Record<string, string>;

export const specsToForm = (specs: Record<string, unknown> | null): MedicineSpecs =>
  Object.fromEntries(MEDICINE_FIELDS.map(([k]) => [k, typeof specs?.[k] === "string" ? (specs[k] as string) : ""]));

export function MedicineFields({ value, onChange }: { value: MedicineSpecs; onChange: (v: MedicineSpecs) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {MEDICINE_FIELDS.map(([k, label, placeholder]) => (
        <div key={k} className="space-y-1.5">
          <Label>{label}</Label>
          <Input value={value[k] ?? ""} placeholder={placeholder} onChange={(e) => onChange({ ...value, [k]: e.target.value })} />
        </div>
      ))}
    </div>
  );
}
