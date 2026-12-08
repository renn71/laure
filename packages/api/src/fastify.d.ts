import type { AccessTokenClaims } from "./core/jwt.js";

declare module "fastify" {
  interface FastifyRequest {
    claims?: AccessTokenClaims;
    /** El token era válido pero la sesión se revocó (ver core/session.ts). */
    sessionRevoked?: boolean;
  }
}

export {};
