export class UnauthorizedError extends Error {
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

/** Base URL sin barra final. */
export function getApiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
  return base.replace(/\/+$/, "");
}

export async function apiFetch(path: string, init: RequestInit & { json?: unknown } = {}): Promise<Response> {
  const { json, headers: h, ...rest } = init;
  const headers = new Headers(h);
  headers.set("Accept", "application/json");
  if (json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (typeof window !== "undefined") {
    const t = window.localStorage.getItem("greeet_access_token");
    if (t) headers.set("Authorization", `Bearer ${t}`);
  }
  return fetch(`${getApiBase()}${path.startsWith("/") ? path : `/${path}`}`, {
    ...rest,
    credentials: "omit",
    headers,
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });
}
