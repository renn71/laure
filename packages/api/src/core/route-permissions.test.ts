import assert from "node:assert/strict";
import { test } from "node:test";
import { animalListScope, animalTypesFor } from "./animal-access.js";
import { hideCosts } from "./hide-costs.js";
import { ALL_PERMISSION_KEYS, expandPermissions, isKnownPermission, legacyPermissions } from "./modules.js";
import { ROLE_TEMPLATES } from "./role-templates.js";
import { routeNeed } from "./route-permissions.js";

const needs = (method: string, path: string, permission: string) => {
  const need = routeNeed(method, path);
  assert.ok(isKnownPermission(permission), `${permission} no existe`);
  assert.ok(Array.isArray(need) && need.includes(permission), `${method} ${path} → ${JSON.stringify(need)}, falta ${permission}`);
};
const denies = (method: string, path: string, permission: string) => {
  const need = routeNeed(method, path);
  assert.ok(isKnownPermission(permission), `${permission} no existe`);
  assert.ok(need !== "open" && (need === "admin" || !need.includes(permission)), `${method} ${path} no debería abrirse con ${permission}`);
};

test("lo que no está listado solo lo hace el administrador", () => {
  assert.equal(routeNeed("POST", "algo-nuevo"), "admin");
  assert.equal(routeNeed("DELETE", "alerts/1"), "admin");
});

test("ver, crear, editar y eliminar son permisos separados", () => {
  const cases: [string, string, string, string][] = [
    ["GET", "expenses", "finance.expenses", "view"],
    ["POST", "expenses", "finance.expenses", "create"],
    ["PATCH", "expenses/1", "finance.expenses", "edit"],
    ["DELETE", "expenses/1", "finance.expenses", "delete"],
    ["GET", "customers/1", "sales.customers", "view"],
    ["POST", "customers", "sales.customers", "create"],
    ["PATCH", "customers/1", "sales.customers", "edit"],
    ["DELETE", "customers/1", "sales.customers", "delete"],
  ];
  for (const [method, path, view, action] of cases) {
    for (const a of ["view", "create", "edit", "delete"]) (a === action ? needs : denies)(method, path, `${view}.${a}`);
  }
});

test("una vista no abre otra del mismo módulo", () => {
  denies("GET", "expenses", "finance.purchases.view");
  denies("GET", "cash-movements", "finance.expenses.view");
  denies("GET", "sales/receivables", "sales.orders.view");
  denies("GET", "stats/boar-performance", "reports.mothers.view");
  denies("POST", "warehouses/transfers", "warehouse.counts.create");
});

test("el dinero exige finanzas, no almacén ni ventas", () => {
  for (const [path, key] of [["purchases", "finance.purchases.create"], ["purchases/1/receive", "finance.purchases.edit"], ["purchases/1/payments", "finance.purchases.edit"], ["cash-transfers", "finance.cash.create"]] as const) {
    needs("POST", path, key);
    denies("POST", path, "warehouse.stock.create");
    denies("POST", path, "finance.purchases.view");
  }
  denies("GET", "purchases", "warehouse.stock.view");
  // El almacén recibe lo comprado por su propia ruta, que no muestra precios.
  denies("POST", "purchases/x/receive", "warehouse.orders.edit");
  needs("POST", "warehouses/orders/x/receive", "warehouse.orders.edit");
  needs("POST", "warehouses/movements/x/void", "warehouse.movements.delete");
  denies("POST", "warehouses/movements/x/void", "warehouse.places.edit");
  denies("GET", "cash-accounts", "sales.orders.view");
});

test("cobrar, liquidar y anular van por separado", () => {
  needs("POST", "sale-executions/1/settlement", "sales.settlements.create");
  needs("POST", "sale-executions/1/payments", "sales.receivables.create");
  needs("POST", "sale-executions/1/void", "sales.settlements.delete");
  for (const p of ["settlement", "payments", "void"]) denies("POST", `sale-executions/1/${p}`, "sales.orders.create");
});

test("contabilidad va aparte de finanzas", () => {
  needs("GET", "finance/tax-books", "accounting.books.view");
  denies("GET", "finance/tax-books", "finance.overview.view");
  denies("POST", "finance/periods/close", "accounting.books.create");
});

test("tratar no permite mover el catálogo ni los lotes del almacén", () => {
  needs("POST", "inventory/1/movements", "medicine.treatments.create");
  needs("POST", "treatment-plans", "medicine.treatments.plan");
  denies("POST", "inventory", "medicine.treatments.create");
  denies("POST", "inventory-lots", "medicine.treatments.create");
  denies("POST", "warehouses/transfers", "warehouse.food.feed");
});

test("la barra final y HEAD no cambian la regla", () => {
  assert.deepEqual(routeNeed("HEAD", "purchases/"), routeNeed("GET", "purchases"));
});

test("los puestos guardados con permisos viejos se traducen sin perder ni ganar", () => {
  assert.deepEqual(expandPermissions(["observations.create", "no.existe", 3]), ["observations.notes.create"]);
  const manage = expandPermissions(["finance.manage"]);
  assert.ok(manage.includes("finance.expenses.create") && manage.includes("finance.cash.create"));
  assert.ok(!manage.some((k) => k.endsWith(".view")));
  assert.deepEqual(expandPermissions(null), []);
  // Traducir dos veces da lo mismo.
  for (const t of ROLE_TEMPLATES) assert.deepEqual(expandPermissions(expandPermissions(t.permissions)), expandPermissions(t.permissions));
});

test("la app instalada sigue recibiendo sus permisos de siempre", () => {
  for (const t of ROLE_TEMPLATES) {
    const back = legacyPermissions(expandPermissions(t.permissions));
    for (const k of t.permissions.filter((k) => !isKnownPermission(k))) assert.ok(back.includes(k), `${t.key}: falta ${k}`);
  }
});

test("madres y verracos: solo el tipo que la persona maneja", () => {
  const edit = ["animals.mothers.edit", "animals.boars.edit"];
  assert.deepEqual(animalTypesFor(edit, ["animals.boars.edit"]), ["BOAR"]);
  assert.deepEqual(animalTypesFor(edit, ["animals.mothers.edit"]), ["MOTHER", "PIGLET"]);
  assert.equal(animalTypesFor(edit, edit), null);
  assert.deepEqual(animalTypesFor(edit, ["animals.mothers.view"]), []);
  assert.deepEqual(animalListScope(["animals.mothers.view", "animals.mothers.cycles"]), { full: ["MOTHER", "PIGLET"], pick: ["BOAR"] });
});

test("sin «Ver costos» los montos llegan vacíos", () => {
  const batch = { code: "L1", purchaseCostBob: 10, events: [{ costBob: 3, quantity: 2 }] };
  assert.deepEqual(hideCosts("batches/_", ["batches.lots.view"], batch), { code: "L1", purchaseCostBob: null, events: [{ costBob: null, quantity: 2 }] });
  assert.equal(hideCosts("batches/_", ["batches.lots.costs"], batch), batch);
  assert.deepEqual(hideCosts("animals", ["animals.boars.costs"], [{ type: "BOAR", costBob: 1 }, { type: "MOTHER", costBob: 1 }]), [{ type: "BOAR", costBob: 1 }, { type: "MOTHER", costBob: null }]);
});

test("cada permiso del catálogo tiene acción «Ver» en su vista", () => {
  const views = new Set(ALL_PERMISSION_KEYS.map((k) => k.split(".").slice(0, 2).join(".")));
  for (const v of views) assert.ok(isKnownPermission(`${v}.view`), v);
});
