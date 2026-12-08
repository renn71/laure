"use client";

import { usePathname } from "next/navigation";
import { EmbeddedHeaders, PageHeader } from "@/components/ds";
import { SettingsNav } from "./settings-nav";

/** Marco de Configuración. El editor de plano necesita todo el ancho y prescinde del título para ganar alto. */
export function ConfigShell({ children }: { children: React.ReactNode }) {
  const wide = usePathname().startsWith("/configuracion/infraestructura/plano");
  return (
    <div className="flex w-full flex-col gap-4">
      {!wide && <PageHeader title="Configuración" description="Administrá usuarios, roles, registros e infraestructura de la granja." />}
      <SettingsNav />
      <EmbeddedHeaders>{children}</EmbeddedHeaders>
    </div>
  );
}
