import { memo } from 'react';
import { View } from 'react-native';

import { C, Fonts, Spacing } from '@/common/constants/theme';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

/** Insumo a la izquierda y cantidad a la derecha, para cargar varios seguidos. */
export const QuantityRow = memo(function QuantityRow({
  id,
  title,
  note,
  warn,
  unit,
  value,
  invalid,
  first,
  onChange,
}: {
  id: string;
  title: string;
  note?: string;
  /** La nota avisa algo (falta, sobra, no alcanza). */
  warn?: boolean;
  unit: string;
  value: string;
  invalid?: boolean;
  first?: boolean;
  onChange: (id: string, value: string) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.three,
        paddingHorizontal: Spacing.three,
        paddingVertical: 8,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: C.border,
      }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: Fonts.semibold, fontSize: 13.5, lineHeight: 18, color: C.text }} numberOfLines={2}>{title}</Text>
        {note ? <Text style={{ fontFamily: Fonts.sans, fontSize: 12, lineHeight: 16, color: invalid ? C.danger : warn ? C.warning : C.textMuted }}>{note}</Text> : null}
      </View>
      <Input
        value={value}
        onChangeText={(t) => onChange(id, t.replace(/[^0-9.,]/g, ''))}
        keyboardType="decimal-pad"
        selectTextOnFocus
        invalid={invalid}
        accessibilityLabel={`${title}, cantidad en ${unit}`}
        style={{ width: 92, textAlign: 'right', fontFamily: Fonts.bold, fontSize: 16 }}
      />
      <Text style={{ width: 42, marginLeft: -4, fontFamily: Fonts.medium, fontSize: 12, color: C.textMuted }} numberOfLines={1}>{unit}</Text>
    </View>
  );
});
