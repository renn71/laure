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
  { prefix: "/configuracion/funciones", anyOf: ["settings.farm"] },
  { prefix: "/configuracion/registros", anyOf: ["settings.farm"] },
  { prefix: "/configuracion/inventario", anyOf: ["settings.farm"] },
  { prefix: "/configuracion/infraestructura", anyOf: ["infrastructure.manage"] },
  { prefix: "/configuracion/plan", anyOf: ["settings.farm"] },
  { prefix: "/users", anyOf: ["settings.users"] },
  { prefix: "/infraestructura", anyOf: ["infrastructure.manage"] },
  { prefix: "/finanzas/contabilidad", anyOf: ["accounting.view"] },
];

/** Secciones que dependen de una función de la granja (Configuración → Funciones). `exact` no incluye subrutas. */
const ROUTE_FEATURES: { path: string; feature: string; exact?: boolean }[] = [
  { path: "/almacen", feature: "feedBags", exact: true },
  { path: "/almacen/transferencias", feature: "multiWarehouse" },
  { path: "/almacen/almacenes", feature: "multiWarehouse" },
  { path: "/almacen/conteos", feature: "counts" },
  { path: "/medicina/calendario", feature: "healthCalendar" },
  { path: "/medicina/diagnostico", feature: "diagnosis" },
  { path: "/animales/grupos", feature: "serviceGroups" },
  { path: "/finanzas/caja", feature: "cash" },
  { path: "/finanzas/por-pagar", feature: "debts" },
  { path: "/finanzas/cobranzas", feature: "debts" },
  { path: "/reportes/senasag", feature: "senasag" },
  { path: "/ventas/simple", feature: "quickSale" },
  { path: "/ventas/pedidos", feature: "fullSales" },
  { path: "/ventas/despachos", feature: "fullSales" },
  { path: "/ventas/liquidaciones", feature: "fullSales" },
];

export function featureForPath(pathname: string): string | null {
  const hit = ROUTE_FEATURES.find((r) => pathname === r.path || (!r.exact && pathname.startsWith(r.path + "/")));
  return hit?.feature ?? null;
}

/** Permisos que cubren esa ruta (la regla de prefijo más largo); null = libre para cualquier miembro. */
export function permissionsForPath(pathname: string): string[] | null {
  let best: RouteAccess | null = null;
  for (const r of ROUTE_ACCESS) {
    if ((pathname === r.prefix || pathname.startsWith(r.prefix + "/")) && (!best || r.prefix.length > best.prefix.length)) best = r;
  }
  return best ? best.anyOf : null;
}
