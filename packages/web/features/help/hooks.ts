"use client";

import { useMemo } from "react";

import { useAccess } from "@/features/access/hooks/use-access";
import { featureForPath, permissionsForPath } from "@/lib/route-access";
import { HELP_TOPICS } from "./content";

/** Temas de ayuda de lo que la persona puede usar: mismos permisos y funciones que el menú. */
export function useHelpTopics() {
  const { canAny, isOn } = useAccess();
  return useMemo(
    () =>
      HELP_TOPICS.filter((t) => {
        if (!t.url) return true;
        const need = permissionsForPath(t.url);
        const feature = featureForPath(t.url);
        return (need === null || canAny(need)) && (feature === null || isOn(feature));
      }),
    [canAny, isOn],
  );
}
