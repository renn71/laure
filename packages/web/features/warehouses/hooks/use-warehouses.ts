"use client";

import { useQuery } from "@tanstack/react-query";
import { getInventoryContext, listWarehouses } from "../lib/api";

/** Almacenes de la granja (activos e inactivos), con el predeterminado primero. */
export function useWarehouses(farmId: string | null | undefined) {
  const query = useQuery({
    enabled: !!farmId,
    queryKey: ["warehouses", farmId],
    queryFn: () => listWarehouses(farmId!),
  });
  const all = query.data ?? [];
  const active = all.filter((w) => w.isActive);
  const defaultWarehouse = all.find((w) => w.isDefault) ?? active[0] ?? null;
  return { ...query, warehouses: all, active, defaultWarehouse };
}

/**
 * Contexto de inventario del usuario: configuración de la granja, almacenes que puede usar (respeta la
 * restricción por almacén) y cuál usar por defecto.
 */
export function useInventoryContext(farmId: string | null | undefined) {
  const query = useQuery({
    enabled: !!farmId,
    queryKey: ["inventory-context", farmId],
    queryFn: () => getInventoryContext(farmId!),
    staleTime: 30_000,
  });
  return { ...query, context: query.data ?? null, settings: query.data?.settings ?? null };
}
