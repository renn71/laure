import { diffFromDefaults } from "./production-settings.js";
import { test } from "node:test";
import { csfVaccineWarning } from "./senasag.js";
import assert from "node:assert/strict";
import { farmCategory, movementWarning } from "./senasag.js";
import { herdBalance, type HerdMovement } from "./herd-balance.js";
import { mergeProductionSettings, productionSettingsSchema } from "./production-settings.js";

test("categoría SENASAG según vientres", () => {
  assert.equal(farmCategory(0), null);
  assert.equal(farmCategory(5)?.category, 4);
  assert.equal(farmCategory(6)?.category, 3);
  assert.equal(farmCategory(99)?.category, 3);
  assert.equal(farmCategory(100)?.category, 2);
  assert.equal(farmCategory(500)?.category, 1);
});

test("aviso de ingreso a Santa Cruz desde otro departamento", () => {
  assert.match(movementWarning("Santa Cruz", "Beni") ?? "", /Beni/);
  assert.equal(movementWarning("Santa Cruz", "Santa Cruz"), null);
  assert.equal(movementWarning("Cochabamba", "Beni"), null);
  assert.equal(movementWarning(null, "Beni"), null);
});

test("balance mensual: inicial + altas - bajas = final, descontando lo posterior", () => {
  const d = (s: string) => new Date(`${s}T12:00:00Z`);
  const movements: HerdMovement[] = [
    { date: d("2026-09-30"), kind: "births", heads: 99 }, // antes del periodo: no cuenta
    { date: d("2026-10-05"), kind: "births", heads: 12 },
    { date: d("2026-10-10"), kind: "deaths", heads: 2 },
    { date: d("2026-10-20"), kind: "sales", heads: 30 },
    { date: d("2026-11-03"), kind: "purchases", heads: 5 }, // después: se deshace del final
  ];
  const b = herdBalance(105, movements, d("2026-10-01"), d("2026-11-01"));
  assert.equal(b.closing, 100);
  assert.equal(b.opening, 120);
  assert.equal(b.opening + b.births + b.purchases + b.registrations - b.deaths - b.sales - b.culls, b.closing);
});

test("parámetros: lo no definido toma el estándar", () => {
  const s = mergeProductionSettings({ saleWeightKg: 110, maxStayDays: { FINISHING: 100 } });
  assert.equal(s.saleWeightKg, 110);
  assert.equal(s.maxStayDays.FINISHING, 100);
  assert.equal(s.maxStayDays.NURSERY, 35);
  assert.equal(s.gestationDays, 114);
  assert.equal(productionSettingsSchema.safeParse({ gestationDays: 80 }).success, false);
  assert.equal(productionSettingsSchema.safeParse({ otra: 1 }).success, false);
});

test("avisa de la vacuna de peste porcina clásica solo en Santa Cruz", () => {
  assert.ok(csfVaccineWarning("Santa Cruz", "Vacuna Peste Porcina Clásica"));
  assert.ok(csfVaccineWarning("Santa Cruz", "PPC viva"));
  assert.equal(csfVaccineWarning("Cochabamba", "PPC viva"), null);
  assert.equal(csfVaccineWarning("Santa Cruz", "Parvovirus"), null);
});

test("guarda las fases activas como lista y las recupera", () => {
  const saved = diffFromDefaults(mergeProductionSettings({ activePhases: ["NURSERY", "FINISHING"], ironDay: 0 }));
  assert.deepEqual(saved, { activePhases: ["NURSERY", "FINISHING"], ironDay: 0 });
  assert.deepEqual(mergeProductionSettings(saved).activePhases, ["NURSERY", "FINISHING"]);
});
