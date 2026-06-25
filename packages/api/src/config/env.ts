import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().optional(),
  JWT_SECRET: z.string().min(16, "JWT_SECRET debe tener al menos 16 caracteres"),
  WEB_ORIGIN: z.string().default("http://localhost:3001"),
  /** Lista separada por comas para orígenes adicionales (p. ej. Expo web `:8081`). */
  CORS_EXTRA_ORIGINS: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : [])),
  PORT: z.coerce.number().default(3001),
});

export const env = envSchema.parse({
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET ?? "greeet-dev-jwt-change-me-32!",
  WEB_ORIGIN: process.env.WEB_ORIGIN,
  CORS_EXTRA_ORIGINS: process.env.CORS_EXTRA_ORIGINS,
  PORT: process.env.PORT,
});
