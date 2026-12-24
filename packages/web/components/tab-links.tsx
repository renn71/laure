"use client";

import Link from "next/link";

import { tabsListClass, tabsTriggerClass, useActiveTabInView } from "@/components/ui/tabs";

/** Pestañas que cambian de página: se ven igual que las demás, pero son enlaces. */
export function TabLinks({ label, tabs }: { label: string; tabs: { href: string; label: string; active: boolean }[] }) {
  const ref = useActiveTabInView<HTMLElement>();
  return (
    <nav ref={ref} aria-label={label} className={tabsListClass}>
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} data-state={t.active ? "active" : "inactive"} aria-current={t.active ? "page" : undefined} className={tabsTriggerClass}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
