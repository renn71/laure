import type { MortalityCause } from '../../types';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { QueuedOfflineError } from '@/features/offline/lib/outbox';

import { postObservation } from '@/features/observations/lib/api';
import type { ObservationType } from '@/features/observations/types';
import {
  addBatchWeight,
  applyBatchTreatment,
  createTreatmentPlan,
  attachTreatmentPhoto,
  getBatchWeights,
  getFullBatch,
  listPenFoodToday,
  closeBatch,
  recordBatchMortality,
  splitBatch,
  recordFoodConsumption,
  transferBatch,
} from '../../lib/api';
import type {
  BatchRow, BatchWeightRecord, FoodConsumptionRecord, FullBatchRow, PenRow,
} from '../../types';
import type { PlanInput } from '../treatment-plan-fields';
import { todayISO } from './shared';

export type ActiveAction =
  | { kind: 'none' }
  | { kind: 'weight' }
  | { kind: 'baja' }
  | { kind: 'food' }
  | { kind: 'treatment' }
  | { kind: 'observation' }
  | { kind: 'move' }
  | { kind: 'split' }
  | { kind: 'close' };

export function useBatchDetail({
  batch: basic, pen, farmId, token, onClose, onDataChanged, onActionStart, onActionEnd,
}: {
  batch: BatchRow;
  pen: PenRow;
  farmId: string;
  token: string;
  onClose: () => void;
  onDataChanged?: () => void;
  onActionStart: () => void;
  onActionEnd: () => void;
}) {
  const [batch, setBatch] = useState<FullBatchRow | null>(null);
  const [weights, setWeights] = useState<BatchWeightRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [todayFood, setTodayFood] = useState<FoodConsumptionRecord[]>([]);
  const [activeAction, setActiveAction] = useState<ActiveAction>({ kind: 'none' });
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayDateISO = new Date().toISOString().slice(0, 10);

  const loadTodayFood = useCallback(async () => {
    try {
      setTodayFood(await listPenFoodToday(token, farmId, pen.id, todayDateISO));
    } catch {
      // non-critical
    }
  }, [token, farmId, pen.id, todayDateISO]);

  const loadBatch = useCallback(async () => {
    const [b, w] = await Promise.all([
      getFullBatch(token, farmId, basic.id),
      getBatchWeights(token, farmId, basic.id),
    ]);
    setBatch(b);
    setWeights(w);
  }, [token, farmId, basic.id]);

  useEffect(() => {
    void loadBatch().finally(() => setLoading(false));
    void loadTodayFood();
  }, [loadBatch, loadTodayFood]);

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
      if (e instanceof QueuedOfflineError) {
        showSuccess('Guardado sin conexión — se enviará solo al volver la señal');
        deactivateAction();
      } else {
        showError(e instanceof Error ? e.message : 'Error al guardar');
      }
    } finally {
      setSubmitting(false);
    }
  }

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleWeight(avgKg: string, sampleCount: string, notes: string) {
    await withSubmit(async () => {
      await addBatchWeight(token, farmId, basic.id, {
        avgWeightKg: parseFloat(avgKg),
        quantity: sampleCount.trim() ? parseInt(sampleCount) : undefined,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
      });
      await loadBatch();
      showSuccess('Peso registrado');
      deactivateAction();
    });
  }

  async function handleBaja(count: string, notes: string, cause?: MortalityCause) {
    await withSubmit(async () => {
      await recordBatchMortality(token, farmId, basic.id, {
        count: parseInt(count),
        cause,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
      });
      await loadBatch();
      onDataChanged?.();
      showSuccess(`Baja registrada: ${count} animal${parseInt(count) === 1 ? '' : 'es'}`);
      deactivateAction();
    });
  }

  async function handleFood(bagId: string, kg: string, notes: string) {
    await withSubmit(async () => {
      await recordFoodConsumption(token, farmId, bagId, {
        quantityKg: parseFloat(kg),
        penId: pen.id,
        batchId: basic.id,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
      });
      void loadTodayFood();
      showSuccess('Alimento registrado');
      deactivateAction();
    });
  }

  async function handleTreatmentPlan(itemId: string, dose: string, diagnosis: string, notes: string, plan: PlanInput) {
    await withSubmit(async () => {
      await createTreatmentPlan(token, farmId, {
        itemId,
        batchId: basic.id,
        dose: parseFloat(dose),
        applications: plan.applications,
        intervalDays: plan.intervalDays,
        startDate: new Date().toISOString(),
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        prescribedBy: plan.prescribedBy,
      });
      showSuccess(`Tratamiento programado: ${plan.applications} dosis, la primera en Mis tareas`);
      deactivateAction();
    });
  }

  async function handleTreatment(itemId: string, qty: string, diagnosis: string, notes: string, warehouseId?: string, photo?: string | null) {
    await withSubmit(async () => {
      const movement = await applyBatchTreatment(token, farmId, itemId, {
        quantity: parseFloat(qty),
        batchId: basic.id,
        diagnosis: diagnosis.trim() || undefined,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
        ...(warehouseId ? { warehouseId } : {}),
      });
      if (photo && movement?.id) {
        try {
          await attachTreatmentPhoto(token, farmId, movement.id, photo);
        } catch {
          showError('El tratamiento se guardó, pero la foto no se pudo subir');
        }
      }
      showSuccess('Tratamiento registrado');
      deactivateAction();
    });
  }

  async function handleObservation(type: string, notes: string) {
    await withSubmit(async () => {
      await postObservation(token, {
        farmId,
        penId: pen.id,
        type: type as ObservationType,
        notes: notes.trim() || undefined,
        recordedAt: todayISO(),
      });
      showSuccess('Observación registrada');
      deactivateAction();
    });
  }

  async function handleMove(environmentId: string, penId: string | undefined, notes: string) {
    await withSubmit(async () => {
      await transferBatch(token, farmId, basic.id, {
        environmentId,
        penId,
        notes: notes.trim() || undefined,
      });
      onDataChanged?.();
      showSuccess(penId ? 'Lote transferido a nueva jaula' : 'Lote transferido — asigná jaula desde el monitor');
      deactivateAction();
      setTimeout(() => onClose(), 1500);
    });
  }

  async function handleSplit(quantity: string, avgKg: string, notes: string) {
    await withSubmit(async () => {
      const created = await splitBatch(token, farmId, basic.id, {
        quantity: parseInt(quantity),
        avgWeightKg: avgKg.trim() ? parseFloat(avgKg) : undefined,
        notes: notes.trim() || undefined,
      });
      await loadBatch();
      onDataChanged?.();
      showSuccess(`Lote dividido — nuevo lote ${created.code}; asignale jaula desde el monitor`);
      deactivateAction();
    });
  }

  async function handleClose(notes: string) {
    await withSubmit(async () => {
      await closeBatch(token, farmId, basic.id, { status: 'CLOSED', notes: notes.trim() || undefined });
      onDataChanged?.();
      showSuccess('Lote cerrado');
      deactivateAction();
      setTimeout(() => onClose(), 1500);
    });
  }

  return {
    batch, weights, loading, todayFood,
    activeAction, submitting, successMsg, errorMsg,
    activateAction, goBackToMain, deactivateAction,
    handleWeight, handleBaja, handleFood, handleTreatment, handleTreatmentPlan, handleObservation, handleMove, handleSplit, handleClose,
  };
}
