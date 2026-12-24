"use client";

import { usePathname } from "next/navigation";

import { TabLinks } from "@/components/tab-links";

const BASE = "/configuracion/infraestructura";
const TABS = [
  { label: "Plano", href: `${BASE}/plano` },
  { label: "Ambientes", href: `${BASE}/ambientes` },
  { label: "Galpones", href: `${BASE}/galpones` },
  { label: "Jaulas", href: `${BASE}/jaulas` },
];

export function InfraNav() {
  const pathname = usePathname();
  return (
    <div className="mb-4">
      <TabLinks label="Instalaciones" tabs={TABS.map((t) => ({ ...t, active: pathname === t.href }))} />
    </div>
  );
}
