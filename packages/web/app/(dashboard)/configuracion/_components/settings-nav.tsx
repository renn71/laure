"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger } from "@/components/ui/select";
import { useAccess } from "@/features/access/hooks/use-access";
import { visibleSettingsGroups, type SettingsTab } from "@/lib/settings-tabs";
import { cn } from "@/lib/utils";

/** Menú de Configuración: columna a la izquierda en escritorio y lista desplegable en pantallas chicas. */
export function SettingsNav({ current, compact }: { current?: SettingsTab; /** Solo íconos, para pantallas que necesitan el ancho. */ compact?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { canAny } = useAccess();
  const groups = visibleSettingsGroups(canAny);

  return (
    <>
      <div className="lg:hidden">
        <Select value={current?.href ?? ""} onValueChange={(href) => router.push(href)}>
          <SelectTrigger aria-label="Sección de configuración" className="w-full">
            <div className="flex items-center gap-2">
              {current && <current.icon className="size-4 text-muted-foreground" />}
              {current?.label ?? "Elegir sección"}
            </div>
          </SelectTrigger>
          <SelectContent>
            {groups.map((g) => (
              <SelectGroup key={g.label}>
                <SelectLabel className="text-xs text-muted-foreground">{g.label}</SelectLabel>
                {g.items.map((t) => <SelectItem key={t.href} value={t.href}>{t.label}</SelectItem>)}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>

      <nav aria-label="Configuración" className={cn("sticky top-0 hidden shrink-0 flex-col self-start rounded-xl border bg-card lg:flex", compact ? "gap-2 p-1.5" : "w-42 gap-4 p-2")}>
        {groups.map((g) => (
          <div key={g.label} className={cn("flex flex-col gap-0.5", compact && "border-b pb-2 last:border-b-0 last:pb-0")}>
            {!compact && <p className="mb-1 px-2.5 text-xs font-medium text-muted-foreground">{g.label}</p>}
            {g.items.map((t) => {
              const active = pathname.startsWith(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={compact ? t.label : undefined}
                  title={compact ? t.label : undefined}
                  className={cn(
                    "flex h-9 items-center gap-2.5 rounded-md text-[13px] transition-colors",
                    compact ? "w-9 justify-center" : "px-2.5",
                    active
                      ? "bg-primary/30 font-semibold text-foreground dark:bg-primary/20"
                      : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <t.icon className={cn("size-4 shrink-0", active && "text-primary-strong")} />
                  {!compact && t.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </>
  );
}
