import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { C, Spacing } from '@/common/constants/theme';
import type { BatchWeightRecord } from '../../types';
import { formatDate, s } from './shared';

export function WeightsTab({ weights }: { weights: BatchWeightRecord[] }) {
  if (weights.length === 0) {
    return (
      <View style={[s.block, { padding: Spacing.three }]}>
        <Text style={s.emptyText}>Sin registros de peso.</Text>
      </View>
    );
  }

  const sorted = [...weights].sort(
    (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
  );
  const last = sorted[0];
  const totalGain = sorted.length > 1
    ? last.avgWeightKg - sorted[sorted.length - 1].avgWeightKg
    : null;

  return (
    <>
      <View style={s.weightStatRow}>
        <View style={[s.weightStatCard, { flex: 1 }]}>
          <Text style={s.weightStatLabel}>Último peso</Text>
          <Text style={s.weightStatValue}>{last.avgWeightKg.toFixed(1)} kg</Text>
          <Text style={s.weightStatDate}>{formatDate(last.recordedAt)}</Text>
        </View>
        <View style={[s.weightStatCard, { flex: 1 }]}>
          <Text style={s.weightStatLabel}>Registros</Text>
          <Text style={s.weightStatValue}>{sorted.length}</Text>
        </View>
        {totalGain != null && (
          <View style={[s.weightStatCard, { flex: 1 }]}>
            <Text style={s.weightStatLabel}>Variación</Text>
            <Text style={[s.weightStatValue, { color: totalGain >= 0 ? C.success : C.danger }]}>
              {totalGain >= 0 ? '+' : ''}{totalGain.toFixed(1)} kg
            </Text>
          </View>
        )}
      </View>

      <View style={s.block}>
        {sorted.map((w, i) => {
          const prev = sorted[i + 1];
          const delta = prev != null ? w.avgWeightKg - prev.avgWeightKg : null;
          return (
            <View
              key={w.id}
              style={[s.weightDetailRow, i === sorted.length - 1 && { borderBottomWidth: 0 }]}>
              <View>
                <Text style={s.weightDate}>{formatDate(w.recordedAt)}</Text>
                {w.quantity > 0 && <Text style={s.weightNotes}>{w.quantity} pesados</Text>}
                {w.notes ? <Text style={s.weightNotes}>{w.notes}</Text> : null}
              </View>
              <View style={s.weightDetailRight}>
                <Text style={s.weightVal}>{w.avgWeightKg.toFixed(1)} kg prom.</Text>
                {delta != null && (
                  <Text style={[s.weightDelta, delta >= 0 ? s.weightDeltaPos : s.weightDeltaNeg]}>
                    {delta >= 0 ? '+' : ''}{delta.toFixed(1)} kg
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </>
  );
}
