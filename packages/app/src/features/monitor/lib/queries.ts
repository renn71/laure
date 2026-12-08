import { useQuery } from '@tanstack/react-query';

import { useFarm } from '@/common/hooks/use-farm';
import type { AlertSeverity } from '../types';
import {
  getBarnDetail,
  listActiveBatches,
  listAlerts,
  listBarns,
  listEnvironments,
  listMothers,
  listPendingWeanings,
} from './api';

export const monitorKeys = {
  all: (farmId: string) => ['monitor', farmId] as const,
  environments: (farmId: string) => ['monitor', farmId, 'environments'] as const,
  barns: (farmId: string, environmentId: string) => ['monitor', farmId, 'barns', environmentId] as const,
  barn: (farmId: string, barnId: string) => ['monitor', farmId, 'barn', barnId] as const,
  mothers: (farmId: string) => ['monitor', farmId, 'mothers'] as const,
  batches: (farmId: string, environmentId: string) => ['monitor', farmId, 'batches', environmentId] as const,
  alerts: (farmId: string) => ['monitor', farmId, 'alerts'] as const,
  pendingWeanings: (farmId: string) => ['monitor', farmId, 'pending-weanings'] as const,
};

export function useEnvironments() {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.environments(farmId ?? ''),
    queryFn: () => listEnvironments(token!, farmId!),
    enabled: ready,
    staleTime: 5 * 60_000,
  });
}

export function useBarns(environmentId: string | null | undefined) {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.barns(farmId ?? '', environmentId ?? ''),
    queryFn: () => listBarns(token!, farmId!, environmentId!),
    enabled: ready && !!environmentId,
    staleTime: 5 * 60_000,
  });
}

export function useBarnDetail(barnId: string | null | undefined) {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.barn(farmId ?? '', barnId ?? ''),
    queryFn: () => getBarnDetail(token!, farmId!, barnId!),
    enabled: ready && !!barnId,
  });
}

export function useMothers(enabled = true) {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.mothers(farmId ?? ''),
    queryFn: () => listMothers(token!, farmId!),
    enabled: ready && enabled,
  });
}

export function useActiveBatches(environmentId: string | null | undefined) {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.batches(farmId ?? '', environmentId ?? ''),
    queryFn: () => listActiveBatches(token!, farmId!, environmentId!),
    enabled: ready && !!environmentId,
  });
}

export function useAlerts() {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.alerts(farmId ?? ''),
    queryFn: () => listAlerts(token!, farmId!),
    enabled: ready,
    staleTime: 60_000,
  });
}

/** Alertas sin leer agrupadas por severidad. */
export function useUnreadAlerts() {
  const q = useAlerts();
  const unread = (q.data ?? []).filter((a) => !a.isRead);
  const bySeverity: Record<AlertSeverity, number> = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const a of unread) bySeverity[a.severity]++;
  return { ...q, unread, total: unread.length, bySeverity };
}

export function usePendingWeanings(enabled = true) {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: monitorKeys.pendingWeanings(farmId ?? ''),
    queryFn: () => listPendingWeanings(token!, farmId!),
    enabled: ready && enabled,
  });
}
