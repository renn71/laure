import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Icon } from '@/common/components/icon';
import { Spacing } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';

export function MonitorHeader({
  loading,
  unreadCount,
  onPressAlerts,
  onPressSearch,
}: {
  loading: boolean;
  unreadCount: number;
  onPressAlerts: () => void;
  onPressSearch: () => void;
}) {
  const c = useTheme();
  const round = [styles.bellBtn, { backgroundColor: c.surface, borderColor: c.border }];
  return (
    <View style={styles.header}>
      <Text variant="h3" style={{ color: c.text }}>Monitor</Text>
      <View style={styles.headerRight}>
        {loading && <ActivityIndicator size="small" color={c.textSubtle} />}
        <Pressable accessibilityLabel="Buscar" style={round} onPress={onPressSearch}>
          <Icon name="search" size={18} color={c.textMuted} />
        </Pressable>
        <Pressable accessibilityLabel="Alertas" style={round} onPress={onPressAlerts}>
          <Icon name="bell" size={18} color={c.textMuted} />
          {unreadCount > 0 && (
            <View style={styles.bellBadge}>
              <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : String(unreadCount)}</Text>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    fontSize: 9,
    fontFamily: 'GeistMono_700Bold',
    color: '#ffffff',
  },
});
