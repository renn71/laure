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

const rule = (methods: string[], path: RegExp, need: RouteNeed): Rule => ({ methods, path, need });

/** "animals.mothers|boars.edit" no existe como permiso: son los dos, y el guardia mira qué animal es (ver access-guard). */
const breeders = (action: string) => [`animals.mothers.${action}`, `animals.boars.${action}`];

/**
 * Una pantalla suele necesitar listas de otra para llenar un formulario (proveedor de un gasto, lote de una venta).
 * Por eso leer una lista también se abre con el permiso de la acción que la usa: si no, el puesto quedaría a medias.
 */
const RULES: Rule[] = [
  // ── Abiertas a cualquier miembro ───────────────────────────────────────────
  rule(GET, /^(alerts|notifications|subscription|settings|profile|production-settings|features)(\/|$)/, "open"),
  rule(["PATCH"], /^alerts\/[^/]+\/read$/, "open"),
  rule(["POST", "DELETE"], /^devices(\/|$)/, "open"),
  rule(GET, /^(environments|barns|pens|site-plan)(\/|$)/, "open"),
  // Resumen del Panel: el handler solo devuelve lo que la persona puede ver.
  rule(GET, /^stats$/, "open"),

  // ── Configuración ──────────────────────────────────────────────────────────
  rule(["PATCH"], /^(settings|profile|production-settings|features)$/, ["settings.farm.edit"]),
  // Descarga completa de los datos de la granja.
  rule(GET, /^(export|getting-started)$/, "admin"),
  rule(GET, /^inventory-settings$/, "open"),
  rule(["PATCH"], /^inventory-settings$/, ["settings.farm.edit"]),
  rule(GET, /^users$/, ["settings.users.view", "tasks.list.create", "tasks.list.edit"]),
  rule(["POST"], /^users$/, ["settings.users.create"]),
  rule(["PATCH"], /^users\/[^/]+$/, ["settings.users.edit"]),
  rule(GET, /^roles$/, ["settings.roles.view", "settings.users.view"]),
  rule(["POST"], /^roles$/, ["settings.roles.create"]),
  rule(["PATCH"], /^roles\/[^/]+$/, ["settings.roles.edit"]),
  rule(["DELETE"], /^roles\/[^/]+$/, ["settings.roles.delete"]),

  // ── SENASAG y bioseguridad ─────────────────────────────────────────────────
  rule(GET, /^senasag(\/|$)/, ["reports.senasag.view"]),
  rule(GET, /^biosecurity\/visitors$/, ["biosecurity.visits.view", "biosecurity.visits.create"]),
  rule(["POST"], /^biosecurity\/visitors(\/|$)/, ["biosecurity.visits.create"]),
  rule(GET, /^biosecurity\/logs$/, ["biosecurity.logs.view", "biosecurity.logs.create"]),
  rule(["POST"], /^biosecurity\/logs(\/|$)/, ["biosecurity.logs.create"]),
  rule(["DELETE"], /^biosecurity\/logs\/[^/]+$/, ["biosecurity.logs.delete"]),

  // ── Instalaciones ──────────────────────────────────────────────────────────
  rule(["POST"], /^(environments|barns)$/, ["infrastructure.setup.create"]),
  rule(["DELETE"], /^(environments|barns)\/[^/]+$/, ["infrastructure.setup.delete"]),
  rule(["POST", "PATCH", "PUT"], /^(environments|barns|pens|site-plan)(\/|$)/, ["infrastructure.setup.edit"]),

  // ── Reproductores ──────────────────────────────────────────────────────────
  rule(GET, /^animals\/culls$/, ["sales.quick.view", "sales.margin.view", "finance.overview.view"]),
  rule(GET, /^service-groups$/, ["animals.groups.view"]),
  // Lista: quien solo la necesita para elegir un animal recibe lo mínimo (lo recorta el handler).
  rule(GET, /^animals$/, [...breeders("view"), "medicine.treatments.create", "medicine.treatments.plan", "observations.notes.create", "sales.quick.create"]),
  rule(GET, /^animals\/[^/]+\/treatments$/, [...breeders("view"), "medicine.treatments.view"]),
  rule(GET, /^animals\/[^/]+\/cycles\/[^/]+\/cost$/, ["animals.mothers.costs"]),
  rule(GET, /^animals\/[^/]+\/cycles(\/|$)/, ["animals.mothers.view"]),
  rule(GET, /^animals\//, breeders("view")),
  rule(["POST"], /^animals(\/import)?$/, breeders("create")),
  rule(["PATCH"], /^animals\/[^/]+$/, breeders("edit")),
  rule(["DELETE"], /^animals\/[^/]+$/, breeders("delete")),
  rule(["POST"], /^animals\/[^/]+\/status$/, breeders("discard")),
  rule(["POST"], /^animals\/[^/]+\/sell$/, ["sales.quick.create"]),
  rule(["POST"], /^animals\/[^/]+\/move$/, breeders("move")),
  rule(["POST", "DELETE"], /^animals\/[^/]+\/weights(\/|$)/, breeders("weigh")),
  rule(WRITE, /^animals\/[^/]+\/cycles(\/|$)/, ["animals.mothers.cycles"]),

  // ── Lotes ──────────────────────────────────────────────────────────────────
  rule(GET, /^batches\/[^/]+\/economics$/, ["batches.lots.costs"]),
  rule(GET, /^batches$/, ["batches.lots.view", "sales.quick.create", "sales.orders.create", "medicine.treatments.create", "medicine.treatments.plan"]),
  rule(GET, /^batches\//, ["batches.lots.view"]),
  rule(["POST"], /^batches(\/weaning)?$/, ["batches.lots.create"]),
  rule(["PATCH"], /^batches\/[^/]+$/, ["batches.lots.edit"]),
  rule(["POST"], /^batches\/[^/]+\/events$/, ["batches.lots.edit"]),
  rule(["POST"], /^batches\/[^/]+\/(transfer|split)$/, ["batches.lots.transfer"]),
  rule(["POST"], /^batches\/[^/]+\/close$/, ["batches.lots.close"]),
  rule(["POST", "DELETE"], /^batches\/[^/]+\/weights(\/|$)/, ["batches.lots.weigh"]),

  // ── Observaciones ──────────────────────────────────────────────────────────
  rule(GET, /^observations(\/|$)/, ["observations.notes.view"]),
  rule(["POST"], /^observations$/, ["observations.notes.create"]),
  rule(["DELETE"], /^observations\/[^/]+$/, ["observations.notes.delete"]),

  rule(GET, /^photos\/[^/]+$/, ["observations.notes.view", "medicine.treatments.view"]),
  rule(["POST"], /^photos$/, ["observations.notes.create", "medicine.treatments.create"]),
  rule(["DELETE"], /^photos\/[^/]+$/, ["observations.notes.delete"]),

  // ── Tareas ─────────────────────────────────────────────────────────────────
  rule(GET, /^tasks(\/|$)/, ["tasks.list.view"]),
  rule(["POST"], /^tasks\/[^/]+\/complete$/, ["tasks.list.complete"]),
  rule(["POST"], /^tasks$/, ["tasks.list.create"]),
  rule(["PATCH"], /^tasks\/[^/]+$/, ["tasks.list.edit"]),
  rule(["DELETE"], /^tasks\/[^/]+$/, ["tasks.list.delete"]),

  // ── Medicina ───────────────────────────────────────────────────────────────
  rule(GET, /^(treatments|treatment-plans)$/, ["medicine.treatments.view"]),
  rule(["POST"], /^treatment-plans(\/|$)/, ["medicine.treatments.plan"]),
  rule(GET, /^health-protocols(\/upcoming)?$/, ["medicine.calendar.view"]),
  rule(["POST"], /^health-protocols$/, ["medicine.calendar.create"]),
  rule(["PATCH"], /^health-protocols\/[^/]+$/, ["medicine.calendar.edit"]),
  rule(["DELETE"], /^health-protocols\/[^/]+$/, ["medicine.calendar.delete"]),

  // ── Almacén y alimento ─────────────────────────────────────────────────────
  rule(GET, /^inventory-lots$/, ["warehouse.stock.view", "medicine.items.view", "medicine.treatments.create"]),
  rule(["POST"], /^inventory-lots$/, ["warehouse.stock.create"]),
  rule(["POST"], /^inventory-lots\/[^/]+\/close$/, ["warehouse.stock.edit"]),
  rule(GET, /^inventory\/reorder$/, ["warehouse.stock.view", "medicine.items.view", "finance.purchases.view"]),
  rule(GET, /^inventory\/[^/]+\/movements$/, ["warehouse.stock.view", "warehouse.movements.view", "medicine.items.view"]),
  rule(GET, /^inventory$/, [
    "warehouse.stock.view", "warehouse.food.view", "warehouse.food.feed", "warehouse.movements.view", "warehouse.transfers.view", "warehouse.counts.view",
    "warehouse.transfers.create", "warehouse.movements.create",
    "medicine.items.view", "medicine.treatments.create", "medicine.treatments.plan", "medicine.calendar.create", "medicine.calendar.edit",
    "finance.purchases.create", "finance.purchases.edit",
  ]),
  // Entradas y ajustes piden además warehouse.movements.create (lo valida el handler según el tipo).
  rule(["POST"], /^inventory\/[^/]+\/movements$/, ["warehouse.movements.create", "medicine.treatments.create", "warehouse.food.feed"]),
  rule(["POST"], /^inventory$/, ["warehouse.stock.create"]),
  rule(["PATCH"], /^inventory\/[^/]+$/, ["warehouse.stock.edit"]),
  rule(["DELETE"], /^inventory\/[^/]+$/, ["warehouse.stock.delete"]),
  rule(GET, /^food(\/|$)/, ["warehouse.food.view", "warehouse.food.feed"]),
  rule(["POST"], /^food\/bags\/[^/]+\/consumptions$/, ["warehouse.food.feed"]),
  rule(["PATCH"], /^food\/bags\/[^/]+$/, ["warehouse.food.edit"]),
  rule(GET, /^warehouses\/valuation$/, ["warehouse.stock.costs"]),
  rule(GET, /^warehouses\/movements(\/export)?$/, ["warehouse.movements.view"]),
  rule(["POST"], /^warehouses\/movements\/[^/]+\/void$/, ["warehouse.movements.delete"]),
  rule(GET, /^warehouses\/orders$/, ["warehouse.orders.view"]),
  rule(["POST"], /^warehouses\/orders\/[^/]+\/receive$/, ["warehouse.orders.edit"]),
  rule(GET, /^warehouses\/transfers$/, ["warehouse.transfers.view"]),
  rule(["POST"], /^warehouses\/transfers$/, ["warehouse.transfers.create"]),
  rule(["POST"], /^warehouses\/transfers\/[^/]+\/(receive|cancel)$/, ["warehouse.transfers.edit"]),
  rule(GET, /^warehouses\/counts(\/|$)/, ["warehouse.counts.view"]),
  rule(["POST"], /^warehouses\/counts$/, ["warehouse.counts.create"]),
  rule(["POST", "PATCH"], /^warehouses\/counts\//, ["warehouse.counts.edit"]),
  // Nombres de los almacenes: los usa todo lo que mueve stock.
  rule(GET, /^warehouses(\/context)?$/, [
    "warehouse.stock.view", "warehouse.food.view", "warehouse.food.feed", "warehouse.movements.view", "warehouse.transfers.view", "warehouse.counts.view", "warehouse.orders.view", "warehouse.places.view",
    "medicine.items.view", "medicine.treatments.view", "medicine.treatments.create", "medicine.calendar.view",
    "finance.purchases.view", "finance.purchases.create", "reports.mothers.view", "infrastructure.monitor.view",
  ]),
  rule(GET, /^warehouses\/[^/]+$/, ["warehouse.places.view"]),
  rule(["POST"], /^warehouses$/, ["warehouse.places.create"]),
  rule(["DELETE"], /^warehouses\/[^/]+$/, ["warehouse.places.delete"]),
  rule(["POST", "PATCH"], /^warehouses\/[^/]+(\/|$)/, ["warehouse.places.edit"]),

  // ── Ventas ─────────────────────────────────────────────────────────────────
  rule(GET, /^reports\/batch-margin$/, ["sales.margin.view"]),
  rule(GET, /^finance\/customers\/[^/]+\/(statement|credit)$/, ["finance.receivables.view", "sales.customers.view", "sales.orders.create"]),
  rule(GET, /^customers$/, ["sales.customers.view", "sales.orders.view", "sales.orders.create", "sales.quick.view", "sales.quick.create"]),
  rule(GET, /^customers\/[^/]+$/, ["sales.customers.view"]),
  rule(["POST"], /^customers$/, ["sales.customers.create"]),
  rule(["PATCH"], /^customers\/[^/]+$/, ["sales.customers.edit"]),
  rule(["DELETE"], /^customers\/[^/]+$/, ["sales.customers.delete"]),
  rule(GET, /^sales-orders\/cost-reference$/, ["sales.orders.create"]),
  rule(GET, /^sales-orders\/[^/]+\/gma-prefill$/, ["sales.dispatch.view", "sales.dispatch.create"]),
  rule(GET, /^sales-orders(\/|$)/, ["sales.orders.view", "sales.dispatch.view"]),
  rule(["POST"], /^sales-orders$/, ["sales.orders.create"]),
  rule(["PATCH"], /^sales-orders\/[^/]+$/, ["sales.orders.create"]),
  rule(["POST"], /^sales-orders\/[^/]+\/confirm$/, ["sales.orders.create"]),
  rule(["POST"], /^sales-orders\/[^/]+\/cancel$/, ["sales.orders.delete"]),
  rule(["POST"], /^sales-orders\/[^/]+\/dispatch$/, ["sales.dispatch.create"]),
  rule(GET, /^sale-executions(\/|$)/, ["sales.settlements.view", "sales.dispatch.view", "sales.orders.view", "sales.receivables.view"]),
  rule(["POST"], /^sale-executions\/[^/]+\/settlement(\/confirm)?$/, ["sales.settlements.create"]),
  rule(["POST"], /^sale-executions\/[^/]+\/payments$/, ["sales.receivables.create"]),
  rule(["POST"], /^sale-executions\/[^/]+\/void$/, ["sales.settlements.delete"]),
  rule(GET, /^sales\/quick$/, ["sales.quick.view"]),
  rule(["POST"], /^sales\/quick$/, ["sales.quick.create"]),
  rule(["POST"], /^sales\/quick\/[^/]+\/void$/, ["sales.quick.delete"]),
  rule(GET, /^sales\/receivables$/, ["sales.receivables.view"]),

  // ── Contabilidad (antes que Finanzas: comparte el prefijo finance/) ─────────
  rule(GET, /^finance\/(tax-books|sales-invoices|balance-sheet|periods)(\/|$)/, ["accounting.books.view"]),
  rule(["POST"], /^finance\/sales-invoices$/, ["accounting.books.create"]),
  rule(["POST"], /^finance\/sales-invoices\/[^/]+\/void$/, ["accounting.books.delete"]),
  rule(["POST"], /^finance\/periods\/(close|reopen)$/, ["accounting.books.close"]),

  // ── Compras y finanzas ─────────────────────────────────────────────────────
  rule(GET, /^finance\/(overview|pnl|cash-flow)$/, ["finance.overview.view"]),
  rule(GET, /^finance\/payables$/, ["finance.payables.view"]),
  rule(GET, /^finance\/receivables-aging$/, ["finance.receivables.view"]),
  // El handler exige el permiso de la vista exportada (CSV_ACCESS).
  rule(GET, /^finance\/export\/[^/]+$/, ["finance.purchases.view", "finance.expenses.view", "finance.cash.view", "finance.payables.view", "finance.receivables.view"]),
  rule(GET, /^suppliers$/, ["finance.suppliers.view", "finance.purchases.view", "finance.purchases.create", "finance.expenses.view", "finance.expenses.create"]),
  rule(GET, /^suppliers\/[^/]+$/, ["finance.suppliers.view"]),
  rule(["POST"], /^suppliers$/, ["finance.suppliers.create"]),
  rule(["PATCH"], /^suppliers\/[^/]+$/, ["finance.suppliers.edit"]),
  rule(["DELETE"], /^suppliers\/[^/]+$/, ["finance.suppliers.delete"]),
  rule(GET, /^purchases(\/|$)/, ["finance.purchases.view"]),
  rule(["POST"], /^purchases$/, ["finance.purchases.create"]),
  rule(["PATCH"], /^purchases\/[^/]+$/, ["finance.purchases.edit"]),
  rule(["POST"], /^purchases\/[^/]+\/(receive|payments)$/, ["finance.purchases.edit"]),
  rule(["POST"], /^purchases\/[^/]+\/cancel$/, ["finance.purchases.delete"]),
  rule(GET, /^expenses(\/|$)/, ["finance.expenses.view"]),
  rule(["POST"], /^expenses$/, ["finance.expenses.create"]),
  rule(["PATCH"], /^expenses\/[^/]+$/, ["finance.expenses.edit"]),
  rule(["POST"], /^expenses\/[^/]+\/pay$/, ["finance.expenses.edit"]),
  rule(["DELETE"], /^expenses\/[^/]+$/, ["finance.expenses.delete"]),
  // Sin "Ver" en Caja y bancos, la lista llega sin saldos: solo sirve para elegir de dónde se paga.
  rule(GET, /^cash-accounts$/, ["finance.cash.view", "finance.expenses.create", "finance.expenses.edit", "finance.purchases.create", "finance.purchases.edit"]),
  rule(GET, /^(cash-accounts\/[^/]+|cash-movements)$/, ["finance.cash.view"]),
  rule(["POST"], /^(cash-accounts|cash-transfers|cash-accounts\/[^/]+\/adjustments)$/, ["finance.cash.create"]),
  rule(["PATCH"], /^cash-accounts\/[^/]+$/, ["finance.cash.create"]),
  rule(["DELETE"], /^cash-accounts\/[^/]+$/, ["finance.cash.create"]),

  // ── Reportes ───────────────────────────────────────────────────────────────
  rule(GET, /^stats\/mother-productivity$/, ["reports.mothers.view"]),
  rule(GET, /^stats\/boar-performance$/, ["reports.boars.view"]),
  rule(GET, /^stats\/mortality$/, ["reports.mortality.view"]),
  rule(GET, /^stats\/benchmark$/, ["reports.benchmark.view"]),
];

export function routeNeed(method: string, pathAfterFarm: string): RouteNeed {
  const m = method === "HEAD" ? "GET" : method;
  const path = pathAfterFarm.replace(/\/+$/, "");
  for (const r of RULES) {
    if (r.methods.includes(m) && r.path.test(path)) return r.need;
  }
  return "admin";
}
