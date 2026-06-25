import {
  GeistMono_400Regular,
  GeistMono_500Medium,
  GeistMono_600SemiBold,
  GeistMono_700Bold,
} from '@expo-google-fonts/geist-mono';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AnimatedSplashOverlay } from '@/common/components/animated-icon';
import { AuthProvider } from '@/features/auth';

export default function RootLayout() {
  const colorScheme = useColorScheme();

  useFonts({
    GeistMono_400Regular,
    GeistMono_500Medium,
    GeistMono_600SemiBold,
    GeistMono_700Bold,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <StatusBar style="auto" />
          <AnimatedSplashOverlay />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="login" options={{ title: 'Entrar' }} />
            <Stack.Screen name="select-farm" options={{ title: 'Tu granja' }} />
            <Stack.Screen name="help/index" options={{ headerShown: true, title: 'Ayuda' }} />
            <Stack.Screen
              name="observe"
              options={{ headerShown: true, title: 'Nueva observación', presentation: 'modal' }}
            />
            <Stack.Screen name="(main)" />
          </Stack>
        </ThemeProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
