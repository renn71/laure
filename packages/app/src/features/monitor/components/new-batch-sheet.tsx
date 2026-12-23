import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ChipGroup, SegmentedControl } from '@/components/ui/chip';
import { Banner } from '@/components/ui/feedback';
import { FormField, NumberField, TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
import { QueuedOfflineError } from '@/features/offline/lib/outbox';
import { createExternalBatch, createWeaningBatch } from '../lib/api';
import {
  daysSince,
  fmtKg,
  lactationDays,
  pendingWeaningDefaults,
} from '../lib/pending-weaning';
import { InfoRow, s } from './detail-kit';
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

/** De qué camada salen los lechones, con lo que hace falta para clasificarlos. */
function WeaningPicker({ items, selected, onSelect }: { items: PendingWeaning[]; selected: PendingWeaning; onSelect: (id: string) => void }) {
  const days = selected.weaningDate ? daysSince(selected.weaningDate) : null;
  const lactation = lactationDays(selected.actualFarrowDate, selected.weaningDate);
  return (
    <FormField label="Madre" hint={selected.notes || null}>
      <ChipGroup
        value={selected.id}
        onChange={(v) => v && onSelect(v)}
        options={items.map((w) => ({ value: w.id, label: w.mother.earTag, count: w.remainingCount }))}
      />
      <View style={s.block}>
        <InfoRow label="Lechones sin lote" value={selected.weanedCount != null ? `${selected.remainingCount} de ${selected.weanedCount}` : String(selected.remainingCount)} />
        <InfoRow
          label="Destete"
          value={[days === null ? null : days === 0 ? 'hoy' : `hace ${days} ${days === 1 ? 'día' : 'días'}`, lactation != null ? `${lactation} días de lactancia` : null].filter(Boolean).join(' · ') || '—'}
        />
        <InfoRow label="Peso al nacer y al destete" value={`${fmtKg(selected.avgBirthWeightKg)} · ${fmtKg(selected.avgWeaningWeightKg)}`} />
      </View>
    </FormField>
  );
}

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

  async function handleSave() {
    if (!canSave || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const parsedAvg = avgKg.trim() ? parseFloat(avgKg.replace(',', '.')) : undefined;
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
    <Sheet
      open
      onClose={onClose}
      title="Nuevo lote"
      subtitle={`Jaula ${pen.code} · fila ${pen.row}, columna ${pen.col}`}
      footer={<Button size="lg" block haptic label="Crear lote" loading={submitting} disabled={!canSave} onPress={() => void handleSave()} />}>
      <SegmentedControl
        value={external ? 'external' : 'weaning'}
        onChange={(v) => setExternal(v === 'external')}
        options={[
          { value: 'weaning', label: 'Destete' },
          { value: 'external', label: 'Compra externa' },
        ]}
      />
      {error ? <Banner tone="danger" message={error} /> : null}
      {!external && selected ? <WeaningPicker items={pendingWeanings} selected={selected} onSelect={setSelectedId} /> : null}
      {!external ? (
        <FormField label="Clasificación">
          <ChipGroup<BatchWeightTier>
            value={weightTier}
            onChange={setWeightTier}
            options={BATCH_WEIGHT_TIERS.map((tier) => ({ value: tier, label: BATCH_WEIGHT_TIER_LABELS[tier] }))}
          />
        </FormField>
      ) : null}
      <NumberField label="Cantidad" value={qty} onChangeText={setQty} integer />
      <NumberField label="Peso promedio" optional unit="kg" value={avgKg} onChangeText={setAvgKg} />
      <TextField label="Código" value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
      <TextField label="Notas" optional value={notes} onChangeText={setNotes} />
    </Sheet>
  );
}
