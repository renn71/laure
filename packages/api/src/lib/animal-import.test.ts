import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAnimalCsv } from "./animal-import.js";

test("lee el CSV de Excel con punto y coma, fechas día/mes/año y coma decimal", () => {
  const [row] = parseAnimalCsv('\uFEFFArete;Tipo;Nacimiento;Peso;Origen;Notas\r\nM-1;Madre;05/03/2025;180,5;Comprado;"buena; dócil"\r\n');
  assert.deepEqual(
    { ...row.data, breed: undefined },
    {
      earTag: "M-1",
      type: "MOTHER",
      breed: undefined,
      line: undefined,
      birthDate: "2025-03-05T12:00:00.000Z",
      entryDate: undefined,
      weight: 180.5,
      origin: "PURCHASED",
      originFarmName: undefined,
      entryGmaNumber: undefined,
      notes: "buena; dócil",
    },
  );
});

test("señala la fila y el motivo", () => {
  const rows = parseAnimalCsv("arete,tipo,nacimiento\nV-1,verraco,31/02/2025\nV-1,gato,\n");
  assert.equal(rows[0].line, 2);
  assert.match(rows[0].error!, /nacimiento/);
  assert.match(rows[1].error!, /repetido.*no reconocido/);
});

test("exige la columna arete", () => {
  assert.match(parseAnimalCsv("codigo;tipo\n1;madre")[0].error!, /arete/);
});
