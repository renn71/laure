"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { label: "Plano", href: "/configuracion/infraestructura/plano" },
  { label: "Ambientes", href: "/configuracion/infraestructura/ambientes" },
  { label: "Galpones", href: "/configuracion/infraestructura/galpones" },
  { label: "Jaulas", href: "/configuracion/infraestructura/jaulas" },
];

export function InfraNav() {
  const pathname = usePathname();

  return (
    <div className="flex gap-2 mb-4">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          className={cn(
            "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
            pathname === tab.href
              ? "bg-secondary text-secondary-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  );
}
