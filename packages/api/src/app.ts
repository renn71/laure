import Fastify from "fastify";
import { adminModule } from "./modules/admin/index.js";
import { alertsModule } from "./modules/alerts/index.js";
import { authModule } from "./modules/auth/index.js";
import { farmsModule } from "./modules/farms/index.js";
import { healthModule } from "./modules/health/index.js";
import { animalsModule } from "./modules/animals/index.js";
import { batchesModule } from "./modules/batches/index.js";
import { infrastructureModule } from "./modules/infrastructure/index.js";
import { inventoryModule } from "./modules/inventory/index.js";
import { foodModule } from "./modules/food/index.js";
import { observationsModule } from "./modules/observations/index.js";
import { weightsModule } from "./modules/weights/index.js";
import { reproductiveCyclesModule } from "./modules/reproductive-cycles/index.js";
import { statsModule } from "./modules/stats/index.js";
import { salesModule } from "./modules/sales/index.js";
import { registerAuthContext } from "./plugins/auth-context.js";
import { registerCors } from "./plugins/cors.js";
import { AppError } from "./core/errors.js";

/** Fastify instance for `server.ts` or tests. */
export async function buildApp() {
  const fastify = Fastify({
    logger: false,
    disableRequestLogging: true,
  });

  await registerCors(fastify);
  await registerAuthContext(fastify);

  await fastify.register(healthModule);
  await fastify.register(authModule, { prefix: "/auth" });
  await fastify.register(adminModule, { prefix: "/admin" });
  await fastify.register(farmsModule, { prefix: "/farms" });
  await fastify.register(infrastructureModule, { prefix: "/farms" });
  await fastify.register(animalsModule, { prefix: "/farms" });
  await fastify.register(batchesModule, { prefix: "/farms" });
  await fastify.register(observationsModule, { prefix: "/farms" });
  await fastify.register(alertsModule, { prefix: "/farms" });
  await fastify.register(weightsModule, { prefix: "/farms" });
  await fastify.register(inventoryModule, { prefix: "/farms" });
  await fastify.register(foodModule, { prefix: "/farms" });
  await fastify.register(reproductiveCyclesModule, { prefix: "/farms" });
  await fastify.register(statsModule, { prefix: "/farms" });
  await fastify.register(salesModule, { prefix: "/farms" });

  fastify.setNotFoundHandler((_request, reply) => {
    return reply.code(404).send({ error: "Not found" });
  });

  fastify.setErrorHandler((err, _request, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.status).send({ error: err.message, ...(err.code ? { code: err.code } : {}) });
    }
    console.error(err);
    return reply.code(500).send({ error: "Internal server error" });
  });

  return fastify;
}
