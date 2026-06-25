import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import { listCycles } from '../../lib/api';
import type { ReproductiveCycle } from '../../types';
import { CYCLE_STATUS_LABELS, SERVICE_TYPE_LABELS } from '../../types';
import { CYCLE_COLORS, formatDate, s } from './shared';

export function CyclesTab({
  token, farmId, animalId,
}: { token: string; farmId: string; animalId: string }) {
  const [cycles, setCycles] = useState<ReproductiveCycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    void listCycles(token, farmId, animalId)
      .then(setCycles)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token, farmId, animalId]);

  if (loading) {
    return <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start', marginTop: Spacing.two }} />;
  }

  if (cycles.length === 0) {
    return <Text style={s.emptyText}>Sin ciclos registrados.</Text>;
  }

  const totalNacidos = cycles.reduce((sum, c) => sum + (c.bornAlive ?? 0), 0);
  const totalDestetados = cycles.reduce((sum, c) => sum + (c.weanedCount ?? 0), 0);

  return (
    <>
      <View style={s.weightStatRow}>
        <View style={[s.weightStatCard, { flex: 1 }]}>
          <Text style={s.weightStatLabel}>Ciclos</Text>
          <Text style={s.weightStatValue}>{cycles.length}</Text>
        </View>
        <View style={[s.weightStatCard, { flex: 1 }]}>
          <Text style={s.weightStatLabel}>Nacidos</Text>
          <Text style={s.weightStatValue}>{totalNacidos}</Text>
        </View>
        <View style={[s.weightStatCard, { flex: 1 }]}>
          <Text style={s.weightStatLabel}>Destetados</Text>
          <Text style={s.weightStatValue}>{totalDestetados}</Text>
        </View>
      </View>
      {cycles.map((c) => {
        const isOpen = expanded === c.id;
        const cc = CYCLE_COLORS[c.status];
        return (
          <Pressable
            key={c.id}
            style={[s.block, { marginBottom: Spacing.one + 2 }]}
            onPress={() => setExpanded(isOpen ? null : c.id)}>
            <View style={[s.infoRow, { borderBottomWidth: isOpen ? 1 : 0 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flex: 1 }}>
                <View style={[s.badge, { backgroundColor: cc.bg, borderColor: cc.border }]}>
                  <Text style={[s.badgeText, { color: cc.text }]}>{CYCLE_STATUS_LABELS[c.status]}</Text>
                </View>
                <Text style={[s.infoLabel, { color: '#0f172a' }]}>Ciclo #{c.cycleNumber}</Text>
              </View>
              <Text style={[s.infoValue, { flex: 0, fontSize: 10, color: '#94a3b8' }]}>
                {isOpen ? '▲' : '▼'}
              </Text>
            </View>
            {isOpen && (
              <View>
                {c.serviceDate && (
                  <View style={[s.infoRow]}>
                    <Text style={s.infoLabel}>Servicio</Text>
                    <Text style={s.infoValue}>
                      {formatDate(c.serviceDate)}{c.serviceType ? ` · ${SERVICE_TYPE_LABELS[c.serviceType]}` : ''}
                    </Text>
                  </View>
                )}
                {c.boar && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Verraco</Text>
                    <Text style={s.infoValue}>{c.boar.earTag}</Text>
                  </View>
                )}
                {c.expectedFarrowDate && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Parto esperado</Text>
                    <Text style={s.infoValue}>{formatDate(c.expectedFarrowDate)}</Text>
                  </View>
                )}
                {c.actualFarrowDate && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Fecha parto</Text>
                    <Text style={s.infoValue}>{formatDate(c.actualFarrowDate)}</Text>
                  </View>
                )}
                {c.bornAlive != null && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Nacidos vivos</Text>
                    <Text style={s.infoValue}>{c.bornAlive}</Text>
                  </View>
                )}
                {c.bornDead != null && c.bornDead > 0 && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Nacidos muertos</Text>
                    <Text style={[s.infoValue, { color: '#dc2626' }]}>{c.bornDead}</Text>
                  </View>
                )}
                {c.weaningDate && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Destete</Text>
                    <Text style={s.infoValue}>{formatDate(c.weaningDate)}</Text>
                  </View>
                )}
                {c.weanedCount != null && (
                  <View style={s.infoRow}>
                    <Text style={s.infoLabel}>Destetados</Text>
                    <Text style={s.infoValue}>{c.weanedCount}</Text>
                  </View>
                )}
                {c.avgWeaningWeightKg != null && (
                  <View style={[s.infoRow, { borderBottomWidth: 0 }]}>
                    <Text style={s.infoLabel}>Peso prom. destete</Text>
                    <Text style={s.infoValue}>{c.avgWeaningWeightKg.toFixed(1)} kg</Text>
                  </View>
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </>
  );
}
