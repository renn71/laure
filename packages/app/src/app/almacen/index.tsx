import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { apiGet } from '@/common/lib/api-client';
import { useFarm } from '@/common/hooks/use-farm';
import { ListItem, Section } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/chip';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';

type Item = {
  id: string;
  name: string;
  category: 'MEDICINE' | 'TOOL' | 'FOOD' | 'OTHER';
  unit: string;
  stock: number;
  minStock: number | null;
  stocks: { warehouseId: string; quantity: number; warehouse: { name: string } }[];
};

type BagProjection = {
  bagId: string;
  bagNumber: number;
  item: { name: string; unit: string };
  warehouse: { name: string } | null;
  status: 'SEALED' | 'OPEN' | 'EMPTY';
  weightKg: number;
  remainingKg?: number;
  dailyConsumptionKg: number;
  estimatedDaysRemaining: number | null;
};

type Tab = 'stock' | 'food';
const CATEGORY_LABELS: Record<Item['category'], string> = { MEDICINE: 'Medicamento', TOOL: 'Herramienta', FOOD: 'Alimento', OTHER: 'Otro' };
const fmt = (n: number) => n.toLocaleString('es-BO', { maximumFractionDigits: 2 });

/** Almacén en el celular: existencias por almacén y bolsas de alimento con lo que les queda (solo lectura; funciona sin señal con la última copia). */
export default function WarehouseScreen() {
  const { token, farmId } = useFarm();
  const [tab, setTab] = useState<Tab>('stock');
  const [items, setItems] = useState<Item[] | null>(null);
  const [bags, setBags] = useState<BagProjection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const [i, b] = await Promise.all([
        apiGet<Item[]>(token, `/farms/${farmId}/inventory`),
        apiGet<BagProjection[]>(token, `/farms/${farmId}/food/projection`),
      ]);
      setItems(i);
      setBags(b);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el almacén');
    } finally {
      setRefreshing(false);
    }
  }, [token, farmId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (items ?? []).filter((i) => !term || i.name.toLowerCase().includes(term));
  }, [items, q]);

  const loading = items === null && !error;

  return (
    <Screen
      tabs={false}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void load();
      }}
      header={<ScreenHeader title="Almacén" back right={<SyncIndicator compact />} />}>
      <View style={{ gap: Spacing.four }}>
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: 'stock', label: 'Existencias', icon: 'package' },
            { value: 'food', label: 'Alimento', icon: 'utensils' },
          ]}
        />
        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState />
        ) : tab === 'stock' ? (
          <>
            <TextField placeholder="Buscar insumo…" value={q} onChangeText={setQ} />
            {filtered.length === 0 ? (
              <EmptyState icon="package" title="Sin insumos" message={q ? 'No hay coincidencias.' : 'Aún no hay insumos registrados.'} />
            ) : (
              <Section title={`${filtered.length} insumos`}>
                {filtered.map((i, idx) => {
                  const low = i.minStock != null && i.stock <= i.minStock;
                  const where = i.stocks.filter((s) => s.quantity !== 0).map((s) => `${s.warehouse.name}: ${fmt(s.quantity)}`).join(' · ');
                  return (
                    <ListItem
                      key={i.id}
                      first={idx === 0}
                      icon={i.category === 'MEDICINE' ? 'syringe' : i.category === 'FOOD' ? 'utensils' : 'package'}
                      tone={low ? 'danger' : 'neutral'}
                      title={`${i.name} — ${fmt(i.stock)} ${i.unit}`}
                      subtitle={[CATEGORY_LABELS[i.category], low ? `bajo el mínimo (${fmt(i.minStock!)})` : null, where || null].filter(Boolean).join(' · ')}
                    />
                  );
                })}
              </Section>
            )}
          </>
        ) : (bags ?? []).length === 0 ? (
          <EmptyState icon="utensils" title="Sin bolsas abiertas o selladas" message="Las bolsas de alimento aparecen al registrar una compra o entrada." />
        ) : (
          <Section title="Bolsas de alimento">
            {(bags ?? []).map((b, idx) => (
              <ListItem
                key={b.bagId}
                first={idx === 0}
                icon="utensils"
                tone={b.estimatedDaysRemaining != null && b.estimatedDaysRemaining <= 2 ? 'warning' : 'neutral'}
                title={`#${b.bagNumber} ${b.item.name} — ${fmt(b.remainingKg ?? b.weightKg)} de ${fmt(b.weightKg)} kg`}
                subtitle={[
                  b.status === 'SEALED' ? 'Sellada' : 'Abierta',
                  b.warehouse?.name ?? null,
                  b.dailyConsumptionKg > 0 ? `${fmt(b.dailyConsumptionKg)} kg/día` : null,
                  b.estimatedDaysRemaining != null ? `≈ ${b.estimatedDaysRemaining} días` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))}
          </Section>
        )}
      </View>
    </Screen>
  );
}
