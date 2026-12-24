import { permissionsForPath } from "@/lib/route-access";

/** Pestañas de Configuración. `base` es el prefijo que decide si está activa y qué permiso pide. */
export const SETTINGS_TABS = [
  { label: "Granja", href: "/configuracion/granja", base: "/configuracion/granja" },
  { label: "Funciones", href: "/configuracion/funciones", base: "/configuracion/funciones" },
  { label: "Personal", href: "/configuracion/usuarios", base: "/configuracion/usuarios" },
  { label: "Puestos y permisos", href: "/configuracion/roles", base: "/configuracion/roles" },
  { label: "Registros", href: "/configuracion/registros", base: "/configuracion/registros" },
  { label: "Inventario", href: "/configuracion/inventario", base: "/configuracion/inventario" },
  { label: "Infraestructura", href: "/configuracion/infraestructura/ambientes", base: "/configuracion/infraestructura" },
  { label: "Mi plan", href: "/configuracion/plan", base: "/configuracion/plan" },
];

export type SettingsTab = (typeof SETTINGS_TABS)[number];

/** Pestañas que el usuario puede abrir según sus permisos. */
export function visibleSettingsTabs(canAny: (perms: string[]) => boolean): SettingsTab[] {
  return SETTINGS_TABS.filter((t) => {
    const need = permissionsForPath(t.base);
    return need === null || canAny(need);
  });
}
