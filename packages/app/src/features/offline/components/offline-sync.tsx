import NetInfo from '@react-native-community/netinfo';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { toast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth';
import { migrateLegacyObservationQueue } from '@/features/observations/lib/api';
import { flushOutbox, hydrateOutbox, setNetworkReachable, subscribeSynced } from '../lib/outbox';

const RETRY_EVERY_MS = 60_000;

/**
 * Sin interfaz: carga la cola guardada al abrir la app, la reenvía al volver la red (NetInfo),
 * al volver a primer plano y cada minuto; tras sincronizar refresca las pantallas.
 */
export function OfflineSync() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    void hydrateOutbox();
  }, []);

  useEffect(
    () =>
      subscribeSynced((synced) => {
        void queryClient.invalidateQueries();
        if (synced > 0) toast.success(`${synced} ${synced === 1 ? 'registro enviado' : 'registros enviados'}`, 'Se sincronizó lo guardado sin conexión.');
      }),
    [queryClient],
  );

  useEffect(() => {
    if (!token) return;
    void migrateLegacyObservationQueue(token);
    void flushOutbox(token);
    const netSub = NetInfo.addEventListener((state) => {
      // Solo `isConnected`: la API puede estar en la red local de la granja sin salida a internet,
      // y ahí `isInternetReachable` daría falso aunque el servidor responda.
      const reachable = state.isConnected !== false;
      setNetworkReachable(reachable);
      if (reachable) void flushOutbox(token);
    });
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void flushOutbox(token);
    });
    const timer = setInterval(() => void flushOutbox(token), RETRY_EVERY_MS);
    return () => {
      netSub();
      appSub.remove();
      clearInterval(timer);
    };
  }, [token]);

  return null;
}
