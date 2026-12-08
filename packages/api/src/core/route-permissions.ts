/**
 * Qué permiso exige cada ruta de `/farms/:farmId/...`. Se evalúa en un hook global (ver `plugins/access-guard.ts`).
 * Gana la primera regla que coincide. Lo que no esté listado exige rol administrador (deniega por defecto).
 *
 * `need`: lista = basta con uno de esos permisos; "open" = cualquier miembro de la granja; "admin" = solo roles administrador.
 */

export type RouteNeed = string[] | "open" | "admin";

type Rule = { methods: string[]; path: RegExp; need: RouteNeed };

const GET = ["GET"];
const WRITE = ["POST", "PATCH", "PUT", "DELETE"];
const ANY = ["GET", "POST", "PATCH", "PUT", "DELETE"];

const rule = (methods: string[], path: RegExp, need: RouteNeed): Rule => ({ methods, path, need });

const RULES: Rule[] = [
  // ── Abiertas a cualquier miembro ───────────────────────────────────────────
  rule(GET, /^(alerts|notifications|subscription|settings|profile|production-settings|features)(\/|$)/, "open"),
  rule(["PATCH"], /^alerts\/[^/]+\/read$/, "open"),
  rule(["POST", "DELETE"], /^devices(\/|$)/, "open"),
  rule(GET, /^(environments|barns|pens|site-plan)(\/|$)/, "open"),

  // ── Configuración ──────────────────────────────────────────────────────────
  rule(["PATCH"], /^(settings|profile|production-settings|features)$/, ["settings.farm"]),
  // Descarga completa de los datos de la granja.
  rule(GET, /^(export|getting-started)$/, "admin"),

  // ── SENASAG y bioseguridad ─────────────────────────────────────────────────
  rule(GET, /^senasag\/sanitary-book(\.csv)?$/, ["medicine.view", "reports.view"]),
  rule(GET, /^senasag\/service-register(\.csv)?$/, ["animals.view", "reports.view"]),
  rule(GET, /^senasag\/herd-report(\.csv)?$/, ["reports.view"]),
  rule(GET, /^biosecurity(\/|$)/, ["biosecurity.view", "biosecurity.record"]),
  rule(["POST"], /^biosecurity\/(visitors|logs)(\/|$)/, ["biosecurity.record"]),
  rule(["DELETE"], /^biosecurity(\/|$)/, ["biosecurity.manage"]),
  rule(GET, /^inventory-lots$/, ["warehouse.view", "medicine.view"]),
  rule(["POST"], /^inventory-lots(\/|$)/, ["warehouse.manage"]),
  rule(GET, /^inventory-settings$/, "open"),
  rule(["PATCH"], /^inventory-settings$/, ["settings.farm"]),
  rule(GET, /^users$/, ["settings.users", "tasks.manage"]),
  rule(ANY, /^(users|roles)(\/|$)/, ["settings.users"]),

  // ── Instalaciones ──────────────────────────────────────────────────────────
  rule(WRITE, /^(environments|barns|pens|site-plan)(\/|$)/, ["infrastructure.manage"]),

  // ── Ganado ─────────────────────────────────────────────────────────────────
  rule(GET, /^animals\/[^/]+\/treatments$/, ["animals.view", "medicine.view"]),
  rule(GET, /^animals\/culls$/, ["sales.view", "finance.view"]),
  rule(GET, /^(animals|service-groups)(\/|$)/, ["animals.view"]),
  rule(["POST"], /^animals(\/import)?$/, ["animals.create"]),
  rule(["PATCH"], /^animals\/[^/]+$/, ["animals.edit"]),
  rule(["DELETE"], /^animals\/[^/]+$/, ["animals.delete"]),
  rule(["POST"], /^animals\/[^/]+\/status$/, ["animals.discard"]),
  rule(["POST"], /^animals\/[^/]+\/sell$/, ["sales.create"]),
  rule(["POST"], /^animals\/[^/]+\/move$/, ["animals.move"]),
  rule(["POST", "DELETE"], /^animals\/[^/]+\/weights(\/|$)/, ["animals.weigh"]),
  rule(WRITE, /^animals\/[^/]+\/cycles(\/|$)/, ["animals.cycles"]),

  // ── Lotes ──────────────────────────────────────────────────────────────────
  rule(GET, /^batches(\/|$)/, ["batches.view"]),
  rule(["POST"], /^batches(\/weaning)?$/, ["batches.create"]),
  rule(["PATCH"], /^batches\/[^/]+$/, ["batches.edit"]),
  rule(["POST"], /^batches\/[^/]+\/events$/, ["batches.edit"]),
  rule(["POST"], /^batches\/[^/]+\/(transfer|split)$/, ["batches.transfer"]),
  rule(["POST"], /^batches\/[^/]+\/close$/, ["batches.close"]),
  rule(["POST", "DELETE"], /^batches\/[^/]+\/weights(\/|$)/, ["batches.weigh"]),

  // ── Observaciones ──────────────────────────────────────────────────────────
  rule(GET, /^observations(\/|$)/, ["observations.view"]),
  rule(["POST"], /^observations$/, ["observations.create"]),
  rule(["DELETE"], /^observations\/[^/]+$/, ["observations.delete"]),

  rule(GET, /^photos\/[^/]+$/, ["observations.view", "medicine.view"]),
  rule(["POST"], /^photos$/, ["observations.create", "medicine.treat"]),
  rule(["DELETE"], /^photos\/[^/]+$/, ["observations.delete"]),

  // ── Tareas ─────────────────────────────────────────────────────────────────
  rule(GET, /^tasks(\/|$)/, ["tasks.view"]),
  rule(["POST"], /^tasks\/[^/]+\/complete$/, ["tasks.complete", "tasks.manage"]),
  rule(WRITE, /^tasks(\/|$)/, ["tasks.manage"]),

  // ── Medicina ───────────────────────────────────────────────────────────────
  rule(GET, /^(treatments|health-protocols|treatment-plans)(\/|$)/, ["medicine.view"]),
  rule(["POST"], /^treatment-plans(\/|$)/, ["medicine.treat", "medicine.manage"]),
  rule(WRITE, /^health-protocols(\/|$)/, ["medicine.manage"]),

  // ── Almacén y alimento ─────────────────────────────────────────────────────
  rule(GET, /^inventory(\/|$)/, ["warehouse.view", "medicine.view", "warehouse.feed"]),
  rule(["POST"], /^inventory\/[^/]+\/movements$/, ["warehouse.manage", "medicine.treat", "warehouse.feed"]),
  rule(WRITE, /^inventory(\/|$)/, ["warehouse.manage"]),
  rule(GET, /^food(\/|$)/, ["warehouse.view", "warehouse.feed"]),
  rule(["POST"], /^food\/bags\/[^/]+\/consumptions$/, ["warehouse.feed"]),
  rule(WRITE, /^food(\/|$)/, ["warehouse.manage"]),
  // Compras y tratamientos también eligen almacén, por eso pueden listarlos.
  rule(GET, /^warehouses(\/|$)/, ["warehouse.view", "warehouse.feed", "medicine.view", "medicine.treat", "finance.view", "reports.view"]),
  rule(WRITE, /^warehouses(\/|$)/, ["warehouse.manage"]),

  // ── Ventas ─────────────────────────────────────────────────────────────────
  rule(GET, /^reports\/batch-margin$/, ["reports.view", "sales.view"]),
  rule(GET, /^finance\/customers\/[^/]+\/(statement|credit)$/, ["finance.view", "sales.view"]),
  rule(GET, /^(customers|sales-orders|sale-executions|sales)(\/|$)/, ["sales.view"]),
  rule(["POST"], /^sale-executions\/[^/]+\/(settlement|payments|void)(\/|$)/, ["sales.settle"]),
  rule(["POST"], /^sales\/quick$/, ["sales.create"]),
  rule(["POST"], /^sales\/quick\/[^/]+\/void$/, ["sales.settle"]),
  rule(["POST"], /^sales-orders\/[^/]+\/(confirm|cancel|dispatch)$/, ["sales.edit"]),
  rule(["POST"], /^(customers|sales-orders|sale-executions)$/, ["sales.create"]),
  rule(["POST"], /^sale-executions\/[^/]+$/, ["sales.create"]),
  rule(["PATCH", "DELETE"], /^(customers|sales-orders)\/[^/]+$/, ["sales.edit"]),

  // ── Contabilidad (antes que Finanzas: comparte el prefijo finance/) ─────────
  rule(GET, /^finance\/(tax-books|sales-invoices|balance-sheet|periods)(\/|$)/, ["accounting.view"]),
  rule(WRITE, /^finance\/(sales-invoices|periods)(\/|$)/, ["accounting.manage"]),

  // ── Finanzas ───────────────────────────────────────────────────────────────
  rule(GET, /^(suppliers|purchases|expenses|cash-accounts|cash-movements|finance)(\/|$)/, ["finance.view"]),
  rule(WRITE, /^(suppliers|purchases|expenses|cash-accounts|cash-transfers|finance)(\/|$)/, ["finance.manage"]),

  // ── Reportes ───────────────────────────────────────────────────────────────
  rule(GET, /^(stats|reports)(\/|$)/, ["reports.view"]),
];

export function routeNeed(method: string, pathAfterFarm: string): RouteNeed {
  const m = method === "HEAD" ? "GET" : method;
  const path = pathAfterFarm.replace(/\/+$/, "");
  for (const r of RULES) {
    if (r.methods.includes(m) && r.path.test(path)) return r.need;
  }
  return "admin";
}
