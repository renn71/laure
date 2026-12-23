import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Fonts, C, Spacing } from '@/common/constants/theme';
import { listPenFoodToday } from '../../lib/api';
import type { FoodConsumptionRecord } from '../../types';
import { SectionTitle, InfoRow, s } from './shared';

export function FoodTab({
  todayFood, token, farmId, penId, todayDateISO,
}: {
  todayFood: FoodConsumptionRecord[];
  token: string;
  farmId: string;
  penId: string;
  todayDateISO: string;
}) {
  const [history, setHistory] = useState<{ date: string; total: number; count: number }[]>([]);
  const [histLoading, setHistLoading] = useState(true);

  useEffect(() => {
    const dates = Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (i + 1));
      return d.toISOString().slice(0, 10);
    });
    void Promise.all(
      dates.map(async (date) => {
        const records = await listPenFoodToday(token, farmId, penId, date).catch(
          () => [] as FoodConsumptionRecord[]
        );
        return { date, total: records.reduce((sum, r) => sum + r.quantityKg, 0), count: records.length };
      })
    )
      .then(setHistory)
      .finally(() => setHistLoading(false));
  }, [token, farmId, penId]);

  const todayTotal = todayFood.reduce((sum, r) => sum + r.quantityKg, 0);
  const byType = todayFood.reduce<Record<string, { name: string; total: number; count: number }>>(
    (acc, r) => {
      const key = r.bag.item.id;
      if (!acc[key]) acc[key] = { name: r.bag.item.name, total: 0, count: 0 };
      acc[key].total += r.quantityKg;
      acc[key].count += 1;
      return acc;
    },
    {}
  );
  const weekExtra = history.reduce((sum, d) => sum + d.total, 0);

  return (
    <>
      <SectionTitle title="Hoy" />
      {todayFood.length === 0 ? (
        <Text style={[s.emptyText, { marginBottom: Spacing.two }]}>Sin alimento registrado hoy.</Text>
      ) : (
        <View style={s.block}>
          <InfoRow label="Total hoy" value={`${todayTotal.toFixed(1)} kg`} />
          <InfoRow label="Veces" value={String(todayFood.length)} />
          {Object.values(byType).map((t) => (
            <InfoRow key={t.name} label={`  ${t.name}`} value={`${t.total.toFixed(1)} kg · ${t.count}×`} />
          ))}
        </View>
      )}

      <SectionTitle title="Últimos 7 días" />
      {histLoading ? (
        <ActivityIndicator size="small" color={C.textSubtle} style={{ alignSelf: 'flex-start', marginBottom: Spacing.two }} />
      ) : (
        <>
          <View style={s.block}>
            <View style={s.infoRow}>
              <Text style={[s.infoLabel, { color: C.text, fontFamily: Fonts.semibold }]}>Hoy</Text>
              <Text style={[s.infoValue, todayTotal === 0 && { color: C.borderStrong }]}>
                {todayTotal > 0 ? `${todayTotal.toFixed(1)} kg` : '—'}
              </Text>
            </View>
            {history.map((d, i) => {
              const displayDate = new Date(`${d.date}T12:00:00`).toLocaleDateString('es-BO', {
                weekday: 'short', day: '2-digit', month: '2-digit',
              });
              return (
                <View
                  key={d.date}
                  style={[s.infoRow, i === history.length - 1 && { borderBottomWidth: 0 }]}>
                  <Text style={s.infoLabel}>{displayDate}</Text>
                  <Text style={[s.infoValue, d.total === 0 && { color: C.borderStrong }]}>
                    {d.total > 0 ? `${d.total.toFixed(1)} kg` : '—'}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={s.foodWeekTotal}>
            <Text style={s.foodWeekLabel}>Total 7 días</Text>
            <Text style={s.foodWeekValue}>{(todayTotal + weekExtra).toFixed(1)} kg</Text>
          </View>
        </>
      )}
    </>
  );
}
