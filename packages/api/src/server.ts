import { env } from "./config/env.js";
import { buildApp } from "./app.js";

async function main(): Promise<void> {
  const app = await buildApp();
  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  console.log(`@greeet/api (Fastify) escuchando en http://localhost:${env.PORT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
