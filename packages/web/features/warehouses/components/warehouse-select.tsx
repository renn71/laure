"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Warehouse } from "../types";

/** Lo mínimo que necesita el selector (sirve tanto para `Warehouse` como para el contexto de inventario). */
export type WarehouseOption = Pick<Warehouse, "id" | "name" | "isDefault"> & { isActive?: boolean };

/** Opciones para filtrar por almacén: los activos y, si llegó por la URL, el elegido aunque esté inactivo. */
export const warehouseFilterOptions = (warehouses: WarehouseOption[], selected: string) =>
  warehouses.filter((w) => w.isActive !== false || w.id === selected).map((w) => ({ value: w.id, label: w.name }));

/** Selector de almacén para formularios. Para filtrar listados, `FilterSelect` con `warehouseFilterOptions`. */
export function WarehouseSelect({
  warehouses,
  value,
  onChange,
  exclude,
  placeholder = "Seleccionar almacén",
  className,
  disabled,
}: {
  warehouses: WarehouseOption[];
  value: string;
  onChange: (id: string) => void;
  exclude?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  const options = warehouses.filter((w) => w.isActive !== false && w.id !== exclude);
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={cn("w-full", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((w) => (
          <SelectItem key={w.id} value={w.id}>
            {w.name}
            {w.isDefault && <span className="ml-1.5 text-muted-foreground">· principal</span>}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
