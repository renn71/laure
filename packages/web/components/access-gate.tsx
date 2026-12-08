"use client";

import type { PropsWithChildren } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";

import { useAccess } from "@/features/access/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { permissionsForPath } from "@/lib/route-access";

/** Bloquea la pantalla si el usuario entra por URL a una sección que sus roles no permiten. */
export function AccessGate({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { ready, canAny } = useAccess();
  const { user } = useAuth();
  const isPlatform = pathname === "/plataforma" || pathname.startsWith("/plataforma/");

  // La consola de plataforma es solo para superadmin; la API también lo exige.
  if (isPlatform) {
    if (!user) return <>{children}</>;
    if (user.platformLevel === "superadmin") return <>{children}</>;
  } else {
    if (!ready) return <>{children}</>;
    const need = permissionsForPath(pathname);
    if (need === null || canAny(need)) return <>{children}</>;
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <Lock className="size-8 text-muted-foreground" />
      <h2 className="text-lg font-semibold">No tienes acceso a esta sección</h2>
      <p className="text-sm text-muted-foreground">
        Tus roles no incluyen este módulo, o no está activo en tu granja. Pide a un administrador que revise tus permisos.
      </p>
      <Link href="/dashboard" className="text-sm font-medium underline underline-offset-4">
        Volver al panel
      </Link>
    </div>
  );
}
