import { useAuth } from '@/features/auth';

/** Sesión + granja activa (lo que casi toda pantalla necesita para llamar a la API). */
export function useFarm() {
  const { token, user } = useAuth();
  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId ?? null;
  const farmName = user?.activeFarm?.name ?? user?.memberships?.find((m) => m.farmId === farmId)?.farmName ?? null;
  return { token, user, farmId, farmName, ready: !!token && !!farmId };
}
