import assert from "node:assert/strict";
import { test } from "node:test";
import { reorderAdvice } from "./reorder.js";

test("bajo el mínimo: repone hasta el doble del mínimo", () => {
  assert.deepEqual(reorderAdvice({ stock: 4, minStock: 10, used30d: 0, onOrder: 0 }), { daysLeft: null, suggested: 16 });
});

test("se está acabando aunque no tenga mínimo", () => {
  assert.deepEqual(reorderAdvice({ stock: 20, minStock: null, used30d: 60, onOrder: 0 }), { daysLeft: 10, suggested: 40 });
});

test("lo ya pedido cuenta", () => {
  assert.equal(reorderAdvice({ stock: 4, minStock: 10, used30d: 0, onOrder: 20 }).suggested, 0);
});
