import {
  BottomSheetBackdrop,
  BottomSheetModal,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { SheetScroll } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { Fonts, C, Radius, Spacing } from '@/common/constants/theme';
import type { AnimalRow, BatchRow, PenRow } from '../types';
import { listBoars } from '../lib/api';
import { Badge, DetailHeader } from './detail-kit';
import { BatchDetail } from './batch-detail';
import { MotherDetail } from './mother-detail';

// ── Empty pen content ─────────────────────────────────────────────────────────

function EmptyContent({ pen, farmId, token, onClose }: { pen: PenRow; farmId: string; token: string; onClose: () => void }) {
  const occupied = pen.status === 'occupied';
  const boars = useQuery({ queryKey: ['monitor', farmId, 'boars'], queryFn: () => listBoars(token, farmId), enabled: occupied, staleTime: 60_000 });
  const boar = boars.data?.find((b) => b.penId === pen.id);
  const label = pen.status === 'maintenance' ? 'En mantenimiento' : boar ? 'Verraco' : occupied ? 'Ocupada' : 'Vacía';
  return (
    <SheetScroll style={s.scroll}>
      <DetailHeader
        onClose={onClose}
        title={boar ? boar.earTag : `Jaula ${pen.code}`}
        subtitle={`${boar ? `Jaula ${pen.code} · fila` : 'Fila'} ${pen.row}, columna ${pen.col}`}
        badge={<Badge label={label} bg={C.surfaceMuted} text={C.textMuted} />}
      />
      <Text style={s.note}>
        {pen.status === 'maintenance'
          ? 'No se puede usar hasta que termine el mantenimiento.'
          : boar
            ? 'Su historial y sus servicios se ven en la web.'
            : occupied
              ? boars.isLoading ? 'Buscando quién vive aquí…' : 'Está marcada como ocupada, pero no tiene un animal registrado.'
              : 'Está libre para alojar animales.'}
      </Text>
    </SheetScroll>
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
  const ref = useRef<BottomSheetModal>(null);
  useEffect(() => ref.current?.present(), []);
  // Con un formulario abierto la hoja tiene una sola altura: si no, al salir el teclado se encoge y tapa el campo.
  const [filling, setFilling] = useState(false);
  const snapPoints = useMemo(() => (target.type === 'empty' ? ['32%'] : filling ? ['92%'] : ['62%', '92%']), [target.type, filling]);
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

  const handleActionStart = useCallback(() => setFilling(true), []);
  const handleActionEnd   = useCallback(() => setFilling(false), []);

  return (
    <BottomSheetModal
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      onDismiss={onClose}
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
        <EmptyContent pen={pen} farmId={farmId} token={token} onClose={onClose} />
      )}
    </BottomSheetModal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  sheetBg: {
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    backgroundColor: C.surface,
  },
  handle: {
    backgroundColor: C.borderStrong,
    width: 32,
  },
  scroll: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },

  note: { fontSize: 13, lineHeight: 18, fontFamily: Fonts.sans, color: C.textMuted, paddingBottom: Spacing.five },
});
