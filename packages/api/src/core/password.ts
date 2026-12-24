import { z } from "zod";

/** Contraseñas que se prueban primero al adivinar (comunes en español e inglés). En minúsculas y sin adornos al final. */
const COMMON = new Set([
  "password", "contraseña", "contrasena", "clave", "secreto", "bienvenido", "administrador", "admin", "usuario", "user",
  "qwerty", "qwertyuiop", "asdfgh", "asdfghjkl", "zxcvbnm", "abc", "abcd", "abcdef", "abcdefg", "abcdefgh",
  "iloveyou", "teamo", "tequiero", "dragon", "futbol", "bolivia", "santacruz", "cochabamba", "lapaz", "bolivar",
  "granja", "chancho", "chanchos", "cerdo", "cerdos", "porcina", "piara", "dehesa", "desa", "welcome", "letmein", "monkey", "princesa",
]);

/** Motivo por el que la contraseña es fácil de adivinar, o null si está bien. */
export function weakPasswordReason(password: string): string | null {
  const p = password.toLowerCase().trim();
  if (p.length < 8) return "La contraseña debe tener al menos 8 caracteres";
  if (/^\d+$/.test(p)) return "Agrega letras: una contraseña solo de números se adivina fácil";
  if (new Set(p).size < 4) return "La contraseña repite demasiado los mismos caracteres";
  // "Granja2024!" o "qwerty123" siguen siendo la misma palabra común con un adorno.
  const core = p.replace(/[\d\W_]+$/u, "").replace(/^[\d\W_]+/u, "");
  if (COMMON.has(core)) return "Esa contraseña es muy común; usa una frase o palabras que solo tú sepas";
  return null;
}

/** Regla única para toda contraseña nueva (alta de usuario, cambio y recuperación). */
export const newPasswordSchema = z
  .string()
  .max(128)
  .superRefine((v, ctx) => {
    const reason = weakPasswordReason(v);
    if (reason) ctx.addIssue({ code: z.ZodIssueCode.custom, message: reason });
  });
