import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { BatchRow, FoodConsumptionRecord, FullBatchRow } from '../../types';
import { BATCH_ORIGIN_LABELS, BATCH_WEIGHT_TIER_LABELS } from '../../types';
import type { ActiveAction } from './use-batch-detail';
import { ActionButton, Divider, fmt, formatDate, InfoRow, s } from './shared';

export type SummaryTabPermissions = {
  weight: boolean;
  food: boolean;
  treatment: boolean;
  observation: boolean;
  move: boolean;
  baja: boolean;
  close: boolean;
};

export function SummaryTab({
  batch, basic, todayFood, onAction, permissions,
}: {
  batch: FullBatchRow | null;
  basic: BatchRow;
  todayFood: FoodConsumptionRecord[];
  onAction: (kind: ActiveAction['kind']) => void;
  permissions: SummaryTabPermissions;
}) {
  const currentQty = batch?.currentQuantity ?? basic.currentQuantity;
  const mortality = batch ? batch.initialQuantity - batch.currentQuantity : null;
  const mortalityPct = batch && batch.initialQuantity > 0 && mortality != null
    ? (mortality / batch.initialQuantity) * 100
    : null;

  return (
    <>
      <View style={s.statsCards}>
        <View style={s.statCard}>
          <Text style={s.statCardLabel}>Actuales</Text>
          <Text style={s.statCardValue}>{currentQty}</Text>
          <Text style={s.statCardSub}>animales</Text>
        </View>
        <View style={s.statCard}>
          <Text style={s.statCardLabel}>Peso prom.</Text>
          <Text style={s.statCardValue}>
            {batch?.avgCurrentWeightKg != null ? batch.avgCurrentWeightKg.toFixed(1) : (basic.avgCurrentWeightKg?.toFixed(1) ?? '—')}
          </Text>
          <Text style={s.statCardSub}>kg</Text>
        </View>
        {mortality != null && mortality > 0 && (
          <View style={[s.statCard, { borderColor: '#fda4af' }]}>
            <Text style={s.statCardLabel}>Bajas</Text>
            <Text style={[s.statCardValue, { color: '#dc2626' }]}>{mortality}</Text>
            <Text style={s.statCardSub}>{mortalityPct?.toFixed(1)}%</Text>
          </View>
        )}
      </View>

      <Divider title="INFORMACIÓN" />
      <View style={s.block}>
        {batch?.origin && <InfoRow label="Origen" value={BATCH_ORIGIN_LABELS[batch.origin] ?? batch.origin} />}
        {batch?.weightTier && (
          <InfoRow label="Clasificación" value={BATCH_WEIGHT_TIER_LABELS[batch.weightTier]} />
        )}
        {batch?.entryDate && <InfoRow label="Ingreso" value={formatDate(batch.entryDate)} />}
        <InfoRow
          label="Inicial → Actual"
          value={batch ? `${batch.initialQuantity} → ${batch.currentQuantity}` : String(currentQty)}
        />
        <InfoRow label="Peso entrada" value={fmt(batch?.avgEntryWeightKg)} />
        <InfoRow label="Peso actual" value={fmt(batch?.avgCurrentWeightKg ?? basic.avgCurrentWeightKg)} />
        {batch?.motherAnimal && (
          <InfoRow label="Madre" value={`Arete ${batch.motherAnimal.earTag}`} />
        )}
        {batch?.sourceBatch && (
          <InfoRow label="Lote origen" value={batch.sourceBatch.code} />
        )}
        {batch?.notes && <InfoRow label="Notas" value={batch.notes} />}
      </View>

      {todayFood.length > 0 && (() => {
        const totalKg = todayFood.reduce((sum, c) => sum + c.quantityKg, 0);
        const lastTime = new Date(todayFood[0].recordedAt).toLocaleTimeString('es-BO', {
          hour: '2-digit', minute: '2-digit',
        });
        return (
          <>
            <Divider title="ALIMENTO HOY" />
            <View style={s.block}>
              <InfoRow label="Total" value={`${totalKg.toFixed(1)} kg`} />
              <InfoRow label="Veces" value={String(todayFood.length)} />
              <InfoRow label="Última vez" value={lastTime} />
            </View>
          </>
        );
      })()}

      <Divider title="ACCIONES" />
      <View style={s.actionGrid}>
        <ActionButton
          symbol={{ ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' }}
          accent="#dbeafe" tint="#2563eb" label="Peso"
          onPress={() => onAction('weight')}
          disabled={!permissions.weight}
        />
        <ActionButton
          symbol={{ ios: 'leaf.fill', android: 'grass', web: 'grass' }}
          accent="#dcfce7" tint="#16a34a" label="Alimento"
          onPress={() => onAction('food')}
          disabled={!permissions.food}
        />
        <ActionButton
          symbol={{ ios: 'syringe.fill', android: 'vaccines', web: 'vaccines' }}
          accent="#f3e8ff" tint="#9333ea" label="Tratamiento"
          onPress={() => onAction('treatment')}
          disabled={!permissions.treatment}
        />
        <ActionButton
          symbol={{ ios: 'note.text', android: 'description', web: 'description' }}
          accent="#fef9c3" tint="#b45309" label="Observación"
          onPress={() => onAction('observation')}
          disabled={!permissions.observation}
        />
        <ActionButton
          symbol={{ ios: 'arrow.right.square.fill', android: 'swap_horiz', web: 'swap_horiz' }}
          accent="#e0f2fe" tint="#0284c7" label="Mover lote"
          onPress={() => onAction('move')}
          disabled={!permissions.move}
        />
        <ActionButton
          symbol={{ ios: 'square.split.2x1.fill', android: 'call_split', web: 'call_split' }}
          accent="#ecfccb" tint="#4d7c0f" label="Dividir lote"
          onPress={() => onAction('split')}
          disabled={!permissions.move}
        />
        <ActionButton
          symbol={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
          accent="#fee2e2" tint="#dc2626" label="Bajas" danger
          onPress={() => onAction('baja')}
          disabled={!permissions.baja}
        />
        <ActionButton
          symbol={{ ios: 'xmark.bin.fill', android: 'inventory_2', web: 'inventory_2' }}
          accent="#f1f5f9" tint="#475569" label="Cerrar lote" danger
          onPress={() => onAction('close')}
          disabled={!permissions.close}
        />
      </View>
    </>
  );
}
