import assert from "node:assert/strict";
import { test } from "node:test";
import { newPasswordSchema, weakPasswordReason } from "./password.js";

test("rechaza lo corto, solo números, repetido y palabras comunes con adornos", () => {
  for (const p of ["abc123", "12345678", "aaaaaaaa", "password1", "Granja2024!", "qwerty12345", "123admin123", "contraseña1"]) {
    assert.ok(weakPasswordReason(p), p);
  }
});

test("acepta frases y contraseñas propias", () => {
  for (const p of ["la vaca come sola", "tresGalpones7", "farmAdmin12345", "granja-del-abuelo"]) assert.equal(weakPasswordReason(p), null, p);
  assert.equal(newPasswordSchema.safeParse("x".repeat(20) + "yzw" + "a".repeat(120)).success, false);
});
