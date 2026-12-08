import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/common/components/icon';
import { BottomTabInset, Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Text } from '@/components/ui/text';
import { QueuedOfflineError } from '@/features/offline/lib/outbox';

type ToastKind = 'success' | 'error' | 'info' | 'offline';
type ToastItem = { id: number; kind: ToastKind; title: string; message?: string };

let nextId = 1;
const listeners = new Set<(t: ToastItem) => void>();

function emit(kind: ToastKind, title: string, message?: string) {
  const item = { id: nextId++, kind, title, message };
  for (const l of listeners) l(item);
  if (Platform.OS !== 'web') {
    void Haptics.notificationAsync(
      kind === 'error'
        ? Haptics.NotificationFeedbackType.Error
        : kind === 'offline'
          ? Haptics.NotificationFeedbackType.Warning
          : Haptics.NotificationFeedbackType.Success,
    );
  }
}

/** Avisos breves que no bloquean (reemplazan a `Alert.alert` para confirmaciones de guardado). */
export const toast = {
  success: (title: string, message?: string) => emit('success', title, message),
  error: (title: string, message?: string) => emit('error', title, message),
  info: (title: string, message?: string) => emit('info', title, message),
  offline: (title = 'Guardado sin conexión', message = 'Se enviará solo cuando vuelva la señal.') =>
    emit('offline', title, message),
  /** Para el `catch` de una acción: distingue "quedó en cola" de un error real. */
  fromError: (e: unknown, fallback = 'No se pudo guardar') => {
    if (e instanceof QueuedOfflineError) emit('offline', 'Guardado sin conexión', 'Se enviará solo cuando vuelva la señal.');
    else emit('error', fallback, e instanceof Error ? e.message : undefined);
  },
};

const ICON: Record<ToastKind, IconName> = {
  success: 'check-circle',
  error: 'alert-circle',
  info: 'info',
  offline: 'cloud-upload',
};

const useStyles = makeStyles((c) => ({
  host: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: Radius.lg,
    backgroundColor: c.text,
    shadowColor: c.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: Fonts.semibold, fontSize: 15, color: c.background },
  message: { fontFamily: Fonts.sans, fontSize: 14, color: c.background, opacity: 0.85 },
}));

/** Montar una vez en el layout raíz. */
export function ToastHost() {
  const s = useStyles();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const [item, setItem] = useState<ToastItem | null>(null);

  useEffect(() => {
    const l = (t: ToastItem) => setItem(t);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);

  useEffect(() => {
    if (!item) return;
    const timer = setTimeout(() => setItem((cur) => (cur?.id === item.id ? null : cur)), item.kind === 'error' ? 5000 : 3200);
    return () => clearTimeout(timer);
  }, [item]);

  if (!item) return null;
  const color =
    item.kind === 'success' ? c.success : item.kind === 'error' ? c.danger : item.kind === 'offline' ? c.warning : c.info;

  return (
    <View pointerEvents="box-none" style={[s.host, { bottom: insets.bottom + BottomTabInset + 12 }]}>
      <Animated.View key={item.id} entering={FadeInDown.duration(180)} exiting={FadeOutDown.duration(160)} style={{ width: '100%', alignItems: 'center' }}>
        <Pressable
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          onPress={() => setItem(null)}
          style={s.toast}>
          <Icon name={ICON[item.kind]} size={22} color={color} />
          <View style={s.body}>
            <Text style={s.title}>{item.title}</Text>
            {item.message ? <Text style={s.message}>{item.message}</Text> : null}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}
