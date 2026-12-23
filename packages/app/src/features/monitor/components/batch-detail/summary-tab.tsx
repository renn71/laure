import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { BatchRow, FoodConsumptionRecord, FullBatchRow } from '../../types';
import { BATCH_ORIGIN_LABELS, BATCH_WEIGHT_TIER_LABELS } from '../../types';
import type { ActiveAction } from './use-batch-detail';
import { ActionButton, SectionTitle, fmt, formatDate, InfoRow, s } from './shared';
import { C } from '@/common/constants/theme';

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
          <View style={[s.statCard, { borderColor: '#F9B4BB' }]}>
            <Text style={s.statCardLabel}>Bajas</Text>
            <Text style={[s.statCardValue, { color: C.danger }]}>{mortality}</Text>
            <Text style={s.statCardSub}>{mortalityPct?.toFixed(1)}%</Text>
          </View>
        )}
      </View>

      <SectionTitle title="Datos" />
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
            <SectionTitle title="Alimento de hoy" />
            <View style={s.block}>
              <InfoRow label="Total" value={`${totalKg.toFixed(1)} kg`} />
              <InfoRow label="Veces" value={String(todayFood.length)} />
              <InfoRow label="Última vez" value={lastTime} />
            </View>
          </>
        );
      })()}

      <SectionTitle title="Registrar" />
      <View style={s.actionGrid}>
        <ActionButton
          icon="scale" label="Peso"
          onPress={() => onAction('weight')}
          disabled={!permissions.weight}
        />
        <ActionButton
          icon="utensils" label="Alimento"
          onPress={() => onAction('food')}
          disabled={!permissions.food}
        />
        <ActionButton
          icon="syringe" label="Tratamiento"
          onPress={() => onAction('treatment')}
          disabled={!permissions.treatment}
        />
        <ActionButton
          icon="eye" label="Observación"
          onPress={() => onAction('observation')}
          disabled={!permissions.observation}
        />
        <ActionButton
          icon="arrow-right-left" label="Mover lote"
          onPress={() => onAction('move')}
          disabled={!permissions.move}
        />
        <ActionButton
          icon="split" label="Dividir lote"
          onPress={() => onAction('split')}
          disabled={!permissions.move}
        />
        <ActionButton
          icon="trending-down" label="Bajas" danger
          onPress={() => onAction('baja')}
          disabled={!permissions.baja}
        />
        <ActionButton
          icon="package-check" label="Cerrar lote" danger
          onPress={() => onAction('close')}
          disabled={!permissions.close}
        />
      </View>
    </>
  );
}
