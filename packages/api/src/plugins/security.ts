import type { FastifyInstance, FastifyRequest } from "fastify";
import { env, isProduction } from "../config/env.js";
import { AppError } from "../core/errors.js";

/**
 * Limitador de ventana fija en memoria. Suficiente para una sola instancia de la API; si se escala a varias,
 * moverlo a un almacén compartido (Redis) sin cambiar quien lo llama.
 */
export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** Cuenta un intento; devuelve los segundos de espera si se pasó del límite, o 0. */
  hit(key: string, now = Date.now()): number {
    if (this.hits.size > 20_000) this.prune(now);
    const cur = this.hits.get(key);
    if (!cur || cur.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return 0;
    }
    cur.count += 1;
    return cur.count > this.max ? Math.ceil((cur.resetAt - now) / 1000) : 0;
  }

  /** ¿Ya está bloqueado? No cuenta el intento. */
  blockedFor(key: string, now = Date.now()): number {
    const cur = this.hits.get(key);
    if (!cur || cur.resetAt <= now || cur.count <= this.max) return 0;
    return Math.ceil((cur.resetAt - now) / 1000);
  }

  reset(key: string): void {
    this.hits.delete(key);
  }

  private prune(now: number): void {
    for (const [k, v] of this.hits) if (v.resetAt <= now) this.hits.delete(k);
  }
}

/**
 * Intentos de inicio de sesión fallidos. El bloqueo fuerte es por correo + IP (8): así un tercero no puede dejar
 * fuera al dueño de la cuenta desde otra red. Por correo solo (50) frena ataques distribuidos; por IP (40) frena barridos.
 */
const loginFailsByEmailIp = new RateLimiter(8, 15 * 60_000);
const loginFailsByEmail = new RateLimiter(50, 15 * 60_000);
const loginFailsByIp = new RateLimiter(40, 15 * 60_000);

export function clientIp(request: FastifyRequest): string {
  return request.ip;
}

function tooMany(seconds: number): AppError {
  return new AppError(429, `Demasiados intentos. Vuelve a intentar en ${Math.ceil(seconds / 60)} min.`, "RATE_LIMITED");
}

/** Llamar antes de validar la contraseña: corta a quien ya agotó sus intentos. */
export function assertLoginAllowed(request: FastifyRequest, email: string): void {
  const mail = email.toLowerCase();
  const ip = clientIp(request);
  const wait = Math.max(loginFailsByEmailIp.blockedFor(`${mail}|${ip}`), loginFailsByEmail.blockedFor(mail), loginFailsByIp.blockedFor(ip));
  if (wait > 0) throw tooMany(wait);
}

export function recordLoginFailure(request: FastifyRequest, email: string): void {
  const ip = clientIp(request);
  const mail = email.toLowerCase();
  const wait = Math.max(loginFailsByEmailIp.hit(`${mail}|${ip}`), loginFailsByEmail.hit(mail), loginFailsByIp.hit(ip));
  console.warn(`[security] login fallido email=${maskEmail(email)} ip=${ip}${wait ? " (bloqueado)" : ""}`);
}

/** Intentos fallidos de la contraseña actual al cambiarla: 6 por usuario cada 15 minutos. */
const passwordFails = new RateLimiter(5, 15 * 60_000);
export const passwordChecks = {
  assertAllowed(userId: string): void {
    const wait = passwordFails.blockedFor(userId);
    if (wait > 0) throw tooMany(wait);
  },
  fail: (userId: string) => void passwordFails.hit(userId),
  clear: (userId: string) => passwordFails.reset(userId),
};

/** "ana@granja.bo" → "an***@granja.bo": alcanza para investigar sin dejar correos completos en el registro. */
export function maskEmail(email: string): string {
  const [user, domain] = email.toLowerCase().split("@");
  return `${user.slice(0, 2)}***@${domain ?? ""}`;
}

export function recordLoginSuccess(request: FastifyRequest, email: string): void {
  loginFailsByEmailIp.reset(`${email.toLowerCase()}|${clientIp(request)}`);
}

/**
 * Cabeceras de seguridad para todas las respuestas y un tope general de peticiones por IP (frena abusos y bots
 * sin molestar el uso normal ni la sincronización de la app, que manda ráfagas).
 */
export async function registerSecurity(app: FastifyInstance): Promise<void> {
  const general = new RateLimiter(env.RATE_LIMIT_PER_MINUTE, 60_000);

  app.addHook("onRequest", async (request, reply) => {
    if (request.method === "OPTIONS" || request.url === "/health") return;
    const wait = general.hit(clientIp(request));
    if (wait > 0) {
      reply.header("Retry-After", String(wait));
      throw new AppError(429, "Demasiadas solicitudes. Intenta de nuevo en unos segundos.", "RATE_LIMITED");
    }
  });

  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "no-referrer");
    reply.header("Cross-Origin-Resource-Policy", "same-site");
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    // Las respuestas de la API llevan datos de la granja: que ningún proxy ni navegador las guarde.
    reply.header("Cache-Control", "no-store");
    if (isProduction) reply.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    return payload;
  });
}
