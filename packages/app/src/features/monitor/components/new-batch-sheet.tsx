import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { Spacing } from '@/common/constants/theme';
import { QueuedOfflineError } from '@/features/offline/lib/outbox';
import { createExternalBatch, createWeaningBatch } from '../lib/api';
import {
  daysSince,
  fmtKg,
  lactationDays,
  pendingWeaningDefaults,
  pendingWeaningQtyLabel,
} from '../lib/pending-weaning';
import type { PendingWeaning, PenRow, BatchWeightTier } from '../types';
import { BATCH_WEIGHT_TIER_LABELS, BATCH_WEIGHT_TIERS } from '../types';

function todayISO() {
  return new Date().toISOString();
}

function defaultCode() {
  const d = new Date();
  const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const suffix = String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
  return `LOTE-${date}-${suffix}`;
}

function DetailRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={refStyles.detailRow}>
      <Text style={refStyles.detailLabel}>{label}</Text>
      <Text style={[refStyles.detailValue, highlight && refStyles.detailValueHighlight]}>{value}</Text>
    </View>
  );
}

function WeaningReferencePanel({
  items,
  selectedId,
  onSelect,
  disabled,
}: {
  items: PendingWeaning[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  disabled: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const selected = items.find((w) => w.id === selectedId) ?? items[0] ?? null;
  if (!selected) return null;

  const weaningDays = selected.weaningDate ? daysSince(selected.weaningDate) : null;
  const weaningWhen =
    weaningDays === null ? '—' : weaningDays === 0 ? 'hoy' : `hace ${weaningDays}d`;
  const lactDays = lactationDays(selected.actualFarrowDate, selected.weaningDate);

  return (
    <View style={refStyles.wrap}>
      <Text style={refStyles.sectionTitle}>Destete pendiente</Text>

      {items.length > 1 ? (
        <View style={refStyles.selector}>
          {items.map((w) => {
            const active = w.id === selected.id;
            return (
              <Pressable
                key={w.id}
                style={[refStyles.option, active && refStyles.optionSelected]}
                onPress={() => onSelect(w.id)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}>
                <View style={refStyles.optionText}>
                  <Text style={[refStyles.earTag, active && refStyles.earTagSelected]}>
                    {w.mother.earTag}
                  </Text>
                  <Text style={[refStyles.optionMeta, active && refStyles.optionMetaSelected]}>
                    Ciclo #{w.cycleNumber} · {w.remainingCount} sin lote
                  </Text>
                </View>
                <View style={[refStyles.countBadge, active && refStyles.countBadgeSelected]}>
                  <Text style={[refStyles.countBadgeNum, active && refStyles.countBadgeNumSelected]}>
                    {w.remainingCount}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={refStyles.singleHeader}>
          <View style={refStyles.optionText}>
            <Text style={refStyles.earTag}>{selected.mother.earTag}</Text>
            <Text style={refStyles.optionMeta}>Ciclo #{selected.cycleNumber}</Text>
          </View>
          <View style={refStyles.countBadge}>
            <Text style={refStyles.countBadgeNum}>{selected.remainingCount}</Text>
            <Text style={refStyles.countBadgeLabel}>sin lote</Text>
          </View>
        </View>
      )}

      <Pressable
        style={refStyles.toggle}
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}>
        <Text style={refStyles.toggleText}>
          {expanded ? 'Ocultar referencia' : 'Ver referencia del destete'}
        </Text>
        <Text style={refStyles.toggleChevron}>{expanded ? '−' : '+'}</Text>
      </Pressable>

      {expanded && (
        <View style={refStyles.detail}>
          <Text style={refStyles.detailSummary}>{pendingWeaningQtyLabel(selected)}</Text>
          <View style={refStyles.detailGrid}>
            <DetailRow label="Sin lote" value={String(selected.remainingCount)} highlight />
            <DetailRow label="Destetados" value={selected.weanedCount != null ? String(selected.weanedCount) : '—'} />
            {selected.assignedCount > 0 ? (
              <DetailRow label="En otros lotes" value={String(selected.assignedCount)} />
            ) : null}
            <DetailRow label="Destete" value={weaningWhen} />
            {lactDays != null ? <DetailRow label="Lactancia" value={`${lactDays}d`} /> : null}
          </View>
          <View style={refStyles.weightsRow}>
            <Text style={refStyles.weightRef}>Nacimiento: {fmtKg(selected.avgBirthWeightKg)}</Text>
            <Text style={refStyles.weightKey}>Destete: {fmtKg(selected.avgWeaningWeightKg)}</Text>
          </View>
          {selected.notes ? (
            <Text style={refStyles.notes} numberOfLines={4}>{selected.notes}</Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const refStyles = StyleSheet.create({
  wrap: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    backgroundColor: '#f0fdf4',
    marginBottom: Spacing.two,
    overflow: 'hidden',
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#15803d',
    letterSpacing: 0.4,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.one,
  },
  selector: { gap: Spacing.one, paddingHorizontal: Spacing.two, paddingBottom: Spacing.one },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dcfce7',
    backgroundColor: '#ffffff',
  },
  optionSelected: {
    borderColor: '#16a34a',
    backgroundColor: '#ecfdf5',
  },
  singleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  optionText: { flex: 1, gap: 2 },
  earTag: {
    fontSize: 14,
    fontFamily: 'GeistMono_700Bold',
    color: '#166534',
  },
  earTagSelected: { color: '#14532d' },
  optionMeta: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  optionMetaSelected: { color: '#15803d' },
  countBadge: {
    minWidth: 44,
    alignItems: 'center',
    paddingHorizontal: Spacing.two,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#dcfce7',
  },
  countBadgeSelected: { backgroundColor: '#16a34a' },
  countBadgeNum: {
    fontSize: 16,
    fontFamily: 'GeistMono_700Bold',
    color: '#15803d',
  },
  countBadgeNumSelected: { color: '#ffffff' },
  countBadgeLabel: {
    fontSize: 9,
    fontFamily: 'GeistMono_500Medium',
    color: '#15803d',
    marginTop: 1,
  },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#bbf7d0',
    backgroundColor: '#ecfdf5',
  },
  toggleText: {
    fontSize: 12,
    fontFamily: 'GeistMono_500Medium',
    color: '#166534',
  },
  toggleChevron: {
    fontSize: 18,
    fontFamily: 'GeistMono_400Regular',
    color: '#16a34a',
    lineHeight: 20,
  },
  detail: {
    borderTopWidth: 1,
    borderTopColor: '#bbf7d0',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
    backgroundColor: '#ffffff',
  },
  detailSummary: {
    fontSize: 12,
    fontFamily: 'GeistMono_500Medium',
    color: '#15803d',
  },
  detailGrid: { gap: 6 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  detailLabel: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  detailValue: {
    fontSize: 13,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0f172a',
  },
  detailValueHighlight: { color: '#15803d' },
  weightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingTop: 2,
  },
  weightRef: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
  },
  weightKey: {
    fontSize: 12,
    fontFamily: 'GeistMono_700Bold',
    color: '#15803d',
  },
  notes: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
    fontStyle: 'italic',
  },
});

export function NewBatchSheet({
  pen,
  environmentId,
  farmId,
  token,
  pendingWeanings,
  onClose,
  onCreated,
}: {
  pen: PenRow;
  environmentId: string;
  farmId: string;
  token: string;
  pendingWeanings: PendingWeaning[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const ref = useRef<BottomSheet>(null);
  useBackToClose(onClose);
  const snapPoints = useMemo(() => ['82%'], []);
  const defaults = useMemo(() => pendingWeaningDefaults(pendingWeanings), [pendingWeanings]);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => pendingWeanings[0]?.id ?? null,
  );
  const selected = useMemo(
    () => pendingWeanings.find((w) => w.id === selectedId) ?? pendingWeanings[0] ?? null,
    [pendingWeanings, selectedId],
  );

  const [code, setCode] = useState(defaultCode);
  const [qty, setQty] = useState(defaults.qty);
  const [weightTier, setWeightTier] = useState<BatchWeightTier | null>(null);
  const [external, setExternal] = useState(false);
  const [avgKg, setAvgKg] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pendingWeanings.length === 0) return;
    setSelectedId((prev) =>
      prev && pendingWeanings.some((w) => w.id === prev) ? prev : pendingWeanings[0]!.id,
    );
  }, [pendingWeanings]);

  useEffect(() => {
    if (selected && selected.remainingCount > 0) {
      setQty(String(selected.remainingCount));
    }
  }, [selected?.id, selected?.remainingCount]);

  const canSave =
    code.trim().length > 0 &&
    qty.trim().length > 0 &&
    !isNaN(parseInt(qty)) &&
    parseInt(qty) > 0 &&
    (external || weightTier != null) &&
    (external || pendingWeanings.length === 0 || selected != null);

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

  async function handleSave() {
    if (!canSave || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const parsedAvg = avgKg.trim() ? parseFloat(avgKg) : undefined;
      if (external) {
        await createExternalBatch(token, farmId, {
          code: code.trim(),
          environmentId,
          penId: pen.id,
          initialQuantity: parseInt(qty),
          avgEntryWeightKg: parsedAvg,
          notes: notes.trim() || undefined,
        });
        onCreated();
        return;
      }
      await createWeaningBatch(token, farmId, {
        code: code.trim(),
        environmentId,
        penId: pen.id,
        quantity: parseInt(qty),
        avgWeightKg: parsedAvg,
        weightTier: weightTier!,
        weaningDate: todayISO(),
        cycleId: selected?.id,
        motherAnimalId: selected?.mother.id,
        notes: notes.trim() || undefined,
      });
      onCreated();
    } catch (e) {
      if (e instanceof QueuedOfflineError) {
        onCreated();
        return;
      }
      setError(e instanceof Error ? e.message : 'Error al crear lote');
      setSubmitting(false);
    }
  }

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
      <BottomSheetScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled">

        <View style={s.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.title}>Nuevo lote</Text>
            <Text style={s.penMeta}>Jaula {pen.code} · F{pen.row} C{pen.col}</Text>
          </View>
        </View>

        <Text style={s.fieldLabel}>Origen</Text>
        <View style={s.chipRow}>
          {([['Destete', false], ['Compra externa', true]] as const).map(([label, value]) => (
            <Pressable
              key={label}
              style={[s.chip, external === value && s.chipSelected]}
              onPress={() => setExternal(value)}
              disabled={submitting}>
              <Text style={[s.chipText, external === value && s.chipTextSelected]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {!external && pendingWeanings.length > 0 && (
          <WeaningReferencePanel
            items={pendingWeanings}
            selectedId={selectedId}
            onSelect={setSelectedId}
            disabled={submitting}
          />
        )}

        {error && (
          <View style={s.errorBanner}>
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}

        {!external && (
          <>
            <Text style={s.fieldLabel}>Clasificación *</Text>
            <View style={s.chipRow}>
              {BATCH_WEIGHT_TIERS.map((tier) => (
                <Pressable
                  key={tier}
                  style={[s.chip, weightTier === tier && s.chipSelected]}
                  onPress={() => setWeightTier(tier)}
                  disabled={submitting}>
                  <Text style={[s.chipText, weightTier === tier && s.chipTextSelected]}>
                    {BATCH_WEIGHT_TIER_LABELS[tier]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <View style={s.row2}>
          <View style={s.col}>
            <Text style={s.fieldLabel}>Cantidad *</Text>
            <Input
              keyboardType="number-pad"
              value={qty}
              onChangeText={setQty}
              placeholder={selected ? String(selected.remainingCount) : '4'}
              editable={!submitting}
              className="font-mono"
            />
          </View>
          <View style={s.col}>
            <Text style={s.fieldLabel}>Peso prom. (kg)</Text>
            <Input
              keyboardType="decimal-pad"
              value={avgKg}
              onChangeText={setAvgKg}
              placeholder="7.2"
              editable={!submitting}
              className="font-mono"
            />
          </View>
        </View>

        <Text style={s.fieldLabel}>Código</Text>
        <Input
          value={code}
          onChangeText={setCode}
          placeholder="LOTE-…"
          editable={!submitting}
          className="font-mono"
          autoCapitalize="characters"
        />

        <Text style={s.fieldLabel}>Notas</Text>
        <Input
          value={notes}
          onChangeText={setNotes}
          placeholder="Opcional"
          editable={!submitting}
          className="font-mono"
        />

        <View style={s.actions}>
          <Pressable style={s.cancelBtn} onPress={onClose} disabled={submitting}>
            <Text style={s.cancelBtnText}>Cancelar</Text>
          </Pressable>
          <Pressable
            style={[s.saveBtn, (!canSave || submitting) && s.saveBtnDisabled]}
            onPress={() => void handleSave()}
            disabled={!canSave || submitting}>
            {submitting
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={s.saveBtnText}>Crear lote</Text>}
          </Pressable>
        </View>

        <View style={{ height: Spacing.four }} />
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  sheetBg: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: '#ffffff',
  },
  handle: { backgroundColor: '#cbd5e1', width: 36 },
  scroll: { paddingHorizontal: Spacing.four, paddingTop: Spacing.one },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: Spacing.two,
  },
  title: { fontSize: 22, fontFamily: 'GeistMono_700Bold', color: '#0f172a', letterSpacing: 0.5 },
  penMeta: { fontSize: 12, fontFamily: 'GeistMono_500Medium', color: '#64748b', marginTop: 2 },

  errorBanner: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fda4af',
    borderRadius: 8,
    padding: Spacing.two,
    marginBottom: Spacing.two,
  },
  errorText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#e11d48' },

  fieldLabel: {
    fontSize: 11,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#64748b',
    letterSpacing: 0.4,
    marginTop: Spacing.two,
    marginBottom: 4,
  },

  row2: { flexDirection: 'row', gap: Spacing.two },
  col: { flex: 1 },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  chipSelected: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#475569' },
  chipTextSelected: { color: '#ffffff' },

  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#475569' },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    alignItems: 'center',
  },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { fontSize: 14, fontFamily: 'GeistMono_600SemiBold', color: '#ffffff' },
});
