"use client";

import { usePathname } from "next/navigation";

import { TabLinks } from "@/components/tab-links";
import { useAccess } from "@/features/access/hooks/use-access";
import { visibleSettingsTabs } from "@/lib/settings-tabs";

export function SettingsNav() {
  const pathname = usePathname();
  const { canAny } = useAccess();
  return (
    <TabLinks
      label="Secciones de configuración"
      tabs={visibleSettingsTabs(canAny).map((t) => ({ href: t.href, label: t.label, active: pathname.startsWith(t.base) }))}
    />
  );
}
