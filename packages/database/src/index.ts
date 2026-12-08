import { Prisma, PrismaClient } from "@prisma/client";

/**
 * Los montos en Bs se guardan como `numeric(14,2)` (exactos en la base, sin errores de coma flotante).
 * Para que el código, la web y la app sigan trabajando con `number`, cada resultado se convierte aquí:
 * todo `Decimal` que devuelve Prisma (campos, includes, agregaciones `_sum`/`_avg`) llega como `number`.
 *
 * Los tipos generados siguen diciendo `Decimal`: por eso el código envuelve esos campos en `Number(...)`
 * antes de operar (en tiempo de ejecución ya es un número y `Number` no cambia nada).
 */
function decimalsToNumbers(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Prisma.Decimal.isDecimal(value)) return (value as Prisma.Decimal).toNumber();
  if (value instanceof Date || Buffer.isBuffer(value)) return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) value[i] = decimalsToNumbers(value[i]);
    return value;
  }
  const obj = value as Record<string, unknown>;
  for (const k of Object.keys(obj)) obj[k] = decimalsToNumbers(obj[k]);
  return obj;
}

function createClient() {
  return new PrismaClient().$extends({
    name: "decimal-as-number",
    query: {
      async $allOperations({ args, query }) {
        return decimalsToNumbers(await query(args));
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

/** Cliente con la conversión Decimal → number (tipado como PrismaClient para que `Prisma.TransactionClient` siga encajando). */
export const prisma: PrismaClient = globalForPrisma.prisma ?? (createClient() as unknown as PrismaClient);

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export * from "@prisma/client";
