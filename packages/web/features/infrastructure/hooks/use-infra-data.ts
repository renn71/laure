"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { fetchMe } from "@/features/auth/lib/fetch-me";

export function useInfraData() {
  const router = useRouter();
  const qc = useQueryClient();

  const { data: me, isLoading: loadingMe } = useQuery({
    queryKey: ["me"],
    queryFn: fetchMe,
  });

  const farmId = me?.activeFarmId ?? me?.memberships[0]?.farmId ?? null;

  const isAdmin =
    !!me &&
    (me.platformLevel === "superadmin" ||
      (!!farmId &&
        me.memberships.some(
          (m) => m.farmId === farmId && m.role === "FARM_ADMIN"
        )));

  return { me, farmId, isAdmin, loadingMe, qc, router };
}
