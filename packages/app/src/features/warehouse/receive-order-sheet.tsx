import { useState } from 'react';
import { View } from 'react-native';

import { apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { FormField, NumberField, TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { isFeatureOn } from '@/features/auth';
import { formatDecimalInput } from '@/lib/format';
import { expiryIso, lotProblem, parseQuantity, type PendingOrder, type Warehouse } from './types';

/** El almacén confirma lo que llegó de una compra, sin ver precios; el pago queda para Finanzas. */
export function ReceiveOrderSheet({
  token,
  farmId,
  order,
  warehouses,
  preferredId,
  onClose,
  onSaved,
}: {
  token: string;
  farmId: string;
  order: PendingOrder;
  warehouses: Warehouse[];
  preferredId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [warehouseId, setWarehouseId] = useState(warehouses.find((w) => w.id === order.warehouse?.id)?.id ?? preferredId);
  const [lines, setLines] = useState(() => order.lines.map((l) => ({ ...l, arrived: formatDecimalInput(l.quantity, 3), lot: '', expiry: '' })));
  const [saving, setSaving] = useState(false);
  const edit = (id: string, patch: Partial<(typeof lines)[number]>) => setLines((all) => all.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const bad = lines.some((l) => !parseQuantity(l.arrived) || lotProblem(l.lot, l.expiry));

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/warehouses/orders/${order.id}/receive`, {
        ...(warehouseId ? { warehouseId } : {}),
        lines: lines.map((l) => ({
          id: l.id,
          quantity: parseQuantity(l.arrived),
          ...(l.lot.trim() ? { lotNumber: l.lot.trim(), expiresAt: expiryIso(l.expiry) } : {}),
        })),
      });
      toast.success('Compra recibida', order.supplier.name);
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
      title={`Recibir de ${order.supplier.name}`}
      subtitle="Corrige lo que haya llegado distinto. El pago queda pendiente en Finanzas."
      footer={<Button size="lg" block label="Confirmar recepción" loading={saving} disabled={bad} onPress={() => void save()} />}>
      {warehouses.length > 1 ? (
        <FormField label="Ingresa al almacén">
          <ChipGroup<string> value={warehouseId} onChange={(v) => v && setWarehouseId(v)} options={warehouses.map((w) => ({ value: w.id, label: w.name }))} />
        </FormField>
      ) : null}
      {lines.map((l) => (
        <Card key={l.id}>
          <View style={{ gap: 10 }}>
            <NumberField label={l.item?.name ?? l.description} unit={l.item?.unit ?? l.unit} decimals={3} value={l.arrived} onChangeText={(arrived) => edit(l.id, { arrived })} />
            {isFeatureOn('lots') && l.item && l.item.category !== 'TOOL' ? (
              <>
                <TextField label="Nº de lote del envase" optional value={l.lot} onChangeText={(lot) => edit(l.id, { lot })} autoCapitalize="characters" />
                <TextField label="Vence (mes/año)" optional value={l.expiry} onChangeText={(expiry) => edit(l.id, { expiry })} placeholder="08/2027" keyboardType="numbers-and-punctuation" error={lotProblem(l.lot, l.expiry)} />
              </>
            ) : null}
          </View>
        </Card>
      ))}
    </Sheet>
  );
}
