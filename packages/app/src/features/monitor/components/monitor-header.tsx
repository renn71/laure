import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { C, Fonts, Radius } from '@/common/constants/theme';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';

/** Cambiar de vista, buscar y alertas en un solo bloque, a la derecha de la fila de arriba. */
export function MonitorHeader({
  floating,
  loading,
  unreadCount,
  switchLabel,
  onSwitch,
  onPressAlerts,
  onPressSearch,
}: {
  /** Va encima de la escena 3D: con sombra para que se distinga. */
  floating?: boolean;
  loading: boolean;
  unreadCount: number;
  switchLabel: 'Lista' | '3D';
  onSwitch: () => void;
  onPressAlerts: () => void;
  onPressSearch: () => void;
}) {
  const pressed = ({ pressed: on }: { pressed: boolean }) => [s.btn, on && { opacity: 0.5 }];
  return (
    <View style={[s.bar, floating && s.lift]}>
      <Pressable accessibilityRole="button" accessibilityLabel={switchLabel === '3D' ? 'Ver en 3D' : 'Ver como lista por ambiente'} style={(st) => [pressed(st), s.wide]} onPress={onSwitch}>
        <Text style={s.switch}>{switchLabel}</Text>
      </Pressable>
      <View style={s.line} />
      <Pressable accessibilityRole="button" accessibilityLabel="Buscar" style={pressed} onPress={onPressSearch}>
        {loading ? <ActivityIndicator size="small" color={C.textSubtle} /> : <Icon name="search" size={17} color={C.text} strokeWidth={2.3} />}
      </Pressable>
      <View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Alertas, ${unreadCount} sin leer`} style={pressed} onPress={onPressAlerts}>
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
  bar: { flexDirection: 'row', alignItems: 'center', height: 38, borderRadius: Radius.md, backgroundColor: C.surface },
  lift: { shadowColor: '#000', shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  btn: { width: 40, height: 38, alignItems: 'center', justifyContent: 'center' },
  wide: { width: 'auto', paddingHorizontal: 12 },
  switch: { fontFamily: Fonts.bold, fontSize: 12.5, lineHeight: 17, color: C.primaryStrong },
  line: { width: 1, height: 18, backgroundColor: C.border },
  badge: { position: 'absolute', top: 1, right: 1, minWidth: 16, height: 16, borderRadius: 6, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent },
  badgeText: { fontFamily: Fonts.bold, fontSize: 9.5, lineHeight: 13, color: C.onAccent },
});
