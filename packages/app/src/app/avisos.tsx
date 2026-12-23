import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { useFarm } from '@/common/hooks/use-farm';
import { apiGet } from '@/common/lib/api-client';
import { ListItem, Section } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { noticeTarget, type NoticeData } from '@/features/notifications/lib/target';
import { formatShortDate } from '@/lib/format';

type Notice = { id: string; title: string; body: string; sentAt: string; data: NoticeData };

/**
 * Bandeja de avisos: lo mismo que llega como notificación al teléfono (tareas asignadas, resumen de la mañana,
 * alertas y eventos sanitarios). Sirve aunque el teléfono no tenga las notificaciones activadas.
 */
export default function AvisosScreen() {
  const { token, farmId, ready } = useFarm();
  const notices = useQuery({
    queryKey: ['notifications', farmId],
    queryFn: () => apiGet<Notice[]>(token!, `/farms/${farmId}/notifications`),
    enabled: ready,
  });
  const rows = notices.data ?? [];

  return (
    <Screen tabs={false} refreshing={notices.isRefetching} onRefresh={() => void notices.refetch()} header={<ScreenHeader title="Avisos" back />}>
      <View style={{ gap: Spacing.four }}>
        {rows.length === 0 && !notices.isLoading ? (
          <EmptyState icon="bell" title="Sin avisos" message="Acá aparecen las tareas que te asignan, el resumen de la mañana y las alertas de la granja." />
        ) : (
          <Section title="Últimos avisos" list>
            {rows.map((n, i) => {
              const target = noticeTarget(n.data);
              return (
                <ListItem
                  key={n.id}
                  first={i === 0}
                  title={n.title}
                  subtitle={`${n.body} · ${formatShortDate(n.sentAt)}`}
                  onPress={target ? () => router.push(target) : undefined}
                />
              );
            })}
          </Section>
        )}
      </View>
    </Screen>
  );
}
