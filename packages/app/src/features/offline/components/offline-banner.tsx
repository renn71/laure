import { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';

import { Banner } from '@/components/ui/feedback';
import {
  getOfflineStatus,
  subscribeOfflineStatus,
  type OfflineStatus,
} from '../lib/outbox';

export function useOfflineStatus(): OfflineStatus {
  const [status, setStatus] = useState<OfflineStatus>(getOfflineStatus());
  useEffect(() => subscribeOfflineStatus(setStatus), []);
  return status;
}

/** Aviso fijo: sin conexión, acciones pendientes de enviar y acciones que el servidor rechazó. */
export function OfflineBanner() {
  const { pending, offline, failed } = useOfflineStatus();
  if (failed.length > 0) {
    return (
      <Banner
        tone="danger"
        title={`${failed.length} ${failed.length === 1 ? 'registro no se pudo guardar' : 'registros no se pudieron guardar'}`}
        message={failed.slice(-2).map((f) => `${f.label}: ${f.error}`).join('\n')}
        actionLabel="Ver detalle"
        onAction={() => router.push('/sync' as Href)}
      />
    );
  }
  if (offline) {
    return (
      <Banner
        tone="warning"
        icon="wifi-off"
        title="Sin conexión"
        message={
          pending > 0
            ? `Trabajando con datos guardados. ${pending} ${pending === 1 ? 'registro se enviará' : 'registros se enviarán'} al volver la señal.`
            : 'Trabajando con datos guardados. Lo que registres se enviará al volver la señal.'
        }
      />
    );
  }
  return null;
}
