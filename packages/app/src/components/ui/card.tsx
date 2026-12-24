import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius, Spacing, Type } from '@/common/constants/theme';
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
    overflow: 'hidden',
  },
  cardPadded: { padding: Spacing.three },
  pressed: { backgroundColor: c.surfaceMuted },
  section: { gap: Spacing.two },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 22 },
  sectionTitle: { ...Type.heading, color: c.text },
  sectionAction: { fontFamily: Fonts.semibold, fontSize: 12.5, color: c.primaryStrong },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: 9,
    minHeight: 48,
  },
  itemBorder: { borderTopWidth: 1, borderTopColor: c.border },
  itemBody: { flex: 1, gap: 0 },
  itemTitle: { fontFamily: Fonts.semibold, fontSize: 13.5, lineHeight: 18, color: c.text },
  itemSub: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 16, color: c.textMuted },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    paddingVertical: 9,
    paddingHorizontal: Spacing.three,
  },
  infoLabel: { fontFamily: Fonts.sans, fontSize: 12.5, color: c.textMuted, flexShrink: 1 },
  infoValue: { fontFamily: Fonts.semibold, fontSize: 13, color: c.text, flexShrink: 1, textAlign: 'right' },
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

/** Bloque con título y acción opcional a la derecha. */
export function Section({
  title,
  action,
  onAction,
  list,
  children,
  style,
}: {
  title?: string;
  action?: string;
  onAction?: () => void;
  /** Mete las filas (`ListItem`) dentro de una tarjeta. */
  list?: boolean;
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
              <Text key={action} style={s.sectionAction} numberOfLines={1}>{action}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {list ? <Card padded={false}>{children}</Card> : children}
    </View>
  );
}

/** Fila de lista táctil (≥ 48 px) con icono chico opcional, título, subtítulo y chevron. */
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
        <Icon name={icon} size={17} color={t.fg} />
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
      {chevron ? <Icon name="chevron-right" size={16} color={c.textSubtle} /> : null}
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
