"use client";

import { useQuery } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { getRoles } from "../lib/api";
import type { AccessScope } from "../types";

/** Selector de uno o varios roles de la granja. El permiso final del usuario es la suma de todos. */
export function RolePicker({
  farmId,
  scope,
  value,
  onChange,
}: {
  farmId: string;
  scope: AccessScope;
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const { data, isLoading } = useQuery({
    queryKey: ["access", "roles", scope, farmId],
    queryFn: () => getRoles(scope, farmId),
  });
  if (isLoading || !data) return <Skeleton className="h-24 w-full" />;

  const selected = new Set(value);
  const toggle = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    onChange([...next]);
  };

  return (
    <div className="space-y-1.5">
      {data.roles.map((r) => (
        <label
          key={r.id}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-md border p-2.5 transition-colors",
            selected.has(r.id) ? "border-primary-strong/40 bg-primary/20" : "hover:bg-muted/50",
          )}
        >
          <Checkbox className="mt-0.5" checked={selected.has(r.id)} onCheckedChange={(c) => toggle(r.id, c === true)} />
          <span className="space-y-0.5">
            <span className="flex items-center gap-1.5 text-sm font-medium leading-tight">
              {r.isAdmin && <ShieldCheck className="size-3.5 text-primary-strong" />}
              {r.name}
            </span>
            {r.description && <span className="block text-xs text-muted-foreground">{r.description}</span>}
          </span>
        </label>
      ))}
      <p className="text-xs text-muted-foreground">Puedes elegir varios: el usuario tendrá los permisos de todos.</p>
    </div>
  );
}
