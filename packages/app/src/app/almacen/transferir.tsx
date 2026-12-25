import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { useDraft } from '@/common/hooks/use-draft';
import { useFarm } from '@/common/hooks/use-farm';
import { apiGet, apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { DraftNotice } from '@/components/ui/draft-notice';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { FormField, TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { toast } from '@/components/ui/toast';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';
import { QuantityRow } from '@/features/warehouse/quantity-row';
import { parseQuantity, type StockItem, type Warehouse, type WarehouseContext } from '@/features/warehouse/types';
import { formatNumber } from '@/lib/format';

type Data = { items: StockItem[]; from: Warehouse[]; to: Warehouse[]; preferredId: string; instant: boolean };

/** Mandar insumos de un almacén a otro. */
export default function TransferScreen() {
  const { token, farmId } = useFarm();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const [items, all, ctx] = await Promise.all([
        apiGet<StockItem[]>(token, `/farms/${farmId}/inventory`),
        apiGet<Warehouse[] | { warehouses: Warehouse[] }>(token, `/farms/${farmId}/warehouses`),
        apiGet<WarehouseContext>(token, `/farms/${farmId}/warehouses/context`),
      ]);
      const to = (Array.isArray(all) ? all : all.warehouses).filter((w) => w.isActive !== false);
      setData({ items, to, from: ctx.warehouses, preferredId: ctx.preferredWarehouseId ?? ctx.warehouses[0]?.id ?? '', instant: ctx.settings.transferMode === 'INSTANT' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el almacén');
    }
  }, [token, farmId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (data && token && farmId && data.from.length > 0 && data.to.length > 1) return <TransferForm token={token} farmId={farmId} data={data} />;
  return (
    <Screen tabs={false} header={<ScreenHeader title="Transferir" back />}>
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : data ? (
        <EmptyState icon="package" title="No hay a dónde transferir" message="Hacen falta dos almacenes activos y tener uno asignado." />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

function TransferForm({ token, farmId, data }: { token: string; farmId: string; data: Data }) {
  const [fromId, setFromId] = useState(data.preferredId);
  const [toId, setToId] = useState<string | null>(data.to.length === 2 ? (data.to.find((w) => w.id !== data.preferredId)?.id ?? null) : null);
  /** Cantidad escrita por insumo (JSON para poder guardarla como borrador). */
  const [typed, setTyped] = useState('{}');
  const [notes, setNotes] = useState('');
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState(false);
  const draft = useDraft('transferencia', { fromId: [fromId, setFromId], toId: [toId, setToId], typed: [typed, setTyped], notes: [notes, setNotes] });

  const values = useMemo(() => JSON.parse(typed) as Record<string, string>, [typed]);
  const change = useCallback((id: string, value: string) => setTyped((t) => JSON.stringify({ ...(JSON.parse(t) as object), [id]: value })), []);

  const available = useMemo(
    () => data.items.map((i) => ({ ...i, here: i.stocks.find((s) => s.warehouseId === fromId)?.quantity ?? 0 })).filter((i) => i.here > 0),
    [data.items, fromId],
  );
  const chosen = available
    .filter((i) => values[i.id])
    .map((i) => ({ ...i, amount: parseQuantity(values[i.id]) }))
    .filter((i) => i.amount !== 0);
  const wrong = (i: { amount: number | null; here: number }) => i.amount == null || i.amount > i.here;
  const term = q.trim().toLowerCase();
  const shown = available.filter((i) => !term || i.name.toLowerCase().includes(term));
  const destination = data.to.find((w) => w.id === toId && w.id !== fromId);

  function pickFrom(id: string) {
    // Si el nuevo origen era el destino, se invierten.
    if (id === toId) setToId(fromId);
    setFromId(id);
  }

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/warehouses/transfers`, {
        fromWarehouseId: fromId,
        toWarehouseId: toId,
        lines: chosen.map((i) => ({ itemId: i.id, quantity: i.amount })),
        recordedAt: new Date().toISOString(),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success(data.instant ? `Ya está en ${destination!.name}` : `En camino a ${destination!.name}`, data.instant ? undefined : 'Falta que lo reciban al llegar.');
    } catch (e) {
      toast.fromError(e, 'No se pudo transferir');
      if (!(e instanceof QueuedOfflineError)) return setSaving(false);
    }
    draft.clear();
    router.back();
  }

  const problem = chosen.find(wrong);

  return (
    <Screen
      tabs={false}
      keyboard
      header={<ScreenHeader title="Transferir" back right={<SyncIndicator compact />} />}
      footer={
        <Button
          size="lg"
          block
          label={problem ? `Revisa ${problem.name}` : chosen.length ? `Transferir ${chosen.length} ${chosen.length === 1 ? 'insumo' : 'insumos'}` : 'Transferir'}
          loading={saving}
          disabled={!destination || chosen.length === 0 || !!problem}
          onPress={() => void save()}
        />
      }>
      <View style={{ gap: Spacing.four }}>
        <DraftNotice draft={draft} />
        <FormField label="Sale de">
          <ChipGroup<string> value={fromId} onChange={(v) => v && pickFrom(v)} options={data.from.map((w) => ({ value: w.id, label: w.name }))} />
        </FormField>
        <FormField label="Va a">
          <ChipGroup<string> value={toId} onChange={(v) => v && setToId(v)} options={data.to.filter((w) => w.id !== fromId).map((w) => ({ value: w.id, label: w.name }))} />
        </FormField>
        {available.length === 0 ? (
          <EmptyState icon="package" title="Este almacén está vacío" message="Elige otro almacén de origen." />
        ) : (
          <>
            {available.length > 8 ? <TextField placeholder="Buscar insumo…" value={q} onChangeText={setQ} /> : null}
            <Section title="Cuánto mandas de cada uno" list>
              {shown.map((i, idx) => {
                const over = chosen.some((c) => c.id === i.id && wrong(c));
                return (
                  <QuantityRow
                    key={i.id}
                    id={i.id}
                    first={idx === 0}
                    title={i.name}
                    unit={i.unit}
                    value={values[i.id] ?? ''}
                    invalid={over}
                    note={over ? `Solo hay ${formatNumber(i.here, 3)}` : `Hay ${formatNumber(i.here, 3)}`}
                    onChange={change}
                  />
                );
              })}
            </Section>
            <TextField label="Nota" optional value={notes} onChangeText={setNotes} />
          </>
        )}
      </View>
    </Screen>
  );
}
