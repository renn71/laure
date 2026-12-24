"use client";

import type { PropsWithChildren } from "react";
import { Lock } from "lucide-react";

import { useAccess } from "@/features/access/hooks/use-access";

/** Formulario que sin ese permiso se ve pero no se puede cambiar. */
export function EditOnly({ permission, children }: PropsWithChildren<{ permission: string }>) {
  const { ready, can } = useAccess();
  if (!ready || can(permission)) return <>{children}</>;
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" /> Tu puesto puede ver esto, pero no cambiarlo.</p>
      <fieldset disabled className="min-w-0">{children}</fieldset>
    </div>
  );
}
