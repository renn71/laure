"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useAccess } from "@/features/access/hooks/use-access";
import { visibleSettingsTabs } from "@/lib/settings-tabs";

/** Abre la primera pestaña de Configuración que el usuario puede ver. */
export default function Page() {
  const router = useRouter();
  const { ready, canAny } = useAccess();

  useEffect(() => {
    if (!ready) return;
    router.replace(visibleSettingsTabs(canAny)[0]?.href ?? "/dashboard");
  }, [ready, canAny, router]);

  return null;
}
