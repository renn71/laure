import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { postObservation } from '@/features/observations/lib/api';
import type { ObservationType } from '@/features/observations/types';
import {
  addAnimalWeight,
  applyTreatment,
  createCycle,
  getActiveCycle,
  getAnimalDetail,
  getAnimalWeights,
  listPenFoodToday,
  moveAnimal,
  patchCycle,
  recordFoodConsumption,
  transitionAnimalStatus,
} from '../../lib/api';
import type {
  AnimalRow,
  AnimalWeightRecord,
  BajaReason,
  FoodConsumptionRecord,
  FullAnimalRow,
  PenRow,
  ReproductiveCycle,
  ServiceType,
} from '../../types';
import { BAJA_REASON_LABELS } from '../../types';
import { todayISO, toISOFromLocal } from './shared';

export type ActiveAction =
  | { kind: 'none' }
  | { kind: 'weight' }
  | { kind: 'baja' }
  | { kind: 'move' }
  | { kind: 'treatment' }
  | { kind: 'food' }
  | { kind: 'observation' }
  | { kind: 'new-cycle' }
  | { kind: 'service' }
  | { kind: 'parto' }
  | { kind: 'destete' };

export function useMotherDetail({
  animal: basic, pen, farmId, token, onClose, onDataChanged, onActionStart, onActionEnd,
}: {
  animal: AnimalRow;
  pen: PenRow;
  farmId: string;
  token: string;
  onClose: () => void;
  onDataChanged?: () => void;
  onActionStart: () => void;
  onActionEnd: () => void;
}) {
  const [animal, setAnimal] = useState<FullAnimalRow | null>(null);
  const [weights, setWeights] = useState<AnimalWeightRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [cycle, setCycle] = useState<ReproductiveCycle | null>(null);
  const [cycleLoading, setCycleLoading] = useState(true);
  const [todayFood, setTodayFood] = useState<FoodConsumptionRecord[]>([]);
  const [activeAction, setActiveAction] = useState<ActiveAction>({ kind: 'none' });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayDateISO = new Date().toISOString().slice(0, 10);

  const loadTodayFood = useCallback(async () => {
    if (!pen.id) return;
    try {
      setTodayFood(await listPenFoodToday(token, farmId, pen.id, todayDateISO));
    } catch {
      // non-critical
    }
  }, [token, farmId, pen.id, todayDateISO]);

  const loadAnimal = useCallback(async () => {
    const [a, w] = await Promise.all([
      getAnimalDetail(token, farmId, basic.id),
      getAnimalWeights(token, farmId, basic.id),
    ]);
    setAnimal(a);
    setWeights(w);
  }, [token, farmId, basic.id]);

  const loadCycle = useCallback(async () => {
    setCycleLoading(true);
    try {
      setCycle(await getActiveCycle(token, farmId, basic.id));
    } catch {
      setCycle(null);
    } finally {
      setCycleLoading(false);
    }
  }, [token, farmId, basic.id]);

  useEffect(() => {
    void loadAnimal().finally(() => setLoading(false));
    void loadCycle();
    void loadTodayFood();
  }, [loadAnimal, loadCycle, loadTodayFood]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeAction.kind !== 'none') {
        setActiveAction({ kind: 'none' });
      } else {
        onClose();
      }
      return true;
    });
    return () => sub.remove();
  }, [activeAction.kind, onClose]);

  function showSuccess(msg: string) {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 2500);
  }

  function showError(msg: string) {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(null), 3000);
  }

  function activateAction(kind: ActiveAction['kind']) {
    setActiveAction({ kind });
    onActionStart();
  }

  function goBackToMain() {
    setActiveAction({ kind: 'none' });
  }

  function deactivateAction() {
    setActiveAction({ kind: 'none' });
    onActionEnd();
  }

  async function withSubmit(fn: () => Promise<void>) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await fn();
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSubmitting(false);
    }
  }

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleWeight(kg: string, notes: string) {
    await withSubmit(async () => {
      await addAnimalWeight(token, farmId, basic.id, { weight: parseFloat(kg), notes: notes.trim() || undefined, recordedAt: todayISO() });
      await loadAnimal();
      showSuccess('Peso registrado');
      deactivateAction();
    });
  }

  async function handleBaja(reason: BajaReason, notes: string) {
    await withSubmit(async () => {
      await transitionAnimalStatus(token, farmId, basic.id, { status: reason, notes: notes.trim() || undefined });
      onDataChanged?.();
      showSuccess(`Baja registrada: ${BAJA_REASON_LABELS[reason]}`);
      deactivateAction();
      setTimeout(() => onClose(), 1500);
    });
  }

  async function handleMove(penId: string, notes: string) {
    await withSubmit(async () => {
      await moveAnimal(token, farmId, basic.id, { penId, notes: notes.trim() || undefined });
      await loadAnimal();
      onDataChanged?.();
      showSuccess('Traslado registrado');
      deactivateAction();
    });
  }

  async function handleTreatment(itemId: string, qty: string, diagnosis: string, notes: string) {
    await withSubmit(async () => {
      await applyTreatment(token, farmId, itemId, {
        type: 'ANIMAL_TREATMENT',
        quantity: parseFloat(qty),
        animalId: basic.id,
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
      });
      showSuccess('Tratamiento registrado');
      deactivateAction();
    });
  }

  async function handleObservation(type: string, notes: string) {
    await withSubmit(async () => {
      await postObservation(token, {
        farmId,
        animalId: basic.id,
        penId: pen.id,
        type: type as ObservationType,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
      });
      showSuccess('Observación registrada');
      deactivateAction();
    });
  }

  async function handleFood(bagId: string, kg: string, notes: string) {
    await withSubmit(async () => {
      await recordFoodConsumption(token, farmId, bagId, { quantityKg: parseFloat(kg), penId: pen.id, notes: notes.trim() || undefined, recordedAt: todayISO() });
      void loadTodayFood();
      showSuccess('Alimento registrado');
      deactivateAction();
    });
  }

  async function handleNewCycle(notes: string) {
    await withSubmit(async () => {
      await createCycle(token, farmId, basic.id, { notes: notes.trim() || undefined });
      await loadCycle();
      showSuccess('Ciclo iniciado');
      deactivateAction();
    });
  }

  async function handleService(type: ServiceType, date: string, boarId: string | undefined, notes: string, penId: string | undefined) {
    if (!cycle) return;
    await withSubmit(async () => {
      await patchCycle(token, farmId, basic.id, cycle.id, {
        serviceDate: toISOFromLocal(date),
        serviceType: type,
        boarAnimalId: boarId ?? null,
        notes: notes.trim() || undefined,
      });
      if (penId) {
        await moveAnimal(token, farmId, basic.id, { penId, notes: 'Traslado a reproducción por servicio' });
      }
      await loadAnimal();
      await loadCycle();
      onDataChanged?.();
      showSuccess('Servicio registrado — ciclo en Gestación');
      deactivateAction();
    });
  }

  async function handleParto(params: { date: string; time: string; alive: string; dead: string; avgWeightKg: string; notes: string }) {
    if (!cycle) return;
    await withSubmit(async () => {
      const [d, m, y] = params.date.split('/');
      const [hh, mm] = params.time.split(':');
      const farrowDate = new Date(
        Number(y), Number(m) - 1, Number(d),
        Number(hh) || 0, Number(mm) || 0,
      );
      await patchCycle(token, farmId, basic.id, cycle.id, {
        actualFarrowDate: isNaN(farrowDate.getTime()) ? toISOFromLocal(params.date) : farrowDate.toISOString(),
        bornAlive: parseInt(params.alive),
        bornDead: params.dead.trim() ? parseInt(params.dead) : undefined,
        avgBirthWeightKg: params.avgWeightKg.trim() ? parseFloat(params.avgWeightKg) : undefined,
        notes: params.notes.trim() || undefined,
      });
      await loadCycle();
      showSuccess('Nacimiento registrado — ciclo en Lactancia');
      deactivateAction();
    });
  }

  async function handleDestete(params: { date: string; qty: string; avgWeightKg: string; notes: string }) {
    if (!cycle) return;
    await withSubmit(async () => {
      await patchCycle(token, farmId, basic.id, cycle.id, {
        weaningDate: toISOFromLocal(params.date),
        weanedCount: parseInt(params.qty),
        avgWeaningWeightKg: params.avgWeightKg.trim() ? parseFloat(params.avgWeightKg) : undefined,
        notes: params.notes.trim() || undefined,
      });
      await loadCycle();
      showSuccess('Destete registrado — creá los lotes desde la sala de destete');
      deactivateAction();
    });
  }

  return {
    animal, weights, loading, cycle, cycleLoading, todayFood, todayDateISO,
    activeAction, submitting, successMsg, errorMsg,
    activateAction, goBackToMain, deactivateAction,
    handleWeight, handleBaja, handleMove, handleTreatment, handleObservation,
    handleFood, handleNewCycle, handleService, handleParto, handleDestete,
  };
}
