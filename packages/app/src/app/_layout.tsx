import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
} from '@expo-google-fonts/geist';
import {
  GeistMono_400Regular,
  GeistMono_500Medium,
  GeistMono_600SemiBold,
  GeistMono_700Bold,
} from '@expo-google-fonts/geist-mono';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnimatedSplashOverlay } from '@/common/components/animated-icon';
import { useLayout } from '@/common/hooks/use-layout';
import { queryClient, queryPersister, wireQueryManagers } from '@/common/lib/query-client';
import { ThemePreferenceProvider, useThemeContext } from '@/common/theme/theme-provider';
import { ToastHost } from '@/components/ui/toast';
import { AuthProvider } from '@/features/auth';
import { PushRegistration } from '@/features/notifications/components/push-registration';
import { OfflineSync } from '@/features/offline/components/offline-sync';

wireQueryManagers();

/** Teléfono: vertical (se usa con una mano en el galpón). Tablet: gira libre. */
function OrientationLock() {
  const { isTablet, width, height } = useLayout();
  const shortest = Math.min(width, height);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const tablet = isTablet || shortest >= 600;
    void ScreenOrientation.lockAsync(
      tablet ? ScreenOrientation.OrientationLock.DEFAULT : ScreenOrientation.OrientationLock.PORTRAIT_UP,
    ).catch(() => undefined);
  }, [isTablet, shortest]);
  return null;
}

function ThemedStack() {
  const { scheme, colors } = useThemeContext();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };
  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <AnimatedSplashOverlay />
      <OfflineSync />
      <PushRegistration />
      <OrientationLock />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: 'Geist_600SemiBold' },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" options={{ title: 'Entrar' }} />
        <Stack.Screen name="select-farm" options={{ title: 'Tu granja' }} />
        <Stack.Screen name="help/index" />
        <Stack.Screen name="observe" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ventas" />
        <Stack.Screen name="sync" />
        <Stack.Screen name="diagnostic" />
        <Stack.Screen name="almacen/index" />
        <Stack.Screen name="visitas" />
        <Stack.Screen name="(main)" />
      </Stack>
      <ToastHost />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  // Sin esperar a las fuentes, Android mide el texto con la fuente del sistema y luego lo
  // dibuja con Geist (más ancha): las etiquetas salen recortadas. El splash sigue visible mientras tanto.
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_400Regular,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
    GeistMono_700Bold,
  });

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemePreferenceProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: queryPersister,
            maxAge: 7 * 24 * 60 * 60 * 1000,
            buster: 'v1',
          }}>
          <AuthProvider>
            <BottomSheetModalProvider>
              <ThemedStack />
            </BottomSheetModalProvider>
          </AuthProvider>
        </PersistQueryClientProvider>
      </ThemePreferenceProvider>
    </GestureHandlerRootView>
  );
}
