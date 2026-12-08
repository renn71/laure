import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { QueuedOfflineError } from '@/features/offline/lib/outbox';

/**
 * Caché de lecturas en memoria (con copia en disco para abrir la app sin señal).
 * Las escrituras siguen pasando por el outbox (`api-client.ts`), que las encola sin red.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      retry: (count, error) => count < 2 && !(error instanceof QueuedOfflineError),
      // Sin red el cliente devuelve la copia guardada: que la consulta corra igual.
      networkMode: 'offlineFirst',
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'offlineFirst', retry: false },
  },
});

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'greeet_query_cache_v1',
  throttleTime: 2000,
});

let wired = false;

/** Conecta React Query con NetInfo (online) y AppState (foco). Idempotente. */
export function wireQueryManagers(): void {
  if (wired) return;
  wired = true;
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );
  if (Platform.OS !== 'web') {
    focusManager.setEventListener((handleFocus) => {
      const sub = AppState.addEventListener('change', (s) => handleFocus(s === 'active'));
      return () => sub.remove();
    });
  }
}
