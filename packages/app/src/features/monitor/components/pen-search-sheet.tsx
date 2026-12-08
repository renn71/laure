import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/common/components/icon';
import { Spacing, StatusColors } from '@/common/constants/theme';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { getMotherCycleLabel, getMotherStyleKey } from '../lib/cycle-utils';
import { searchBatches, searchMothers } from '../lib/api';
import type { AnimalRow, BatchRow, EnvironmentType } from '../types';
import { ENV_TYPE_LABELS } from '../types';

export type SearchJumpTarget =
  | {
      kind: 'mother';
      animal: AnimalRow;
      environmentType: EnvironmentType;
      environmentId: string;
      barnId: string;
      penId: string;
    }
  | {
      kind: 'batch';
      batch: BatchRow;
      environmentType: EnvironmentType;
      environmentId: string;
      barnId: string;
      penId: string;
    };

function motherJumpTarget(animal: AnimalRow): SearchJumpTarget | null {
  const pen = animal.pen;
  const environmentId = pen?.barn?.environmentId;
  const environmentType = pen?.barn?.environment?.type;
  if (!pen || !animal.penId || !environmentId || !environmentType) return null;
  return {
    kind: 'mother', animal, environmentType, environmentId, barnId: pen.barnId, penId: animal.penId,
  };
}

function batchJumpTarget(batch: BatchRow): SearchJumpTarget | null {
  const environmentType = batch.environment?.type;
  if (!batch.penId || !batch.environmentId || !environmentType || !batch.pen) return null;
  return {
    kind: 'batch', batch, environmentType, environmentId: batch.environmentId, barnId: batch.pen.barnId, penId: batch.penId,
  };
}

export function PenSearchSheet({
  farmId,
  token,
  onClose,
  onJump,
}: {
  farmId: string;
  token: string;
  onClose: () => void;
  onJump: (target: SearchJumpTarget) => void;
}) {
  const ref = useRef<BottomSheet>(null);
  useBackToClose(onClose);
  const snapPoints = useMemo(() => ['70%'], []);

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

  const [query, setQuery] = useState('');
  const [mothers, setMothers] = useState<AnimalRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);

  useEffect(() => {
    const term = query.trim();
    const timer = setTimeout(() => {
      if (term.length < 2) {
        setMothers([]);
        setBatches([]);
        setLoading(false);
        setSearchError(false);
        return;
      }
      setLoading(true);
      setSearchError(false);
      void Promise.all([
        searchMothers(token, farmId, term),
        searchBatches(token, farmId, term),
      ])
        .then(([m, b]) => {
          setMothers(m);
          setBatches(b);
        })
        .catch(() => setSearchError(true))
        .finally(() => setLoading(false));
    }, term.length < 2 ? 0 : 300);
    return () => clearTimeout(timer);
  }, [query, token, farmId]);

  function handlePress(target: SearchJumpTarget | null) {
    if (!target) return;
    onJump(target);
  }

  const hasQuery = query.trim().length >= 2;
  const hasResults = mothers.length > 0 || batches.length > 0;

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
      <View style={s.searchRow}>
        <View style={s.inputWrap}>
          <Icon name="search" size={16} color="#94a3b8" />
          <Input
            placeholder="Buscar por arete o código de lote..."
            value={query}
            onChangeText={setQuery}
            autoFocus
            style={s.input}
          />
        </View>
        <Pressable style={s.closeBtn} onPress={onClose}>
          <Icon name="x" size={18} color="#475569" />
        </Pressable>
      </View>

      <BottomSheetScrollView contentContainerStyle={s.scroll}>
        {loading ? (
          <ActivityIndicator size="large" color="#94a3b8" style={{ marginVertical: Spacing.five }} />
        ) : searchError ? (
          <Text style={s.emptyText}>No se pudo buscar. Intenta de nuevo.</Text>
        ) : !hasQuery ? (
          <Text style={s.emptyText}>Escribe al menos 2 caracteres para buscar.</Text>
        ) : !hasResults ? (
          <Text style={s.emptyText}>Sin resultados para &quot;{query.trim()}&quot;.</Text>
        ) : (
          <>
            {mothers.length > 0 && (
              <View style={s.group}>
                <Text style={s.groupLabel}>MADRES · {mothers.length}</Text>
                {mothers.map((m) => (
                  <MotherResultRow key={m.id} animal={m} onPress={() => handlePress(motherJumpTarget(m))} />
                ))}
              </View>
            )}
            {batches.length > 0 && (
              <View style={s.group}>
                <Text style={s.groupLabel}>LOTES · {batches.length}</Text>
                {batches.map((b) => (
                  <BatchResultRow key={b.id} batch={b} onPress={() => handlePress(batchJumpTarget(b))} />
                ))}
              </View>
            )}
          </>
        )}
        <View style={{ height: Spacing.five }} />
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

function MotherResultRow({ animal, onPress }: { animal: AnimalRow; onPress: () => void }) {
  const jumpable = !!motherJumpTarget(animal);
  const styleKey = getMotherStyleKey(animal);
  const colors = StatusColors.light[styleKey];
  const cycleLabel = getMotherCycleLabel(animal);
  const envType = animal.pen?.barn?.environment?.type;

  return (
    <Pressable style={[s.row, !jumpable && s.rowDisabled]} onPress={onPress} disabled={!jumpable}>
      <View style={[s.dot, { backgroundColor: colors.accent }]} />
      <View style={s.rowBody}>
        <Text style={s.rowTitle}>Arete {animal.earTag}</Text>
        <Text style={s.rowSubtitle}>
          {jumpable ? `${envType ? ENV_TYPE_LABELS[envType] : ''} · Jaula ${animal.pen?.code}` : 'Sin jaula asignada'}
        </Text>
      </View>
      {cycleLabel && (
        <View style={[s.tag, { borderColor: colors.border, backgroundColor: colors.bg }]}>
          <Text style={[s.tagText, { color: colors.accent }]}>{cycleLabel}</Text>
        </View>
      )}
    </Pressable>
  );
}

function BatchResultRow({ batch, onPress }: { batch: BatchRow; onPress: () => void }) {
  const jumpable = !!batchJumpTarget(batch);
  const envType = batch.environment?.type;

  return (
    <Pressable style={[s.row, !jumpable && s.rowDisabled]} onPress={onPress} disabled={!jumpable}>
      <View style={[s.dot, { backgroundColor: '#2563eb' }]} />
      <View style={s.rowBody}>
        <Text style={s.rowTitle}>{batch.code}</Text>
        <Text style={s.rowSubtitle}>
          {jumpable ? `${envType ? ENV_TYPE_LABELS[envType] : ''} · Jaula ${batch.pen?.code}` : 'Sin jaula asignada'}
        </Text>
      </View>
      <Text style={s.rowQty}>{batch.currentQuantity}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  sheetBg: { borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#ffffff' },
  handle: { backgroundColor: '#cbd5e1', width: 36 },

  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
  },
  input: { flex: 1, borderWidth: 0, backgroundColor: 'transparent', paddingHorizontal: 0 },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  scroll: { paddingHorizontal: Spacing.four },

  emptyText: {
    fontSize: 13,
    fontFamily: 'GeistMono_400Regular',
    color: '#94a3b8',
    textAlign: 'center',
    marginVertical: Spacing.five,
  },

  group: { marginBottom: Spacing.three },
  groupLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#94a3b8',
    letterSpacing: 1.2,
    marginBottom: Spacing.two,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    backgroundColor: '#ffffff',
    marginBottom: Spacing.two,
  },
  rowDisabled: { opacity: 0.5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#0f172a' },
  rowSubtitle: { fontSize: 12, fontFamily: 'GeistMono_400Regular', color: '#64748b' },
  rowQty: { fontSize: 14, fontFamily: 'GeistMono_700Bold', color: '#0f172a' },
  tag: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontSize: 11, fontFamily: 'GeistMono_600SemiBold' },
});
