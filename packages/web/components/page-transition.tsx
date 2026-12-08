"use client";

import type { PropsWithChildren } from "react";
import { usePathname } from "next/navigation";

/**
 * Entrada suave al cambiar de vista: la `key` por ruta vuelve a montar el contenedor y repite la animación.
 * Respeta "reducir movimiento" del sistema (ver `.page-enter` en globals.css).
 */
export function PageTransition({ children }: PropsWithChildren) {
  const pathname = usePathname();
  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
