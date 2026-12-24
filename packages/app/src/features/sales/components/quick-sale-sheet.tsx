import { useEffect, useState } from 'react';

import { useDraft } from '@/common/hooks/use-draft';
import { apiGet, apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { ChipGroup } from '@/components/ui/chip';
import { DraftNotice } from '@/components/ui/draft-notice';
import { FormField, NumberField, TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toast';

type Batch = { id: string; code: string; currentQuantity: number; avgCurrentWeightKg: number | null; withdrawalUntil?: string | null; quarantineUntil?: string | null };
type Mode = 'LIVE_WEIGHT' | 'PER_HEAD' | 'FIXED_TOTAL';

const PRICE_LABEL: Record<Mode, string> = { LIVE_WEIGHT: 'Precio por kg', PER_HEAD: 'Precio por cabeza', FIXED_TOTAL: 'Total' };
const num = (s: string) => Number(s.replace(',', '.')) || 0;
const bob = (n: number) => `${n.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs`;

/** Venta simple desde el celular: lote, cabezas, precio y si ya se cobró. */
export function QuickSaleSheet({ token, farmId, onClose, onSaved }: { token: string; farmId: string; onClose: () => void; onSaved: () => void }) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [heads, setHeads] = useState('');
  const [mode, setMode] = useState<Mode>('LIVE_WEIGHT');
  const [weight, setWeight] = useState('');
  const [price, setPrice] = useState('');
  const [customer, setCustomer] = useState('');
  const [paid, setPaid] = useState<'yes' | 'no'>('yes');
  const [saving, setSaving] = useState(false);
  const draft = useDraft('sales.quick', {
    batchId: [batchId, setBatchId],
    heads: [heads, setHeads],
    mode: [mode, setMode],
    weight: [weight, setWeight],
    price: [price, setPrice],
    customer: [customer, setCustomer],
    paid: [paid, setPaid],
  });

  useEffect(() => {
    apiGet<Batch[]>(token, `/farms/${farmId}/batches?status=ACTIVE`)
      .then((b) => setBatches(b.filter((x) => x.currentQuantity > 0)))
      .catch((e) => toast.fromError(e, 'No se pudieron cargar los lotes'));
  }, [token, farmId]);

  const batch = batches.find((b) => b.id === batchId);
  const n = Math.floor(num(heads));
  const total = mode === 'LIVE_WEIGHT' ? num(price) * num(weight) * n : mode === 'PER_HEAD' ? num(price) * n : num(price);
  const now = new Date();
  const blocked =
    batch?.withdrawalUntil && new Date(batch.withdrawalUntil) > now ? 'Este lote está en retiro sanitario.'
      : batch?.quarantineUntil && new Date(batch.quarantineUntil) > now ? 'Este lote está en cuarentena.'
        : null;
  const tooMany = !!batch && n > batch.currentQuantity;
  const valid = !!batch && n > 0 && !tooMany && num(price) > 0 && (mode !== 'LIVE_WEIGHT' || num(weight) > 0) && !blocked;

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/sales/quick`, {
        batchId,
        headCount: n,
        ...(num(weight) > 0 ? { avgWeightKg: num(weight) } : {}),
        pricingMode: mode,
        price: num(price),
        ...(customer.trim() ? { customerName: customer.trim() } : {}),
        soldAt: new Date().toISOString(),
        paid: paid === 'yes',
      });
      toast.success('Venta registrada', bob(total));
    } catch (e) {
      toast.fromError(e, 'No se pudo registrar la venta');
      if (!(e instanceof QueuedOfflineError)) return setSaving(false);
    }
    draft.clear();
    onSaved();
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Venta simple"
      subtitle={total > 0 ? `Total ${bob(total)}` : 'Lote, cabezas, precio y cobro'}
      footer={<Button size="lg" block label="Registrar venta" onPress={() => void save()} loading={saving} disabled={!valid} />}>
      <DraftNotice draft={draft} />
      <FormField label="Lote">
        <ChipGroup<string>
          scroll
          value={batchId}
          onChange={(v) => {
            setBatchId(v);
            const b = batches.find((x) => x.id === v);
            if (b?.avgCurrentWeightKg) setWeight(String(Math.round(b.avgCurrentWeightKg)));
          }}
          options={batches.map((b) => ({ value: b.id, label: `${b.code} · ${b.currentQuantity}` }))}
        />
      </FormField>
      {blocked ? <Text variant="muted">{blocked} No se puede vender todavía.</Text> : null}
      <NumberField label="Cabezas" value={heads} onChangeText={setHeads} integer error={tooMany ? `El lote tiene ${batch?.currentQuantity}` : null} />
      <FormField label="Se vende">
        <ChipGroup<Mode>
          value={mode}
          onChange={(v) => v && setMode(v)}
          options={[
            { value: 'LIVE_WEIGHT', label: 'Por kilo' },
            { value: 'PER_HEAD', label: 'Por cabeza' },
            { value: 'FIXED_TOTAL', label: 'Total' },
          ]}
        />
      </FormField>
      <NumberField label="Peso promedio" unit="kg" value={weight} onChangeText={setWeight} optional={mode !== 'LIVE_WEIGHT'} />
      <NumberField label={PRICE_LABEL[mode]} unit="Bs" value={price} onChangeText={setPrice} decimals={2} />
      <TextField label="Cliente" optional value={customer} onChangeText={setCustomer} placeholder="Venta directa" />
      <FormField label="¿Ya cobraste?">
        <ChipGroup<'yes' | 'no'>
          value={paid}
          onChange={(v) => v && setPaid(v)}
          options={[
            { value: 'yes', label: 'Sí, en efectivo' },
            { value: 'no', label: 'Queda por cobrar' },
          ]}
        />
      </FormField>
    </Sheet>
  );
}
