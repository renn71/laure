"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAccess } from "@/features/access/hooks/use-access";
import { visibleSettingsTabs } from "@/lib/settings-tabs";

export function SettingsNav() {
  const pathname = usePathname();
  const { canAny } = useAccess();
  const visibleTabs = visibleSettingsTabs(canAny);

  return (
    <nav className="flex gap-0 border-b">
      {visibleTabs.map((tab) => {
        const isActive = pathname.startsWith(tab.base);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
              isActive
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
