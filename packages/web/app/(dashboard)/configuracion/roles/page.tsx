"use client";

import { RolesManager } from "@/features/access/components/roles-manager";
import { useAuth } from "@/hooks/use-auth";
import { Skeleton } from "@/components/ui/skeleton";

export default function RolesSettingsPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId;
  if (!farmId) return <Skeleton className="h-72 w-full" />;
  return (
    <RolesManager farmId={farmId} scope="tenant" />
  );
}
