import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

/**
 * Puerta única de la web hacia la API: el navegador nunca ve el token. Aquí se lee de la cookie HttpOnly,
 * y cuando la API entrega uno nuevo (inicio de sesión, renovación, cambio de granja) se guarda y se quita de la respuesta.
 */
const apiBase = () => (process.env.API_INTERNAL_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3020").replace(/\/+$/, "");

const WEEK = 60 * 60 * 24 * 7;
const FORWARD = ["content-type", "accept", "user-agent", "x-forwarded-for", "idempotency-key"];
const RETURN = ["content-type", "content-disposition", "cache-control", "retry-after"];

/** Con sesión en cookie, un sitio ajeno no debe poder escribir en nombre del usuario. */
function crossSite(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site !== "same-origin" && site !== "none";
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  return !!origin && new URL(origin).host !== host;
}

function isHttps(request: NextRequest) {
  return (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol).startsWith("https");
}

async function handle(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const write = request.method !== "GET" && request.method !== "HEAD";
  if (write && crossSite(request)) return NextResponse.json({ error: "Origen no permitido", code: "FORBIDDEN_ORIGIN" }, { status: 403 });

  if (path.length === 1 && path[0] === "session" && request.method === "DELETE") {
    const res = new NextResponse(null, { status: 204 });
    res.cookies.delete(SESSION_COOKIE);
    return res;
  }
  // Evita que un "." o ".." en la ruta salga del prefijo previsto.
  if (path.some((p) => p === "." || p === "..")) return NextResponse.json({ error: "Ruta no válida" }, { status: 400 });

  const headers = new Headers();
  for (const name of FORWARD) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (token) headers.set("authorization", `Bearer ${token}`);

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBase()}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body: write ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return NextResponse.json({ error: "No se pudo conectar con el servidor", code: "API_UNREACHABLE" }, { status: 502 });
  }

  const out = new Headers();
  for (const name of RETURN) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }

  if (path[0] === "auth" && upstream.ok && upstream.headers.get("content-type")?.includes("json")) {
    const body = (await upstream.json()) as { accessToken?: string; tokenType?: string };
    const { accessToken, tokenType: _tokenType, ...rest } = body ?? {};
    const res = NextResponse.json(accessToken ? rest : body, { status: upstream.status });
    if (accessToken) {
      res.cookies.set(SESSION_COOKIE, accessToken, { httpOnly: true, sameSite: "lax", secure: isHttps(request), path: "/", maxAge: WEEK });
    }
    return res;
  }

  return new NextResponse(upstream.status === 204 || upstream.status === 304 ? null : upstream.body, { status: upstream.status, headers: out });
}

export { handle as DELETE, handle as GET, handle as PATCH, handle as POST, handle as PUT };
