import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";

export type AccessTokenClaims = {
  sub: string;
  platformLevel: string | null;
  activeFarmId: string | null;
  /** Versión de sesión del usuario (`User.tokenVersion`); si cambia, el token deja de valer. */
  tv: number;
};

/** Vigencia del token: 7 días; se revoca antes subiendo `User.tokenVersion`. */
export const ACCESS_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

export function signAccessToken(payload: AccessTokenClaims, expiresInSeconds: number = ACCESS_TOKEN_TTL_SECONDS): string {
  const opts: SignOptions = {
    algorithm: "HS256",
    subject: payload.sub,
    expiresIn: expiresInSeconds,
  };
  return jwt.sign(
    {
      platformLevel: payload.platformLevel,
      activeFarmId: payload.activeFarmId,
      tv: payload.tv,
    },
    env.JWT_SECRET,
    opts,
  );
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload & {
    platformLevel?: string | null;
    activeFarmId?: string | null;
    tv?: number;
  };
  return {
    sub: decoded.sub as string,
    platformLevel: decoded.platformLevel ?? null,
    activeFarmId: decoded.activeFarmId ?? null,
    tv: typeof decoded.tv === "number" ? decoded.tv : 0,
  };
}
