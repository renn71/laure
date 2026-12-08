import { useUnreadAlerts } from './queries';

export type { AlertSeverity } from '../types';

/** Compatibilidad: resumen de alertas sin leer (ahora sale de la caché de React Query). */
export function useAlertsSummary(_token?: string | null, _farmId?: string | null) {
  const { total, bySeverity, isFetching, refetch } = useUnreadAlerts();
  return { total, bySeverity, loading: isFetching, refetch: () => void refetch() };
}
