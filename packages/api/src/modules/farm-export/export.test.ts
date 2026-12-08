import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { buildZip } from "../../lib/zip.js";
import { exportTables } from "./index.js";
import { routeNeed } from "../../core/route-permissions.js";

test("el zip se puede leer de vuelta", () => {
  const zip = buildZip([{ name: "a/ñandú.csv", data: Buffer.from("x,y\n1,2\n") }, { name: "f.jpg", data: Buffer.from([1, 2, 3]) }]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  const nameLen = zip.readUInt16LE(26);
  assert.equal(zip.subarray(30, 30 + nameLen).toString("utf8"), "a/ñandú.csv");
  const size = zip.readUInt32LE(18);
  assert.equal(inflateRawSync(zip.subarray(30 + nameLen, 30 + nameLen + size)).toString(), "x,y\n1,2\n");
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), 2);
});

test("exporta las tablas de la granja y sus hijas, sin secretos ni facturación", () => {
  const tables = exportTables().map((t) => t.model);
  for (const m of ["Animal", "AnimalBatch", "SalesOrder", "SalesOrderLine", "SalePaymentRecord", "PurchaseLine", "InventoryTransferLine", "AnimalLocationHistory"]) assert.ok(tables.includes(m), m);
  for (const m of ["User", "Subscription", "SubscriptionInvoice", "PasswordResetToken", "DeviceToken", "IdempotencyKey"]) assert.ok(!tables.includes(m), m);
  for (const t of exportTables()) assert.ok(!t.fields.some((f) => /password|tokenHash/i.test(f)), t.model);
});

test("solo administradores descargan todo", () => {
  assert.equal(routeNeed("GET", "export"), "admin");
});
