/**
 * Catálogo de módulos y permisos de la plataforma.
 *
 * Es la única fuente de verdad: la API, la web y la app leen de aquí (vía `/auth/me`, `/admin/catalog`
 * y `/farms/:farmId/roles`). Para agregar un módulo nuevo:
 *   1. añadir una entrada en `MODULES` (con sus permisos),
 *   2. añadir sus rutas en `route-permissions.ts`,
 *   3. (web) añadir el ítem de menú con `module` y `permission` en el sidebar.
 * Las granjas con una lista explícita de módulos no lo reciben hasta que el superadmin lo active;
 * los roles con `isAdmin` ganan sus permisos automáticamente.
 */

export type ModuleGroup = "produccion" | "salud" | "comercial" | "sistema";

export type PermissionDef = {
  /** `${módulo}.${acción}`, p. ej. "animals.create". */
  key: string;
  label: string;
};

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
  permissions: PermissionDef[];
};

const p = (module: string, action: string, label: string): PermissionDef => ({ key: `${module}.${action}`, label });

export const MODULES: ModuleDef[] = [
  {
    key: "dashboard",
    label: "Panel",
    description: "Resumen general de la granja.",
    group: "produccion",
    core: true,
    defaultEnabled: true,
    permissions: [],
  },
  {
    key: "animals",
    label: "Ganado",
    description: "Madres, verracos, ciclos reproductivos y grupos de servicio.",
    group: "produccion",
    defaultEnabled: true,
    permissions: [
      p("animals", "view", "Ver animales y ciclos"),
      p("animals", "create", "Registrar animales"),
      p("animals", "edit", "Editar animales"),
      p("animals", "delete", "Eliminar animales"),
      p("animals", "weigh", "Registrar pesajes"),
      p("animals", "move", "Cambiar de jaula"),
      p("animals", "cycles", "Gestionar ciclos reproductivos"),
      p("animals", "discard", "Dar de baja"),
    ],
  },
  {
    key: "batches",
    label: "Lotes",
    description: "Lotes de lechones, recría y engorde.",
    group: "produccion",
    defaultEnabled: true,
    permissions: [
      p("batches", "view", "Ver lotes"),
      p("batches", "create", "Crear lotes y destetes"),
      p("batches", "edit", "Editar lotes y registrar mortalidad"),
      p("batches", "weigh", "Registrar pesajes de lote"),
      p("batches", "transfer", "Mover y dividir lotes"),
      p("batches", "close", "Cerrar lotes"),
    ],
  },
  {
    key: "infrastructure",
    label: "Instalaciones y monitor",
    description: "Ambientes, galpones, jaulas y el monitor (plano y 3D).",
    group: "produccion",
    defaultEnabled: true,
    permissions: [
      p("infrastructure", "view", "Ver el monitor"),
      p("infrastructure", "manage", "Crear y editar instalaciones"),
    ],
  },
  {
    key: "observations",
    label: "Observaciones",
    description: "Novedades y observaciones del día a día.",
    group: "produccion",
    defaultEnabled: true,
    permissions: [
      p("observations", "view", "Ver observaciones"),
      p("observations", "create", "Registrar observaciones"),
      p("observations", "delete", "Eliminar observaciones"),
    ],
  },
  {
    key: "tasks",
    label: "Tareas",
    description: "Tareas, recordatorios y notificaciones.",
    group: "produccion",
    defaultEnabled: true,
    permissions: [
      p("tasks", "view", "Ver tareas"),
      p("tasks", "complete", "Completar tareas"),
      p("tasks", "manage", "Crear, asignar y eliminar tareas"),
    ],
  },
  {
    key: "biosecurity",
    label: "Bioseguridad",
    description: "Visitas y vehículos, limpieza, plagas, mortalidad y sospechas de enfermedad.",
    group: "salud",
    defaultEnabled: true,
    permissions: [
      p("biosecurity", "view", "Ver registros de bioseguridad"),
      p("biosecurity", "record", "Registrar visitas y actividades"),
      p("biosecurity", "manage", "Eliminar registros"),
    ],
  },
  {
    key: "medicine",
    label: "Medicina y sanidad",
    description: "Tratamientos, historial y calendario sanitario.",
    group: "salud",
    defaultEnabled: true,
    dependsOn: ["animals"],
    permissions: [
      p("medicine", "view", "Ver medicina y calendario sanitario"),
      p("medicine", "treat", "Aplicar tratamientos"),
      p("medicine", "manage", "Gestionar protocolos sanitarios"),
    ],
  },
  {
    key: "warehouse",
    label: "Almacén y alimento",
    description: "Inventario de insumos, medicinas y alimento.",
    group: "salud",
    defaultEnabled: true,
    permissions: [
      p("warehouse", "view", "Ver inventario y alimento"),
      p("warehouse", "feed", "Registrar consumo de alimento"),
      p("warehouse", "manage", "Gestionar inventario (altas, ajustes)"),
    ],
  },
  {
    key: "sales",
    label: "Ventas",
    description: "Clientes, pedidos, despachos, liquidaciones y cobros.",
    group: "comercial",
    defaultEnabled: true,
    dependsOn: ["batches"],
    permissions: [
      p("sales", "view", "Ver ventas y clientes"),
      p("sales", "create", "Crear pedidos y clientes"),
      p("sales", "edit", "Confirmar, despachar y cancelar"),
      p("sales", "settle", "Liquidar y registrar cobros"),
    ],
  },
  {
    key: "finance",
    label: "Finanzas",
    description: "Compras, gastos, proveedores, caja y bancos.",
    group: "comercial",
    defaultEnabled: true,
    permissions: [
      p("finance", "view", "Ver finanzas"),
      p("finance", "manage", "Registrar y editar movimientos"),
    ],
  },
  {
    key: "accounting",
    label: "Contabilidad",
    description: "Libros de Compras y Ventas (IVA), facturas emitidas, estado de situación y cierre de mes.",
    group: "comercial",
    defaultEnabled: true,
    dependsOn: ["finance"],
    permissions: [
      p("accounting", "view", "Ver libros de IVA y estado de situación"),
      p("accounting", "manage", "Registrar facturas y cerrar o reabrir meses"),
    ],
  },
  {
    key: "reports",
    label: "Reportes",
    description: "Productividad, benchmark y reportes de margen.",
    group: "comercial",
    defaultEnabled: true,
    permissions: [p("reports", "view", "Ver reportes")],
  },
  {
    key: "settings",
    label: "Configuración",
    description: "Usuarios, roles y ajustes de la granja.",
    group: "sistema",
    core: true,
    defaultEnabled: true,
    permissions: [
      p("settings", "users", "Gestionar usuarios y roles"),
      p("settings", "farm", "Cambiar ajustes de la granja"),
    ],
  },
];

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
