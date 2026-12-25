import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/common/components/icon';
import { BottomTabInset, Fonts, MaxContentWidth, Type } from '@/common/constants/theme';
import { useKeyboardOpen } from '@/common/hooks/use-keyboard-open';
import { useLayout } from '@/common/hooks/use-layout';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Text } from '@/components/ui/text';

const useStyles = makeStyles((c) => ({
  root: { flex: 1, backgroundColor: c.background },
  inner: { width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50 },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
  },
  headerBody: { flex: 1, gap: 0 },
  title: { ...Type.title, color: c.text },
  subtitle: { fontFamily: Fonts.sans, fontSize: 12.5, color: c.textMuted },
}));

/**
 * Contenedor estándar de pantalla: fondo del tema, márgenes según el tamaño (16 teléfono / 24 tablet),
 * contenido centrado con ancho máximo, espacio para las pestañas y pull-to-refresh opcional.
 */
export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  tabs = true,
  maxWidth = MaxContentWidth,
  contentStyle,
  header,
  footer,
  keyboard,
  topInset = true,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Deja espacio para la barra de pestañas inferior. */
  tabs?: boolean;
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
  /** Cabecera fija (no se desplaza). */
  header?: ReactNode;
  /** Acción fija abajo, siempre a mano en listas largas. */
  footer?: ReactNode;
  /** Evita que el teclado tape los campos (formularios). */
  keyboard?: boolean;
  topInset?: boolean;
}) {
  const s = useStyles();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { gutter } = useLayout();
  const typing = useKeyboardOpen();
  const bottom = (tabs ? BottomTabInset : footer ? 0 : insets.bottom) + 20;

  const content = (
    <View style={[s.inner, { maxWidth, paddingHorizontal: gutter }, contentStyle]}>{children}</View>
  );

  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: bottom, paddingTop: header ? 4 : 0 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={c.primaryStrong} colors={[c.primaryStrong]} />
        ) : undefined
      }>
      {content}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, paddingBottom: tabs ? 0 : insets.bottom }}>{content}</View>
  );

  // Con el teclado abierto el lugar es para la lista.
  const bar = footer && !typing ? (
    <View style={{ backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 10, paddingBottom: insets.bottom + 10 }}>
      <View style={[s.inner, { maxWidth, paddingHorizontal: gutter }]}>{footer}</View>
    </View>
  ) : null;

  return (
    <View style={[s.root, { paddingTop: topInset ? insets.top : 0 }]}>
      {header ? <View style={[s.inner, { maxWidth, paddingHorizontal: gutter }]}>{header}</View> : null}
      {keyboard ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          {body}
          {bar}
        </KeyboardAvoidingView>
      ) : (
        <>
          {body}
          {bar}
        </>
      )}
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  right,
  back,
  onBack,
}: {
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
  back?: boolean;
  onBack?: () => void;
}) {
  const s = useStyles();
  const c = useTheme();
  return (
    <View style={s.header}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={8}
          style={({ pressed }) => [s.back, pressed && { backgroundColor: c.surfaceMuted }]}
          onPress={() => (onBack ? onBack() : router.canGoBack() ? router.back() : router.replace('/home'))}>
          <Icon name="arrow-left" size={20} color={c.text} />
        </Pressable>
      ) : null}
      <View style={s.headerBody}>
        <Text style={s.title} accessibilityRole="header" numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={s.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}
