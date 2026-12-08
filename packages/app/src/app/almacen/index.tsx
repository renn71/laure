import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { apiGet, apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { useFarm } from '@/common/hooks/use-farm';
import { ListItem, Section } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/chip';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { canPerform, isFeatureOn, useActiveRole } from '@/features/auth';
import { MovementSheet, type StockItem, type Warehouse } from '@/features/warehouse/movement-sheet';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';

type Item = StockItem;

type Transfer = {
  id: string;
  number: number;
  fromWarehouse: { name: string };
  toWarehouse: { name: string };
  lines: { quantity: number; item: { name: string; unit: string } }[];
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

/** Almacén en el celular: existencias, movimientos, transferencias por recibir y bolsas de alimento. Sin señal muestra la última copia y encola lo registrado. */
export default function WarehouseScreen() {
  const { token, farmId } = useFarm();
  const [tab, setTab] = useState<Tab>('stock');
  const [items, setItems] = useState<Item[] | null>(null);
  const [bags, setBags] = useState<BagProjection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const canOperate = canPerform(useActiveRole(), 'operate_warehouse');
  const [picked, setPicked] = useState<Item | null>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [receiving, setReceiving] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const [i, b] = await Promise.all([
        apiGet<Item[]>(token, `/farms/${farmId}/inventory`),
        isFeatureOn('feedBags') ? apiGet<BagProjection[]>(token, `/farms/${farmId}/food/projection`) : Promise.resolve([]),
      ]);
      setItems(i);
      setBags(b);
      if (canOperate) {
        const [w, t] = await Promise.all([
          apiGet<Warehouse[] | { warehouses: Warehouse[] }>(token, `/farms/${farmId}/warehouses`),
          apiGet<Transfer[]>(token, `/farms/${farmId}/warehouses/transfers?status=IN_TRANSIT`),
        ]);
        setWarehouses((Array.isArray(w) ? w : w.warehouses).filter((x) => x.isActive !== false));
        setTransfers(t);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el almacén');
    } finally {
      setRefreshing(false);
    }
  }, [token, farmId, canOperate]);

  async function receive(id: string) {
    if (!token || !farmId) return;
    setReceiving(id);
    try {
      await apiPost(token, `/farms/${farmId}/warehouses/transfers/${id}/receive`, {});
      toast.success('Transferencia recibida');
    } catch (e) {
      toast.fromError(e, 'No se pudo recibir');
      if (!(e instanceof QueuedOfflineError)) return setReceiving(null);
    }
    setTransfers((list) => list.filter((t) => t.id !== id));
    setReceiving(null);
    void load();
  }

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
        {isFeatureOn('feedBags') ? (
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'stock', label: 'Existencias', icon: 'package' },
              { value: 'food', label: 'Alimento', icon: 'utensils' },
            ]}
          />
        ) : null}
        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState />
        ) : tab === 'stock' ? (
          <>
            {transfers.length > 0 ? (
              <Section title="Transferencias por recibir">
                {transfers.map((t, idx) => (
                  <ListItem
                    key={t.id}
                    first={idx === 0}
                    icon="truck"
                    tone="warning"
                    title={`#${t.number} ${t.fromWarehouse.name} → ${t.toWarehouse.name}`}
                    subtitle={t.lines.map((l) => `${l.item.name}: ${fmt(l.quantity)} ${l.item.unit}`).join(' · ')}
                    right={<Button size="sm" variant="outline" label="Recibir" loading={receiving === t.id} onPress={() => void receive(t.id)} />}
                  />
                ))}
              </Section>
            ) : null}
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
                      onPress={canOperate ? () => setPicked(i) : undefined}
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
      {picked && token && farmId ? (
        <MovementSheet
          token={token}
          farmId={farmId}
          item={picked}
          warehouses={warehouses}
          onClose={() => setPicked(null)}
          onSaved={() => void load()}
        />
      ) : null}
    </Screen>
  );
}
