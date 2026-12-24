import { test } from "node:test";
import assert from "node:assert/strict";
import { planAlerts, type OpenAlert, type WantedAlert } from "./plan-alerts.js";

const open = (o: Partial<OpenAlert>): OpenAlert => ({ id: "a", type: "PARTO_INMINENTE", severity: "MEDIUM", message: "Parto en 4 días", isRead: false, animalId: "m1", penId: null, ...o });
const want = (w: Partial<WantedAlert>): WantedAlert => ({ type: "PARTO_INMINENTE", severity: "MEDIUM", message: "Parto en 4 días", animalId: "m1", ...w });

test("un aviso leído no vuelve a salir mientras siga la causa", () => {
  assert.deepEqual(planAlerts([open({ isRead: true })], [want({})]), { create: [], update: [], resolve: [] });
  const [u] = planAlerts([open({ isRead: true })], [want({ message: "Parto en 3 días" })]).update;
  assert.equal(u.escalated, false);
  assert.equal(u.data.isRead, undefined);
});

test("si se agrava, queda sin leer y se vuelve a notificar", () => {
  const [u] = planAlerts([open({ isRead: true })], [want({ message: "Parto en 2 días", severity: "HIGH" })]).update;
  assert.equal(u.escalated, true);
  assert.equal(u.data.isRead, false);
});

test("cierra lo que ya no corresponde y los repetidos", () => {
  const plan = planAlerts([open({}), open({ id: "b" }), open({ id: "c", animalId: "m2" })], [want({})]);
  assert.deepEqual(plan.resolve, ["b", "c"]);
  assert.equal(plan.create.length, 0);
});

test("reconoce por el comienzo del texto: por vencer pasa a vencido sin duplicarse", () => {
  const plan = planAlerts(
    [open({ type: "LOT_EXPIRING", animalId: null, message: "Ivermectina lote 1: vence el 2026-12-22" })],
    [want({ type: "LOT_EXPIRING", animalId: undefined, severity: "HIGH", match: ["Ivermectina lote 1:"], message: "Ivermectina lote 1: vencido el 2026-12-22" })],
  );
  assert.equal(plan.create.length, 0);
  assert.equal(plan.update.length, 1);
  assert.deepEqual(plan.resolve, []);
});
