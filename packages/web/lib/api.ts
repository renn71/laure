import { clearAccessToken, getAccessTokenFromStorage } from "@/lib/auth-storage";

export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

/** Error de la API con el código que devuelve el servidor (p. ej. `PERMISSION_DENIED`). */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Base URL sin barra final. */
export function getApiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3020";
  return base.replace(/\/+$/, "");
}

/** Sesión vencida o revocada: limpia el token y vuelve al inicio de sesión (una sola vez aunque fallen varias peticiones). */
let redirecting = false;
function handleSessionLost() {
  if (typeof window === "undefined" || redirecting) return;
  redirecting = true;
  clearAccessToken();
  const here = window.location.pathname + window.location.search;
  window.location.href = `/?open=login&redirect=${encodeURIComponent(here)}&expired=1`;
}

export async function apiFetch(path: string, init: RequestInit & { json?: unknown } = {}): Promise<Response> {
  const { json, headers: h, ...rest } = init;
  const headers = new Headers(h);
  headers.set("Accept", "application/json");
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAccessTokenFromStorage();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const res = await fetch(`${getApiBase()}${path.startsWith("/") ? path : `/${path}`}`, {
    ...rest,
    credentials: "omit",
    headers,
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });
  if (res.status === 401 && token && !path.startsWith("/auth/login")) handleSessionLost();
  return res;
}

/** Mensajes en español para los códigos de la API (los textos del servidor a veces vienen en inglés). */
const CODE_MESSAGES: Record<string, string> = {
  UNAUTHORIZED: "Tu sesión terminó; vuelve a iniciar sesión",
  INVALID_TOKEN: "Tu sesión terminó; vuelve a iniciar sesión",
  SESSION_REVOKED: "Tu sesión se cerró; vuelve a iniciar sesión",
  PERMISSION_DENIED: "Tu rol no tiene permiso para esta acción",
  MODULE_DISABLED: "Este módulo no está activo en tu empresa",
  NOT_MEMBER: "No perteneces a esta granja",
  ACTIVE_FARM_MISMATCH: "Cambiaste de granja en otra pestaña; recarga la página",
  SUPERADMIN_NO_TENANT_ROUTE: "El superadmin no opera granjas; entra con un usuario de la granja",
  SUBSCRIPTION_INACTIVE: "La suscripción de la empresa está suspendida: solo puedes consultar",
  RATE_LIMITED: "Demasiados intentos; espera unos minutos",
};

const STATUS_MESSAGES: Record<number, string> = {
  400: "Revisa los datos ingresados",
  403: "No tienes permiso para esta acción",
  404: "No se encontró el registro",
  409: "El registro entra en conflicto con otro existente",
  413: "El archivo o los datos son demasiado grandes",
  429: "Demasiadas peticiones; espera un momento",
};

/** ¿El texto del servidor parece un mensaje técnico en inglés? Entonces se usa uno genérico en español. */
function looksEnglish(msg: string): boolean {
  return /^(invalid input|forbidden|unauthorized|not found|internal server error|.* not found|bad request|http \d+)$/i.test(msg.trim());
}

type ErrorBody = { error?: string; message?: string; code?: string; details?: { fieldErrors?: Record<string, string[]>; formErrors?: string[] } };

export function apiErrorMessage(status: number, body: ErrorBody): string {
  if (body.code && CODE_MESSAGES[body.code]) return CODE_MESSAGES[body.code];
  const field = body.details?.fieldErrors && Object.entries(body.details.fieldErrors).find(([, v]) => v?.length);
  if (field) return `${field[0]}: ${field[1][0]}`;
  if (body.details?.formErrors?.length) return body.details.formErrors[0];
  const raw = body.message ?? body.error;
  if (raw && !looksEnglish(raw)) return raw;
  if (status >= 500) return "Error del servidor; intenta de nuevo en un momento";
  return STATUS_MESSAGES[status] ?? `Error ${status}`;
}

/** Lee la respuesta JSON o lanza `ApiError` con un mensaje legible. 204 devuelve `undefined`. */
export async function readJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ErrorBody;
    throw new ApiError(apiErrorMessage(res.status, body), res.status, body.code);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
