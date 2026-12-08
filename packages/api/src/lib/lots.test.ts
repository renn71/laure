import assert from "node:assert/strict";
import { test } from "node:test";
import { isExpired, pickLots } from "./lots.js";

const at = new Date("2026-12-08T15:00:00Z");
const lot = (id: string, quantity: number, date: string) => ({ id, lotNumber: id, quantity, expiresAt: new Date(`${date}T12:00:00Z`) });
const lots = [lot("NUEVO", 10, "2027-06-01"), lot("VENCIDO", 5, "2026-11-01"), lot("PRONTO", 4, "2026-12-08")];

test("un lote sirve hasta su día de vencimiento", () => {
  assert.equal(isExpired(lots[2].expiresAt, at), false);
  assert.equal(isExpired(lots[1].expiresAt, at), true);
});

test("al tratar usa primero el que vence antes y salta los vencidos", () => {
  const r = pickLots(lots, 6, { at, skipExpired: true });
  assert.deepEqual(r.taken.map((t) => [t.id, t.quantity]), [["PRONTO", 4], ["NUEVO", 2]]);
  assert.equal(r.rest, 0);
});

test("al dar de baja incluye lo vencido y devuelve lo que no tiene lote", () => {
  const r = pickLots(lots, 25, { at, skipExpired: false });
  assert.deepEqual(r.taken.map((t) => t.id), ["VENCIDO", "PRONTO", "NUEVO"]);
  assert.equal(r.rest, 6);
});
