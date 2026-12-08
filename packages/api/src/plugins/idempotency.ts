import type { FastifyInstance, FastifyRequest } from "fastify";
import { prisma } from "@greeet/database";

const TTL_MS = 48 * 60 * 60 * 1000;
/** Una reserva sin respuesta más vieja que esto se considera abandonada (la API se cayó a mitad). */
const STALE_PENDING_MS = 2 * 60 * 1000;
const WRITE_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);
const MAX_STORED_RESPONSE = 256 * 1024;

declare module "fastify" {
  interface FastifyRequest {
    idempotencyId?: string;
  }
}

function keyOf(request: FastifyRequest): string | null {
  const key = request.headers["idempotency-key"];
  if (typeof key !== "string" || key.length === 0 || key.length > 100) return null;
  return key;
}

/**
 * Reintentos seguros (app sin conexión, doble envío): la primera petición con un `Idempotency-Key` reserva la
 * clave en la base antes de ejecutarse; las repeticiones reciben la misma respuesta guardada, o 409 si la primera
 * aún se está ejecutando. La clave se liga al usuario y al método: nadie puede anular la operación de otro.
 * Si la operación falla (4xx/5xx) la reserva se borra para que el reintento vuelva a ejecutarse.
 */
export async function registerIdempotency(app: FastifyInstance): Promise<void> {
  // Purga periódica; `unref` para no mantener vivo el proceso en pruebas.
  const timer = setInterval(() => {
    void prisma.idempotencyKey.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - TTL_MS) } } }).catch(() => undefined);
  }, 60 * 60 * 1000);
  timer.unref();

  app.addHook("preHandler", async (request, reply) => {
    if (!WRITE_METHODS.has(request.method)) return;
    const key = keyOf(request);
    const userId = request.claims?.sub;
    if (!key || !userId) return;
    const path = request.url.split("?")[0].slice(0, 500);

    try {
      const row = await prisma.idempotencyKey.create({ data: { userId, key, method: request.method, path } });
      request.idempotencyId = row.id;
      return;
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
    }

    const prev = await prisma.idempotencyKey.findUnique({ where: { userId_method_key: { userId, method: request.method, key } } });
    if (!prev) return; // se borró entre medio: dejar pasar
    if (prev.path !== path) {
      return reply.code(422).send({ error: "La clave de idempotencia ya se usó en otra operación", code: "IDEMPOTENCY_KEY_REUSED" });
    }
    if (prev.statusCode === null) {
      if (Date.now() - prev.createdAt.getTime() > STALE_PENDING_MS) {
        await prisma.idempotencyKey.delete({ where: { id: prev.id } }).catch(() => undefined);
        const row = await prisma.idempotencyKey.create({ data: { userId, key, method: request.method, path } });
        request.idempotencyId = row.id;
        return;
      }
      return reply.code(409).send({ error: "La operación ya se está procesando", code: "IDEMPOTENCY_IN_PROGRESS" });
    }
    reply.header("Idempotent-Replay", "true");
    reply.code(prev.statusCode);
    if (prev.response === null) return reply.send();
    reply.type("application/json; charset=utf-8");
    return reply.send(prev.response);
  });

  app.addHook("onSend", async (request, reply, payload) => {
    const id = request.idempotencyId;
    if (!id) return payload;
    request.idempotencyId = undefined;
    if (reply.statusCode >= 400) {
      await prisma.idempotencyKey.delete({ where: { id } }).catch(() => undefined);
      return payload;
    }
    const text = typeof payload === "string" ? payload : payload == null ? null : Buffer.isBuffer(payload) ? payload.toString("utf8") : null;
    await prisma.idempotencyKey
      .update({
        where: { id },
        data: { statusCode: reply.statusCode, response: text && text.length <= MAX_STORED_RESPONSE ? text : null },
      })
      .catch(() => undefined);
    return payload;
  });
}
