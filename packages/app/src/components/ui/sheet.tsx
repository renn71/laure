import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { Pressable } from '@/components/ui/pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/common/components/icon';
import { Fonts, Radius, Spacing, Type } from '@/common/constants/theme';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { useLayout } from '@/common/hooks/use-layout';
import { useTheme } from '@/common/hooks/use-theme';
import { Text } from '@/components/ui/text';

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
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet, width } = useLayout();
  const sideMargin = isTablet ? Math.max(24, (width - 640) / 2) : 0;

  useEffect(() => {
    if (open) ref.current?.present();
    else ref.current?.dismiss();
  }, [open]);

  useBackToClose(onClose, open);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} pressBehavior="close" />
    ),
    [],
  );

  const Body = scroll ? BottomSheetScrollView : BottomSheetView;

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snapPoints}
      enableDynamicSizing={!snapPoints}
      maxDynamicContentSize={undefined}
      onDismiss={onClose}
      backdropComponent={backdrop}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      style={{ marginHorizontal: sideMargin }}
      handleIndicatorStyle={{ backgroundColor: c.borderStrong, width: 40 }}
      backgroundStyle={{ backgroundColor: c.surface, borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl }}>
      <Body
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: Spacing.three + 4,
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
                <Text style={{ fontFamily: Fonts.sans, fontSize: 15, color: c.textMuted }}>{subtitle}</Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={10}
              onPress={onClose}
              style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? c.surfacePressed : c.surfaceMuted,
              })}>
              <Icon name="x" size={20} color={c.text} />
            </Pressable>
          </View>
        ) : null}
        {children}
        {footer ? <View style={{ paddingTop: 4, paddingBottom: insets.bottom + 8, gap: 10 }}>{footer}</View> : null}
      </Body>
    </BottomSheetModal>
  );
}
