import type { AccessTokenClaims } from "./core/jwt.js";

declare module "fastify" {
  interface FastifyRequest {
    claims?: AccessTokenClaims;
  }
}

export {};
