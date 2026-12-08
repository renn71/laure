import { router, type Href } from 'expo-router';
import { View } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon } from '@/common/components/icon';
import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { Text } from '@/components/ui/text';
import { useOfflineStatus } from './offline-banner';

/** Chip de estado de conexión / envíos pendientes. Tocar abre la pantalla de sincronización. */
export function SyncIndicator({ compact }: { compact?: boolean }) {
  const c = useTheme();
  const { offline, pending, failed } = useOfflineStatus();
  const state = failed.length > 0 ? 'failed' : offline ? 'offline' : pending > 0 ? 'pending' : 'online';
  const conf = {
    online: { fg: c.success, bg: c.successSoft, icon: 'check-circle' as const, label: 'En línea' },
    pending: { fg: c.info, bg: c.infoSoft, icon: 'cloud-upload' as const, label: `${pending} por enviar` },
    offline: {
      fg: c.warning,
      bg: c.warningSoft,
      icon: 'wifi-off' as const,
      label: pending > 0 ? `Sin señal · ${pending}` : 'Sin señal',
    },
    failed: { fg: c.danger, bg: c.dangerSoft, icon: 'alert-circle' as const, label: `${failed.length} con error` },
  }[state];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Sincronización: ${conf.label}`}
      hitSlop={8}
      onPress={() => router.push('/sync' as Href)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: compact ? 10 : 12,
        minHeight: 36,
        borderRadius: Radius.pill,
        backgroundColor: conf.bg,
        opacity: pressed ? 0.75 : 1,
      })}>
      <Icon name={conf.icon} size={16} color={conf.fg} />
      {!compact || state !== 'online' ? (
        <Text style={{ fontFamily: Fonts.semibold, fontSize: 13, color: conf.fg }}>{conf.label}</Text>
      ) : (
        <View />
      )}
    </Pressable>
  );
}
