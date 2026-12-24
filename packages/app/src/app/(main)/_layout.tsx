import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import AppTabs from '@/common/components/app-tabs';
import { useTheme } from '@/common/hooks/use-theme';
import { useAuth } from '@/features/auth';

export default function MainLayout() {
  const { isReady, token } = useAuth();
  const router = useRouter();
  const c = useTheme();

  useEffect(() => {
    if (!isReady) return;
    if (!token) router.replace('/login');
  }, [isReady, token, router]);

  if (!isReady || !token) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.background }}>
        <ActivityIndicator accessibilityLabel="Cargando" color={c.primaryStrong} size="large" />
      </View>
    );
  }

  return <AppTabs />;
}
