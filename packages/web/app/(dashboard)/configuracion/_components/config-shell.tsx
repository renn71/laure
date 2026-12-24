"use client";

import { usePathname } from "next/navigation";
import { EmbeddedHeaders, PageHeader, SectionHeading } from "@/components/ds";
import { SETTINGS_GROUPS } from "@/lib/settings-tabs";
import { SettingsNav } from "./settings-nav";

/**
 * Marco de Configuración: menú a la izquierda y la sección a la derecha.
 * El editor de plano necesita el ancho y el alto: va sin títulos y con el menú reducido a íconos.
 */
export function ConfigShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const wide = pathname.startsWith("/configuracion/infraestructura/plano");
  const current = SETTINGS_GROUPS.flatMap((g) => g.items).find((t) => pathname.startsWith(t.href));

  return (
    <div className="flex w-full flex-col gap-5">
      {!wide && <PageHeader title="Configuración" />}
      <div className={wide ? "flex flex-col gap-4 lg:flex-row" : "flex flex-col gap-4 lg:flex-row lg:gap-5"}>
        <SettingsNav current={current} compact={wide} />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {!wide && current && <SectionHeading title={current.label} description={current.description} />}
          <EmbeddedHeaders>{children}</EmbeddedHeaders>
        </div>
      </div>
    </div>
  );
}
