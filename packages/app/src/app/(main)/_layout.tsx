import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import AppTabs from '@/common/components/app-tabs';
import { Colors } from '@/common/constants/theme';
import { useAuth } from '@/features/auth';

export default function MainLayout() {
  const { isReady, token } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isReady) return;
    if (!token) router.replace('/login');
  }, [isReady, token, router]);

  if (!isReady || !token) {
    return (
      <View style={styles.fallback}>
        <ActivityIndicator accessibilityLabel="Cargando" color="#208AEF" />
      </View>
    );
  }

  return <AppTabs />;
}

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.light.background,
  },
});
