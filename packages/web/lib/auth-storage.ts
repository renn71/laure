/**
 * JWT accesible al middleware mediante cookie duplicado (SameSite=Lax, no HttpOnly).
 * Mitigar XSS antes de producción (HttpOnly vía proxy BFF recomendado).
 */
export const ACCESS_TOKEN_LS = "greeet_access_token";
export const ACCESS_TOKEN_COOKIE = "greeet_access_token";

export function persistAccessToken(token: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCESS_TOKEN_LS, token);
  const age = 60 * 60 * 24 * 7;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${ACCESS_TOKEN_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${age}; SameSite=Lax${secure}`;
}

export function clearAccessToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_TOKEN_LS);
  document.cookie = `${ACCESS_TOKEN_COOKIE}=; Path=/; Max-Age=0`;
}

export function getAccessTokenFromStorage(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_LS);
}
