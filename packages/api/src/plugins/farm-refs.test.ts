import assert from "node:assert/strict";
import { test } from "node:test";
import { collectRefs, refOwner } from "./farm-refs.js";

test("reconoce a qué registro apunta cada campo", () => {
  const expected: Record<string, string | null> = {
    customerId: "customer", destinationCustomerId: "customer", toWarehouseId: "warehouse", sourceBatchId: "batch", penIds: "pen",
    inventoryItemId: "item", itemId: "item", motherAnimalId: "animal", damId: "dam", cashAccountId: "account", toAccountId: "account",
    saleExecutionId: "execution", salesOrderId: "order", animalSaleId: "sale", serviceGroupId: "serviceGroup", roleIds: "role",
    documentId: null, taxId: null, id: null, paid: null, assignedToId: null,
  };
  for (const [k, v] of Object.entries(expected)) assert.equal(refOwner(k), v, k);
});

test("junta referencias anidadas y listas", () => {
  const refs = collectRefs({ supplierId: "s1", lines: [{ itemId: "i1" }, { itemId: "i2" }], penIds: ["p1"], customerId: null });
  assert.deepEqual([...refs].map(([k, v]) => [k, [...v]]), [["supplier", ["s1"]], ["item", ["i1", "i2"]], ["pen", ["p1"]]]);
});
