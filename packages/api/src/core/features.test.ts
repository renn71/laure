import assert from "node:assert/strict";
import { test } from "node:test";
import { activeModules, blockingFeature, featureState, resolveFeatureSettings } from "./features.js";

const on = (stored: unknown) => {
  const settings = resolveFeatureSettings(stored);
  const modules = activeModules(null, settings);
  return { modules, state: featureState(modules, settings) };
};

test("sin configuración todo está encendido", () => {
  assert.ok(Object.values(on(null).state).every(Boolean));
});

test("apagar un módulo apaga sus funciones y los módulos que dependen de él", () => {
  const { modules, state } = on({ offModules: ["animals"] });
  assert.ok(!modules.includes("animals") && !modules.includes("medicine"));
  assert.equal(state.withdrawal, false);
  assert.equal(state.lots, true);
});

test("los módulos núcleo no se apagan y lo desconocido se ignora", () => {
  const s = resolveFeatureSettings({ offModules: ["settings", "inventado"], off: ["lots", "otro"] });
  assert.deepEqual(s, { offModules: [], off: ["lots"] });
});

test("una función requerida arrastra a la que depende de ella", () => {
  assert.equal(on({ off: ["feedBags"] }).state.ration, false);
});

test("solo se bloquea la escritura de lo apagado", () => {
  const { state } = on({ off: ["multiWarehouse"] });
  assert.equal(blockingFeature("warehouses/transfers", state)?.key, "multiWarehouse");
  // Recibir o anular algo que ya estaba en camino se sigue pudiendo.
  assert.equal(blockingFeature("warehouses/transfers/_/receive", state), undefined);
  assert.equal(blockingFeature("warehouses/counts", state), undefined);
});
