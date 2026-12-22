import { formatNumber } from '@/lib/format';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import { OBSERVATION_TYPE_LABELS, OBSERVATION_TYPES } from '@/features/observations/types';
import { EnvBarnPenPicker } from '../env-barn-pen-picker';
import { PhotoCapture } from '@/features/observations/components/photo-capture';
import { isFeatureOn } from '@/features/auth';
import { useTreatmentPlan, type PlanInput } from '../treatment-plan-fields';
import { useTreatmentWarehouse, WarehouseChips, WarehouseHint } from '../treatment-warehouse';
import { getRation, listFoodBags, listMedicineInventory, type RationRow } from '../../lib/api';
import type { FoodBag, MedicineItem, MortalityCause, PenRow } from '../../types';
import { BATCH_SECTION_TYPES, MORTALITY_CAUSE_LABELS } from '../../types';
import { FormActions, s } from './shared';

// ── Weight form ───────────────────────────────────────────────────────────────

export function BatchWeightForm({
  submitting, onSave, onCancel,
}: {
  submitting: boolean;
  onSave: (avgKg: string, sampleCount: string, notes: string) => void;
  onCancel: () => void;
}) {
  const [avgKg, setAvgKg] = useState('');
  const [sampleCount, setSampleCount] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar peso del lote</Text>
      <Text style={s.fieldHint}>Se pesan algunos animales y se registra el promedio del grupo.</Text>
      <Text style={s.fieldLabel}>Peso promedio (kg) *</Text>
      <Input keyboardType="decimal-pad" value={avgKg} onChangeText={setAvgKg} placeholder="Ej: 28.5" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Cantidad pesada (opcional)</Text>
      <Input keyboardType="number-pad" value={sampleCount} onChangeText={setSampleCount} placeholder="Ej: 15" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => onSave(avgKg, sampleCount, notes)}
        submitting={submitting}
        disabled={!avgKg.trim() || isNaN(parseFloat(avgKg))}
      />
    </View>
  );
}

// ── Mortality form ────────────────────────────────────────────────────────────

export function MortalityForm({
  currentQuantity, submitting, onSave, onCancel,
}: {
  currentQuantity: number;
  submitting: boolean;
  onSave: (count: string, notes: string, cause: MortalityCause) => void;
  onCancel: () => void;
}) {
  const [count, setCount] = useState('');
  const [cause, setCause] = useState<MortalityCause>('UNKNOWN');
  const [notes, setNotes] = useState('');
  const parsed = parseInt(count);
  const remaining = !isNaN(parsed) && parsed > 0 ? currentQuantity - parsed : null;
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar baja</Text>
      <Text style={s.fieldHint}>Animales muertos. Lote actual: {currentQuantity} animales.</Text>
      <Text style={s.fieldLabel}>Cantidad de bajas *</Text>
      <Input keyboardType="number-pad" value={count} onChangeText={setCount} placeholder="Ej: 2" editable={!submitting} className="font-mono" />
      {remaining != null && remaining >= 0 && (
        <View style={s.mortalityPreview}>
          <Text style={s.mortalityPreviewText}>Quedarán: {remaining} animales</Text>
        </View>
      )}
      <Text style={s.fieldLabel}>Causa</Text>
      <View style={s.chipRow}>
        {(Object.keys(MORTALITY_CAUSE_LABELS) as MortalityCause[]).map((c) => (
          <Pressable key={c} style={[s.chip, cause === c && s.chipSelected]} onPress={() => setCause(c)}>
            <Text style={[s.chipText, cause === c && s.chipTextSelected]}>{MORTALITY_CAUSE_LABELS[c]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Condición, detalles…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => onSave(count, notes, cause)}
        submitting={submitting}
        disabled={!count.trim() || isNaN(parsed) || parsed <= 0 || parsed > currentQuantity}
        saveLabel="Registrar baja"
      />
    </View>
  );
}

// ── Food form ─────────────────────────────────────────────────────────────────

export function FoodForm({
  farmId, token, penId, batchId, submitting, onSave, onCancel,
}: {
  farmId: string;
  token: string;
  penId: string;
  batchId?: string;
  submitting: boolean;
  onSave: (bagId: string, kg: string, notes: string) => void;
  onCancel: () => void;
}) {
  const [bags, setBags] = useState<FoodBag[]>([]);
  const [ration, setRation] = useState<RationRow | null>(null);

  // Cuánto le toca al lote por día (Configuración → Parámetros), para no dar de más ni de menos.
  useEffect(() => {
    if (!batchId || !isFeatureOn('ration')) return;
    let alive = true;
    void getRation(token, farmId)
      .then((rows) => { if (alive) setRation(rows.find((r) => r.batchId === batchId) ?? null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [token, farmId, batchId]);
  const [loading, setLoading] = useState(true);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [kg, setKg] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    void listFoodBags(token, farmId)
      .then((all) => setBags(all.filter((b) => b.status !== 'EMPTY')))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token, farmId]);

  const foodTypes = bags.reduce<{ itemId: string; name: string; unit: string; bag: FoodBag }[]>((acc, b) => {
    const existing = acc.find((e) => e.itemId === b.item.id);
    if (!existing) {
      acc.push({ itemId: b.item.id, name: b.item.name, unit: b.item.unit, bag: b });
    } else if (b.status === 'OPEN' && existing.bag.status !== 'OPEN') {
      existing.bag = b;
    }
    return acc;
  }, []);

  const selectedType = foodTypes.find((t) => t.itemId === selectedItemId);

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar alimento</Text>
      {ration ? (
        <Text style={s.fieldHint}>
          Le tocan {ration.expectedKgDay} kg por día ({ration.heads} cabezas).
          {ration.actualKgDay > 0 ? ` Últimos 7 días: ${ration.actualKgDay} kg/día${ration.deviationPct != null && Math.abs(ration.deviationPct) >= 15 ? ` (${ration.deviationPct > 0 ? '+' : ''}${ration.deviationPct}%)` : ''}.` : ''}
        </Text>
      ) : null}
      {loading ? (
        <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
      ) : foodTypes.length === 0 ? (
        <>
          <Text style={s.emptyText}>Sin alimento disponible. Ingresa stock desde la consola web.</Text>
          <Pressable style={[s.cancelBtn, { marginTop: Spacing.two }]} onPress={onCancel}>
            <Text style={s.cancelBtnText}>Volver</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={s.fieldLabel}>Tipo de alimento</Text>
          <ScrollView style={s.penList} showsVerticalScrollIndicator={false}>
            {foodTypes.map((t) => (
              <Pressable key={t.itemId} style={[s.penItem, selectedItemId === t.itemId && s.penItemSelected]} onPress={() => setSelectedItemId(t.itemId)}>
                <Text style={[s.penCode, selectedItemId === t.itemId && s.penCodeSelected]}>{t.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={s.fieldLabel}>Cantidad (kg){selectedType ? ` — ${selectedType.unit}` : ''}</Text>
          <Input keyboardType="decimal-pad" value={kg} onChangeText={setKg} placeholder="Ej: 25.0" editable={!submitting} className="font-mono" />
          <Text style={s.fieldLabel}>Notas (opcional)</Text>
          <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
          <FormActions
            onCancel={onCancel}
            onSave={() => selectedType && onSave(selectedType.bag.id, kg, notes)}
            submitting={submitting}
            disabled={!selectedItemId || !kg.trim() || isNaN(parseFloat(kg))}
            saveLabel="Registrar"
          />
        </>
      )}
    </View>
  );
}

/** Fecha en que termina el retiro si el tratamiento se aplica hoy. */
function withdrawalEnd(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('es-BO');
}

// ── Treatment form ────────────────────────────────────────────────────────────

export function TreatmentForm({
  farmId, token, batchId, submitting, onSave, onPlan, onCancel,
}: {
  farmId: string;
  token: string;
  batchId: string;
  submitting: boolean;
  onSave: (itemId: string, qty: string, diagnosis: string, notes: string, warehouseId?: string, photo?: string | null) => void;
  /** Varias dosis: se programa en vez de aplicarse ahora. */
  onPlan?: (itemId: string, dose: string, diagnosis: string, notes: string, plan: PlanInput) => void;
  onCancel: () => void;
}) {
  const wh = useTreatmentWarehouse(token, farmId);
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [qty, setQty] = useState('1');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const tp = useTreatmentPlan();
  const selected = medicines.find((m) => m.id === selectedId);

  // El stock mostrado es el del almacén del que se descontará (espera al contexto de inventario).
  useEffect(() => {
    if (wh.loading) return;
    let alive = true;
    void listMedicineInventory(token, farmId, wh.warehouseId)
      .then((rows) => { if (alive) setMedicines(rows); })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [token, farmId, wh.loading, wh.warehouseId]);

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Tratamiento grupal</Text>
      {wh.context && wh.canChoose && (
        <WarehouseChips context={wh.context} value={wh.warehouseId} onChange={(id) => { wh.setWarehouseId(id); setSelectedId(null); }} disabled={submitting} />
      )}
      {wh.context && !wh.canChoose && <WarehouseHint context={wh.context} warehouseId={wh.warehouseId} />}
      {wh.noWarehouse && <Text style={s.emptyText}>No tienes almacenes asignados. Pide a un administrador que te asigne uno.</Text>}
      {loading ? (
        <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
      ) : medicines.length === 0 ? (
        <>
          <Text style={s.emptyText}>Sin medicamentos en inventario.</Text>
          <Pressable style={[s.cancelBtn, { marginTop: Spacing.two }]} onPress={onCancel}>
            <Text style={s.cancelBtnText}>Volver</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={s.fieldLabel}>Medicamento</Text>
          <ScrollView style={s.penList} showsVerticalScrollIndicator={false}>
            {medicines.map((m) => (
              <Pressable key={m.id} style={[s.penItem, selectedId === m.id && s.penItemSelected]} onPress={() => setSelectedId(m.id)}>
                <Text style={[s.penCode, selectedId === m.id && s.penCodeSelected]}>{m.name}</Text>
                <Text style={[s.penPos, selectedId === m.id && s.penPosSelected]}>Stock: {formatNumber(m.currentStock, 3)} {m.unit}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={s.fieldLabel}>Cantidad total ({medicines.find((m) => m.id === selectedId)?.unit ?? 'unidades'})</Text>
          <Input keyboardType="decimal-pad" value={qty} onChangeText={setQty} placeholder="1" editable={!submitting} className="font-mono" />
          {tp.fields(submitting, selected?.unit ?? 'unidades')}
          {isFeatureOn('withdrawal') && selected?.withdrawalDays ? (
            <Text style={[s.fieldHint, { color: '#b45309' }]}>
              Retiro: {selected.withdrawalDays} días sin vender desde hoy (hasta el {withdrawalEnd(selected.withdrawalDays)}).
            </Text>
          ) : null}
          <Text style={s.fieldLabel}>Diagnóstico (opcional)</Text>
          <Input value={diagnosis} onChangeText={setDiagnosis} placeholder="Ej: Vitaminas, vacuna Mycoplasma…" editable={!submitting} className="font-mono" />
          <Text style={s.fieldLabel}>Notas (opcional)</Text>
          <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
          {isFeatureOn('photos') && !tp.multi ? <PhotoCapture value={photo} onChange={setPhoto} /> : null}
          <FormActions
            onCancel={onCancel}
            onSave={() => selectedId && (tp.multi && onPlan ? onPlan(selectedId, qty, diagnosis, notes, tp.plan()) : onSave(selectedId, qty, diagnosis, notes, wh.payloadWarehouseId, photo))}
            submitting={submitting}
            disabled={!selectedId || !qty.trim() || isNaN(parseFloat(qty)) || !tp.valid}
          />
        </>
      )}
    </View>
  );
}

// ── Observation form ──────────────────────────────────────────────────────────

export function ObservationForm({
  submitting, onSave, onCancel,
}: { submitting: boolean; onSave: (type: string, notes: string) => void; onCancel: () => void }) {
  const [type, setType] = useState<string>('GENERAL');
  const [notes, setNotes] = useState('');
  const types = OBSERVATION_TYPES.filter((t) => t !== 'DEATH');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar observación</Text>
      <Text style={s.fieldLabel}>Tipo</Text>
      <View style={s.chipRow}>
        {types.map((t) => (
          <Pressable key={t} style={[s.chip, type === t && s.chipSelected]} onPress={() => setType(t)}>
            <Text style={[s.chipText, type === t && s.chipTextSelected]}>{OBSERVATION_TYPE_LABELS[t]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.fieldLabel}>Notas</Text>
      <Input
        value={notes}
        onChangeText={setNotes}
        placeholder="Describe lo observado…"
        editable={!submitting}
        multiline
        numberOfLines={3}
        className="font-mono"
        style={{ minHeight: 72, textAlignVertical: 'top' }}
      />
      <FormActions onCancel={onCancel} onSave={() => onSave(type, notes)} submitting={submitting} disabled={!notes.trim()} />
    </View>
  );
}

// ── Move batch form ───────────────────────────────────────────────────────────

export function MoveBatchForm({
  farmId, token, pen, currentBarnId, submitting, onSave, onCancel,
}: {
  farmId: string;
  token: string;
  pen?: PenRow | null;
  currentBarnId?: string;
  submitting: boolean;
  onSave: (environmentId: string, penId: string | undefined, notes: string) => void;
  onCancel: () => void;
}) {
  const [selectedEnvId, setSelectedEnvId] = useState<string | null>(null);
  const [selectedPenId, setSelectedPenId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Mover lote</Text>
      <EnvBarnPenPicker
        farmId={farmId}
        token={token}
        sectionTypes={BATCH_SECTION_TYPES}
        selectedPenId={selectedPenId}
        onSelectPen={setSelectedPenId}
        onSelectEnv={setSelectedEnvId}
        currentPenId={pen?.id}
        currentPenCode={pen?.code}
        currentPenRow={pen?.row}
        currentPenCol={pen?.col}
        currentBarnId={currentBarnId}
        emptyEnvText="Sin ambientes de destete/recría/engorde disponibles."
        noPensText="Sin jaulas vacías. Puedes mover sin asignar jaula."
      />
      {selectedEnvId && (
        <>
          <Text style={s.fieldLabel}>Notas (opcional)</Text>
          <Input value={notes} onChangeText={setNotes} placeholder="Motivo del traslado…" editable={!submitting} className="font-mono" />
          <FormActions
            onCancel={onCancel}
            onSave={() => onSave(selectedEnvId, selectedPenId ?? undefined, notes)}
            submitting={submitting}
            disabled={!selectedEnvId}
            saveLabel="Mover lote"
          />
        </>
      )}
    </View>
  );
}

// ── Split form ────────────────────────────────────────────────────────────────

export function SplitBatchForm({
  currentQuantity, submitting, onSave, onCancel,
}: {
  currentQuantity: number;
  submitting: boolean;
  onSave: (quantity: string, avgKg: string, notes: string) => void;
  onCancel: () => void;
}) {
  const [quantity, setQuantity] = useState('');
  const [avgKg, setAvgKg] = useState('');
  const [notes, setNotes] = useState('');
  const qty = parseInt(quantity);
  const valid = !isNaN(qty) && qty > 0 && qty < currentQuantity;
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Dividir lote</Text>
      <Text style={s.fieldHint}>
        Separa una parte del lote (por ejemplo los más livianos o un grupo para venta). El lote actual tiene {currentQuantity} animales.
      </Text>
      <Text style={s.fieldLabel}>Cantidad a separar *</Text>
      <Input keyboardType="number-pad" value={quantity} onChangeText={setQuantity} placeholder="Ej: 20" editable={!submitting} className="font-mono" />
      {valid && <Text style={s.fieldHint}>Quedan {currentQuantity - qty} en el lote actual y {qty} en el nuevo.</Text>}
      <Text style={s.fieldLabel}>Peso promedio del nuevo lote (kg, opcional)</Text>
      <Input keyboardType="decimal-pad" value={avgKg} onChangeText={setAvgKg} placeholder="Ej: 45" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Motivo de la división…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => onSave(quantity, avgKg, notes)}
        submitting={submitting}
        disabled={!valid}
        saveLabel="Dividir lote"
      />
    </View>
  );
}

// ── Close form ────────────────────────────────────────────────────────────────

export function CloseBatchForm({
  currentQuantity, submitting, onSave, onCancel,
}: {
  currentQuantity: number;
  submitting: boolean;
  onSave: (notes: string) => void;
  onCancel: () => void;
}) {
  const [notes, setNotes] = useState('');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Cerrar lote</Text>
      <Text style={s.fieldHint}>
        Cierra el lote sin venta (queda {currentQuantity} animales sin salida registrada). Las ventas se registran desde la web con su guía y liquidación.
      </Text>
      <Text style={s.fieldLabel}>Motivo *</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Ej: lote duplicado, error de registro…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => onSave(notes)}
        submitting={submitting}
        disabled={!notes.trim()}
        saveLabel="Cerrar lote"
      />
    </View>
  );
}
