import Fastify from "fastify";
import { adminModule } from "./modules/admin/index.js";
import { alertsModule } from "./modules/alerts/index.js";
import { authModule } from "./modules/auth/index.js";
import { farmsModule } from "./modules/farms/index.js";
import { healthModule } from "./modules/health/index.js";
import { appReleasesModule } from "./modules/app-releases/index.js";
import { animalsModule } from "./modules/animals/index.js";
import { batchesModule } from "./modules/batches/index.js";
import { infrastructureModule } from "./modules/infrastructure/index.js";
import { inventoryModule } from "./modules/inventory/index.js";
import { foodModule } from "./modules/food/index.js";
import { warehousesModule, warehousesAdminModule } from "./modules/warehouses/index.js";
import { observationsModule } from "./modules/observations/index.js";
import { photosModule } from "./modules/photos/index.js";
import { adminFeaturesModule, featuresModule } from "./modules/features/index.js";
import { farmExportModule } from "./modules/farm-export/index.js";
import { gettingStartedModule } from "./modules/getting-started/index.js";
import { weightsModule } from "./modules/weights/index.js";
import { reproductiveCyclesModule } from "./modules/reproductive-cycles/index.js";
import { statsModule } from "./modules/stats/index.js";
import { salesModule } from "./modules/sales/index.js";
import { financeModule } from "./modules/finance/index.js";
import { tasksModule } from "./modules/tasks/index.js";
import { healthProtocolsModule } from "./modules/health-protocols/index.js";
import { treatmentPlansModule } from "./modules/treatment-plans/index.js";
import { serviceGroupsModule } from "./modules/service-groups/index.js";
import { billingModule, farmSubscriptionModule } from "./modules/billing/index.js";
import { registerAuthContext } from "./plugins/auth-context.js";
import { registerCors } from "./plugins/cors.js";
import { registerAccessGuard } from "./plugins/access-guard.js";
import { registerFarmRefs } from "./plugins/farm-refs.js";
import { registerSecurity } from "./plugins/security.js";
import { env } from "./config/env.js";
import { farmAccessModule, adminAccessModule } from "./modules/access/index.js";
import { publicDemoRequestsModule, adminDemoRequestsModule } from "./modules/demo-requests/index.js";
import { ZodError } from "zod";
import { senasagModule } from "./modules/senasag/index.js";
import { biosecurityModule } from "./modules/biosecurity/index.js";
import { registerIdempotency } from "./plugins/idempotency.js";
import { reportError } from "./lib/report-error.js";
import { AppError } from "./core/errors.js";

/** Fastify instance for `server.ts` or tests. */
export async function buildApp(options: { onRoute?: (route: { method: string | string[]; url: string }) => void } = {}) {
  const fastify = Fastify({
    logger: false,
    disableRequestLogging: true,
    // Detrás de un proxy/balanceador la IP real viene en X-Forwarded-For; sin esto el límite de peticiones sería global.
    // Solo se cree la última dirección, la que agrega el proxy propio: las anteriores las puede inventar el cliente
    // para esquivar los límites de intentos.
    trustProxy: env.TRUST_PROXY ? (_address: string, hop: number) => hop < 1 : false,
    bodyLimit: 1_048_576,
  });

  // Solo para pruebas que recorren todas las rutas (scripts/check-isolation.ts).
  if (options.onRoute) fastify.addHook("onRoute", options.onRoute);

  await registerSecurity(fastify);
  await registerCors(fastify);
  await registerAuthContext(fastify);
  await registerIdempotency(fastify);
  await registerAccessGuard(fastify);
  await registerFarmRefs(fastify);

  // Antes de registrar los módulos: Fastify copia el manejador a cada plugin al cargarlo.
  fastify.setErrorHandler((err, request, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.status).send({ error: err.message, ...(err.code ? { code: err.code } : {}) });
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({
        // Los mensajes propios (p. ej. la regla de contraseña) se muestran tal cual; los de Zod vienen en inglés.
        error: err.issues.find((i) => i.code === "custom")?.message ?? "Datos inválidos",
        code: "INVALID_INPUT",
        details: err.flatten(),
      });
    }
    const prismaCode = (err as { code?: unknown }).code;
    if (prismaCode === "P2002") {
      return reply.code(409).send({ error: "Ya existe un registro con esos datos", code: "DUPLICATE" });
    }
    if (prismaCode === "P2003" || prismaCode === "P2014") {
      return reply.code(409).send({ error: "No se puede: hay registros que dependen de este", code: "HAS_DEPENDENCIES" });
    }
    if (prismaCode === "P2025") {
      return reply.code(404).send({ error: "No se encontró el registro", code: "NOT_FOUND" });
    }
    if (prismaCode === "P2034") {
      return reply.code(409).send({ error: "Otro usuario modificó estos datos al mismo tiempo; intenta de nuevo", code: "CONFLICT_RETRY" });
    }
    // Errores propios de Fastify (JSON mal formado, content-type, cuerpo demasiado grande…).
    const statusCode = (err as { statusCode?: number }).statusCode;
    if (typeof statusCode === "number" && statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({ error: (err as Error).message, code: (err as { code?: string }).code });
    }
    // La ruta con sus parámetros sin sustituir: no deja ids ni búsquedas en el registro.
    reportError(err, `${request.method} ${request.routeOptions.url ?? "ruta desconocida"}`);
    return reply.code(500).send({ error: "Error interno del servidor", code: "INTERNAL" });
  });

  await fastify.register(healthModule);
  await fastify.register(appReleasesModule);
  await fastify.register(authModule, { prefix: "/auth" });
  await fastify.register(adminModule, { prefix: "/admin" });
  await fastify.register(farmsModule, { prefix: "/farms" });
  await fastify.register(infrastructureModule, { prefix: "/farms" });
  await fastify.register(animalsModule, { prefix: "/farms" });
  await fastify.register(batchesModule, { prefix: "/farms" });
  await fastify.register(observationsModule, { prefix: "/farms" });
  await fastify.register(photosModule, { prefix: "/farms" });
  await fastify.register(featuresModule, { prefix: "/farms" });
  await fastify.register(farmExportModule, { prefix: "/farms" });
  await fastify.register(gettingStartedModule, { prefix: "/farms" });
  await fastify.register(adminFeaturesModule, { prefix: "/admin" });
  await fastify.register(alertsModule, { prefix: "/farms" });
  await fastify.register(weightsModule, { prefix: "/farms" });
  await fastify.register(inventoryModule, { prefix: "/farms" });
  await fastify.register(foodModule, { prefix: "/farms" });
  await fastify.register(warehousesModule, { prefix: "/farms" });
  await fastify.register(reproductiveCyclesModule, { prefix: "/farms" });
  await fastify.register(statsModule, { prefix: "/farms" });
  await fastify.register(salesModule, { prefix: "/farms" });
  await fastify.register(financeModule, { prefix: "/farms" });
  await fastify.register(tasksModule, { prefix: "/farms" });
  await fastify.register(healthProtocolsModule, { prefix: "/farms" });
  await fastify.register(treatmentPlansModule, { prefix: "/farms" });
  await fastify.register(serviceGroupsModule, { prefix: "/farms" });
  await fastify.register(farmSubscriptionModule, { prefix: "/farms" });
  await fastify.register(senasagModule, { prefix: "/farms" });
  await fastify.register(biosecurityModule, { prefix: "/farms" });
  await fastify.register(billingModule, { prefix: "/admin" });
  await fastify.register(farmAccessModule, { prefix: "/farms" });
  await fastify.register(adminAccessModule, { prefix: "/admin" });
  await fastify.register(warehousesAdminModule, { prefix: "/admin" });
  await fastify.register(publicDemoRequestsModule, { prefix: "/public" });
  await fastify.register(adminDemoRequestsModule, { prefix: "/admin" });

  fastify.setNotFoundHandler((_request, reply) => {
    return reply.code(404).send({ error: "Not found" });
  });

  return fastify;
}
