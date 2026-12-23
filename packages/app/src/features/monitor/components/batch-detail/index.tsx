import { isFeatureOn } from '@/features/auth';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useKeyboardHeight } from '@/common/hooks/use-keyboard-open';
import { C, Spacing } from '@/common/constants/theme';
import { canPerform, useActiveRole } from '@/features/auth';
import type { BatchRow, PenRow } from '../../types';
import { FoodTab } from './food-tab';
import {
  BatchWeightForm, CloseBatchForm, FoodForm, MortalityForm, MoveBatchForm, ObservationForm, SplitBatchForm, TreatmentForm,
} from './forms';
import { BackToDetail, Badge, DetailHeader, DetailTabs, SectionTitle, ErrorBanner, s, SuccessBanner, type ActiveTab } from './shared';
import { SummaryTab } from './summary-tab';
import { useBatchDetail } from './use-batch-detail';
import { WeightsTab } from './weights-tab';

const TABS: { value: ActiveTab; label: string }[] = [{ value: 'resumen', label: 'Resumen' }, { value: 'pesos', label: 'Pesos' }, { value: 'alimento', label: 'Alimento' }];

export function BatchDetail({
  batch: basic,
  pen,
  farmId,
  token,
  onClose,
  onDataChanged,
  onActionStart,
  onActionEnd,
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('resumen');
  const keyboard = useKeyboardHeight();
  const role = useActiveRole();
  const permissions = {
    weight: canPerform(role, 'record_weight'),
    food: canPerform(role, 'record_food') && isFeatureOn('feedBags'),
    treatment: canPerform(role, 'apply_treatment'),
    observation: canPerform(role, 'record_observation'),
    move: canPerform(role, 'change_pen'),
    baja: canPerform(role, 'discard_animal'),
    close: canPerform(role, 'close_batch'),
  };

  const {
    batch, weights, loading, todayFood,
    activeAction, submitting, successMsg, errorMsg,
    activateAction, goBackToMain, deactivateAction,
    handleWeight, handleBaja, handleFood, handleTreatment, handleTreatmentPlan, handleObservation, handleMove, handleSplit, handleClose,
  } = useBatchDetail({ batch: basic, pen, farmId, token, onClose, onDataChanged, onActionStart, onActionEnd });

  const currentQty = batch?.currentQuantity ?? basic.currentQuantity;

  return (
    <BottomSheetScrollView contentContainerStyle={[s.scroll, keyboard > 0 && { paddingBottom: keyboard + 24 }]} keyboardShouldPersistTaps="handled">
      <DetailHeader
        title={basic.code}
        subtitle={`Jaula ${pen.code} · fila ${pen.row}, columna ${pen.col}`}
        badge={<Badge label="Lote activo" bg={C.primarySoft} text={C.primary} />}
      />

      {successMsg && <SuccessBanner msg={successMsg} />}
      {errorMsg && <ErrorBanner msg={errorMsg} />}

      {loading ? (
        <ActivityIndicator size="large" color={C.textSubtle} style={{ marginVertical: Spacing.five }} />
      ) : activeAction.kind === 'none' ? (
        <>
          <DetailTabs<ActiveTab> active={activeTab} onChange={setActiveTab} tabs={TABS} />

          {activeTab === 'resumen' && (
            <SummaryTab batch={batch} basic={basic} todayFood={todayFood} onAction={activateAction} permissions={permissions} />
          )}

          {activeTab === 'pesos' && (
            <>
              <SectionTitle title="Historial de pesos" />
              <WeightsTab weights={weights} />
            </>
          )}

          {activeTab === 'alimento' && (
            <FoodTab todayFood={todayFood} token={token} farmId={farmId} penId={pen.id} />
          )}
        </>
      ) : (
        <>
          <BackToDetail onPress={goBackToMain} disabled={submitting} />

          {activeAction.kind === 'weight' ? (
            <BatchWeightForm submitting={submitting} onSave={handleWeight} onCancel={deactivateAction} />
          ) : activeAction.kind === 'baja' ? (
            <MortalityForm currentQuantity={currentQty} submitting={submitting} onSave={handleBaja} onCancel={deactivateAction} />
          ) : activeAction.kind === 'food' ? (
            <FoodForm farmId={farmId} token={token} penId={pen.id} batchId={basic.id} submitting={submitting} onSave={handleFood} onCancel={deactivateAction} />
          ) : activeAction.kind === 'treatment' ? (
            <TreatmentForm farmId={farmId} token={token} batchId={basic.id} submitting={submitting} onSave={handleTreatment} onPlan={handleTreatmentPlan} onCancel={deactivateAction} />
          ) : activeAction.kind === 'observation' ? (
            <ObservationForm submitting={submitting} onSave={handleObservation} onCancel={deactivateAction} />
          ) : activeAction.kind === 'split' ? (
            <SplitBatchForm currentQuantity={currentQty} submitting={submitting} onSave={(q, w, n) => void handleSplit(q, w, n)} onCancel={deactivateAction} />
          ) : activeAction.kind === 'close' ? (
            <CloseBatchForm currentQuantity={currentQty} submitting={submitting} onSave={(n) => void handleClose(n)} onCancel={deactivateAction} />
          ) : activeAction.kind === 'move' ? (
            <MoveBatchForm farmId={farmId} token={token} pen={pen} currentBarnId={basic.pen?.barnId} submitting={submitting} onSave={(envId, penId, notes) => void handleMove(envId, penId, notes)} onCancel={deactivateAction} />
          ) : null}
        </>
      )}

      <View style={{ height: Spacing.five }} />
    </BottomSheetScrollView>
  );
}
