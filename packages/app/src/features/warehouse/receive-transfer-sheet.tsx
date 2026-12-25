import { useCallback, useState } from 'react';

import { apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/card';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { formatDecimalInput, formatNumber } from '@/lib/format';
import { QuantityRow } from './quantity-row';
import { parseQuantity, type Transfer } from './types';

/** Recibir una transferencia corrigiendo lo que llegó de menos: el faltante queda como baja. */
export function ReceiveTransferSheet({ token, farmId, transfer: t, onClose, onSaved }: { token: string; farmId: string; transfer: Transfer; onClose: () => void; onSaved: () => void }) {
  const [arrived, setArrived] = useState<Record<string, string>>(() => Object.fromEntries(t.lines.map((l) => [l.itemId, formatDecimalInput(l.quantity, 3)])));
  const [saving, setSaving] = useState(false);
  const change = useCallback((id: string, value: string) => setArrived((a) => ({ ...a, [id]: value })), []);

  const lines = t.lines.map((l) => {
    const got = parseQuantity(arrived[l.itemId]);
    return { ...l, got, invalid: got == null || got > l.quantity };
  });
  const short = lines.filter((l) => !l.invalid && l.got! < l.quantity);

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/warehouses/transfers/${t.id}/receive`, short.length ? { lines: short.map((l) => ({ itemId: l.itemId, quantity: l.got })) } : {});
      toast.success('Transferencia recibida', short.length ? 'El faltante quedó registrado como baja.' : undefined);
    } catch (e) {
      toast.fromError(e, 'No se pudo recibir');
      if (!(e instanceof QueuedOfflineError)) return setSaving(false);
    }
    onSaved();
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`Recibir en ${t.toWarehouse.name}`}
      subtitle={`T-${t.number}, viene de ${t.fromWarehouse.name}. Si llegó menos, corrige la cantidad.`}
      footer={<Button size="lg" block label="Confirmar recepción" loading={saving} disabled={lines.some((l) => l.invalid)} onPress={() => void save()} />}>
      <Section list>
        {lines.map((l, i) => (
          <QuantityRow
            key={l.itemId}
            id={l.itemId}
            first={i === 0}
            title={l.item.name}
            unit={l.item.unit}
            value={arrived[l.itemId]}
            invalid={l.invalid}
            warn={short.includes(l)}
            note={short.includes(l) ? `Salieron ${formatNumber(l.quantity, 3)}, faltan ${formatNumber(l.quantity - l.got!, 3)}` : `Salieron ${formatNumber(l.quantity, 3)}`}
            onChange={change}
          />
        ))}
      </Section>
    </Sheet>
  );
}
