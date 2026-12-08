/**
 * Permiso que exige cada sección del panel. Se usa para el menú lateral y para bloquear la pantalla si alguien
 * entra por URL. La API vuelve a validar todo; esto solo evita mostrar lo que no puede usar.
 * Al agregar un módulo nuevo: añadir aquí su prefijo (y el ítem del menú).
 */
export type RouteAccess = { prefix: string; anyOf: string[] };

export const ROUTE_ACCESS: RouteAccess[] = [
  { prefix: "/monitor", anyOf: ["infrastructure.view"] },
  { prefix: "/animales", anyOf: ["animals.view"] },
  { prefix: "/lotes", anyOf: ["batches.view"] },
  { prefix: "/observaciones", anyOf: ["observations.view"] },
  { prefix: "/bioseguridad", anyOf: ["biosecurity.view", "biosecurity.record"] },
  { prefix: "/reportes/senasag", anyOf: ["reports.view"] },
  { prefix: "/configuracion/granja", anyOf: ["settings.farm"] },
  { prefix: "/medicina", anyOf: ["medicine.view"] },
  { prefix: "/almacen", anyOf: ["warehouse.view"] },
  { prefix: "/clientes", anyOf: ["sales.view"] },
  { prefix: "/ventas", anyOf: ["sales.view"] },
  { prefix: "/reportes", anyOf: ["reports.view", "sales.view"] },
  { prefix: "/finanzas", anyOf: ["finance.view"] },
  { prefix: "/tareas", anyOf: ["tasks.view"] },
  { prefix: "/configuracion/usuarios", anyOf: ["settings.users"] },
  { prefix: "/configuracion/roles", anyOf: ["settings.users"] },
  { prefix: "/configuracion/registros", anyOf: ["settings.farm"] },
  { prefix: "/configuracion/inventario", anyOf: ["settings.farm"] },
  { prefix: "/configuracion/infraestructura", anyOf: ["infrastructure.manage"] },
  { prefix: "/users", anyOf: ["settings.users"] },
  { prefix: "/infraestructura", anyOf: ["infrastructure.manage"] },
  { prefix: "/finanzas/contabilidad", anyOf: ["accounting.view"] },
];

/** Permisos que cubren esa ruta (la regla de prefijo más largo); null = libre para cualquier miembro. */
export function permissionsForPath(pathname: string): string[] | null {
  let best: RouteAccess | null = null;
  for (const r of ROUTE_ACCESS) {
    if ((pathname === r.prefix || pathname.startsWith(r.prefix + "/")) && (!best || r.prefix.length > best.prefix.length)) best = r;
  }
  return best ? best.anyOf : null;
}
