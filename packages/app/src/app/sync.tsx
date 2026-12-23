import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { useFarm } from '@/common/hooks/use-farm';
import { Button } from '@/components/ui/button';
import { ListItem, Section } from '@/components/ui/card';
import { Banner, EmptyState } from '@/components/ui/feedback';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { toast } from '@/components/ui/toast';
import { useOfflineStatus } from '@/features/offline/components/offline-banner';
import {
  countQueuedForOthers,
  discardQueued,
  dismissFailed,
  flushOutbox,
  getQueuedItems,
  subscribeSynced,
  userIdFromToken,
  type OutboxItem,
} from '@/features/offline/lib/outbox';

const when = (ms: number) =>
  new Date(ms).toLocaleString('es-BO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Envíos pendientes (registrados sin señal) y los que el servidor rechazó. */
export default function SyncScreen() {
  const { token } = useFarm();
  const { offline, failed } = useOfflineStatus();
  const [items, setItems] = useState<OutboxItem[]>([]);
  const [others, setOthers] = useState(0);
  const [sending, setSending] = useState(false);
  const me = userIdFromToken(token);

  const load = useCallback(async () => {
    const all = await getQueuedItems();
    setItems(all.filter((q) => !q.userId || q.userId === me));
    setOthers(await countQueuedForOthers(token));
  }, [me, token]);

  useEffect(() => {
    void load();
    return subscribeSynced(() => void load());
  }, [load]);

  async function retry() {
    if (!token) return;
    setSending(true);
    try {
      const r = await flushOutbox(token);
      await load();
      if (r.synced > 0) toast.success(`${r.synced} enviado${r.synced === 1 ? '' : 's'}`);
      else if (r.failed === 0) toast.info('Sin señal todavía', 'Se enviará solo cuando vuelva la conexión.');
    } finally {
      setSending(false);
    }
  }

  async function discard(id: string) {
    await discardQueued(id);
    await load();
  }

  return (
    <Screen tabs={false} refreshing={false} onRefresh={() => void load()} header={<ScreenHeader title="Sincronización" back />}>
      <View style={{ gap: Spacing.four }}>
        {offline && (
          <Banner tone="warning" icon="wifi-off" title="Sin señal" message="Lo que registres se guarda en el teléfono y se envía solo al volver la conexión." />
        )}
        {others > 0 && (
          <Banner
            tone="info"
            icon="users"
            message={`Hay ${others} registro${others === 1 ? '' : 's'} de otro usuario en este teléfono. Se enviarán cuando esa persona vuelva a entrar.`}
          />
        )}

        <Section title={`Por enviar (${items.length})`} list={items.length > 0}>
          {items.length === 0 ? (
            <EmptyState icon="check-circle" title="Todo enviado" message="No hay registros pendientes." />
          ) : (
            items.map((it, i) => (
              <ListItem
                key={it.id}
                first={i === 0}
                icon="cloud-upload"
                title={it.label}
                subtitle={`${when(it.createdAt)}${it.attempts ? ` · ${it.attempts} intento${it.attempts === 1 ? '' : 's'} fallido${it.attempts === 1 ? '' : 's'}` : ''}`}
                right={<Button size="sm" variant="ghost" label="Descartar" onPress={() => void discard(it.id)} />}
              />
            ))
          )}
        </Section>
        {items.length > 0 && <Button size="lg" label="Enviar ahora" icon="refresh" block loading={sending} onPress={() => void retry()} />}

        {failed.length > 0 && (
          <Section list title={`Rechazados (${failed.length})`} action="Limpiar" onAction={dismissFailed}>
            {failed
              .slice()
              .reverse()
              .map((f, i) => (
                <ListItem key={`${f.at}-${i}`} first={i === 0} icon="alert-circle" tone="danger" title={f.label} subtitle={`${when(f.at)} · ${f.error}`} />
              ))}
          </Section>
        )}
      </View>
    </Screen>
  );
}
