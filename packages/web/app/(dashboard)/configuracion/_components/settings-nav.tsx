"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { label: "Perfil", href: "/configuracion/perfil", base: "/configuracion/perfil" },
  { label: "Usuarios", href: "/configuracion/usuarios", base: "/configuracion/usuarios" },
  { label: "Infraestructura", href: "/configuracion/infraestructura/ambientes", base: "/configuracion/infraestructura" },
];

export function SettingsNav() {
  const pathname = usePathname();

  return (
    <nav className="flex gap-0 border-b">
      {tabs.map((tab) => {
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
