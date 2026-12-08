import { prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { assertInRange, assertNotFuture, LIMITS } from "../../../lib/data-quality.js";
import { IMPORT_MAX_ROWS, parseAnimalCsv } from "../../../lib/animal-import.js";
import { createAnimalSchema } from "../schemas/animals.schema.js";
import { createAnimal } from "./animals.service.js";

/**
 * Alta masiva desde CSV. Con `dryRun` solo revisa; sin él crea las filas válidas una por una
 * (mismas reglas que el alta manual: límites del plan, rangos, aretes únicos) y devuelve las que fallaron.
 */
export async function importAnimals(farmId: string, csv: string, dryRun: boolean, userId: string) {
  const rows = parseAnimalCsv(csv);
  if (rows.length > IMPORT_MAX_ROWS) throw new AppError(400, `Máximo ${IMPORT_MAX_ROWS} animales por archivo`, "IMPORT_TOO_LARGE");

  const existing = await prisma.animal.findMany({
    where: { farmId, earTag: { in: rows.map((r) => r.earTag).filter(Boolean) } },
    select: { earTag: true },
  });
  const taken = new Set(existing.map((a) => a.earTag));

  const errors: { line: number; earTag: string; error: string }[] = [];
  let ok = 0;
  for (const row of rows) {
    const parsed = row.data ? createAnimalSchema.safeParse(row.data) : null;
    const error =
      row.error ??
      (taken.has(row.earTag) ? "ya existe un animal con ese arete" : null) ??
      (parsed && !parsed.success ? parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : null);
    if (error || !parsed?.success) {
      errors.push({ line: row.line, earTag: row.earTag, error: error ?? "fila inválida" });
      continue;
    }
    try {
      // La revisión previa aplica las mismas reglas de fechas y rangos que el alta.
      assertInRange("Peso (kg)", parsed.data.weight, LIMITS.animalWeightKg);
      assertNotFuture("Fecha de nacimiento", parsed.data.birthDate);
      assertNotFuture("Fecha de ingreso", parsed.data.entryDate);
      if (!dryRun) await createAnimal(farmId, parsed.data, userId, true);
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      errors.push({ line: row.line, earTag: row.earTag, error: e.message });
      continue;
    }
    ok++;
  }
  return { dryRun, ok, errors };
}
