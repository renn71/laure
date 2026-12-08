/**
 * El token vive en una cookie HttpOnly que JavaScript no puede leer (ver `app/backend`).
 * Aquí solo se anota que hay una sesión abierta y cuándo se renovó por última vez.
 */
const SESSION_FLAG = "greeet_session_since";
/** Clave de versiones anteriores, que guardaban el token legible: se borra al pasar por aquí. */
const LEGACY_KEY = "greeet_access_token";

export function markSignedIn(): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(SESSION_FLAG, String(Date.now()));
  forgetLegacyToken();
}

export function sessionSince(): number | null {
  if (typeof window === "undefined") return null;
  return Number(window.localStorage.getItem(SESSION_FLAG)) || null;
}

function forgetLegacyToken(): void {
  window.localStorage.removeItem(LEGACY_KEY);
  document.cookie = `${LEGACY_KEY}=; Path=/; Max-Age=0`;
}

/** Cierra la sesión del navegador. Hay que esperarla antes de navegar: con la cookie puesta, "/" redirige al panel. */
export async function clearSession(): Promise<void> {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_FLAG);
  forgetLegacyToken();
  await fetch("/backend/session", { method: "DELETE", keepalive: true }).catch(() => undefined);
}
