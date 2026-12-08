import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyTenantPatch,
  compactSettings,
  DEFAULT_INVENTORY_SETTINGS,
  resolveLocks,
  resolveSettings,
} from "./settings.js";
import { stockValue, unitCost } from "./valuation.js";
import { countAdjustments, countSummary } from "./count.js";

// ── Configuración ─────────────────────────────────────────────────────────────

test("resolveSettings: sin datos usa los valores por defecto", () => {
  assert.deepEqual(resolveSettings(null), DEFAULT_INVENTORY_SETTINGS);
  assert.deepEqual(resolveSettings([]), DEFAULT_INVENTORY_SETTINGS);
});

test("resolveSettings: ignora claves desconocidas y valores inválidos clave por clave", () => {
  const s = resolveSettings({ transferMode: "WITH_RECEIPT", foodStockMode: "NOPE", foo: 1, allowNegativeStock: "yes" });
  assert.equal(s.transferMode, "WITH_RECEIPT");
  assert.equal(s.foodStockMode, DEFAULT_INVENTORY_SETTINGS.foodStockMode);
  assert.equal(s.allowNegativeStock, DEFAULT_INVENTORY_SETTINGS.allowNegativeStock);
  assert.equal("foo" in s, false);
});

test("compactSettings guarda solo lo que difiere del valor por defecto", () => {
  assert.deepEqual(compactSettings(DEFAULT_INVENTORY_SETTINGS), {});
  assert.deepEqual(compactSettings({ ...DEFAULT_INVENTORY_SETTINGS, showValuation: false }), { showValuation: false });
});

test("resolveLocks filtra claves que no existen", () => {
  assert.deepEqual(resolveLocks(["transferMode", "hack", 3]), ["transferMode"]);
  assert.deepEqual(resolveLocks("transferMode"), []);
});

test("applyTenantPatch: la granja no puede cambiar una clave bloqueada", () => {
  const current = { ...DEFAULT_INVENTORY_SETTINGS };
  const r = applyTenantPatch(current, { transferMode: "WITH_RECEIPT", showValuation: false }, ["transferMode"]);
  assert.deepEqual(r.blocked, ["transferMode"]);
  assert.equal(r.next, current);
});

test("applyTenantPatch: reenviar el mismo valor de una clave bloqueada no es un cambio", () => {
  const current = { ...DEFAULT_INVENTORY_SETTINGS };
  const r = applyTenantPatch(current, { transferMode: current.transferMode, showValuation: false }, ["transferMode"]);
  assert.deepEqual(r.blocked, []);
  assert.equal(r.next.showValuation, false);
});

// ── Valorización ──────────────────────────────────────────────────────────────

const d = (s: string) => new Date(s);

test("unitCost AVERAGE es el promedio ponderado por cantidad", () => {
  const cost = unitCost(
    [
      { quantity: 10, unitCostBob: 5, recordedAt: d("2026-01-01") },
      { quantity: 30, unitCostBob: 9, recordedAt: d("2026-02-01") },
    ],
    "AVERAGE",
  );
  assert.equal(cost, 8); // (50 + 270) / 40
});

test("unitCost LAST_COST toma la entrada más reciente", () => {
  const cost = unitCost(
    [
      { quantity: 10, unitCostBob: 5, recordedAt: d("2026-03-01") },
      { quantity: 30, unitCostBob: 9, recordedAt: d("2026-02-01") },
    ],
    "LAST_COST",
  );
  assert.equal(cost, 5);
});

test("unitCost sin entradas válidas devuelve null", () => {
  assert.equal(unitCost([], "AVERAGE"), null);
  assert.equal(unitCost([{ quantity: 0, unitCostBob: 5, recordedAt: d("2026-01-01") }], "AVERAGE"), null);
});

test("stockValue no valoriza stock negativo ni sin costo", () => {
  assert.equal(stockValue(4, 2.5), 10);
  assert.equal(stockValue(-3, 2.5), 0);
  assert.equal(stockValue(4, null), null);
});

// ── Conteos ───────────────────────────────────────────────────────────────────

test("countAdjustments ignora líneas sin contar y sin diferencia", () => {
  const adj = countAdjustments([
    { itemId: "a", systemQuantity: 10, countedQuantity: 8 },
    { itemId: "b", systemQuantity: 5, countedQuantity: 5 },
    { itemId: "c", systemQuantity: 2, countedQuantity: null },
    { itemId: "d", systemQuantity: 0, countedQuantity: 3.5 },
  ]);
  assert.deepEqual(adj.map((a) => [a.itemId, a.difference]), [["a", -2], ["d", 3.5]]);
});

test("countAdjustments redondea errores de coma flotante", () => {
  const [a] = countAdjustments([{ itemId: "a", systemQuantity: 0.1 + 0.2, countedQuantity: 0.4 }]);
  assert.equal(a.difference, 0.1);
});

test("countSummary resume avance y diferencias", () => {
  const s = countSummary([
    { itemId: "a", systemQuantity: 10, countedQuantity: 8 },
    { itemId: "b", systemQuantity: 5, countedQuantity: 6 },
    { itemId: "c", systemQuantity: 2, countedQuantity: null },
  ]);
  assert.deepEqual(s, { total: 3, counted: 2, pending: 1, withDifference: 2, surplus: 1, shortage: 1 });
});
