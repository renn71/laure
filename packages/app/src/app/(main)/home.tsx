import { router } from 'expo-router';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/common/components/icon';
import { AlertSeverityColors, BottomTabInset, MaxContentWidth, Spacing } from '@/common/constants/theme';
import { useAuth } from '@/features/auth';
import { canSwitchFarm } from '@/features/auth';
import { useAlertsSummary } from '@/features/monitor/lib/use-alerts-summary';
import { ALERT_SEVERITY_ORDER } from '@/features/monitor/types';
import { syncQueue } from '@/features/observations/lib/api';
import { getQueue, removeFromQueue } from '@/features/observations/lib/offline-queue';
import { useEffect } from 'react';

const SEVERITY_SHORT_LABELS = { HIGH: 'Urgente', MEDIUM: 'Atención', LOW: 'Info' } as const;

export default function CampoHomeScreen() {
  const { user, token, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId;
  const { total: pendingAlerts, bySeverity } = useAlertsSummary(token, farmId);

  useEffect(() => {
    if (!token) return;
    void (async () => {
      const queue = await getQueue();
      if (queue.length === 0) return;
      const { synced } = await syncQueue(token, queue, removeFromQueue);
      if (synced > 0) console.log(`[sync] ${synced} observación(es) sincronizadas`);
    })();
  }, [token]);

  async function logout(): Promise<void> {
    if (Platform.OS === 'web') {
      await signOut();
      router.replace('/login');
      return;
    }

    Alert.alert('Cerrar sesión', '¿Salir de la app?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Salir',
        style: 'destructive',
        onPress: () => void signOutAsync(),
      },
    ]);
  }

  async function signOutAsync(): Promise<void> {
    await signOut();
    router.replace('/login');
  }

  const farmLabel = user?.activeFarm?.name ?? user?.memberships?.[0]?.farmName;
  const subtitle =
    user?.platformLevel === 'superadmin'
      ? 'Sesión SuperAdmin: la administración global se hace desde la web de consola.'
      : farmLabel
        ? `Granja activa: ${farmLabel}`
        : 'Sin granja activa asignada.';

  return (
    <View style={[styles.safe, { paddingTop: insets.top }]}>
      <View style={styles.inner}>
        <Text variant="h1" className="text-left">
          Greeet campo
        </Text>
        <Text variant="muted" className="mt-1">
          {user ? `${user.firstName} · ${user.email}` : ''}
        </Text>
        <Text variant="default" className="text-muted-foreground mt-3">
          {subtitle}
        </Text>

        <Pressable
          style={styles.alertsCard}
          onPress={() => router.push({ pathname: '/monitor', params: { openAlerts: '1' } })}>
          <View style={styles.alertsCardHeader}>
            <Icon name="bell" size={18} color={pendingAlerts > 0 ? '#dc2626' : '#94a3b8'} />
            <Text style={styles.alertsCardTitle}>
              {pendingAlerts === 0
                ? 'Sin alertas pendientes'
                : `${pendingAlerts} alerta${pendingAlerts === 1 ? '' : 's'} pendiente${pendingAlerts === 1 ? '' : 's'}`}
            </Text>
            <Icon name="chevron-right" size={16} color="#94a3b8" />
          </View>
          {pendingAlerts > 0 && (
            <View style={styles.alertsBreakdownRow}>
              {ALERT_SEVERITY_ORDER.filter((s) => bySeverity[s] > 0).map((s) => {
                const colors = AlertSeverityColors.light[s];
                return (
                  <View
                    key={s}
                    style={[styles.severityChip, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                    <Text style={[styles.severityChipText, { color: colors.text }]}>
                      {bySeverity[s]} {SEVERITY_SHORT_LABELS[s]}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </Pressable>

        {canSwitchFarm(user) ? (
          <Button
            variant="outline"
            onPress={() => router.push('/select-farm')}
            className="mt-4">
            <Text>Cambiar granja</Text>
          </Button>
        ) : null}

        <Button
          variant="ghost"
          onPress={() => void logout()}
          className="mt-2">
          <Text>Cerrar sesión</Text>
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
  },
  inner: {
    flex: 1,
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    width: '100%',
    justifyContent: 'center',
  },
  alertsCard: {
    marginTop: Spacing.four,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    padding: Spacing.three,
    gap: Spacing.two,
  },
  alertsCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  alertsCardTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0f172a',
  },
  alertsBreakdownRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  severityChip: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  severityChipText: {
    fontSize: 11,
    fontFamily: 'GeistMono_600SemiBold',
  },
});
