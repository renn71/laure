import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Text } from '@/components/ui/text';
import { toneColors, type Tone } from '@/components/ui/tone';

const useStyles = makeStyles((c) => ({
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: { fontFamily: Fonts.semibold, fontSize: 15 },
  count: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: Fonts.monoSemibold, fontSize: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scroll: { gap: 8, paddingRight: 8 },
  segment: {
    flexDirection: 'row',
    backgroundColor: c.surfaceMuted,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
  },
  segmentActive: {
    backgroundColor: c.surface,
    shadowColor: c.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { fontFamily: Fonts.semibold, fontSize: 14, color: c.textMuted },
  segmentTextActive: { color: c.text },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: { fontFamily: Fonts.semibold, fontSize: 13 },
}));

function tick() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
}

export function Chip({
  label,
  selected,
  onPress,
  icon,
  count,
  color,
  disabled,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  count?: number;
  /** Punto de color a la izquierda (p. ej. estado de jaula). */
  color?: string;
  disabled?: boolean;
}) {
  const s = useStyles();
  const c = useTheme();
  const fg = selected ? c.onPrimary : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress?.();
      }}
      style={({ pressed }) => [
        s.chip,
        {
          backgroundColor: selected ? c.primary : pressed ? c.surfacePressed : c.surface,
          borderColor: selected ? c.primary : c.borderStrong,
          opacity: disabled ? 0.45 : 1,
        },
      ]}>
      {color ? <View style={[s.dot, { backgroundColor: color, borderWidth: selected ? 1.5 : 0, borderColor: c.onPrimary }]} /> : null}
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[s.chipText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      {count != null ? (
        <View style={[s.count, { backgroundColor: selected ? 'rgba(255,255,255,0.25)' : c.surfaceMuted }]}>
          <Text style={[s.countText, { color: fg }]}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export type ChipOption<T extends string> = {
  value: T;
  label: string;
  icon?: IconName;
  count?: number;
  color?: string;
  disabled?: boolean;
};

/** Grupo de chips de selección única. `scroll` los pone en una fila desplazable. */
export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
  scroll,
  allowDeselect,
  style,
}: {
  options: ChipOption<T>[];
  value: T | null | undefined;
  onChange: (v: T | null) => void;
  scroll?: boolean;
  allowDeselect?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const chips = options.map((o) => (
    <Chip
      key={o.value}
      label={o.label}
      icon={o.icon}
      count={o.count}
      color={o.color}
      disabled={o.disabled}
      selected={value === o.value}
      onPress={() => onChange(value === o.value && allowDeselect ? null : o.value)}
    />
  ));
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll} style={style}>
        {chips}
      </ScrollView>
    );
  }
  return <View style={[s.wrap, style]}>{chips}</View>;
}

/** Selector segmentado (2–4 opciones) para cambiar de vista. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const c = useTheme();
  return (
    <View style={[s.segment, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (!active) tick();
              onChange(o.value);
            }}
            style={[s.segmentItem, active && s.segmentActive]}>
            {o.icon ? <Icon name={o.icon} size={16} color={active ? c.primary : c.textMuted} /> : null}
            <Text style={[s.segmentText, active && s.segmentTextActive]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Etiqueta de estado (no táctil). */
export function StatusPill({
  label,
  tone = 'neutral',
  color,
  icon,
  style,
}: {
  label: string;
  tone?: Tone;
  /** Color exacto (estados de jaula); si se pasa, ignora `tone`. */
  color?: { fg: string; bg: string };
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const c = useTheme();
  const t = color ?? toneColors(c, tone);
  return (
    <View style={[s.pill, { backgroundColor: t.bg }, style]}>
      {icon ? <Icon name={icon} size={14} color={t.fg} /> : null}
      <Text style={[s.pillText, { color: t.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <View style={s.wrap}>{children}</View>;
}
