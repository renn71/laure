import type { PropsWithChildren } from "react";
import { SettingsNav } from "./_components/settings-nav";

export default function ConfiguracionLayout({ children }: PropsWithChildren) {
  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configuración</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Administrá tu perfil, usuarios e infraestructura del sistema.
        </p>
      </div>
      <SettingsNav />
      <div>{children}</div>
    </div>
  );
}
