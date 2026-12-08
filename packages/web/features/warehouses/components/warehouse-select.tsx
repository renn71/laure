"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { Warehouse } from "../types";

/** Lo mínimo que necesita el selector (sirve tanto para `Warehouse` como para el contexto de inventario). */
export type WarehouseOption = Pick<Warehouse, "id" | "name" | "isDefault"> & { isActive?: boolean };

export const ALL_WAREHOUSES = "__all__";

/** Selector de almacén. Con `allowAll` agrega la opción "Todos los almacenes" (valor `ALL_WAREHOUSES`). */
export function WarehouseSelect({
  warehouses,
  value,
  onChange,
  allowAll = false,
  exclude,
  placeholder = "Seleccionar almacén",
  className,
  disabled,
}: {
  warehouses: WarehouseOption[];
  value: string;
  onChange: (id: string) => void;
  allowAll?: boolean;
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
        {allowAll && <SelectItem value={ALL_WAREHOUSES}>Todos los almacenes</SelectItem>}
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
