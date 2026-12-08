import { env } from "./config/env.js";
import { buildApp } from "./app.js";
import { ensureAllFarmsRoles } from "./core/access.js";
import { reportError } from "./lib/report-error.js";
import { startAutomationScheduler } from "./modules/alerts/services/flow-automation.service.js";

async function main(): Promise<void> {
  const app = await buildApp();
  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  await ensureAllFarmsRoles().catch((e) => console.error("ensureAllFarmsRoles", e));
  startAutomationScheduler();
  console.log(`@greeet/api (Fastify) escuchando en http://localhost:${env.PORT}`);
}

// Una promesa suelta que falla se registra y avisa en vez de tumbar el servidor sin rastro.
process.on("unhandledRejection", (e) => reportError(e, "promesa sin manejar"));

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
