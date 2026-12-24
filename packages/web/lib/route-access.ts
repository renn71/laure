/**
 * Permiso «Ver» que exige cada pantalla del panel. Se usa para el menú lateral y para bloquear la pantalla si alguien
 * entra por URL. La API vuelve a validar todo; esto solo evita mostrar lo que no puede usar.
 * Al agregar una vista nueva: añadir aquí su prefijo (y el ítem del menú).
 */
export type RouteAccess = { prefix: string; anyOf: string[] };

export const ROUTE_ACCESS: RouteAccess[] = [
  { prefix: "/monitor", anyOf: ["infrastructure.monitor.view"] },
  { prefix: "/tareas", anyOf: ["tasks.list.view"] },
  { prefix: "/animales", anyOf: ["animals.mothers.view"] },
  { prefix: "/animales/verracos", anyOf: ["animals.boars.view"] },
  { prefix: "/animales/grupos", anyOf: ["animals.groups.view"] },
  { prefix: "/lotes", anyOf: ["batches.lots.view"] },
  { prefix: "/observaciones", anyOf: ["observations.notes.view"] },
  { prefix: "/medicina", anyOf: ["medicine.items.view"] },
  { prefix: "/medicina/historial", anyOf: ["medicine.treatments.view"] },
  { prefix: "/medicina/calendario", anyOf: ["medicine.calendar.view"] },
  { prefix: "/medicina/diagnostico", anyOf: ["medicine.diagnosis.view"] },
  { prefix: "/bioseguridad", anyOf: ["biosecurity.visits.view", "biosecurity.visits.create", "biosecurity.logs.view", "biosecurity.logs.create"] },
  { prefix: "/almacen", anyOf: ["warehouse.food.view"] },
  { prefix: "/almacen/existencias", anyOf: ["warehouse.stock.view"] },
  { prefix: "/almacen/movimientos", anyOf: ["warehouse.movements.view"] },
  { prefix: "/almacen/transferencias", anyOf: ["warehouse.transfers.view"] },
  { prefix: "/almacen/conteos", anyOf: ["warehouse.counts.view"] },
  { prefix: "/almacen/almacenes", anyOf: ["warehouse.places.view"] },
  { prefix: "/ventas/simple", anyOf: ["sales.quick.view"] },
  { prefix: "/ventas/pedidos", anyOf: ["sales.orders.view"] },
  { prefix: "/ventas/despachos", anyOf: ["sales.dispatch.view"] },
  { prefix: "/ventas/liquidaciones", anyOf: ["sales.settlements.view"] },
  { prefix: "/ventas/cobros", anyOf: ["sales.receivables.view"] },
  { prefix: "/clientes", anyOf: ["sales.customers.view"] },
  { prefix: "/finanzas", anyOf: ["finance.overview.view"] },
  { prefix: "/finanzas/caja", anyOf: ["finance.cash.view"] },
  { prefix: "/finanzas/gastos", anyOf: ["finance.expenses.view"] },
  { prefix: "/finanzas/compras", anyOf: ["finance.purchases.view"] },
  { prefix: "/finanzas/por-pagar", anyOf: ["finance.payables.view"] },
  { prefix: "/finanzas/proveedores", anyOf: ["finance.suppliers.view"] },
  { prefix: "/finanzas/cobranzas", anyOf: ["finance.receivables.view"] },
  { prefix: "/finanzas/contabilidad", anyOf: ["accounting.books.view"] },
  { prefix: "/reportes", anyOf: ["reports.mothers.view", "reports.boars.view", "reports.mortality.view", "reports.benchmark.view", "sales.margin.view"] },
  { prefix: "/reportes/senasag", anyOf: ["reports.senasag.view"] },
  { prefix: "/configuracion/granja", anyOf: ["settings.farm.view"] },
  { prefix: "/configuracion/funciones", anyOf: ["settings.farm.view"] },
  { prefix: "/configuracion/registros", anyOf: ["settings.farm.view"] },
  { prefix: "/configuracion/inventario", anyOf: ["settings.farm.view"] },
  { prefix: "/configuracion/usuarios", anyOf: ["settings.users.view"] },
  { prefix: "/users", anyOf: ["settings.users.view"] },
  { prefix: "/configuracion/roles", anyOf: ["settings.roles.view"] },
  { prefix: "/configuracion/plan", anyOf: ["settings.plan.view"] },
  { prefix: "/configuracion/infraestructura", anyOf: ["infrastructure.setup.view"] },
  { prefix: "/infraestructura", anyOf: ["infrastructure.setup.view"] },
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
