import { safeRedirect } from "@/lib/safe-redirect";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/** Páginas que se ven sin iniciar sesión. */
const PUBLIC_PATHS = ["/recuperar", "/restablecer"];

function tokenPresent(request: NextRequest): boolean {
  const raw = request.cookies.get(SESSION_COOKIE)?.value;
  return Boolean(raw?.trim());
}


export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasAuth = tokenPresent(request);

  // ── "/" ──────────────────────────────────────────────────────────────────
  // authenticated → dashboard; unauthenticated → landing (no redirect needed)
  if (pathname === "/") {
    if (hasAuth) {
      const d = request.nextUrl.clone();
      d.pathname = "/dashboard";
      return NextResponse.redirect(d);
    }
    return NextResponse.next();
  }

  // ── "/login" → landing (login is now a modal on "/") ────────────────────
  if (pathname === "/login") {
    if (hasAuth) {
      const d = request.nextUrl.clone();
      const redirectParam = safeRedirect(request.nextUrl.searchParams.get("redirect"));
      d.pathname = redirectParam ?? "/dashboard";
      d.searchParams.delete("redirect");
      return NextResponse.redirect(d);
    }
    // not authenticated: redirect to landing with login modal open
    const d = request.nextUrl.clone();
    d.pathname = "/";
    d.searchParams.set("open", "login");
    const redirectParam = safeRedirect(request.nextUrl.searchParams.get("redirect"));
    if (redirectParam) d.searchParams.set("redirect", redirectParam);
    return NextResponse.redirect(d);
  }

  // ── /usuarios → /users (legacy alias) ───────────────────────────────────
  if (pathname === "/usuarios" || pathname.startsWith("/usuarios/")) {
    const d = request.nextUrl.clone();
    d.pathname = pathname.replace(/^\/usuarios/, "/users");
    return NextResponse.redirect(d);
  }

  // ── Todo lo demás pide sesión ────────────────────────────────────────────
  // Se listan las páginas públicas y no las privadas: una pantalla nueva queda protegida aunque nadie se acuerde.
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!isPublic && !hasAuth) {
    const d = request.nextUrl.clone();
    d.pathname = "/";
    d.searchParams.set("open", "login");
    d.searchParams.set("redirect", pathname);
    return NextResponse.redirect(d);
  }

  return NextResponse.next();
}

export const config = {
  // Todo menos la puerta a la API (valida su propia sesión), los archivos de Next y los que llevan extensión.
  matcher: ["/((?!backend/|_next/|.*\\.[a-zA-Z0-9]+$).*)"],
};
