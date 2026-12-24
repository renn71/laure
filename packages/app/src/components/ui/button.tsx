import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/pressable';

import { Icon, type IconName } from '@/common/components/icon';
import { C, Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { Text, TextClassContext } from '@/components/ui/text';

export type ButtonVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'soft'
  | 'link';
export type ButtonSize = 'sm' | 'default' | 'lg' | 'icon';

const HEIGHT: Record<ButtonSize, number> = { sm: 34, default: 42, lg: 48, icon: 42 };

export type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Texto del botón (alternativa a pasar `<Text>` como hijo). */
  label?: string;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  /** Ocupa todo el ancho disponible. */
  block?: boolean;
  /** Vibración corta al tocar (acciones principales). */
  haptic?: boolean;
  className?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/**
 * Botón táctil de la app: 42 px por defecto (48 en `lg`), esquinas redondeadas, estado de carga
 * y vibración opcional. Acepta `label`/`icon` o hijos `<Text>` (compatibilidad con el código anterior).
 */
function Button({
  variant = 'default',
  size = 'default',
  label,
  icon,
  iconRight,
  loading,
  block,
  haptic,
  disabled,
  className: _className,
  style,
  children,
  onPress,
  ...props
}: ButtonProps) {
  const c = useTheme();
  const v = variant === 'primary' ? 'default' : variant;

  const palette: Record<Exclude<ButtonVariant, 'primary'>, { bg: string; pressed: string; fg: string; border?: string }> = {
    default: { bg: c.primary, pressed: c.primaryPressed, fg: c.onPrimary },
    secondary: { bg: c.surfaceMuted, pressed: c.surfacePressed, fg: c.text },
    outline: { bg: c.surface, pressed: c.surfaceMuted, fg: c.text, border: c.borderStrong },
    ghost: { bg: 'transparent', pressed: c.surfaceMuted, fg: c.text },
    destructive: { bg: c.danger, pressed: c.danger, fg: C.surface },
    soft: { bg: c.primarySoft, pressed: c.surfacePressed, fg: c.primaryStrong },
    link: { bg: 'transparent', pressed: 'transparent', fg: c.primaryStrong },
  };
  const p = palette[v];
  const isDisabled = disabled || loading;
  const iconSize = size === 'sm' ? 15 : 17;

  const textClass =
    v === 'default' || v === 'destructive'
      ? 'text-primary-foreground font-sans-semibold text-base'
      : v === 'soft' || v === 'link'
        ? 'text-primary-strong font-sans-semibold text-base'
        : 'text-foreground font-sans-semibold text-base';

  return (
    <TextClassContext.Provider value={textClass}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
        disabled={isDisabled}
        hitSlop={size === 'sm' ? 6 : 3}
        onPress={(e) => {
          if (haptic && Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress?.(e);
        }}
        style={({ pressed }) => [
          styles.base,
          {
            minHeight: HEIGHT[size],
            paddingHorizontal: size === 'icon' ? 0 : size === 'sm' ? 12 : 16,
            width: size === 'icon' ? HEIGHT.icon : undefined,
            backgroundColor: pressed ? p.pressed : p.bg,
            borderColor: p.border ?? 'transparent',
            borderWidth: p.border ? 1 : 0,
            opacity: isDisabled ? 0.5 : pressed && v === 'destructive' ? 0.85 : 1,
          },
          block && styles.block,
          style,
        ]}
        {...props}>
        {loading ? (
          <ActivityIndicator color={p.fg} />
        ) : (
          <View style={styles.row}>
            {icon ? <Icon name={icon} size={iconSize} color={p.fg} /> : null}
            {label ? (
              <Text style={[styles.label, { color: p.fg }, size === 'sm' && styles.labelSm]} numberOfLines={1}>
                {label}
              </Text>
            ) : null}
            {children}
            {iconRight ? <Icon name={iconRight} size={iconSize} color={p.fg} /> : null}
          </View>
        )}
      </Pressable>
    </TextClassContext.Provider>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  block: { alignSelf: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  label: { fontFamily: Fonts.bold, fontSize: 14, lineHeight: 18 },
  labelSm: { fontSize: 12.5, lineHeight: 16 },
});

/** Compatibilidad con el import antiguo (`buttonTextVariants`). */
const buttonTextVariants = () => 'text-foreground font-sans-semibold text-base';

export { Button, buttonTextVariants };
