import { useQuery } from "@tanstack/react-query";

import { ENV_TYPES } from "@/features/infrastructure/types";
import { useAuth } from "@/hooks/use-auth";
import { getProductionSettings } from "./api";

const PHASES = ["NURSERY", "REARING", "GROWING", "FINISHING"];

/** Tipos de ambiente que usa la granja: las fases desactivadas en Configuración no se ofrecen. */
export function useEnvTypes() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { data } = useQuery({
    queryKey: ["production-settings", farmId],
    queryFn: () => getProductionSettings(farmId),
    enabled: !!farmId,
    retry: false,
  });
  const active = data?.settings.activePhases;
  return active ? ENV_TYPES.filter((t) => !PHASES.includes(t) || active.includes(t)) : ENV_TYPES;
}
