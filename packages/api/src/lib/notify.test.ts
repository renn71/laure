import { test } from "node:test";
import assert from "node:assert/strict";
import { localDayStart, localHour, summaryText, visitDayEnd } from "./notify.js";

test("el día local es el de Bolivia (UTC−4)", () => {
  // 02:00 UTC del 10 = 22:00 del 9 en Bolivia.
  const now = new Date("2026-12-10T02:00:00Z");
  assert.equal(localHour(now), 22);
  assert.equal(localDayStart(now).toISOString(), "2026-12-09T04:00:00.000Z");
  assert.equal(localHour(new Date("2026-12-10T10:30:00Z")), 6);
  assert.equal(localDayStart(new Date("2026-12-10T10:30:00Z")).toISOString(), "2026-12-10T04:00:00.000Z");
});

test("texto del resumen de la mañana", () => {
  assert.equal(summaryText(1, 0), "1 tarea para hoy");
  assert.equal(summaryText(2, 1), "3 tareas para hoy (1 atrasada)");
  assert.equal(summaryText(0, 2), "2 tareas para hoy (2 atrasadas)");
});

test("una visita olvidada se cierra a las 23:59 del día en que entró", () => {
  // Entró 21:00 del 9 en Bolivia (01:00 UTC del 10).
  assert.equal(visitDayEnd(new Date("2026-12-10T01:00:00Z")).toISOString(), "2026-12-10T03:59:00.000Z");
});
