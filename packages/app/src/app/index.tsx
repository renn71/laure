import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/common/constants/theme';
import { useAuth } from '@/features/auth';
import { needsFarmSelection } from '@/features/auth';

export default function Index() {
  const { isReady, token, user } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!isReady) return;

    const go = (): void => {
      if (!token) {
        router.replace('/login');
        return;
      }
      if (needsFarmSelection(user)) {
        router.replace('/select-farm');
        return;
      }
      router.replace('/home');
    };

    void go();
  }, [isReady, token, user, router]);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ActivityIndicator accessibilityLabel="Cargando" color="#208AEF" size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.light.background,
  },
});
