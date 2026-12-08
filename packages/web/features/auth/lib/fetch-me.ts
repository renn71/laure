import { apiFetch, UnauthorizedError } from "@/lib/api";
import { getAccessTokenFromStorage, persistAccessToken } from "@/lib/auth-storage";
import type { MeResponse } from "@/features/auth/types";

const RENEW_AFTER_MS = 24 * 3_600_000;

/** Fecha de emisión del JWT (claim `iat`), o null si no se puede leer. */
function issuedAt(token: string): number | null {
  try {
    const part = token.split(".")[1];
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof json.iat === "number" ? json.iat * 1000 : null;
  } catch {
    return null;
  }
}

/** Sesión deslizante: si el token tiene más de un día, se cambia por uno nuevo (sin bloquear la carga). */
async function renewIfOld() {
  const token = getAccessTokenFromStorage();
  const iat = token ? issuedAt(token) : null;
  if (!token || iat === null || Date.now() - iat < RENEW_AFTER_MS) return;
  try {
    const res = await apiFetch("/auth/refresh", { method: "POST" });
    if (!res.ok) return;
    const body = (await res.json()) as { accessToken?: string };
    if (body.accessToken && getAccessTokenFromStorage() === token) persistAccessToken(body.accessToken);
  } catch {
    // Sin conexión: se intenta en la próxima carga.
  }
}

export async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new UnauthorizedError();
  void renewIfOld();
  return res.json() as Promise<MeResponse>;
}
