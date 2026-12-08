import { apiFetch, UnauthorizedError } from "@/lib/api";
import { markSignedIn, sessionSince } from "@/lib/auth-storage";
import type { MeResponse } from "@/features/auth/types";

const RENEW_AFTER_MS = 24 * 3_600_000;

/** Sesión deslizante: si la sesión tiene más de un día, se renueva (sin bloquear la carga). */
async function renewIfOld() {
  const since = sessionSince();
  if (since !== null && Date.now() - since < RENEW_AFTER_MS) return;
  try {
    const res = await apiFetch("/auth/refresh", { method: "POST" });
    if (res.ok) markSignedIn();
  } catch {
    // Sin conexión: se intenta en la próxima carga.
  }
}

export async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (res.status === 401) throw new UnauthorizedError();
  // Un corte del servidor no cierra la sesión.
  if (!res.ok) throw new Error("No se pudo cargar tu sesión");
  void renewIfOld();
  return res.json() as Promise<MeResponse>;
}
