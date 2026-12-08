"use client";

import type { PropsWithChildren, ReactNode } from "react";

import { useAccess } from "@/features/access/hooks/use-access";

/**
 * Muestra su contenido solo si el usuario tiene alguno de los permisos. Oculta acciones que la API
 * rechazaría (la API sigue validando todo); `fallback` permite mostrar algo en su lugar.
 */
export function Can({ permission, fallback = null, children }: PropsWithChildren<{ permission: string | string[]; fallback?: ReactNode }>) {
  const { ready, canAny } = useAccess();
  if (!ready) return null;
  return canAny(Array.isArray(permission) ? permission : [permission]) ? <>{children}</> : <>{fallback}</>;
}
