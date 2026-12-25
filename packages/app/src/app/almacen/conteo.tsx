import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { useDraft } from '@/common/hooks/use-draft';
import { useFarm } from '@/common/hooks/use-farm';
import { apiGet, apiPatch, apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { ListItem, Section } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { DraftNotice } from '@/components/ui/draft-notice';
import { Banner, EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';
import { FormField, TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { canPerform, useActiveRole } from '@/features/auth';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';
import { getQueuedItems } from '@/features/offline/lib/outbox';
import { QuantityRow } from '@/features/warehouse/quantity-row';
import { CATEGORY_LABELS, parseQuantity, type Category, type Count, type CountDetail, type Warehouse, type WarehouseContext } from '@/features/warehouse/types';
import { formatDecimalInput, formatNumber } from '@/lib/format';

const day = (iso: string) => new Date(iso).toLocaleDateString('es-BO', { day: '2-digit', month: '2-digit' });

/** Conteo físico de un almacén. Sin `id`: conteos abiertos y uno nuevo. Con `id`: carga de cantidades. */
export default function CountScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return id ? <CountDetailScreen id={id} /> : <CountListScreen />;
}

function CountListScreen() {
  const { token, farmId } = useFarm();
  const canOpen = canPerform(useActiveRole(), 'open_counts');
  const [counts, setCounts] = useState<Count[] | null>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehouseId, setWarehouseId] = useState<string | null>(null);
  const [category, setCategory] = useState<Category | 'ALL'>('ALL');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const [list, ctx] = await Promise.all([
        apiGet<Count[]>(token, `/farms/${farmId}/warehouses/counts`),
        apiGet<WarehouseContext>(token, `/farms/${farmId}/warehouses/context`),
      ]);
      setCounts(list);
      setWarehouses(ctx.warehouses);
      setWarehouseId((v) => v ?? ctx.preferredWarehouseId ?? ctx.warehouses[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron cargar los conteos');
    }
  }, [token, farmId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const open = (counts ?? []).filter((c) => c.status === 'DRAFT');
  const closed = (counts ?? []).filter((c) => c.status === 'APPLIED').slice(0, 5);
  const busy = open.find((c) => c.warehouse.id === warehouseId);

  async function start() {
    if (!token || !farmId || !warehouseId) return;
    setSaving(true);
    try {
      // La lista de insumos y su saldo los arma el servidor: hace falta señal para abrirlo, no para contar.
      const c = await apiPost<Count>(token, `/farms/${farmId}/warehouses/counts`, { warehouseId, ...(category === 'ALL' ? {} : { category }) }, { noQueue: true });
      // Deja el conteo en la copia guardada: sin señal también se puede volver a él.
      void load();
      router.push({ pathname: '/almacen/conteo', params: { id: c.id } });
    } catch (e) {
      toast.fromError(e, 'No se pudo abrir el conteo');
    }
    setSaving(false);
  }

  return (
    <Screen tabs={false} header={<ScreenHeader title="Conteos" back right={<SyncIndicator compact />} />}>
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !counts ? (
        <LoadingState />
      ) : (
        <View style={{ gap: Spacing.four }}>
          {open.length > 0 ? (
            <Section title="Abiertos" list>
              {open.map((c, i) => (
                <ListItem
                  key={c.id}
                  first={i === 0}
                  title={c.warehouse.name}
                  subtitle={`C-${c.number} del ${day(c.createdAt)}, ${c.summary.counted} de ${c.summary.total} contados`}
                  onPress={() => router.push({ pathname: '/almacen/conteo', params: { id: c.id } })}
                />
              ))}
            </Section>
          ) : null}
          {canOpen && warehouses.length > 0 ? (
            <Section title="Nuevo conteo">
              <View style={{ gap: Spacing.three }}>
                {warehouses.length > 1 ? (
                  <FormField label="Almacén">
                    <ChipGroup<string> value={warehouseId} onChange={(v) => v && setWarehouseId(v)} options={warehouses.map((w) => ({ value: w.id, label: w.name }))} />
                  </FormField>
                ) : null}
                <FormField label="Qué vas a contar">
                  <ChipGroup<Category | 'ALL'>
                    value={category}
                    onChange={(v) => v && setCategory(v)}
                    options={[{ value: 'ALL', label: 'Todo' }, ...(Object.keys(CATEGORY_LABELS) as Category[]).map((k) => ({ value: k, label: CATEGORY_LABELS[k] }))]}
                  />
                </FormField>
                <Button size="lg" block label="Empezar a contar" loading={saving} disabled={!!busy} onPress={() => void start()} />
                {busy ? <Banner tone="info" message={`${busy.warehouse.name} ya tiene un conteo abierto. Termínalo o cancélalo para empezar otro.`} /> : null}
              </View>
            </Section>
          ) : null}
          {closed.length > 0 ? (
            <Section title="Últimos aplicados" list>
              {closed.map((c, i) => (
                <ListItem
                  key={c.id}
                  first={i === 0}
                  title={c.warehouse.name}
                  subtitle={`C-${c.number} del ${day(c.createdAt)}, ${c.summary.withDifference === 0 ? 'todo coincidió' : `${c.summary.withDifference} con diferencia`}`}
                />
              ))}
            </Section>
          ) : null}
          {open.length + closed.length === 0 && !canOpen ? <EmptyState icon="clipboard-check" title="No hay conteos abiertos" /> : null}
        </View>
      )}
    </Screen>
  );
}

function CountDetailScreen({ id }: { id: string }) {
  const { token, farmId } = useFarm();
  const [count, setCount] = useState<CountDetail | null>(null);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !farmId) return;
    setError(null);
    try {
      const pending = await getQueuedItems();
      setQueued(pending.some((p) => p.path.endsWith(`/counts/${id}/apply`) || p.path.endsWith(`/counts/${id}/cancel`)));
      setCount(await apiGet<CountDetail>(token, `/farms/${farmId}/warehouses/counts/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el conteo');
    }
  }, [token, farmId, id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (count && token && farmId && count.status === 'DRAFT' && !queued) return <CountForm token={token} farmId={farmId} count={count} />;
  return (
    <Screen tabs={false} header={<ScreenHeader title="Conteo" back right={<SyncIndicator compact />} />}>
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : !count ? (
        <LoadingState />
      ) : queued ? (
        <EmptyState icon="cloud-upload" title="Falta enviarlo" message="El conteo quedó guardado en el teléfono y se cierra solo cuando vuelva la señal." />
      ) : (
        <EmptyState icon="check-circle" title={count.status === 'APPLIED' ? 'Este conteo ya se aplicó' : 'Este conteo se canceló'} />
      )}
    </Screen>
  );
}

const difference = (counted: number, system: number) => Math.round((counted - system) * 1000) / 1000;

function CountForm({ token, farmId, count }: { token: string; farmId: string; count: CountDetail }) {
  const canEdit = canPerform(useActiveRole(), 'count_stock');
  /** Lo contado por insumo (JSON para poder guardarlo como borrador). */
  const [typed, setTyped] = useState(() => JSON.stringify(Object.fromEntries(count.lines.map((l) => [l.itemId, l.countedQuantity == null ? '' : formatDecimalInput(l.countedQuantity, 3)]))));
  const [q, setQ] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const [busy, setBusy] = useState<'save' | 'apply' | 'cancel' | null>(null);
  const [closing, setClosing] = useState<'apply' | 'cancel' | null>(null);
  const draft = useDraft(`conteo:${count.id}`, { typed: [typed, setTyped] });

  const values = useMemo(() => JSON.parse(typed) as Record<string, string>, [typed]);
  const change = useCallback((itemId: string, value: string) => setTyped((t) => JSON.stringify({ ...(JSON.parse(t) as object), [itemId]: value })), []);

  const lines = count.lines.map((l) => {
    const text = values[l.itemId] ?? '';
    const counted = parseQuantity(text);
    return { ...l, text, counted, invalid: text !== '' && counted == null, diff: counted == null ? 0 : difference(counted, l.systemQuantity) };
  });
  const done = lines.filter((l) => l.counted != null);
  const different = done.filter((l) => l.diff !== 0);
  const invalid = lines.some((l) => l.invalid);
  const term = q.trim().toLowerCase();
  // "Sin contar" mira lo guardado, no lo que se escribe: la fila no desaparece mientras se tipea.
  const shown = lines.filter((l) => (!term || l.item.name.toLowerCase().includes(term)) && (!onlyPending || l.countedQuantity == null));

  const base = `/farms/${farmId}/warehouses/counts/${count.id}`;
  const send = () => apiPatch(token, base, { lines: lines.map((l) => ({ itemId: l.itemId, countedQuantity: l.counted })) });

  async function save() {
    setBusy('save');
    try {
      await send();
      draft.clear();
      toast.success('Avance guardado', `${done.length} de ${lines.length} contados`);
      router.back();
    } catch (e) {
      // Sin señal el borrador queda, para seguir contando con lo ya escrito.
      toast.fromError(e, 'No se pudo guardar');
      if (e instanceof QueuedOfflineError) router.back();
    }
    setBusy(null);
  }

  async function close(action: 'apply' | 'cancel') {
    setBusy(action);
    try {
      if (action === 'apply') {
        try {
          await send();
        } catch (e) {
          // Lo contado ya está en la cola: aplicarlo se encola detrás, en orden.
          if (!(e instanceof QueuedOfflineError)) throw e;
        }
      }
      await apiPost(token, `${base}/${action}`, {});
      toast.success(action === 'apply' ? 'Conteo aplicado' : 'Conteo cancelado', action === 'apply' ? `${different.length} ${different.length === 1 ? 'saldo corregido' : 'saldos corregidos'}` : undefined);
    } catch (e) {
      toast.fromError(e, action === 'apply' ? 'No se pudo aplicar' : 'No se pudo cancelar');
      if (!(e instanceof QueuedOfflineError)) return setBusy(null);
    }
    draft.clear();
    setClosing(null);
    router.back();
  }

  return (
    <Screen
      tabs={false}
      keyboard
      header={<ScreenHeader title={count.warehouse.name} subtitle={`C-${count.number}, ${done.length} de ${lines.length} contados`} back right={<SyncIndicator compact />} />}
      footer={
        canEdit ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button size="lg" style={{ flex: 1 }} variant="outline" label="Seguir después" loading={busy === 'save'} disabled={invalid || !!busy} onPress={() => void save()} />
            <Button size="lg" style={{ flex: 1 }} label="Terminar" disabled={done.length === 0 || invalid || !!busy} onPress={() => setClosing('apply')} />
          </View>
        ) : undefined
      }>
      <View style={{ gap: Spacing.four }}>
        <DraftNotice draft={draft} />
        {lines.length > 8 ? (
          <View style={{ gap: Spacing.two }}>
            <TextField placeholder="Buscar insumo…" value={q} onChangeText={setQ} />
            <ChipGroup<'all' | 'pending'>
              value={onlyPending ? 'pending' : 'all'}
              onChange={(v) => setOnlyPending(v === 'pending')}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'pending', label: 'Sin contar' },
              ]}
            />
          </View>
        ) : null}
        {shown.length === 0 ? (
          <EmptyState icon="package" title={onlyPending ? 'No falta ninguno' : 'Sin coincidencias'} />
        ) : (
          <Section list>
            {shown.map((l, i) => (
              <QuantityRow
                key={l.itemId}
                id={l.itemId}
                first={i === 0}
                title={l.item.name}
                unit={l.item.unit}
                value={l.text}
                invalid={l.invalid}
                warn={l.diff !== 0}
                note={
                  l.counted == null
                    ? 'Sin contar'
                    : l.diff === 0
                      ? 'Coincide'
                      : `Sistema ${formatNumber(l.systemQuantity, 3)}, ${l.diff > 0 ? 'sobran' : 'faltan'} ${formatNumber(Math.abs(l.diff), 3)}`
                }
                onChange={change}
              />
            ))}
          </Section>
        )}
        {canEdit ? <Button block variant="ghost" label="Cancelar conteo" disabled={!!busy} onPress={() => setClosing('cancel')} /> : null}
      </View>
      {closing === 'apply' ? (
        <Sheet
          open
          onClose={() => setClosing(null)}
          title={different.length === 0 ? 'Todo coincide' : `Corregir ${different.length} ${different.length === 1 ? 'saldo' : 'saldos'}`}
          subtitle={done.length < lines.length ? `Quedan ${lines.length - done.length} sin contar: esos no cambian.` : 'El stock queda como lo contaste.'}
          footer={<Button size="lg" block label="Aplicar conteo" loading={busy === 'apply'} onPress={() => void close('apply')} />}>
          {different.length > 0 ? (
            <Section list>
              {different.map((l, i) => (
                <ListItem
                  key={l.itemId}
                  first={i === 0}
                  title={l.item.name}
                  subtitle={`De ${formatNumber(l.systemQuantity, 3)} a ${formatNumber(l.counted, 3)} ${l.item.unit}`}
                />
              ))}
            </Section>
          ) : null}
        </Sheet>
      ) : null}
      {closing === 'cancel' ? (
        <Sheet
          open
          onClose={() => setClosing(null)}
          title="¿Cancelar este conteo?"
          subtitle="Se pierde lo contado y el stock no cambia."
          footer={<Button size="lg" block variant="destructive" label="Sí, cancelar" loading={busy === 'cancel'} onPress={() => void close('cancel')} />}>
          {null}
        </Sheet>
      ) : null}
    </Screen>
  );
}
