import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius, Spacing } from '@/common/constants/theme';
import { makeStyles } from '@/common/theme/make-styles';
import { useTheme } from '@/common/hooks/use-theme';
import { Text } from '@/components/ui/text';
import { toneColors, type Tone } from '@/components/ui/tone';

const useStyles = makeStyles((c) => ({
  card: {
    backgroundColor: c.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: c.border,
  },
  cardPadded: { padding: Spacing.three },
  pressed: { backgroundColor: c.surfaceMuted },
  section: { gap: Spacing.two },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 },
  sectionTitle: { fontFamily: Fonts.semibold, fontSize: 13, letterSpacing: 0.6, color: c.textMuted, textTransform: 'uppercase' },
  sectionAction: { fontFamily: Fonts.semibold, fontSize: 14, color: c.primary },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    minHeight: 60,
  },
  itemBorder: { borderTopWidth: 1, borderTopColor: c.border },
  itemIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemBody: { flex: 1, gap: 2 },
  itemTitle: { fontFamily: Fonts.semibold, fontSize: 16, color: c.text },
  itemSub: { fontFamily: Fonts.sans, fontSize: 14, color: c.textMuted },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
  },
  infoLabel: { fontFamily: Fonts.sans, fontSize: 14, color: c.textMuted, flexShrink: 1 },
  infoValue: { fontFamily: Fonts.semibold, fontSize: 15, color: c.text, flexShrink: 1, textAlign: 'right' },
  divider: { height: 1, backgroundColor: c.border },
}));

export function Card({
  children,
  padded = true,
  onPress,
  style,
  accessibilityLabel,
}: {
  children: ReactNode;
  padded?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const s = useStyles();
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [s.card, padded && s.cardPadded, pressed && s.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, padded && s.cardPadded, style]}>{children}</View>;
}

/** Bloque con título en mayúsculas pequeñas y acción opcional a la derecha. */
export function Section({
  title,
  action,
  onAction,
  children,
  style,
}: {
  title?: string;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  return (
    <View style={[s.section, style]}>
      {title ? (
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle} accessibilityRole="header">
            {title}
          </Text>
          {action && onAction ? (
            <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
              <Text style={s.sectionAction}>{action}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Fila de lista táctil (≥ 60 px) con icono en recuadro de color, título, subtítulo y chevron. */
export function ListItem({
  icon,
  tone = 'neutral',
  title,
  subtitle,
  right,
  onPress,
  chevron = !!onPress,
  first = true,
  danger,
}: {
  icon?: IconName;
  tone?: Tone;
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  /** `false` para dibujar el separador superior dentro de una tarjeta con varias filas. */
  first?: boolean;
  danger?: boolean;
}) {
  const s = useStyles();
  const c = useTheme();
  const t = toneColors(c, danger ? 'danger' : tone);
  const body = (
    <>
      {icon ? (
        <View style={[s.itemIcon, { backgroundColor: t.bg }]}>
          <Icon name={icon} size={20} color={t.fg} />
        </View>
      ) : null}
      <View style={s.itemBody}>
        <Text style={[s.itemTitle, danger && { color: c.danger }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={s.itemSub} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {chevron ? <Icon name="chevron-right" size={20} color={c.textSubtle} /> : null}
    </>
  );
  if (!onPress) return <View style={[s.item, !first && s.itemBorder]}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.item, !first && s.itemBorder, pressed && s.pressed]}>
      {body}
    </Pressable>
  );
}

/** Par etiqueta / valor dentro de una tarjeta. */
export function InfoRow({ label, value, first = true }: { label: string; value: ReactNode; first?: boolean }) {
  const s = useStyles();
  return (
    <View style={[s.infoRow, !first && s.itemBorder]}>
      <Text style={s.infoLabel}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={s.infoValue} numberOfLines={2}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  const s = useStyles();
  return <View style={[s.divider, style]} />;
}
