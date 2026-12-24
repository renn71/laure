import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/common/hooks/use-theme';
import { needsFarmSelection, useAuth } from '@/features/auth';

export default function Index() {
  const { isReady, token, user } = useAuth();
  const router = useRouter();
  const c = useTheme();

  useEffect(() => {
    if (!isReady) return;
    if (!token) router.replace('/login');
    else if (needsFarmSelection(user)) router.replace('/select-farm');
    else router.replace('/home');
  }, [isReady, token, user, router]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.background }}>
      <ActivityIndicator accessibilityLabel="Cargando" color={c.primaryStrong} size="large" />
    </View>
  );
}
