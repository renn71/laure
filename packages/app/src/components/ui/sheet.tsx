import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  createBottomSheetScrollableComponent,
  SCROLLABLE_TYPE,
  type BottomSheetScrollViewMethods,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Dimensions, ScrollView, TextInput, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { Pressable } from '@/components/ui/pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/common/components/icon';
import { Fonts, Radius, Spacing, Type } from '@/common/constants/theme';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { useKeyboardHeight } from '@/common/hooks/use-keyboard-open';
import { useLayout } from '@/common/hooks/use-layout';
import { useTheme } from '@/common/hooks/use-theme';
import { Text } from '@/components/ui/text';

/** Botón de cerrar que llevan todas las hojas. */
export function SheetClose({ onPress }: { onPress: () => void }) {
  const c = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cerrar"
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => ({
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: pressed ? c.surfacePressed : c.surfaceMuted,
      })}>
      <Icon name="x" size={16} color={c.text} />
    </Pressable>
  );
}

/** NativeWind pierde el `ref` de los componentes de React Native; así se deja pasar. */
const NO_INTEROP = { cssInterop: false } as object;

/** El `BottomSheetScrollView` de la librería también lo pierde: sin él la hoja no puede mover su contenido. */
const PlainScroll = forwardRef<ScrollView, ScrollViewProps>(function PlainScroll(props, ref) {
  return <ScrollView {...NO_INTEROP} {...props} ref={ref} />;
});
const SheetScrollView = createBottomSheetScrollableComponent<BottomSheetScrollViewMethods, ScrollViewProps>(
  SCROLLABLE_TYPE.SCROLLVIEW,
  Animated.createAnimatedComponent(PlainScroll),
);

/** Contenido desplazable de una hoja: al escribir, el campo activo siempre queda por encima del teclado. */
export function SheetScroll({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const scroll = useRef<BottomSheetScrollViewMethods>(null);
  const content = useRef<View>(null);
  const keyboard = useKeyboardHeight();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reveal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!keyboard) return;
    // Espera a que la hoja termine de crecer para medir bien
    timer.current = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      const box = content.current;
      if (!input || !box) return;
      input.measureInWindow((_x, y, _w, h) => {
        if (y + h < Dimensions.get('screen').height - keyboard - 16) return;
        input.measureLayout(box, (_l, top) => scroll.current?.scrollTo({ y: Math.max(0, top - 80), animated: true }), () => {});
      });
    }, 320);
  }, [keyboard]);

  useEffect(() => {
    reveal();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [reveal]);

  return (
    <SheetScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: keyboard }}>
      <View {...NO_INTEROP} ref={content} collapsable={false} style={style} onFocus={reveal}>
        {children}
      </View>
    </SheetScrollView>
  );
}

/**
 * Hoja inferior estándar. Controlada con `open`; se cierra deslizando, tocando el fondo,
 * con la X o con "atrás" de Android. En tablet se centra con ancho máximo de 640.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  snapPoints,
  scroll = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string | null;
  children: ReactNode;
  /** Acciones fijas abajo (botón Guardar), siempre visibles sobre el teclado. */
  footer?: ReactNode;
  snapPoints?: (string | number)[];
  scroll?: boolean;
}) {
  const ref = useRef<BottomSheetModal>(null);
  const shown = useRef(false);
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet, width } = useLayout();
  const sideMargin = isTablet ? Math.max(24, (width - 640) / 2) : 0;

  useEffect(() => {
    // Pedirle cerrarse a una hoja que ya se cerró (tocando afuera o deslizando) impide volver a abrirla
    if (open) ref.current?.present();
    else if (shown.current) ref.current?.dismiss();
    shown.current = open;
  }, [open]);

  useBackToClose(onClose, open);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} pressBehavior="close" />
    ),
    [],
  );

  const Body = scroll ? SheetScroll : BottomSheetView;

  return (
    <BottomSheetModal
      ref={ref}
      topInset={insets.top}
      snapPoints={snapPoints}
      enableDynamicSizing={!snapPoints}
      maxDynamicContentSize={undefined}
      onDismiss={() => {
        shown.current = false;
        onClose();
      }}
      backdropComponent={backdrop}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      style={{ marginHorizontal: sideMargin }}
      handleIndicatorStyle={{ backgroundColor: c.borderStrong, width: 32 }}
      backgroundStyle={{ backgroundColor: c.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl }}>
      <Body
        style={{
          paddingHorizontal: Spacing.four,
          paddingBottom: footer ? Spacing.three : insets.bottom + Spacing.four,
          gap: Spacing.three,
        }}>
        {title ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 4 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ ...Type.title, color: c.text }} accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? (
                <Text style={{ fontFamily: Fonts.sans, fontSize: 12.5, color: c.textMuted }}>{subtitle}</Text>
              ) : null}
            </View>
            <SheetClose onPress={onClose} />
          </View>
        ) : null}
        {children}
        {footer ? <View style={{ paddingTop: 4, paddingBottom: insets.bottom + 8, gap: 10 }}>{footer}</View> : null}
      </Body>
    </BottomSheetModal>
  );
}
