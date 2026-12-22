import { formatNumber } from '@/lib/format';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import { OBSERVATION_TYPES, OBSERVATION_TYPE_LABELS } from '@/features/observations/types';
import { EnvBarnPenPicker } from '../env-barn-pen-picker';
import { PhotoCapture } from '@/features/observations/components/photo-capture';
import { isFeatureOn } from '@/features/auth';
import { useTreatmentPlan, type PlanInput } from '../treatment-plan-fields';
import { useTreatmentWarehouse, WarehouseChips, WarehouseHint } from '../treatment-warehouse';
import { getRationPerHead, listBoars, listFoodBags, listMedicineInventory, listMothers } from '../../lib/api';
import type { AnimalRow, BajaReason, MortalityCause, BoarRow, FoodBag, MedicineItem, PenRow, PregnancyCheckMethod, ReproLossType, ServiceType } from '../../types';
import { BAJA_REASON_LABELS, MORTALITY_CAUSE_LABELS, PREGNANCY_CHECK_LABELS, MOTHER_SECTION_TYPES, MOTHER_SERVICE_SECTION_TYPES, REPRO_LOSS_LABELS, REPRO_LOSS_TYPES, SERVICE_TYPE_LABELS } from '../../types';
import { daysSince, Divider, FormActions, s, todayDisplay } from './shared';

// ── Weight form ───────────────────────────────────────────────────────────────

export function WeightForm({
  submitting, onSave, onCancel,
}: { submitting: boolean; onSave: (kg: string, notes: string) => void; onCancel: () => void }) {
  const [kg, setKg] = useState('');
  const [notes, setNotes] = useState('');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar peso</Text>
      <Text style={s.fieldLabel}>Peso (kg)</Text>
      <Input keyboardType="decimal-pad" value={kg} onChangeText={setKg} placeholder="Ej: 145.5" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
      <FormActions onCancel={onCancel} onSave={() => onSave(kg, notes)} submitting={submitting} disabled={!kg.trim() || isNaN(parseFloat(kg))} />
    </View>
  );
}

// ── Baja form ─────────────────────────────────────────────────────────────────

export function BajaForm({
  submitting, onSave, onCancel,
}: {
  submitting: boolean;
  onSave: (reason: Exclude<BajaReason, 'SOLD'>, notes: string, cause?: MortalityCause) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState<Exclude<BajaReason, 'SOLD'> | null>(null);
  const [cause, setCause] = useState<MortalityCause>('UNKNOWN');
  const [notes, setNotes] = useState('');
  // La venta de un reproductor registra dinero: se carga desde la web (Animales → Cambiar estado).
  const reasons: Exclude<BajaReason, 'SOLD'>[] = ['DEAD', 'DISCARDED'];
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar baja</Text>
      <Text style={s.fieldLabel}>Motivo</Text>
      <View style={s.chipRow}>
        {reasons.map((r) => (
          <Pressable key={r} style={[s.chip, reason === r && s.chipSelected]} onPress={() => setReason(r)}>
            <Text style={[s.chipText, reason === r && s.chipTextSelected]}>{BAJA_REASON_LABELS[r]}</Text>
          </Pressable>
        ))}
      </View>
      {reason === 'DEAD' && (
        <>
          <Text style={s.fieldLabel}>Causa</Text>
          <View style={s.chipRow}>
            {(Object.keys(MORTALITY_CAUSE_LABELS) as MortalityCause[]).map((c) => (
              <Pressable key={c} style={[s.chip, cause === c && s.chipSelected]} onPress={() => setCause(c)}>
                <Text style={[s.chipText, cause === c && s.chipTextSelected]}>{MORTALITY_CAUSE_LABELS[c]}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Text style={s.fieldHint}>¿La vendiste? Regístralo desde la web para que quede el ingreso.</Text>
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Detalles…" editable={!submitting} className="font-mono" />
      <FormActions onCancel={onCancel} onSave={() => reason && onSave(reason, notes, reason === 'DEAD' ? cause : undefined)} submitting={submitting} disabled={!reason} saveLabel="Confirmar baja" />
    </View>
  );
}

// ── Move form ─────────────────────────────────────────────────────────────────

export function MoveForm({
  farmId, token, pen, currentBarnId, submitting, onSave, onCancel,
}: {
  farmId: string;
  token: string;
  pen?: PenRow | null;
  currentBarnId?: string;
  submitting: boolean;
  onSave: (penId: string, notes: string) => void;
  onCancel: () => void;
}) {
  const [selectedPenId, setSelectedPenId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Cambiar de jaula</Text>
      <EnvBarnPenPicker
        farmId={farmId}
        token={token}
        sectionTypes={MOTHER_SECTION_TYPES}
        selectedPenId={selectedPenId}
        onSelectPen={setSelectedPenId}
        currentPenId={pen?.id}
        currentPenCode={pen?.code}
        currentPenRow={pen?.row}
        currentPenCol={pen?.col}
        currentBarnId={currentBarnId}
      />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Motivo del traslado…" editable={!submitting} className="font-mono" />
      <FormActions onCancel={onCancel} onSave={() => selectedPenId && onSave(selectedPenId, notes)} submitting={submitting} disabled={!selectedPenId} />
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
  farmId, token, animalId, submitting, onSave, onPlan, onCancel,
}: {
  farmId: string;
  token: string;
  animalId: string;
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
      <Text style={s.formTitle}>Vacuna / Tratamiento</Text>
      {wh.context && wh.canChoose && (
        <WarehouseChips context={wh.context} value={wh.warehouseId} onChange={(id) => { wh.setWarehouseId(id); setSelectedId(null); }} disabled={submitting} />
      )}
      {wh.context && !wh.canChoose && <WarehouseHint context={wh.context} warehouseId={wh.warehouseId} />}
      {wh.noWarehouse && <Text style={s.emptyText}>No tienes almacenes asignados. Pide a un administrador que te asigne uno.</Text>}
      {loading ? (
        <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
      ) : medicines.length === 0 ? (
        <Text style={s.emptyText}>Sin medicamentos en inventario. Ingresa uno desde la consola web.</Text>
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
          <Text style={s.fieldLabel}>Cantidad ({medicines.find((m) => m.id === selectedId)?.unit ?? 'unidades'})</Text>
          <Input keyboardType="decimal-pad" value={qty} onChangeText={setQty} placeholder="1" editable={!submitting} className="font-mono" />
          {tp.fields(submitting, selected?.unit ?? 'unidades')}
          {isFeatureOn('withdrawal') && selected?.withdrawalDays ? (
            <Text style={[s.fieldHint, { color: '#b45309' }]}>
              Retiro: {selected.withdrawalDays} días sin vender desde hoy (hasta el {withdrawalEnd(selected.withdrawalDays)}).
            </Text>
          ) : null}
          <Text style={s.fieldLabel}>Diagnóstico (opcional)</Text>
          <Input value={diagnosis} onChangeText={setDiagnosis} placeholder="Ej: Parvovirus, vitaminas…" editable={!submitting} className="font-mono" />
          <Text style={s.fieldLabel}>Notas (opcional)</Text>
          <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
          {isFeatureOn('photos') && !tp.multi ? <PhotoCapture value={photo} onChange={setPhoto} /> : null}
          <FormActions onCancel={onCancel} onSave={() => selectedId && (tp.multi && onPlan ? onPlan(selectedId, qty, diagnosis, notes, tp.plan()) : onSave(selectedId, qty, diagnosis, notes, wh.payloadWarehouseId, photo))} submitting={submitting} disabled={!selectedId || !qty.trim() || isNaN(parseFloat(qty)) || !tp.valid} />
        </>
      )}
      {medicines.length === 0 && !loading && (
        <Pressable style={[s.cancelBtn, { marginTop: Spacing.two }]} onPress={onCancel}>
          <Text style={s.cancelBtnText}>Volver</Text>
        </Pressable>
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
      <Input value={notes} onChangeText={setNotes} placeholder="Describe lo observado…" editable={!submitting} multiline numberOfLines={3} className="font-mono" style={{ minHeight: 72, textAlignVertical: 'top' }} />
      <FormActions onCancel={onCancel} onSave={() => onSave(type, notes)} submitting={submitting} disabled={!notes.trim()} />
    </View>
  );
}

// ── Food form ─────────────────────────────────────────────────────────────────

export function FoodForm({
  farmId, token, penId, lactating, submitting, onSave, onCancel,
}: {
  farmId: string;
  token: string;
  penId: string;
  /** En lactancia come más: cambia la ración de referencia. */
  lactating?: boolean;
  submitting: boolean;
  onSave: (bagId: string, kg: string, notes: string) => void;
  onCancel: () => void;
}) {
  const [bags, setBags] = useState<FoodBag[]>([]);
  const [rationKg, setRationKg] = useState<number | null>(null);

  useEffect(() => {
    if (!isFeatureOn('ration')) return;
    let alive = true;
    void getRationPerHead(token, farmId)
      .then((r) => { if (alive) setRationKg(r[lactating ? 'LACTATION' : 'GESTATION'] ?? null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [token, farmId, lactating]);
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
      {rationKg ? <Text style={s.fieldHint}>Le tocan {rationKg} kg por día ({lactating ? 'en lactancia' : 'vacía o en gestación'}).</Text> : null}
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
          <Input keyboardType="decimal-pad" value={kg} onChangeText={setKg} placeholder="Ej: 2.5" editable={!submitting} className="font-mono" />
          <Text style={s.fieldLabel}>Notas (opcional)</Text>
          <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
          <FormActions onCancel={onCancel} onSave={() => selectedType && onSave(selectedType.bag.id, kg, notes)} submitting={submitting} disabled={!selectedItemId || !kg.trim() || isNaN(parseFloat(kg))} saveLabel="Registrar" />
        </>
      )}
    </View>
  );
}

// ── New cycle form ────────────────────────────────────────────────────────────

export function NewCycleForm({
  submitting, onSave, onCancel,
}: { submitting: boolean; onSave: (notes: string) => void; onCancel: () => void }) {
  const [notes, setNotes] = useState('');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Iniciar ciclo reproductivo</Text>
      <Text style={s.fieldHint}>
        Se abrirá un nuevo ciclo para esta cerda. El ciclo comienza en estado "Abierto" hasta que se registre un servicio.
      </Text>
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones iniciales…" editable={!submitting} className="font-mono" />
      <FormActions onCancel={onCancel} onSave={() => onSave(notes)} submitting={submitting} saveLabel="Iniciar ciclo" />
    </View>
  );
}

// ── Service form ──────────────────────────────────────────────────────────────

export function ServiceForm({
  farmId, token, submitting, onSave, onCancel, repeat,
}: {
  farmId: string;
  token: string;
  submitting: boolean;
  /** Repetición dentro del mismo celo (IA): sin cambio de jaula. */
  repeat?: boolean;
  onSave: (type: ServiceType, date: string, boarId: string | undefined, notes: string, penId: string | undefined) => void;
  onCancel: () => void;
}) {
  const [step, setStep] = useState<'details' | 'pen'>('details');
  const [serviceType, setServiceType] = useState<ServiceType>(repeat ? 'AI' : 'NATURAL');
  const [date, setDate] = useState(todayDisplay());
  const [notes, setNotes] = useState('');
  const [boars, setBoars] = useState<BoarRow[]>([]);
  const [boarsLoading, setBoarsLoading] = useState(false);
  const [selectedBoarId, setSelectedBoarId] = useState<string | null>(null);
  const [selectedPenId, setSelectedPenId] = useState<string | null>(null);

  useEffect(() => {
    if (serviceType !== 'NATURAL') return;
    setBoarsLoading(true);
    void listBoars(token, farmId)
      .then(setBoars)
      .catch(() => {})
      .finally(() => setBoarsLoading(false));
  }, [serviceType, token, farmId]);

  const types: ServiceType[] = ['NATURAL', 'AI'];

  if (step === 'pen') {
    return (
      <View style={s.formSection}>
        <Text style={s.formTitle}>Registrar servicio</Text>
        <Pressable onPress={() => setStep('details')}>
          <Text style={s.fieldHint}>‹ Volver a datos del servicio</Text>
        </Pressable>
        <Text style={s.fieldLabel}>Jaula de reproducción destino</Text>
        <EnvBarnPenPicker
          farmId={farmId}
          token={token}
          sectionTypes={MOTHER_SERVICE_SECTION_TYPES}
          selectedPenId={selectedPenId}
          onSelectPen={setSelectedPenId}
          emptyEnvText="Sin ambientes de reproducción configurados. La cerda permanece en su jaula actual."
        />
        <Text style={s.fieldHint}>
          Si no seleccionás jaula, la cerda permanece en su jaula actual.
        </Text>
        <FormActions
          onCancel={onCancel}
          onSave={() => onSave(serviceType, date, selectedBoarId ?? undefined, notes, selectedPenId ?? undefined)}
          submitting={submitting}
          saveLabel="Registrar servicio"
        />
      </View>
    );
  }

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>{repeat ? 'Repetir servicio' : 'Registrar servicio'}</Text>
      {repeat && <Text style={s.fieldHint}>Otra inseminación del mismo celo (hasta 7 días del primer servicio).</Text>}
      <Text style={s.fieldLabel}>Tipo de servicio</Text>
      <View style={s.chipRow}>
        {types.map((t) => (
          <Pressable key={t} style={[s.chip, serviceType === t && s.chipSelected]} onPress={() => { setServiceType(t); setSelectedBoarId(null); }}>
            <Text style={[s.chipText, serviceType === t && s.chipTextSelected]}>{SERVICE_TYPE_LABELS[t]}</Text>
          </Pressable>
        ))}
      </View>
      {serviceType === 'NATURAL' && (
        <>
          <Text style={s.fieldLabel}>Verraco (opcional)</Text>
          {boarsLoading ? (
            <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
          ) : boars.length === 0 ? (
            <Text style={s.fieldHint}>Sin verracos registrados.</Text>
          ) : (
            <ScrollView style={s.penList} showsVerticalScrollIndicator={false}>
              {boars.map((b) => (
                <Pressable key={b.id} style={[s.penItem, selectedBoarId === b.id && s.penItemSelected]} onPress={() => setSelectedBoarId(selectedBoarId === b.id ? null : b.id)}>
                  <Text style={[s.penCode, selectedBoarId === b.id && s.penCodeSelected]}>{b.earTag}</Text>
                  {b.breed && <Text style={[s.penPos, selectedBoarId === b.id && s.penPosSelected]}>{b.breed}</Text>}
                </Pressable>
              ))}
            </ScrollView>
          )}
        </>
      )}
      <Text style={s.fieldLabel}>Fecha de servicio (DD/MM/AAAA)</Text>
      <Input value={date} onChangeText={setDate} placeholder="DD/MM/AAAA" keyboardType="numeric" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => (repeat ? onSave(serviceType, date, selectedBoarId ?? undefined, notes, undefined) : setStep('pen'))}
        submitting={submitting}
        saveLabel={repeat ? 'Guardar' : 'Siguiente'}
      />
    </View>
  );
}

// ── Parto form ────────────────────────────────────────────────────────────────

export function PartoForm({
  submitting, onSave, onCancel,
}: {
  submitting: boolean;
  onSave: (params: { date: string; time: string; alive: string; dead: string; mummified: string; avgWeightKg: string; notes: string }) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(todayDisplay());
  const now = new Date();
  const [time, setTime] = useState(
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  );
  const [alive, setAlive] = useState('');
  const [dead, setDead] = useState('');
  const [mummified, setMummified] = useState('');
  const [avgWeightKg, setAvgWeightKg] = useState('');
  const [notes, setNotes] = useState('');

  const canSave = alive.trim() && !isNaN(parseInt(alive)) && parseInt(alive) >= 0;

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar nacimiento</Text>

      <Divider title="FECHA Y HORA" />
      <View style={s.partoRow}>
        <View style={{ flex: 2 }}>
          <Text style={s.fieldLabel}>Fecha (DD/MM/AAAA)</Text>
          <Input value={date} onChangeText={setDate} placeholder="DD/MM/AAAA" keyboardType="numeric" editable={!submitting} className="font-mono" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Hora (HH:MM)</Text>
          <Input value={time} onChangeText={setTime} placeholder="06:30" keyboardType="numeric" editable={!submitting} className="font-mono" />
        </View>
      </View>

      <Divider title="LECHONES" />
      <View style={s.partoRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Nacidos vivos *</Text>
          <Input keyboardType="number-pad" value={alive} onChangeText={setAlive} placeholder="0" editable={!submitting} className="font-mono" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Nacidos muertos</Text>
          <Input keyboardType="number-pad" value={dead} onChangeText={setDead} placeholder="0" editable={!submitting} className="font-mono" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Momificados</Text>
          <Input keyboardType="number-pad" value={mummified} onChangeText={setMummified} placeholder="0" editable={!submitting} className="font-mono" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.fieldLabel}>Peso prom. (kg)</Text>
          <Input keyboardType="decimal-pad" value={avgWeightKg} onChangeText={setAvgWeightKg} placeholder="1.3" editable={!submitting} className="font-mono" />
        </View>
      </View>

      {(alive || dead) ? (
        <View style={s.partoSummaryBox}>
          <Text style={s.partoSummaryText}>
            Total: {(parseInt(alive) || 0) + (parseInt(dead) || 0)} ·{' '}
            Vivos: {parseInt(alive) || 0} ·{' '}
            Muertos: {parseInt(dead) || 0}
          </Text>
        </View>
      ) : null}

      <Divider title="OBSERVACIONES" />
      <Input
        value={notes}
        onChangeText={setNotes}
        placeholder="Condición de la madre, complicaciones, observaciones del parto…"
        editable={!submitting}
        multiline
        numberOfLines={3}
        className="font-mono"
        style={{ minHeight: 72, textAlignVertical: 'top' }}
      />

      <FormActions
        onCancel={onCancel}
        onSave={() => onSave({ date, time, alive, dead, mummified, avgWeightKg, notes })}
        submitting={submitting}
        disabled={!canSave}
        saveLabel="Registrar nacimiento"
      />
    </View>
  );
}

// ── Destete form ──────────────────────────────────────────────────────────────

export function DesteteForm({
  bornAlive, fosteredIn: fosteredInCount, fosteredOut: fosteredOutCount, actualFarrowDate, avgBirthWeightKg, preWeaningDeaths, submitting, onSave, onCancel,
}: {
  bornAlive: number | null;
  /** Muertos ya registrados durante la lactancia (con «Murió un lechón»). */
  preWeaningDeaths?: number | null;
  fosteredIn?: number | null;
  fosteredOut?: number | null;
  actualFarrowDate?: string | null;
  avgBirthWeightKg: number | null;
  submitting: boolean;
  onSave: (params: { date: string; qty: string; avgWeightKg: string; deaths: string; notes: string }) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(todayDisplay());
  const [qty, setQty] = useState(
    bornAlive != null ? String(Math.max(bornAlive + (fosteredInCount ?? 0) - (fosteredOutCount ?? 0) - (preWeaningDeaths ?? 0), 0)) : '',
  );
  const [deaths, setDeaths] = useState(preWeaningDeaths ? String(preWeaningDeaths) : '');
  const [avgWeightKg, setAvgWeightKg] = useState('');
  const [notes, setNotes] = useState('');

  const canSave = qty.trim() && !isNaN(parseInt(qty)) && parseInt(qty) > 0;

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar destete</Text>
      <Text style={s.fieldHint}>
        Pesá una muestra de lechones y registrá el promedio: orienta la clasificación en lotes de destete.
        {avgBirthWeightKg != null ? ` Peso al nacer: ${avgBirthWeightKg.toFixed(2)} kg.` : ''}
      </Text>
      <Text style={s.fieldLabel}>Fecha de destete (DD/MM/AAAA)</Text>
      <Input value={date} onChangeText={setDate} placeholder="DD/MM/AAAA" keyboardType="numeric" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Muertos durante la lactancia</Text>
      <Input keyboardType="number-pad" value={deaths} onChangeText={setDeaths} placeholder="0" editable={!submitting} className="font-mono" />
      {(fosteredInCount || fosteredOutCount) ? (
        <Text style={s.fieldHint}>
          Camada: {bornAlive ?? 0} nacidos vivos{fosteredInCount ? ` + ${fosteredInCount} recibidos` : ''}{fosteredOutCount ? ` − ${fosteredOutCount} cedidos` : ''}.
        </Text>
      ) : null}
      {actualFarrowDate && daysSince(actualFarrowDate) < 21 ? (
        <Text style={[s.fieldHint, { color: '#b45309' }]}>
          Destete temprano: la lactancia lleva {daysSince(actualFarrowDate)} días (lo normal es 21 a 28).
        </Text>
      ) : null}
      <Text style={s.fieldLabel}>Cantidad destetada *</Text>
      <Input keyboardType="number-pad" value={qty} onChangeText={setQty} placeholder="Ej: 10" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Peso promedio al destete (kg)</Text>
      <Input
        keyboardType="decimal-pad"
        value={avgWeightKg}
        onChangeText={setAvgWeightKg}
        placeholder="Ej: 7.2"
        editable={!submitting}
        className="font-mono"
      />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones del destete…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => onSave({ date, qty, avgWeightKg, deaths, notes })}
        submitting={submitting}
        disabled={!canSave}
        saveLabel="Registrar destete"
      />
    </View>
  );
}

// ── Loss form (pérdida reproductiva) ──────────────────────────────────────────

export function LossForm({
  submitting, onSave, onCancel,
}: {
  submitting: boolean;
  onSave: (type: ReproLossType, notes: string) => void;
  onCancel: () => void;
}) {
  const [type, setType] = useState<ReproLossType | null>(null);
  const [notes, setNotes] = useState('');
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Registrar pérdida</Text>
      <Text style={s.fieldHint}>
        La madre queda sin ciclo y desde hoy cuenta como días vacía. Si la madre murió, usa «Baja».
      </Text>
      <Text style={s.fieldLabel}>¿Qué pasó? *</Text>
      <View style={s.chipRow}>
        {REPRO_LOSS_TYPES.map((t) => (
          <Pressable key={t} style={[s.chip, type === t && s.chipSelected]} onPress={() => setType(t)} disabled={submitting}>
            <Text style={[s.chipText, type === t && s.chipTextSelected]}>{REPRO_LOSS_LABELS[t]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => type && onSave(type, notes)}
        submitting={submitting}
        disabled={type == null}
        saveLabel="Registrar pérdida"
      />
    </View>
  );
}

// ── Piglet death form (muerte en lactancia) ───────────────────────────────────

const PIGLET_CAUSES: MortalityCause[] = ['CRUSHING', 'LOW_WEIGHT', 'DISEASE', 'BIRTH', 'ACCIDENT', 'UNKNOWN', 'OTHER'];

export function PigletDeathForm({
  available, alreadyDead, submitting, onSave, onCancel,
}: {
  /** Lechones vivos que le quedan a la camada. */
  available: number;
  alreadyDead: number;
  submitting: boolean;
  onSave: (count: string, cause: MortalityCause, notes: string) => void;
  onCancel: () => void;
}) {
  const [count, setCount] = useState('1');
  const [cause, setCause] = useState<MortalityCause>('CRUSHING');
  const [notes, setNotes] = useState('');
  const qty = parseInt(count);
  const valid = !isNaN(qty) && qty > 0 && qty <= available;
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Murió un lechón</Text>
      <Text style={s.fieldHint}>
        La camada tiene {available} lechones vivos{alreadyDead ? ` (ya murieron ${alreadyDead} en esta lactancia)` : ''}. Se descuentan al destetar.
      </Text>
      <Text style={s.fieldLabel}>Cantidad *</Text>
      <View style={s.chipRow}>
        {[1, 2, 3].filter((n) => n <= available).map((n) => (
          <Pressable key={n} style={[s.chip, count === String(n) && s.chipSelected]} onPress={() => setCount(String(n))} disabled={submitting}>
            <Text style={[s.chipText, count === String(n) && s.chipTextSelected]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <Input keyboardType="number-pad" value={count} onChangeText={setCount} placeholder="1" editable={!submitting} className="font-mono" />
      {!isNaN(qty) && qty > available ? <Text style={[s.fieldHint, { color: '#dc2626' }]}>La camada tiene {available} lechones.</Text> : null}
      <Text style={s.fieldLabel}>Causa</Text>
      <View style={s.chipRow}>
        {PIGLET_CAUSES.map((c) => (
          <Pressable key={c} style={[s.chip, cause === c && s.chipSelected]} onPress={() => setCause(c)} disabled={submitting}>
            <Text style={[s.chipText, cause === c && s.chipTextSelected]}>{MORTALITY_CAUSE_LABELS[c]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Ej: diarrea amarilla, nació débil…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => onSave(count, cause, notes)}
        submitting={submitting}
        disabled={!valid}
        saveLabel="Registrar"
      />
    </View>
  );
}

// ── Foster form (nodriza) ─────────────────────────────────────────────────────

export function FosterForm({
  farmId, token, motherId, available, submitting, onSave, onCancel,
}: {
  farmId: string;
  token: string;
  motherId: string;
  /** Lechones que todavía tiene la camada de esta madre. */
  available: number;
  submitting: boolean;
  onSave: (nurseId: string, count: string) => void;
  onCancel: () => void;
}) {
  const [nurses, setNurses] = useState<AnimalRow[] | null>(null);
  const [nurseId, setNurseId] = useState<string | null>(null);
  const [count, setCount] = useState('');

  useEffect(() => {
    let alive = true;
    void listMothers(token, farmId)
      .then((rows) => {
        if (!alive) return;
        setNurses(
          rows.filter(
            (m) => m.id !== motherId && m.status === 'ALIVE' && m.reproductiveCycles?.some((c) => c.status === 'LACTATING'),
          ),
        );
      })
      .catch(() => alive && setNurses([]));
    return () => { alive = false; };
  }, [token, farmId, motherId]);

  const qty = parseInt(count);
  const valid = nurseId != null && !isNaN(qty) && qty > 0 && qty <= available;

  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Pasar lechones a una nodriza</Text>
      <Text style={s.fieldHint}>La camada tiene {available} lechones. La madre que los recibe debe estar en lactancia.</Text>
      <Text style={s.fieldLabel}>Madre que los recibe *</Text>
      {nurses == null ? (
        <ActivityIndicator color="#94a3b8" />
      ) : nurses.length === 0 ? (
        <Text style={s.fieldHint}>No hay otra madre en lactancia.</Text>
      ) : (
        <View style={s.chipRow}>
          {nurses.map((m) => (
            <Pressable key={m.id} style={[s.chip, nurseId === m.id && s.chipSelected]} onPress={() => setNurseId(m.id)} disabled={submitting}>
              <Text style={[s.chipText, nurseId === m.id && s.chipTextSelected]}>{m.earTag}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={s.fieldLabel}>Cantidad de lechones *</Text>
      <Input keyboardType="number-pad" value={count} onChangeText={setCount} placeholder="Ej: 3" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => nurseId && onSave(nurseId, count)}
        submitting={submitting}
        disabled={!valid}
        saveLabel="Pasar lechones"
      />
    </View>
  );
}

// ── Pregnancy check form ─────────────────────────────────────────────────────

export function PregnancyCheckForm({
  submitting, onSave, onCancel,
}: {
  submitting: boolean;
  onSave: (params: { date: string; method: PregnancyCheckMethod; confirmed: boolean; notes: string }) => void;
  onCancel: () => void;
}) {
  const [method, setMethod] = useState<PregnancyCheckMethod>('ULTRASOUND');
  const [confirmed, setConfirmed] = useState<boolean | null>(null);
  const [date, setDate] = useState(todayDisplay());
  const [notes, setNotes] = useState('');
  const methods = Object.keys(PREGNANCY_CHECK_LABELS) as PregnancyCheckMethod[];
  return (
    <View style={s.formSection}>
      <Text style={s.formTitle}>Diagnóstico de preñez</Text>
      <Text style={s.fieldLabel}>Método</Text>
      <View style={s.chipRow}>
        {methods.map((m) => (
          <Pressable key={m} style={[s.chip, method === m && s.chipSelected]} onPress={() => setMethod(m)}>
            <Text style={[s.chipText, method === m && s.chipTextSelected]}>{PREGNANCY_CHECK_LABELS[m]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.fieldLabel}>Resultado</Text>
      <View style={s.chipRow}>
        {([true, false] as const).map((v) => (
          <Pressable key={String(v)} style={[s.chip, confirmed === v && s.chipSelected]} onPress={() => setConfirmed(v)}>
            <Text style={[s.chipText, confirmed === v && s.chipTextSelected]}>{v ? 'Preñada' : 'Vacía'}</Text>
          </Pressable>
        ))}
      </View>
      {confirmed === false && <Text style={s.fieldHint}>El ciclo se cierra como fallido (no preñada) y la madre queda lista para un nuevo servicio.</Text>}
      <Text style={s.fieldLabel}>Fecha (DD/MM/AAAA)</Text>
      <Input value={date} onChangeText={setDate} placeholder="DD/MM/AAAA" keyboardType="numeric" editable={!submitting} className="font-mono" />
      <Text style={s.fieldLabel}>Notas (opcional)</Text>
      <Input value={notes} onChangeText={setNotes} placeholder="Observaciones…" editable={!submitting} className="font-mono" />
      <FormActions
        onCancel={onCancel}
        onSave={() => confirmed !== null && onSave({ date, method, confirmed, notes })}
        submitting={submitting}
        disabled={confirmed === null}
        saveLabel="Guardar diagnóstico"
      />
    </View>
  );
}
