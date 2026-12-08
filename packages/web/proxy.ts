import { safeRedirect } from "@/lib/safe-redirect";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";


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

  // ── Protected routes ─────────────────────────────────────────────────────
  const requiresAuth =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/") ||
    pathname === "/users"     || pathname.startsWith("/users/")     ||
    pathname === "/infraestructura" || pathname.startsWith("/infraestructura/") ||
    pathname === "/animales"  || pathname.startsWith("/animales/")  ||
    pathname === "/observaciones" || pathname.startsWith("/observaciones/") ||
    pathname === "/medicina"  || pathname.startsWith("/medicina/")  ||
    pathname === "/almacen"   || pathname.startsWith("/almacen/")   ||
    pathname === "/clientes"  || pathname.startsWith("/clientes/")  ||
    pathname === "/ventas"    || pathname.startsWith("/ventas/")    ||
    pathname === "/reportes"  || pathname.startsWith("/reportes/")  ||
    pathname === "/finanzas"  || pathname.startsWith("/finanzas/")  ||
    pathname === "/tareas"    || pathname.startsWith("/tareas/")    ||
    pathname === "/bioseguridad" || pathname.startsWith("/bioseguridad/") ||
    pathname === "/lotes"     || pathname.startsWith("/lotes/")     ||
    pathname === "/monitor"   || pathname.startsWith("/monitor/")   ||
    pathname === "/configuracion" || pathname.startsWith("/configuracion/") ||
    pathname === "/perfil"   ||
    pathname === "/plataforma" || pathname.startsWith("/plataforma/");

  if (requiresAuth && !hasAuth) {
    const d = request.nextUrl.clone();
    d.pathname = "/";
    d.searchParams.set("open", "login");
    d.searchParams.set("redirect", pathname);
    return NextResponse.redirect(d);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/dashboard/:path*",
    "/users/:path*",
    "/users",
    "/infraestructura/:path*",
    "/infraestructura",
    "/animales",
    "/animales/:path*",
    "/observaciones",
    "/observaciones/:path*",
    "/medicina",
    "/medicina/:path*",
    "/almacen",
    "/almacen/:path*",
    "/clientes",
    "/clientes/:path*",
    "/ventas",
    "/ventas/:path*",
    "/reportes",
    "/reportes/:path*",
    "/finanzas",
    "/finanzas/:path*",
    "/tareas",
    "/tareas/:path*",
    "/bioseguridad",
    "/bioseguridad/:path*",
    "/lotes",
    "/lotes/:path*",
    "/monitor",
    "/monitor/:path*",
    "/configuracion",
    "/configuracion/:path*",
    "/perfil",
    "/plataforma",
    "/plataforma/:path*",
    "/usuarios/:path*",
  ],
};
