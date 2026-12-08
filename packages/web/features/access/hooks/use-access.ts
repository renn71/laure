"use client";

import { useAuth } from "@/hooks/use-auth";

/**
 * Módulos y permisos del usuario en su granja activa. El superadmin de plataforma lo ve todo (no opera granjas).
 * `ready` es false mientras carga la sesión, para no ocultar menús por un parpadeo.
 */
export function useAccess() {
  const { user } = useAuth();
  const isSuperAdmin = user?.platformLevel === "superadmin";
  const access = user?.access ?? null;

  return {
    ready: !!user,
    isSuperAdmin,
    isAdmin: isSuperAdmin || !!access?.isAdmin,
    roles: access?.roles ?? [],
    can: (permission: string) => isSuperAdmin || !!access?.permissions.includes(permission),
    canAny: (permissions: string[]) => isSuperAdmin || permissions.some((p) => access?.permissions.includes(p)),
    hasModule: (key: string) => isSuperAdmin || !!access?.modules.includes(key),
    /** Función de detalle encendida en la granja (ver Configuración → Funciones). */
    isOn: (feature: string) => access?.features?.[feature] !== false,
  };
}
