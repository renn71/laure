import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { C, Spacing } from '@/common/constants/theme';
import { getInventoryContext } from '../lib/api';
import type { InventoryContext } from '../types';

/**
 * Almacén del que descuenta un tratamiento, según la configuración de la granja:
 * - DEFAULT / ASSIGNED: lo decide el servidor (no se envía `warehouseId`); solo se usa para mostrar el stock correcto.
 * - CHOOSE: el usuario elige entre sus almacenes y se envía el elegido.
 * Si el contexto no carga (sin conexión, API antigua), la app sigue como antes: sin almacén.
 */
export function useTreatmentWarehouse(token: string, farmId: string) {
  const [context, setContext] = useState<InventoryContext | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    getInventoryContext(token, farmId)
      .then((c) => { if (alive) setContext(c); })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token, farmId]);

  const warehouseId = selectedId ?? context?.preferredWarehouseId ?? null;
  return {
    loading,
    context,
    /** Almacén cuyo stock se muestra. */
    warehouseId,
    setWarehouseId: setSelectedId,
    canChoose: !!context?.canChooseWarehouse,
    /** Lo que se manda a la API: solo cuando el usuario elige. */
    payloadWarehouseId: context?.canChooseWarehouse ? warehouseId ?? undefined : undefined,
    noWarehouse: !!context?.restricted && context.warehouses.length === 0,
  };
}

/** Por qué no hay nada que aplicar: el almacén del que se descuenta puede no ser donde están los medicamentos. */
export function noMedicineText({ context, warehouseId, canChoose }: { context: InventoryContext | null; warehouseId: string | null; canChoose: boolean }) {
  const name = context?.warehouses.find((w) => w.id === warehouseId)?.name;
  if (!name || (context?.warehouses.length ?? 0) < 2) return 'No hay medicamentos en el inventario. Se registran desde la web.';
  return canChoose
    ? `${name} no tiene medicamentos. Elige otro almacén.`
    : `${name} no tiene medicamentos. Si están en otro almacén, un administrador puede cambiar en la web de dónde se descuentan.`;
}

export function WarehouseChips({
  context,
  value,
  onChange,
  disabled,
}: {
  context: InventoryContext;
  value: string | null;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <View style={st.wrap}>
      <Text style={st.label}>Almacén</Text>
      <View style={st.row}>
        {context.warehouses.map((w) => {
          const selected = value === w.id;
          return (
            <Pressable key={w.id} style={[st.chip, selected && st.chipSelected]} onPress={() => onChange(w.id)} disabled={disabled}>
              <Text style={[st.chipText, selected && st.chipTextSelected]}>{w.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Nombre del almacén del que se descontará (cuando no se puede elegir). */
export function WarehouseHint({ context, warehouseId }: { context: InventoryContext; warehouseId: string | null }) {
  const name = context.warehouses.find((w) => w.id === warehouseId)?.name;
  if (!name || context.warehouses.length < 2) return null;
  return <Text style={st.hint}>Se descuenta de: {name}</Text>;
}

const st = StyleSheet.create({
  wrap: { gap: Spacing.one + 2 },
  label: { fontSize: 12, color: C.textMuted },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one + 2, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.background },
  chipSelected: { backgroundColor: C.primary, borderColor: C.primary },
  chipText: { fontSize: 13, color: C.textMuted },
  chipTextSelected: { color: C.onPrimary },
  hint: { fontSize: 12, color: C.textMuted },
});
