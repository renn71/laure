import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";
import { env, isProduction } from "../config/env.js";

function isAllowedOrigin(origin: string): boolean {
  const allowList = [env.WEB_ORIGIN, ...env.CORS_EXTRA_ORIGINS];
  if (allowList.includes(origin)) return true;
  // En producción solo los orígenes configurados; localhost y redes privadas son para desarrollo.
  if (isProduction) return false;
  if (origin.startsWith("exp://")) return true;
  try {
    const u = new URL(origin);
    if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return true;
    if (/^192\.168\.\d+\.\d+$/.test(u.hostname)) return true;
    if (/^10\.\d+\.\d+\.\d+$/.test(u.hostname)) return true;
  } catch {
    return false;
  }
  return false;
}

/** CORS: web admin + desarrollo Expo (sin `Origin` en native, localhost, `exp://`). */
export async function registerCors(fastify: FastifyInstance): Promise<void> {
  await fastify.register(cors, {
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
    origin: async (origin: string | undefined) => {
      if (origin === undefined) return true;
      return isAllowedOrigin(origin);
    },
  });
}
