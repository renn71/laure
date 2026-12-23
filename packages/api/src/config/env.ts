import "dotenv/config";
import { z } from "zod";

/** Secreto de desarrollo: solo se tolera fuera de producción. */
const DEV_JWT_SECRET = "greeet-dev-jwt-change-me-32!";

function isDevLike(nodeEnv: string | undefined): boolean {
  return nodeEnv === "development" || nodeEnv === "test";
}

if (!process.env.NODE_ENV) {
  // Sin NODE_ENV se asume producción (más seguro). En local, `pnpm dev` lo define como development.
  console.warn("[env] NODE_ENV no está definido: se aplican las reglas de producción (JWT_SECRET propio y CORS cerrado).");
}

const envSchema = z.object({
  NODE_ENV: z.string().default("production"),
  DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string({ required_error: "Define JWT_SECRET (o NODE_ENV=development para usar el de desarrollo)" }).min(16, "JWT_SECRET debe tener al menos 16 caracteres"),
  WEB_ORIGIN: z.string().default("http://localhost:3021"),
  /** Lista separada por comas para orígenes adicionales (p. ej. Expo web `:8081`). */
  CORS_EXTRA_ORIGINS: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : [])),
  PORT: z.coerce.number().default(3020),
  /** Servidor de correo, p. ej. smtps://usuario:clave@smtp.proveedor.com:465. Sin él no se envían correos. */
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default("Dehesa <no-responder@laure.local>"),
  /** true si la API corre detrás de un proxy de confianza (nginx, balanceador). */
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
  /** Tope de peticiones por IP y minuto (ver plugins/security.ts). */
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(600),
});

const parsed = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL,
  // El secreto de desarrollo solo se usa si el entorno se declara explícitamente de desarrollo o pruebas.
  JWT_SECRET: process.env.JWT_SECRET ?? (isDevLike(process.env.NODE_ENV) ? DEV_JWT_SECRET : undefined),
  WEB_ORIGIN: process.env.WEB_ORIGIN,
  CORS_EXTRA_ORIGINS: process.env.CORS_EXTRA_ORIGINS,
  PORT: process.env.PORT,
  SMTP_URL: process.env.SMTP_URL,
  MAIL_FROM: process.env.MAIL_FROM,
  TRUST_PROXY: process.env.TRUST_PROXY,
  RATE_LIMIT_PER_MINUTE: process.env.RATE_LIMIT_PER_MINUTE,
});

export const isProduction = parsed.NODE_ENV === "production";

// En producción un secreto de desarrollo o corto permitiría falsificar sesiones: la API no arranca.
if (isProduction && (parsed.JWT_SECRET === DEV_JWT_SECRET || parsed.JWT_SECRET.length < 32 || /cambiar/i.test(parsed.JWT_SECRET))) {
  throw new Error("JWT_SECRET inseguro: define un secreto propio de al menos 32 caracteres para producción.");
}

export const env = parsed;
