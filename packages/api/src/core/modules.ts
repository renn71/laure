/**
 * Catálogo de módulos, vistas y permisos de la plataforma.
 *
 * Es la única fuente de verdad: la API, la web y la app leen de aquí (vía `/auth/me`, `/admin/catalog`
 * y `/farms/:farmId/roles`). Cada módulo tiene vistas (las pantallas del menú) y cada vista sus acciones:
 * ver, crear, editar, eliminar y, si hace falta, otras propias (pesar, cerrar, ver costos…).
 *
 * Para agregar una vista: 1) una entrada aquí, 2) sus rutas en `route-permissions.ts`,
 * 3) (web) su prefijo en `lib/route-access.ts` y el ítem del menú.
 * Las granjas con una lista explícita de módulos no reciben uno nuevo hasta que el superadmin lo active;
 * los roles con `isAdmin` ganan sus permisos automáticamente.
 */

export type ModuleGroup = "produccion" | "salud" | "comercial" | "sistema";

export type PermissionDef = {
  /** `${módulo}.${vista}.${acción}`, p. ej. "finance.expenses.create". */
  key: string;
  action: string;
  /** Qué permite, escrito para quien arma el puesto. */
  label: string;
};

export type ViewDef = { key: string; label: string; permissions: PermissionDef[] };

export type ModuleDef = {
  key: string;
  label: string;
  description: string;
  group: ModuleGroup;
  /** Siempre activo en todas las granjas; no se puede desactivar. */
  core?: boolean;
  /** Se incluye cuando la granja no tiene lista explícita de módulos. */
  defaultEnabled: boolean;
  /** Módulos que deben estar activos para que este funcione. */
  dependsOn?: string[];
  views: ViewDef[];
  permissions: PermissionDef[];
};

/**
 * Permisos anteriores (por módulo, "finance.view") → los de ahora. Los puestos guardados con claves viejas se
 * traducen al leerlos, así nadie pierde ni gana acceso. `mirror`: al revés, la clave vieja se sigue informando
 * a las apps instaladas que solo conocen esas.
 */
const FROM_LEGACY = new Map<string, Set<string>>();
const MIRROR = new Map<string, string>();

type Action = {
  action: string;
  label: string;
  /** Clave anterior equivalente. */
  was?: string;
  /** Otras claves anteriores que ya lo incluían. */
  also?: string[];
};
const act = (action: string, label: string, was?: string, also?: string[]): Action => ({ action, label, was, also });

type ViewInput = { key: string; label: string; actions: Action[] };
const view = (key: string, label: string, ...actions: Action[]): ViewInput => ({ key, label, actions });

function mod(def: Omit<ModuleDef, "views" | "permissions"> & { views: ViewInput[] }): ModuleDef {
  const views = def.views.map((v) => ({
    key: `${def.key}.${v.key}`,
    label: v.label,
    permissions: v.actions.map((a) => {
      const key = `${def.key}.${v.key}.${a.action}`;
      for (const old of [a.was, ...(a.also ?? [])]) {
        if (!old) continue;
        if (!FROM_LEGACY.has(old)) FROM_LEGACY.set(old, new Set());
        FROM_LEGACY.get(old)!.add(key);
      }
      if (a.was) MIRROR.set(key, a.was);
      return { key, action: a.action, label: a.label };
    }),
  }));
  return { ...def, views, permissions: views.flatMap((v) => v.permissions) };
}

export const MODULES: ModuleDef[] = [
  mod({
    key: "dashboard",
    label: "Panel",
    description: "Resumen general de la granja.",
    group: "produccion",
    core: true,
    defaultEnabled: true,
    views: [],
  }),
  mod({
    key: "infrastructure",
    label: "Granja e instalaciones",
    description: "Ambientes, galpones, jaulas y el monitor (plano y 3D).",
    group: "produccion",
    defaultEnabled: true,
    views: [
      view("monitor", "Monitor (plano y 3D)", act("view", "Ver el monitor", "infrastructure.view")),
      view(
        "setup", "Ambientes, galpones y plano",
        act("view", "Ver la configuración de instalaciones", "infrastructure.manage"),
        act("create", "Crear ambientes y galpones", "infrastructure.manage"),
        act("edit", "Editar instalaciones, jaulas y plano", "infrastructure.manage"),
        act("delete", "Eliminar ambientes y galpones", "infrastructure.manage"),
      ),
    ],
  }),
  mod({
    key: "tasks",
    label: "Tareas",
    description: "Tareas, recordatorios y notificaciones.",
    group: "produccion",
    defaultEnabled: true,
    views: [
      view(
        "list", "Tareas",
        act("view", "Ver tareas", "tasks.view"),
        act("create", "Crear y asignar tareas", "tasks.manage"),
        act("edit", "Editar tareas", "tasks.manage"),
        act("delete", "Eliminar tareas", "tasks.manage"),
        act("complete", "Completar", "tasks.complete", ["tasks.manage"]),
      ),
    ],
  }),
  mod({
    key: "animals",
    label: "Reproductores",
    description: "Madres, verracos, ciclos reproductivos y grupos de servicio.",
    group: "produccion",
    defaultEnabled: true,
    views: [
      view(
        "mothers", "Madres",
        act("view", "Ver madres y sus ciclos", "animals.view"),
        act("create", "Registrar madres", "animals.create"),
        act("edit", "Editar madres", "animals.edit"),
        act("delete", "Eliminar madres", "animals.delete"),
        act("cycles", "Servicios, partos y destetes", "animals.cycles"),
        act("weigh", "Pesar", "animals.weigh"),
        act("move", "Cambiar de jaula", "animals.move"),
        act("discard", "Dar de baja", "animals.discard"),
        act("costs", "Ver costos", undefined, ["animals.view"]),
      ),
      view(
        "boars", "Verracos",
        act("view", "Ver verracos", "animals.view"),
        act("create", "Registrar verracos", "animals.create"),
        act("edit", "Editar verracos", "animals.edit"),
        act("delete", "Eliminar verracos", "animals.delete"),
        act("weigh", "Pesar", "animals.weigh"),
        act("move", "Cambiar de jaula", "animals.move"),
        act("discard", "Dar de baja", "animals.discard"),
        act("costs", "Ver costos", undefined, ["animals.view"]),
      ),
      view("groups", "Grupos de servicio", act("view", "Ver grupos de servicio", "animals.view")),
    ],
  }),
  mod({
    key: "batches",
    label: "Lotes",
    description: "Lotes de lechones, recría y engorde.",
    group: "produccion",
    defaultEnabled: true,
    views: [
      view(
        "lots", "Lotes",
        act("view", "Ver lotes", "batches.view"),
        act("create", "Crear lotes y destetes", "batches.create"),
        act("edit", "Registrar bajas", "batches.edit"),
        act("weigh", "Pesar", "batches.weigh"),
        act("transfer", "Mover y dividir", "batches.transfer"),
        act("close", "Cerrar", "batches.close"),
        act("costs", "Ver costos y ganancia", undefined, ["batches.view"]),
      ),
    ],
  }),
  mod({
    key: "observations",
    label: "Observaciones",
    description: "Novedades y observaciones del día a día.",
    group: "produccion",
    defaultEnabled: true,
    views: [
      view(
        "notes", "Observaciones",
        act("view", "Ver observaciones", "observations.view"),
        act("create", "Registrar observaciones", "observations.create"),
        act("delete", "Eliminar observaciones", "observations.delete"),
      ),
    ],
  }),
  mod({
    key: "medicine",
    label: "Medicina y sanidad",
    description: "Tratamientos, historial y calendario sanitario.",
    group: "salud",
    defaultEnabled: true,
    dependsOn: ["animals"],
    views: [
      view("items", "Medicamentos", act("view", "Ver medicamentos y su stock", "medicine.view")),
      view(
        "treatments", "Tratamientos",
        act("view", "Ver tratamientos", "medicine.view"),
        act("create", "Aplicar tratamientos", "medicine.treat"),
        act("plan", "Programar y cancelar dosis", undefined, ["medicine.treat", "medicine.manage"]),
      ),
      view(
        "calendar", "Calendario sanitario",
        act("view", "Ver el calendario sanitario", "medicine.view"),
        act("create", "Crear protocolos", "medicine.manage"),
        act("edit", "Editar protocolos", "medicine.manage"),
        act("delete", "Eliminar protocolos", "medicine.manage"),
      ),
      view("diagnosis", "Guía de diagnóstico", act("view", "Ver la guía", "medicine.view")),
    ],
  }),
  mod({
    key: "biosecurity",
    label: "Bioseguridad",
    description: "Visitas y vehículos, limpieza, plagas, mortalidad y sospechas de enfermedad.",
    group: "salud",
    defaultEnabled: true,
    views: [
      view(
        "visits", "Visitas y vehículos",
        act("view", "Ver visitas", "biosecurity.view"),
        act("create", "Registrar entradas y salidas", "biosecurity.record"),
      ),
      view(
        "logs", "Limpieza, plagas y sospechas",
        act("view", "Ver registros", "biosecurity.view"),
        act("create", "Registrar actividades", "biosecurity.record"),
        act("delete", "Eliminar registros", "biosecurity.manage"),
      ),
    ],
  }),
  mod({
    key: "warehouse",
    label: "Almacén y alimento",
    description: "Inventario de insumos, medicinas y alimento.",
    group: "salud",
    defaultEnabled: true,
    views: [
      view(
        "stock", "Existencias",
        act("view", "Ver existencias", "warehouse.view"),
        act("create", "Crear insumos y envases", "warehouse.manage"),
        act("edit", "Editar insumos", "warehouse.manage"),
        act("delete", "Eliminar insumos", "warehouse.manage"),
        act("costs", "Ver el valor en dinero", undefined, ["warehouse.manage", "finance.view", "reports.view"]),
      ),
      view(
        "food", "Alimento",
        act("view", "Ver bolsas y proyección", "warehouse.view"),
        act("edit", "Mover y cerrar bolsas", "warehouse.manage"),
        act("feed", "Registrar consumo", "warehouse.feed"),
      ),
      view(
        "movements", "Movimientos",
        act("view", "Ver movimientos", "warehouse.view"),
        act("create", "Registrar entradas y ajustes", "warehouse.manage"),
        act("delete", "Anular movimientos", "warehouse.manage"),
      ),
      view(
        "orders", "Compras por recibir",
        act("view", "Ver lo que falta llegar (sin precios)", "warehouse.view"),
        act("edit", "Recibir lo que llegó", "warehouse.manage"),
      ),
      view(
        "transfers", "Transferencias",
        act("view", "Ver transferencias", "warehouse.view"),
        act("create", "Enviar a otro almacén", "warehouse.manage"),
        act("edit", "Recibir y cancelar", "warehouse.manage"),
      ),
      view(
        "counts", "Conteos",
        act("view", "Ver conteos", "warehouse.view"),
        act("create", "Empezar conteos", "warehouse.manage"),
        act("edit", "Contar, aplicar y cancelar", "warehouse.manage"),
      ),
      view(
        "places", "Almacenes",
        act("view", "Ver almacenes", "warehouse.view"),
        act("create", "Crear almacenes", "warehouse.manage"),
        act("edit", "Editar almacenes y mínimos", "warehouse.manage"),
        act("delete", "Eliminar almacenes", "warehouse.manage"),
      ),
    ],
  }),
  mod({
    key: "sales",
    label: "Ventas",
    description: "Clientes, pedidos, despachos, liquidaciones y cobros.",
    group: "comercial",
    defaultEnabled: true,
    dependsOn: ["batches"],
    views: [
      view(
        "quick", "Venta simple",
        act("view", "Ver ventas simples", "sales.view"),
        act("create", "Vender lotes y reproductores", "sales.create"),
        act("delete", "Anular ventas", "sales.settle"),
      ),
      view(
        "orders", "Pedidos",
        act("view", "Ver pedidos", "sales.view"),
        act("create", "Crear y confirmar pedidos", "sales.create"),
        act("delete", "Cancelar pedidos", "sales.edit"),
      ),
      view(
        "dispatch", "Despachos",
        act("view", "Ver despachos", "sales.view"),
        act("create", "Despachar", "sales.edit"),
      ),
      view(
        "settlements", "Liquidaciones",
        act("view", "Ver liquidaciones", "sales.view"),
        act("create", "Liquidar", "sales.settle"),
        act("delete", "Anular ventas despachadas", "sales.settle"),
      ),
      view(
        "receivables", "Cobros",
        act("view", "Ver cobros", "sales.view"),
        act("create", "Registrar cobros", "sales.settle"),
      ),
      view(
        "customers", "Clientes",
        act("view", "Ver clientes", "sales.view"),
        act("create", "Crear clientes", "sales.create"),
        act("edit", "Editar clientes", "sales.edit"),
        act("delete", "Desactivar clientes", "sales.edit"),
      ),
      view("margin", "Margen por lote", act("view", "Ver cuánto deja cada lote", "sales.view")),
    ],
  }),
  mod({
    key: "finance",
    label: "Compras y finanzas",
    description: "Compras, gastos, proveedores, caja y bancos.",
    group: "comercial",
    defaultEnabled: true,
    views: [
      view("overview", "Resumen financiero", act("view", "Ver ingresos, gastos y utilidad", "finance.view")),
      view(
        "cash", "Caja y bancos",
        act("view", "Ver saldos y movimientos", "finance.view"),
        act("create", "Crear cuentas, traspasos y ajustes", "finance.manage"),
      ),
      view(
        "expenses", "Gastos",
        act("view", "Ver gastos", "finance.view"),
        act("create", "Registrar gastos", "finance.manage"),
        act("edit", "Editar y pagar gastos", "finance.manage"),
        act("delete", "Eliminar gastos", "finance.manage"),
      ),
      view(
        "purchases", "Compras",
        act("view", "Ver compras", "finance.view"),
        act("create", "Registrar compras", "finance.manage"),
        act("edit", "Recibir, pagar y corregir compras", "finance.manage"),
        act("delete", "Anular compras", "finance.manage"),
      ),
      view("payables", "Por pagar", act("view", "Ver lo que se debe", "finance.view")),
      view(
        "suppliers", "Proveedores",
        act("view", "Ver proveedores", "finance.view"),
        act("create", "Crear proveedores", "finance.manage"),
        act("edit", "Editar proveedores", "finance.manage"),
        act("delete", "Dar de baja proveedores", "finance.manage"),
      ),
      view("receivables", "Cuentas por cobrar", act("view", "Ver lo que deben los clientes", "finance.view")),
    ],
  }),
  mod({
    key: "accounting",
    label: "Contabilidad",
    description: "Libros de Compras y Ventas (IVA), facturas emitidas, estado de situación y cierre de mes.",
    group: "comercial",
    defaultEnabled: true,
    dependsOn: ["finance"],
    views: [
      view(
        "books", "Contabilidad",
        act("view", "Ver libros de IVA y estado de situación", "accounting.view"),
        act("create", "Registrar facturas", "accounting.manage"),
        act("delete", "Anular facturas", "accounting.manage"),
        act("close", "Cerrar y reabrir meses", "accounting.manage"),
      ),
    ],
  }),
  mod({
    key: "reports",
    label: "Reportes",
    description: "Productividad, benchmark y reportes de margen.",
    group: "comercial",
    defaultEnabled: true,
    views: [
      view("mothers", "Reporte de madres", act("view", "Ver productividad de madres", "reports.view")),
      view("boars", "Reporte de verracos", act("view", "Ver rendimiento de verracos", "reports.view")),
      view("mortality", "Reporte de mortalidad", act("view", "Ver bajas y causas", "reports.view")),
      view("benchmark", "Comparativo con otras granjas", act("view", "Ver el comparativo", "reports.view")),
      view("senasag", "SENASAG", act("view", "Ver y descargar reportes SENASAG", "reports.view")),
    ],
  }),
  mod({
    key: "settings",
    label: "Configuración",
    description: "Personal, puestos y ajustes de la granja.",
    group: "sistema",
    core: true,
    defaultEnabled: true,
    views: [
      view(
        "farm", "Ajustes de la granja",
        act("view", "Ver los ajustes", "settings.farm"),
        act("edit", "Cambiar los ajustes y funciones", "settings.farm"),
      ),
      view(
        "users", "Personal",
        act("view", "Ver al personal", "settings.users"),
        act("create", "Crear cuentas", "settings.users"),
        act("edit", "Cambiar puestos y dar de baja", "settings.users"),
      ),
      view(
        "roles", "Puestos y permisos",
        act("view", "Ver los puestos", "settings.users"),
        act("create", "Crear puestos", "settings.users"),
        act("edit", "Cambiar permisos", "settings.users"),
        act("delete", "Eliminar puestos", "settings.users"),
      ),
      view("plan", "Mi plan", act("view", "Ver el plan y los pagos", "settings.farm")),
    ],
  }),
];

/** Traduce claves anteriores a las de ahora y descarta las desconocidas. */
export function expandPermissions(stored: unknown): string[] {
  const out = new Set<string>();
  for (const k of Array.isArray(stored) ? stored : []) {
    if (typeof k !== "string") continue;
    if (isKnownPermission(k)) out.add(k);
    else for (const n of FROM_LEGACY.get(k) ?? []) out.add(n);
  }
  return [...out].sort();
}

/** Claves anteriores que corresponden a estos permisos, para apps instaladas que no conocen las nuevas. */
export function legacyPermissions(granted: string[]): string[] {
  return [...new Set(granted.map((k) => MIRROR.get(k)).filter((k): k is string => !!k))].sort();
}

const BY_KEY = new Map(MODULES.map((m) => [m.key, m]));

export const ALL_PERMISSION_KEYS: string[] = MODULES.flatMap((m) => m.permissions.map((x) => x.key));
const PERMISSION_SET = new Set(ALL_PERMISSION_KEYS);

export const MODULE_KEYS = MODULES.map((m) => m.key);

export function getModule(key: string): ModuleDef | undefined {
  return BY_KEY.get(key);
}

export function isKnownPermission(key: string): boolean {
  return PERMISSION_SET.has(key);
}

export function moduleOfPermission(key: string): string {
  return key.split(".")[0] ?? "";
}

/** Agrega los módulos núcleo y las dependencias; descarta claves desconocidas. */
export function normalizeModules(keys: Iterable<string>): string[] {
  const out = new Set<string>();
  const add = (k: string) => {
    const m = BY_KEY.get(k);
    if (!m || out.has(k)) return;
    out.add(k);
    for (const d of m.dependsOn ?? []) add(d);
  };
  for (const k of keys) add(k);
  for (const m of MODULES) if (m.core) add(m.key);
  return MODULES.map((m) => m.key).filter((k) => out.has(k));
}

/** Módulos efectivos de una granja a partir de `Farm.enabledModules` (null = los habilitados por defecto). */
export function effectiveModules(stored: unknown): string[] {
  if (Array.isArray(stored)) return normalizeModules(stored.filter((x): x is string => typeof x === "string"));
  return normalizeModules(MODULES.filter((m) => m.defaultEnabled).map((m) => m.key));
}

/** Permisos de un conjunto de módulos (para "acceso total"). */
export function permissionsOfModules(moduleKeys: string[]): string[] {
  const set = new Set(moduleKeys);
  return MODULES.filter((m) => set.has(m.key)).flatMap((m) => m.permissions.map((x) => x.key));
}
