import { test } from "node:test";
import assert from "node:assert/strict";
import { invoiceDueDate, planBillingActions, PAYMENT_TERM_DAYS, type SubscriptionSnapshot } from "./billing-rules.js";

const DAY = 86_400_000;
const now = new Date("2026-12-21T12:00:00Z");
const inDays = (n: number) => new Date(now.getTime() + n * DAY);
const sub = (o: Partial<SubscriptionSnapshot>): SubscriptionSnapshot => ({
  farmId: "f",
  status: "ACTIVE",
  currentPeriodEnd: inDays(20),
  oldestUnpaidDue: null,
  ...o,
});

test("la factura vence a los días de plazo desde el inicio del periodo, o desde hoy si ya empezó", () => {
  assert.equal(invoiceDueDate(now, inDays(5)).getTime(), inDays(5 + PAYMENT_TERM_DAYS).getTime());
  assert.equal(invoiceDueDate(now, inDays(-3)).getTime(), inDays(PAYMENT_TERM_DAYS).getTime());
});

test("renueva una semana antes del fin del periodo, también al terminar la prueba", () => {
  assert.deepEqual(planBillingActions([sub({ currentPeriodEnd: inDays(20) })], now), []);
  assert.deepEqual(planBillingActions([sub({ farmId: "a", currentPeriodEnd: inDays(6) })], now), [{ farmId: "a", action: "renew" }]);
  assert.deepEqual(planBillingActions([sub({ farmId: "t", status: "TRIALING", currentPeriodEnd: inDays(1) })], now), [{ farmId: "t", action: "renew" }]);
});

test("no emite otra factura si hay una impaga", () => {
  assert.deepEqual(planBillingActions([sub({ currentPeriodEnd: inDays(2), oldestUnpaidDue: inDays(3) })], now), []);
});

test("suspende solo pasado el periodo de gracia y nunca canceladas ni suspendidas", () => {
  assert.deepEqual(planBillingActions([sub({ status: "PAST_DUE", oldestUnpaidDue: inDays(-10) })], now), []);
  assert.deepEqual(planBillingActions([sub({ farmId: "m", status: "PAST_DUE", oldestUnpaidDue: inDays(-16) })], now), [{ farmId: "m", action: "suspend" }]);
  assert.deepEqual(planBillingActions([sub({ status: "PAST_DUE", oldestUnpaidDue: inDays(-5) })], now, 3), [{ farmId: "f", action: "suspend" }]);
  assert.deepEqual(planBillingActions([sub({ status: "CANCELLED", currentPeriodEnd: inDays(-1) }), sub({ status: "SUSPENDED", oldestUnpaidDue: inDays(-90) })], now), []);
});
