import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";

export type AccessTokenClaims = {
  sub: string;
  platformLevel: string | null;
  activeFarmId: string | null;
};

export function signAccessToken(payload: AccessTokenClaims, expiresInSeconds: number = 7 * 24 * 60 * 60): string {
  const opts: SignOptions = {
    algorithm: "HS256",
    subject: payload.sub,
    expiresIn: expiresInSeconds,
  };
  return jwt.sign(
    {
      platformLevel: payload.platformLevel,
      activeFarmId: payload.activeFarmId,
    },
    env.JWT_SECRET,
    opts,
  );
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as jwt.JwtPayload & {
    platformLevel?: string | null;
    activeFarmId?: string | null;
  };
  return {
    sub: decoded.sub as string,
    platformLevel: decoded.platformLevel ?? null,
    activeFarmId: decoded.activeFarmId ?? null,
  };
}
