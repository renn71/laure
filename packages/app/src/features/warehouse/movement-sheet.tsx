import { kgPerUnit } from '@greeet/shared/units';
import { useState } from 'react';

import { isFeatureOn } from '@/features/auth';
import { apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { ChipGroup } from '@/components/ui/chip';
import { FormField, NumberField, TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { formatDecimalInput, formatNumber } from '@/lib/format';
import { expiryIso, lotProblem, parseQuantity, type Lot, type StockItem, type Warehouse } from './types';

type Type = 'ENTRY' | 'EXIT' | 'DISCARD' | 'ADJUSTMENT';

export function MovementSheet({
  token,
  farmId,
  item,
  warehouses,
  preferredId,
  lot: badLot,
  onClose,
  onSaved,
}: {
  token: string;
  farmId: string;
  item: StockItem;
  warehouses: Warehouse[];
  preferredId: string;
  /** Abre como baja de este lote. */
  lot?: Lot;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [type, setType] = useState<Type>(badLot ? 'DISCARD' : 'EXIT');
  const [warehouseId, setWarehouseId] = useState(badLot?.warehouse?.id ?? preferredId);
  const [quantity, setQuantity] = useState(badLot ? formatDecimalInput(badLot.quantity, 3) : '');
  const [bags, setBags] = useState('');
  const [bagKg, setBagKg] = useState('');
  const [lot, setLot] = useState('');
  const [expiry, setExpiry] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const here = item.stocks.find((s) => s.warehouseId === warehouseId)?.quantity ?? 0;
  const amount = parseQuantity(quantity);
  // Alimento por bolsas: la cantidad sale de ellas (en kg, o en bolsas si así se mide el insumo).
  const withBags = isFeatureOn('feedBags') && type === 'ENTRY' && item.category === 'FOOD';
  const bagCount = withBags ? parseQuantity(bags) : null;
  const weightPerBag = withBags ? parseQuantity(bagKg) : null;
  const halfBags = !bagCount !== !weightPerBag;
  // El lote elegido solo vale mientras salga de su almacén.
  const fromLot = badLot && (type === 'EXIT' || type === 'DISCARD') && (!badLot.warehouse || badLot.warehouse.id === warehouseId) ? badLot : null;
  const useLots = isFeatureOn('lots');
  const withLot = useLots && type === 'ENTRY' && item.category !== 'TOOL' && (lot.trim() !== '' || expiry.trim() !== '');
  const lotError = withLot ? lotProblem(lot, expiry) : null;
  // En un conteo, cero es un saldo válido.
  const valid = amount != null && (type === 'ADJUSTMENT' || amount > 0) && !lotError && !halfBags;

  function editBags(count: string, kg: string) {
    setBags(count);
    setBagKg(kg);
    const n = parseQuantity(count);
    const each = parseQuantity(kg);
    if (!n || !each) return;
    const perUnit = kgPerUnit(item.unit);
    setQuantity(formatDecimalInput(perUnit ? (n * each) / perUnit : n, 3));
  }

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/inventory/${item.id}/movements`, {
        type,
        quantity: amount,
        ...(warehouseId ? { warehouseId } : {}),
        ...(bagCount && weightPerBag ? { bagCount, weightPerBag } : {}),
        ...(fromLot ? { lotId: fromLot.id } : {}),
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
      subtitle={fromLot ? `Lote ${fromLot.lotNumber}, quedan ${formatNumber(fromLot.quantity, 3)} ${item.unit}` : `Aquí hay ${formatNumber(here, 3)} ${item.unit} · total ${formatNumber(item.stock, 3)}`}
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
      {withBags ? (
        <>
          <NumberField label="Bolsas" optional integer value={bags} onChangeText={(v) => editBags(v, bagKg)} />
          <NumberField label="Peso de cada bolsa" optional unit="kg" step={5} value={bagKg} onChangeText={(v) => editBags(bags, v)} error={halfBags ? 'Escribe cuántas bolsas son y cuánto pesa cada una' : null} />
        </>
      ) : null}
      <NumberField
        label={type === 'ADJUSTMENT' ? 'Lo que contaste' : 'Cantidad'}
        unit={item.unit}
        value={quantity}
        onChangeText={setQuantity}
        decimals={3}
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
