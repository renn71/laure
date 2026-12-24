"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { useAccess } from "@/features/access/hooks/use-access";
import { featureForPath, permissionsForPath } from "@/lib/route-access";

/** ¿La persona puede abrir esa pantalla? (permisos de sus puestos y funciones de la granja). */
export function useCanOpen() {
  const { canAny, isOn } = useAccess();
  return (href: string) => {
    const path = href.split(/[?#]/)[0];
    const need = permissionsForPath(path);
    const feature = featureForPath(path);
    return (need === null || canAny(need)) && (feature === null || isOn(feature));
  };
}

/** Enlace que solo aparece si la persona puede abrir esa pantalla. `plain`: si no puede, deja el contenido sin enlace. */
export function AccessLink({ href, plain, children, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string; plain?: boolean }) {
  const canOpen = useCanOpen();
  if (!canOpen(href)) return plain ? <>{children}</> : null;
  return <Link href={href} {...props}>{children}</Link>;
}
