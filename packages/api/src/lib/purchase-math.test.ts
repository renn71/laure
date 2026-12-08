import assert from "node:assert/strict";
import { test } from "node:test";
import { buildInstallments, computeTotals } from "./purchase-math.js";

test("total con descuento e impuesto, sin errores de coma flotante", () => {
  assert.deepEqual(computeTotals([{ quantity: 3, unitCostBob: 0.1 }, { quantity: 1, unitCostBob: 0.2 }], 0.1, 0.05), {
    subtotalBob: 0.5,
    totalBob: 0.45,
  });
});

test("el descuento no puede superar la compra", () => {
  assert.throws(() => computeTotals([{ quantity: 1, unitCostBob: 10 }], 11, 0), /descuento/);
});

test("las cuotas suman exactamente el total y vencen cada 30 días", () => {
  const cuotas = buildInstallments(100, 3, new Date("2026-01-01T12:00:00Z"), 15);
  assert.deepEqual(cuotas.map((c) => c.amountBob), [33.33, 33.33, 33.34]);
  assert.deepEqual(cuotas.map((c) => c.dueDate.toISOString().slice(0, 10)), ["2026-01-16", "2026-02-15", "2026-03-17"]);
});
