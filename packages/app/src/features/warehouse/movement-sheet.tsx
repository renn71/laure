import { formatNumber } from '@/lib/format';
import { useState } from 'react';

import { isFeatureOn } from '@/features/auth';
import { apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { ChipGroup } from '@/components/ui/chip';
import { FormField, NumberField, TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';

export type Warehouse = { id: string; name: string; isDefault: boolean; isActive?: boolean };
export type StockItem = {
  id: string;
  name: string;
  category: 'MEDICINE' | 'TOOL' | 'FOOD' | 'OTHER';
  unit: string;
  stock: number;
  minStock: number | null;
  stocks: { warehouseId: string; quantity: number; warehouse: { name: string } }[];
};

type Type = 'ENTRY' | 'EXIT' | 'DISCARD' | 'ADJUSTMENT';

/** En los envases el vencimiento viene como mes y año: se toma el último día del mes. */
function expiryIso(text: string): string | null {
  const m = /^\s*(\d{1,2})\s*[/-]\s*(\d{4})\s*$/.exec(text);
  if (!m) return null;
  const month = Number(m[1]);
  if (month < 1 || month > 12) return null;
  return new Date(Date.UTC(Number(m[2]), month, 0, 12)).toISOString();
}

export function MovementSheet({
  token,
  farmId,
  item,
  warehouses,
  onClose,
  onSaved,
}: {
  token: string;
  farmId: string;
  item: StockItem;
  warehouses: Warehouse[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<Type>('EXIT');
  const [warehouseId, setWarehouseId] = useState(warehouses.find((w) => w.isDefault)?.id ?? warehouses[0]?.id ?? '');
  const [quantity, setQuantity] = useState('');
  const [lot, setLot] = useState('');
  const [expiry, setExpiry] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const here = item.stocks.find((s) => s.warehouseId === warehouseId)?.quantity ?? 0;
  const amount = Number(quantity.replace(',', '.'));
  const useLots = isFeatureOn('lots');
  const withLot = useLots && type === 'ENTRY' && item.category !== 'TOOL' && (lot.trim() !== '' || expiry.trim() !== '');
  const lotError = withLot && (!lot.trim() || !expiryIso(expiry)) ? 'Escribe el lote y el vencimiento como mes/año (08/2027)' : null;
  // En un conteo, cero es un saldo válido.
  const valid = quantity !== '' && (type === 'ADJUSTMENT' ? amount >= 0 : amount > 0) && !lotError;

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/inventory/${item.id}/movements`, {
        type,
        quantity: amount,
        ...(warehouseId ? { warehouseId } : {}),
        ...(withLot ? { lotNumber: lot.trim(), expiresAt: expiryIso(expiry) } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      toast.success('Movimiento registrado', item.name);
    } catch (e) {
      toast.fromError(e, 'No se pudo registrar');
      if (!(e instanceof QueuedOfflineError)) return setSaving(false);
    }
    onSaved();
    onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={item.name}
      subtitle={`Aquí hay ${formatNumber(here, 3)} ${item.unit} · total ${formatNumber(item.stock, 3)}`}
      footer={<Button size="lg" block label="Guardar" onPress={() => void save()} loading={saving} disabled={!valid} />}>
      <ChipGroup<Type>
        value={type}
        onChange={(v) => v && setType(v)}
        options={[
          { value: 'ENTRY', label: 'Entrada' },
          { value: 'EXIT', label: 'Salida' },
          { value: 'DISCARD', label: 'Baja' },
          { value: 'ADJUSTMENT', label: 'Conteo' },
        ]}
      />
      {warehouses.length > 1 ? (
        <FormField label="Almacén">
          <ChipGroup<string>
            value={warehouseId}
            onChange={(v) => v && setWarehouseId(v)}
            options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
          />
        </FormField>
      ) : null}
      <NumberField
        label={type === 'ADJUSTMENT' ? 'Lo que contaste' : 'Cantidad'}
        unit={item.unit}
        value={quantity}
        onChangeText={setQuantity}
        decimals={2}
        hint={type === 'ADJUSTMENT' ? 'El saldo de este almacén quedará en esta cantidad.' : null}
      />
      {useLots && type === 'ENTRY' && item.category !== 'TOOL' ? (
        <>
          <TextField label="Nº de lote del envase" optional value={lot} onChangeText={setLot} autoCapitalize="characters" />
          <TextField label="Vence (mes/año)" optional value={expiry} onChangeText={setExpiry} placeholder="08/2027" keyboardType="numbers-and-punctuation" error={lotError} />
        </>
      ) : null}
      <TextField label={type === 'DISCARD' ? 'Motivo' : 'Nota'} optional value={notes} onChangeText={setNotes} />
    </Sheet>
  );
}
