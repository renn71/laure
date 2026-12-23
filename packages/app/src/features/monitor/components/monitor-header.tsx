import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { C, Fonts, Radius } from '@/common/constants/theme';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

/** Buscar y alertas, a la derecha de la cabecera. */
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
  return (
    <View style={s.row}>
      {loading && <ActivityIndicator size="small" color={C.textSubtle} />}
      <Pressable accessibilityRole="button" accessibilityLabel="Buscar" hitSlop={6} style={({ pressed }) => [s.btn, pressed && { backgroundColor: C.surfacePressed }]} onPress={onPressSearch}>
        <Icon name="search" size={17} color={C.text} strokeWidth={2.3} />
      </Pressable>
      <View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Alertas, ${unreadCount} sin leer`} hitSlop={6} style={({ pressed }) => [s.btn, pressed && { backgroundColor: C.surfacePressed }]} onPress={onPressAlerts}>
        <Icon name="bell" size={17} color={C.text} strokeWidth={2.3} />
      </Pressable>
        {/* fuera del botón: dentro, Android recorta lo que sobresale */}
        {unreadCount > 0 && (
          <View style={s.badge} pointerEvents="none">
            <Text style={s.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btn: { width: 38, height: 38, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: C.surfaceMuted },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 17, height: 17, borderRadius: 6, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent },
  badgeText: { fontFamily: Fonts.bold, fontSize: 10, lineHeight: 13, color: C.onPrimary },
});
