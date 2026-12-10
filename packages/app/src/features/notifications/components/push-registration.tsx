import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/features/auth';
import { registerDevice } from '@/features/tasks/lib/api';

/** Último token registrado (para darlo de baja al cerrar sesión). */
export const PUSH_TOKEN_KEY = 'greeet_push_token_v1';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
}

/**
 * Registra el teléfono para recibir push de la granja (tareas asignadas, alertas). El servidor
 * envía por el servicio de Expo, así que necesita un `ExponentPushToken`: requiere `projectId` de EAS
 * (`eas init`) y un dispositivo físico. Sin eso no hace nada (la app funciona igual).
 */
export function PushRegistration() {
  const { token, user } = useAuth();
  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId;

  useEffect(() => {
    if (!token || !farmId || Platform.OS === 'web') return;
    let cancelled = false;
    void (async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Granja',
            importance: Notifications.AndroidImportance.HIGH,
            lightColor: '#B5432A',
          });
        }
        if (!Device.isDevice) return;
        const pid = projectId();
        if (!pid) {
          if (__DEV__) console.info('[push] sin projectId de EAS: no se registra el dispositivo');
          return;
        }
        const current = await Notifications.getPermissionsAsync();
        const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
        if (!granted || cancelled) return;
        const { data: pushToken } = await Notifications.getExpoPushTokenAsync({ projectId: pid });
        await registerDevice(token, farmId, {
          token: pushToken,
          platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
          deviceName: Device.deviceName ?? Device.modelName ?? undefined,
        });
        await AsyncStorage.setItem(PUSH_TOKEN_KEY, pushToken);
      } catch (e) {
        if (__DEV__) console.warn('[push] registro fallido', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, farmId]);

  // Tocar una notificación abre la pantalla relacionada.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (data: Record<string, unknown> | undefined) => {
      if (!data) return;
      if (typeof data.taskId === 'string' || data.type === 'task' || data.type === 'daily') router.push('/tasks' as Href);
      else if (typeof data.alertId === 'string' || data.type === 'alert')
        router.push({ pathname: '/monitor', params: { openAlerts: '1' } });
    };
    const sub = Notifications.addNotificationResponseReceivedListener((r) =>
      open(r.notification.request.content.data as Record<string, unknown>),
    );
    return () => sub.remove();
  }, []);

  return null;
}
