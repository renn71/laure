import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { Spacing } from '@/common/constants/theme';
import { Text } from '@/components/ui/text';

export function ErrorBanner({
  message = 'No se pudo cargar la información.',
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.banner}>
      <Icon name="alert-triangle" size={16} color="#dc2626" />
      <Text style={styles.text}>{message}</Text>
      <Pressable style={styles.retryBtn} onPress={onRetry}>
        <Text style={styles.retryText}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fda4af',
    backgroundColor: '#fff1f2',
  },
  text: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'GeistMono_400Regular',
    color: '#9f1239',
  },
  retryBtn: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#dc2626',
  },
  retryText: {
    fontSize: 11,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#ffffff',
  },
});
