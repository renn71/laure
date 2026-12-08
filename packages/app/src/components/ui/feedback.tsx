import type { ReactNode } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius, Spacing, Type } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { toneColors, type Tone } from '@/components/ui/tone';

const useStyles = makeStyles((c) => ({
  banner: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: Radius.md,
    alignItems: 'flex-start',
  },
  bannerBody: { flex: 1, gap: 2 },
  bannerTitle: { fontFamily: Fonts.semibold, fontSize: 15 },
  bannerText: { fontFamily: Fonts.sans, fontSize: 14, lineHeight: 20 },
  bannerAction: { fontFamily: Fonts.semibold, fontSize: 14, marginTop: 6 },
  empty: { alignItems: 'center', paddingVertical: Spacing.five, paddingHorizontal: Spacing.four, gap: 10 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: c.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { ...Type.heading, color: c.text, textAlign: 'center' },
  emptyText: { ...Type.body, color: c.textMuted, textAlign: 'center', maxWidth: 360 },
  stat: {
    flex: 1,
    minWidth: 140,
    backgroundColor: c.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: c.border,
    padding: 14,
    gap: 6,
  },
  statHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statLabel: { fontFamily: Fonts.medium, fontSize: 13, color: c.textMuted, flex: 1 },
  statValue: { ...Type.metric, color: c.text },
  statSub: { fontFamily: Fonts.sans, fontSize: 13, color: c.textMuted },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.five, gap: 12 },
  loadingText: { fontFamily: Fonts.medium, fontSize: 14, color: c.textMuted },
}));

/** Aviso en línea con tono semántico. */
export function Banner({
  tone = 'info',
  icon,
  title,
  message,
  actionLabel,
  onAction,
  onPress,
  style,
}: {
  tone?: Tone;
  icon?: IconName;
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const c = useTheme();
  const t = toneColors(c, tone);
  const defaultIcon: IconName =
    tone === 'danger' ? 'alert-circle' : tone === 'warning' ? 'alert-triangle' : tone === 'success' ? 'check-circle' : 'info';
  const content = (
    <>
      <Icon name={icon ?? defaultIcon} size={20} color={t.fg} />
      <View style={s.bannerBody}>
        {title ? <Text style={[s.bannerTitle, { color: t.fg }]}>{title}</Text> : null}
        {message ? <Text style={[s.bannerText, { color: c.text }]}>{message}</Text> : null}
        {actionLabel && onAction ? (
          <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
            <Text style={[s.bannerAction, { color: t.fg }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </>
  );
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={[s.banner, { backgroundColor: t.bg }, style]}>
        {content}
      </Pressable>
    );
  }
  return <View style={[s.banner, { backgroundColor: t.bg }, style]}>{content}</View>;
}

export function EmptyState({
  icon = 'inbox',
  title,
  message,
  actionLabel,
  onAction,
  style,
}: {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useStyles();
  const c = useTheme();
  return (
    <View style={[s.empty, style]}>
      <View style={s.emptyIcon}>
        <Icon name={icon} size={30} color={c.textMuted} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      {message ? <Text style={s.emptyText}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <Button variant="outline" label={actionLabel} onPress={onAction} style={{ marginTop: 6 }} />
      ) : null}
    </View>
  );
}

/** Pantalla de error con reintento (red caída sin copia guardada, 500, etc.). */
export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="wifi-off"
      title="No se pudo cargar"
      message={message ?? 'Revisa la conexión e inténtalo de nuevo.'}
      actionLabel={onRetry ? 'Reintentar' : undefined}
      onAction={onRetry}
    />
  );
}

export function LoadingState({ label = 'Cargando…' }: { label?: string }) {
  const s = useStyles();
  const c = useTheme();
  return (
    <View style={s.loading} accessibilityLabel={label}>
      <ActivityIndicator size="large" color={c.primary} />
      <Text style={s.loadingText}>{label}</Text>
    </View>
  );
}

/** Indicador numérico (KPI) táctil opcional. */
export function StatTile({
  label,
  value,
  sub,
  icon,
  tone = 'neutral',
  onPress,
  style,
  children,
}: {
  label: string;
  value: string | number;
  sub?: string | null;
  icon?: IconName;
  tone?: Tone;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const s = useStyles();
  const c = useTheme();
  const t = toneColors(c, tone);
  const body = (
    <>
      <View style={s.statHead}>
        {icon ? (
          <View style={[s.statIcon, { backgroundColor: t.bg }]}>
            <Icon name={icon} size={18} color={t.fg} />
          </View>
        ) : null}
        <Text style={s.statLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
      <Text style={[s.statValue, tone !== 'neutral' && { color: t.fg }]}>{value}</Text>
      {sub ? <Text style={s.statSub}>{sub}</Text> : null}
      {children}
    </>
  );
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={({ pressed }) => [s.stat, pressed && { backgroundColor: c.surfaceMuted }, style]}>
        {body}
      </Pressable>
    );
  }
  return <View style={[s.stat, style]}>{body}</View>;
}
