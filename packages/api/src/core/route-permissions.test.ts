import assert from "node:assert/strict";
import { test } from "node:test";
import { routeNeed } from "./route-permissions.js";

const needs = (method: string, path: string, permission: string) => {
  const need = routeNeed(method, path);
  assert.ok(Array.isArray(need) && need.includes(permission), `${method} ${path} → ${JSON.stringify(need)}, falta ${permission}`);
};
const denies = (method: string, path: string, permission: string) => {
  const need = routeNeed(method, path);
  assert.ok(need !== "open" && (need === "admin" || !need.includes(permission)), `${method} ${path} no debería abrirse con ${permission}`);
};

test("lo que no está listado solo lo hace el administrador", () => {
  assert.equal(routeNeed("POST", "algo-nuevo"), "admin");
  assert.equal(routeNeed("DELETE", "alerts/1"), "admin");
});

test("el dinero exige finanzas, no almacén ni ventas", () => {
  for (const path of ["purchases", "purchases/1/receive", "purchases/1/payments", "expenses", "cash-transfers"]) {
    needs("POST", path, "finance.manage");
    denies("POST", path, "warehouse.manage");
    denies("POST", path, "finance.view");
  }
  denies("GET", "purchases", "warehouse.view");
  denies("GET", "cash-accounts", "sales.view");
});

test("cobrar y anular ventas exige liquidar, no solo crear", () => {
  for (const path of ["sale-executions/1/settlement", "sale-executions/1/payments", "sale-executions/1/void"]) {
    needs("POST", path, "sales.settle");
    denies("POST", path, "sales.create");
  }
});

test("contabilidad va aparte de finanzas", () => {
  needs("GET", "finance/tax-books", "accounting.view");
  denies("GET", "finance/tax-books", "finance.view");
  denies("POST", "finance/periods", "finance.manage");
});

test("tratar no permite mover el catálogo ni los lotes del almacén", () => {
  needs("POST", "inventory/1/movements", "medicine.treat");
  needs("POST", "treatment-plans", "medicine.treat");
  denies("POST", "inventory", "medicine.treat");
  denies("POST", "inventory-lots", "medicine.treat");
  denies("POST", "warehouses/transfers", "warehouse.feed");
});

test("la barra final y HEAD no cambian la regla", () => {
  assert.deepEqual(routeNeed("HEAD", "purchases/"), routeNeed("GET", "purchases"));
});
