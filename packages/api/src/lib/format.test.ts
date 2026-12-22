import assert from "node:assert/strict";
import { test } from "node:test";
import { fmtQty } from "./format.js";

test("fmtQty muestra cantidades sin restos de redondeo", () => {
  assert.equal(fmtQty(4289.899999999997), "4.289,9");
  assert.equal(fmtQty(0.1 + 0.2), "0,3");
  assert.equal(fmtQty(12), "12");
  assert.equal(fmtQty(null), "—");
});
