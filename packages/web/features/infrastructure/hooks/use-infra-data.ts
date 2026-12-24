"use client";

import { canMe } from "@/features/access/lib/can";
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

  const canCreate = canMe(me, "infrastructure.setup.create");

  return { me, farmId, canCreate, loadingMe, qc, router };
}
