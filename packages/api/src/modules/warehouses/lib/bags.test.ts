import { test } from "node:test";
import assert from "node:assert/strict";
import { sameUnit } from "../../../lib/food-units.js";
import { bagsMatchQuantity, planBagExit, unbackedBags, type BagLeft } from "./bags.js";

const sealed = (n: number, kg = 40): BagLeft[] => Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}`, status: "SEALED", bagNumber: i + 1, leftKg: kg }));
const open = (kg: number): BagLeft => ({ id: "o", status: "OPEN", bagNumber: 99, leftKg: kg });
const ids = (t: { id: string }[]) => t.map((x) => x.id);

test("transferir 80 kg lleva dos bolsas de 40, no ochenta", () => {
  assert.deepEqual(ids(planBagExit("kg", sealed(10), { amount: 80, must: 80 })), ["s1", "s2"]);
});

test("lo que no completa una bolsa sale de la abierta", () => {
  const t = planBagExit("kg", [...sealed(3), open(25)], { amount: 90, must: 90 });
  assert.deepEqual(t, [
    { id: "s1", kg: 40, status: "SEALED" },
    { id: "s2", kg: 40, status: "SEALED" },
    { id: "o", kg: 10, status: "OPEN", partial: true },
  ]);
});

test("si hay alimento suelto que cubre el resto, no se abre ninguna bolsa", () => {
  assert.deepEqual(ids(planBagExit("kg", sealed(3), { amount: 90, must: 0 })), ["s1", "s2"]);
  assert.deepEqual(planBagExit("kg", sealed(3), { amount: 0, must: 0 }), []);
});

test("insumo por bolsa: se cuentan bolsas; por quintal: se convierte a kg", () => {
  assert.deepEqual(ids(planBagExit("bolsa", sealed(5), { amount: 2, must: 2 })), ["s1", "s2"]);
  assert.deepEqual(ids(planBagExit("qq", sealed(5, 46), { amount: 2, must: 2 })), ["s1", "s2"]);
});

test("bolsas sin respaldo tras una salida", () => {
  assert.equal(unbackedBags({ moved: 200, stockAfter: 200, inBags: 400 }), 200);
  // Había 300 sueltos: la baja sale de ahí.
  assert.equal(unbackedBags({ moved: 200, stockAfter: 500, inBags: 400 }), 0);
  // Un desfase anterior no se arregla de golpe con una salida chica.
  assert.equal(unbackedBags({ moved: 10, stockAfter: 0, inBags: 400 }), 10);
});

test("la entrada tiene que coincidir con sus bolsas", () => {
  assert.equal(bagsMatchQuantity("kg", 400, 10, 40), true);
  assert.equal(bagsMatchQuantity("kg", 10, 5, 40), false);
  assert.equal(bagsMatchQuantity("bolsa", 5, 5, 40), true);
  assert.equal(bagsMatchQuantity("qq", 10, 10, 46), true);
});

test("misma unidad escrita distinto", () => {
  assert.equal(sameUnit("Kg.", "kilos"), true);
  assert.equal(sameUnit("ml", "ML"), true);
  assert.equal(sameUnit("ml", "frasco"), false);
  assert.equal(sameUnit("bolsa", "saco"), false);
});
