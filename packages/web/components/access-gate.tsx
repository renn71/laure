"use client";

import type { PropsWithChildren } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";

import { useAccess } from "@/features/access/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { featureForPath, permissionsForPath } from "@/lib/route-access";

/** Bloquea la pantalla si el usuario entra por URL a una pantalla que su puesto no permite. */
export function AccessGate({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { ready, canAny, isOn } = useAccess();
  const { user } = useAuth();
  const isPlatform = pathname === "/plataforma" || pathname.startsWith("/plataforma/");

  // La consola de plataforma es solo para superadmin; la API también lo exige.
  if (isPlatform) {
    if (!user) return <>{children}</>;
    if (user.platformLevel === "superadmin") return <>{children}</>;
  } else {
    if (!ready) return <>{children}</>;
    const need = permissionsForPath(pathname);
    if (need === null || canAny(need)) {
      const feature = featureForPath(pathname);
      if (feature === null || isOn(feature)) return <>{children}</>;
      return (
        <Blocked title="Esta función está apagada" href="/configuracion/funciones" link="Ver las funciones de la granja">
          Tu granja no la tiene encendida. Un administrador puede activarla en Configuración → Funciones.
        </Blocked>
      );
    }
  }

  return (
    <Blocked title="No tienes acceso a esta sección" href="/dashboard" link="Volver al panel">
      Tu puesto no incluye esta pantalla, o no está activa en tu granja. Pide a un administrador que la encienda en Configuración → Puestos y permisos.
    </Blocked>
  );
}

function Blocked({ title, href, link, children }: PropsWithChildren<{ title: string; href: string; link: string }>) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
      <Lock className="size-8 text-muted-foreground" />
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{children}</p>
      <Link href={href} className="text-sm font-medium underline underline-offset-4">
        {link}
      </Link>
    </div>
  );
}
