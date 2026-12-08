import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { Spacing } from '@/common/constants/theme';
import type { AnimalRow, BatchRow, PenRow } from '../types';
import { BatchDetail } from './batch-detail';
import { MotherDetail } from './mother-detail';

// ── Empty pen content ─────────────────────────────────────────────────────────

function EmptyContent({ pen }: { pen: PenRow }) {
  return (
    <BottomSheetScrollView contentContainerStyle={s.scroll}>
      <View style={s.header}>
        <View style={[s.badge, { backgroundColor: '#f8fafc', borderColor: '#e2e8f0' }]}>
          <Text style={[s.badgeText, { color: '#64748b' }]}>
            {pen.status === 'maintenance' ? 'Mantenimiento' : 'Vacía'}
          </Text>
        </View>
        <Text style={s.title}>{pen.code}</Text>
        <Text style={s.subtitle}>Fila {pen.row} · Columna {pen.col}</Text>
      </View>
      <View style={{ height: Spacing.five }} />
    </BottomSheetScrollView>
  );
}

// ── Sheet ─────────────────────────────────────────────────────────────────────

export type SheetTarget =
  | { type: 'mother'; pen: PenRow; animal: AnimalRow }
  | { type: 'batch';  pen: PenRow; batch: BatchRow }
  | { type: 'empty';  pen: PenRow };

export function PenDetailSheet({
  target,
  farmId,
  token,
  onClose,
  onDataChanged,
}: {
  target: SheetTarget;
  farmId: string;
  token: string;
  onClose: () => void;
  onDataChanged?: () => void;
}) {
  const ref = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => ['50%', '90%'], []);
  const pen = target.pen;
  // MotherDetail y BatchDetail manejan su propio "atrás" (cierran primero la acción abierta)
  useBackToClose(onClose, target.type !== 'mother' && target.type !== 'batch');

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    [],
  );

  const handleActionStart = useCallback(() => ref.current?.snapToIndex(1), []);
  const handleActionEnd   = useCallback(() => ref.current?.snapToIndex(0), []);

  return (
    <BottomSheet
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={backdrop}
      handleIndicatorStyle={s.handle}
      backgroundStyle={s.sheetBg}>

      {target.type === 'mother' ? (
        <MotherDetail
          animal={target.animal}
          pen={pen}
          farmId={farmId}
          token={token}
          onClose={onClose}
          onDataChanged={onDataChanged}
          onActionStart={handleActionStart}
          onActionEnd={handleActionEnd}
        />
      ) : target.type === 'batch' ? (
        <BatchDetail
          batch={target.batch}
          pen={pen}
          farmId={farmId}
          token={token}
          onClose={onClose}
          onDataChanged={onDataChanged}
          onActionStart={handleActionStart}
          onActionEnd={handleActionEnd}
        />
      ) : (
        <EmptyContent pen={pen} />
      )}
    </BottomSheet>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  sheetBg: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: '#ffffff',
  },
  handle: {
    backgroundColor: '#cbd5e1',
    width: 36,
  },
  scroll: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },

  // Header (empty pen)
  header: { gap: 6, paddingBottom: Spacing.three },
  title:  { fontSize: 26, fontFamily: 'GeistMono_700Bold', color: '#0f172a', letterSpacing: 1 },
  subtitle: { fontSize: 13, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold', letterSpacing: 0.5 },
});
