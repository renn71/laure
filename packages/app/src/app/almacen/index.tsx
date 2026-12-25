import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { C, Fonts, Spacing } from '@/common/constants/theme';
import { apiGet } from '@/common/lib/api-client';
import { useFarm } from '@/common/hooks/use-farm';
import { ListItem, Section } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/chip';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Text } from '@/components/ui/text';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Button } from '@/components/ui/button';
import { canPerform, isFeatureOn, useActiveRole } from '@/features/auth';
import { MovementSheet } from '@/features/warehouse/movement-sheet';
import { ReceiveOrderSheet } from '@/features/warehouse/receive-order-sheet';
import { ReceiveTransferSheet } from '@/features/warehouse/receive-transfer-sheet';
import { CATEGORY_LABELS, type Lot, type PendingOrder, type StockItem, type Transfer, type Warehouse, type WarehouseContext } from '@/features/warehouse/types';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';
import { getQueuedItems } from '@/features/offline/lib/outbox';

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
const fmt = (n: number) => n.toLocaleString('es-BO', { maximumFractionDigits: 3 });
const EXPIRY_LEAD_MS = 30 * 24 * 60 * 60 * 1000;
const expiryDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

/** Cantidad a la derecha de la fila: el número manda, la unidad acompaña. */
function Amount({ value, unit, note, low }: { value: string; unit: string; note?: string; low?: boolean }) {
  return (
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={{ fontFamily: Fonts.bold, fontSize: 15, lineHeight: 19, color: low ? C.danger : C.text }}>
        {value} <Text style={{ fontFamily: Fonts.medium, fontSize: 11.5, color: C.textMuted }}>{unit}</Text>
      </Text>
      {note ? <Text style={{ fontFamily: Fonts.medium, fontSize: 11, lineHeight: 14, color: low ? C.danger : C.textMuted }}>{note}</Text> : null}
    </View>
  );
}

/** Almacén en el celular: existencias, movimientos, lo que falta recibir, lotes por vencer y bolsas de alimento. Sin señal muestra la última copia y encola lo registrado. */
export default function WarehouseScreen() {
  const { token, farmId } = useFarm();
  const [tab, setTab] = useState<Tab>('stock');
  const [items, setItems] = useState<StockItem[] | null>(null);
  const [bags, setBags] = useState<BagProjection[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const role = useActiveRole();
  const canOperate = canPerform(role, 'operate_warehouse');
  const seeTransfers = canPerform(role, 'view_transfers');
  const seeFood = canPerform(role, 'view_food') && isFeatureOn('feedBags');
  const canReceive = canPerform(role, 'receive_transfers');
  const canTransfer = canPerform(role, 'create_transfers') && isFeatureOn('multiWarehouse');
  const seeCounts = canPerform(role, 'view_counts') && isFeatureOn('counts');
  const seeOrders = canPerform(role, 'view_purchases');
  const canReceiveOrders = canPerform(role, 'receive_purchases');
  const seeLots = isFeatureOn('lots');
  const [picked, setPicked] = useState<{ item: StockItem; lot?: Lot } | null>(null);
  const [context, setContext] = useState<WarehouseContext | null>(null);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  const [expiring, setExpiring] = useState<Lot[]>([]);
  const [allLots, setAllLots] = useState(false);
  /** Hay más de un almacén: tiene sentido transferir. */
  const [many, setMany] = useState(false);
  const [arriving, setArriving] = useState<{ transfer: Transfer } | { order: PendingOrder } | null>(null);

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const [i, b] = await Promise.all([
        apiGet<StockItem[]>(token, `/farms/${farmId}/inventory`),
        seeFood ? apiGet<BagProjection[]>(token, `/farms/${farmId}/food/projection`) : Promise.resolve([]),
      ]);
      setItems(i);
      setBags(b);
      // Lo demás es un agregado: si falla, las existencias igual se ven.
      const queued = (await getQueuedItems()).map((r) => r.path);
      // Lo recibido sin señal sigue en la copia guardada: no se ofrece otra vez.
      const missing = (r: { id: string }) => !queued.some((path) => path.endsWith(`/${r.id}/receive`));
      const soon = new Date(Date.now() + EXPIRY_LEAD_MS).toISOString();
      const extra = <T,>(on: boolean, path: string, set: (v: T) => void) =>
        on ? apiGet<T>(token, `/farms/${farmId}/${path}`).then(set, () => {}) : Promise.resolve();
      await Promise.all([
        extra(true, 'warehouses/context', setContext),
        extra(canTransfer, 'warehouses', (w: Warehouse[] | { warehouses: Warehouse[] }) =>
          setMany((Array.isArray(w) ? w : w.warehouses).filter((x) => x.isActive !== false).length > 1),
        ),
        extra(seeTransfers, 'warehouses/transfers?status=IN_TRANSIT', (t: Transfer[]) => setTransfers(t.filter(missing))),
        extra(seeOrders, 'warehouses/orders', (o: PendingOrder[]) => setOrders(o.filter(missing))),
        extra(seeLots, 'inventory-lots', (l: Lot[]) => setExpiring(l.filter((x) => x.quantity > 0 && x.expiresAt <= soon))),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el almacén');
    } finally {
      setRefreshing(false);
    }
  }, [token, farmId, seeTransfers, seeFood, seeOrders, seeLots, canTransfer]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const warehouses = context?.warehouses ?? [];
  const preferredId = context?.preferredWarehouseId ?? warehouses[0]?.id ?? '';
  const now = new Date().toISOString();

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
        {seeFood ? (
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { value: 'stock', label: 'Existencias' },
              { value: 'food', label: 'Alimento' },
            ]}
          />
        ) : null}
        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState />
        ) : tab === 'stock' ? (
          <>
            {(canTransfer && many) || seeCounts ? (
              <View style={{ flexDirection: 'row', gap: Spacing.two }}>
                {canTransfer && many ? <Button style={{ flex: 1 }} variant="outline" icon="arrow-right-left" label="Transferir" onPress={() => router.push('/almacen/transferir')} /> : null}
                {seeCounts ? <Button style={{ flex: 1 }} variant="outline" icon="clipboard-check" label="Contar" onPress={() => router.push('/almacen/conteo')} /> : null}
              </View>
            ) : null}
            {transfers.length + orders.length > 0 ? (
              <Section title="Por recibir" list>
                {orders.map((o, idx) => (
                  <ListItem
                    key={o.id}
                    first={idx === 0}
                    title={o.supplier.name}
                    subtitle={o.lines.map((l) => `${l.item?.name ?? l.description}: ${fmt(l.quantity)} ${l.item?.unit ?? l.unit}`).join(' · ')}
                    right={canReceiveOrders ? <Button size="sm" variant="outline" label="Recibir" onPress={() => setArriving({ order: o })} /> : undefined}
                  />
                ))}
                {transfers.map((t, idx) => (
                  <ListItem
                    key={t.id}
                    first={orders.length + idx === 0}
                    title={`${t.fromWarehouse.name} → ${t.toWarehouse.name}`}
                    subtitle={t.lines.map((l) => `${l.item.name}: ${fmt(l.quantity)} ${l.item.unit}`).join(' · ')}
                    right={canReceive ? <Button size="sm" variant="outline" label="Recibir" onPress={() => setArriving({ transfer: t })} /> : undefined}
                  />
                ))}
              </Section>
            ) : null}
            {expiring.length > 0 ? (
              <Section title="Por vencer" list action={expiring.length > 3 ? (allLots ? 'Ver menos' : `Ver los ${expiring.length}`) : undefined} onAction={() => setAllLots(!allLots)}>
                {(allLots ? expiring : expiring.slice(0, 3)).map((l, idx) => {
                  const expired = l.expiresAt < now;
                  const item = (items ?? []).find((i) => i.id === l.itemId);
                  return (
                    <ListItem
                      key={l.id}
                      first={idx === 0}
                      title={l.item.name}
                      subtitle={[`Lote ${l.lotNumber}`, l.warehouse?.name].filter(Boolean).join(' · ')}
                      right={<Amount value={fmt(l.quantity)} unit={l.item.unit} note={`${expired ? 'venció' : 'vence'} ${expiryDate(l.expiresAt)}`} low={expired} />}
                      onPress={canOperate && item ? () => setPicked({ item, lot: l }) : undefined}
                      chevron={false}
                    />
                  );
                })}
              </Section>
            ) : null}
            <TextField placeholder="Buscar insumo…" value={q} onChangeText={setQ} />
            {filtered.length === 0 ? (
              <EmptyState icon="package" title="Sin insumos" message={q ? 'No hay coincidencias.' : 'Aún no hay insumos registrados.'} />
            ) : (
              <Section title={`${filtered.length} ${filtered.length === 1 ? 'insumo' : 'insumos'}`} list>
                {filtered.map((i, idx) => {
                  const coming = i.inTransit ?? 0;
                  // Lo que viene en camino ya cuenta como repuesto.
                  const low = i.minStock != null && i.stock + coming <= i.minStock;
                  const places = i.stocks.filter((s) => s.quantity !== 0);
                  const where = places.length === 1 ? places[0].warehouse.name : places.map((s) => `${s.warehouse.name} ${fmt(s.quantity)}`).join(' · ');
                  return (
                    <ListItem
                      key={i.id}
                      first={idx === 0}
                      onPress={canOperate ? () => setPicked({ item: i }) : undefined}
                      chevron={false}
                      title={i.name}
                      subtitle={where || CATEGORY_LABELS[i.category]}
                      right={<Amount value={fmt(i.stock)} unit={i.unit} note={low ? `mínimo ${fmt(i.minStock!)}` : coming > 0 ? `+${fmt(coming)} en camino` : undefined} low={low} />}
                    />
                  );
                })}
              </Section>
            )}
          </>
        ) : (bags ?? []).length === 0 ? (
          <EmptyState icon="utensils" title="Sin bolsas abiertas o selladas" message="Las bolsas de alimento aparecen al registrar una compra o entrada." />
        ) : (
          <Section title="Bolsas de alimento" list>
            {(bags ?? []).map((b, idx) => (
              <ListItem
                key={b.bagId}
                first={idx === 0}
                title={b.item.name}
                right={<Amount value={fmt(b.remainingKg ?? b.weightKg)} unit="kg" note={`de ${fmt(b.weightKg)}`} low={b.estimatedDaysRemaining != null && b.estimatedDaysRemaining <= 2} />}
                subtitle={[
                  `Bolsa ${b.bagNumber}, ${b.status === 'SEALED' ? 'sellada' : 'abierta'}`,
                  b.warehouse?.name ?? null,
                  b.dailyConsumptionKg > 0 ? `${fmt(b.dailyConsumptionKg)} kg/día` : null,
                  b.estimatedDaysRemaining != null ? `quedan ${b.estimatedDaysRemaining} días` : null,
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
          item={picked.item}
          lot={picked.lot}
          warehouses={warehouses}
          preferredId={preferredId}
          onClose={() => setPicked(null)}
          onSaved={() => void load()}
        />
      ) : null}
      {arriving && token && farmId ? (
        'order' in arriving ? (
          <ReceiveOrderSheet token={token} farmId={farmId} order={arriving.order} warehouses={warehouses} preferredId={preferredId} onClose={() => setArriving(null)} onSaved={() => void load()} />
        ) : (
          <ReceiveTransferSheet token={token} farmId={farmId} transfer={arriving.transfer} onClose={() => setArriving(null)} onSaved={() => void load()} />
        )
      ) : null}
    </Screen>
  );
}
