import { isFeatureOn } from '@/features/auth';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, LogBox, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import { canPerform, useActiveRole } from '@/features/auth';
import type { AnimalRow, PenRow } from '../../types';
import { ANIMAL_STATUS_LABELS } from '../../types';
import { CyclesTab } from './cycles-tab';
import { FoodTab } from './food-tab';
import {
  BajaForm, DesteteForm, FoodForm, FosterForm, LossForm, PigletDeathForm, MoveForm, NewCycleForm, ObservationForm, PregnancyCheckForm,
  PartoForm, ServiceForm, TreatmentForm, WeightForm,
} from './forms';
import { Divider, ErrorBanner, s, StatusBadge, SuccessBanner, TabBar, type ActiveTab } from './shared';
import { SummaryTab } from './summary-tab';
import { useMotherDetail } from './use-mother-detail';
import { WeightsTab } from './weights-tab';

LogBox.ignoreLogs([
  '[Reanimated] Tried to dispatch command "scrollTo"',
  "Couldn't find the scrollable node handle id",
  'SafeAreaView has been deprecated',
]);

export function MotherDetail({
  animal: basic,
  pen,
  farmId,
  token,
  onClose,
  onDataChanged,
  onActionStart,
  onActionEnd,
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
  const [activeTab, setActiveTab] = useState<ActiveTab>('resumen');
  const role = useActiveRole();
  const permissions = {
    weight: canPerform(role, 'record_weight'),
    food: canPerform(role, 'record_food') && isFeatureOn('feedBags'),
    treatment: canPerform(role, 'apply_treatment'),
    observation: canPerform(role, 'record_observation'),
    move: canPerform(role, 'change_pen'),
    baja: canPerform(role, 'discard_animal'),
  };

  const {
    animal, weights, loading, cycle, cycleLoading, todayFood, todayDateISO,
    activeAction, submitting, successMsg, errorMsg,
    activateAction, goBackToMain, deactivateAction,
    handleWeight, handleBaja, handleMove, handleTreatment, handleTreatmentPlan, handleObservation,
    handleFood, handleNewCycle, handlePregnancyCheck, handleService, handleParto, handleDestete, handleLoss, handleFoster, handlePigletDeath,
  } = useMotherDetail({ animal: basic, pen, farmId, token, onClose, onDataChanged, onActionStart, onActionEnd });

  const animalStatus = animal?.status ?? basic.status;

  return (
    <BottomSheetScrollView contentContainerStyle={s.scroll}>
      <View style={s.header}>
        <StatusBadge status={animalStatus} label={ANIMAL_STATUS_LABELS[animalStatus]} />
        <Text style={s.title}>{basic.earTag}</Text>
        <Text style={s.subtitle}>Jaula: {pen.code} · F{pen.row} C{pen.col}</Text>
      </View>

      {successMsg && <SuccessBanner msg={successMsg} />}
      {errorMsg && <ErrorBanner msg={errorMsg} />}

      {loading ? (
        <ActivityIndicator size="large" color="#94a3b8" style={{ marginVertical: Spacing.five }} />
      ) : activeAction.kind === 'none' ? (
        <>
          <TabBar active={activeTab} onChange={setActiveTab} />

          {activeTab === 'resumen' && (
            <SummaryTab
              animal={animal}
              weights={weights}
              todayFood={todayFood}
              cycle={cycle}
              cycleLoading={cycleLoading}
              animalStatus={animalStatus}
              onAction={activateAction}
              permissions={permissions}
            />
          )}

          {activeTab === 'ciclos' && (
            <>
              <Divider title="CICLOS REPRODUCTIVOS" />
              <CyclesTab token={token} farmId={farmId} animalId={basic.id} />
            </>
          )}

          {activeTab === 'pesos' && (
            <>
              <Divider title="HISTORIAL DE PESOS" />
              <WeightsTab weights={weights} />
            </>
          )}

          {activeTab === 'alimento' && (
            <FoodTab
              todayFood={todayFood}
              token={token}
              farmId={farmId}
              penId={pen.id}
              todayDateISO={todayDateISO}
            />
          )}
        </>
      ) : (
        <>
          <Pressable style={s.formBackBtn} onPress={goBackToMain} disabled={submitting}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' } as SymbolViewProps['name']} size={16} tintColor="#0f172a" />
            <Text style={s.formBackText}>Volver</Text>
          </Pressable>

          {activeAction.kind === 'weight' ? (
            <WeightForm submitting={submitting} onSave={handleWeight} onCancel={deactivateAction} />
          ) : activeAction.kind === 'baja' ? (
            <BajaForm submitting={submitting} onSave={handleBaja} onCancel={deactivateAction} />
          ) : activeAction.kind === 'move' ? (
            <MoveForm farmId={farmId} token={token} pen={pen} currentBarnId={basic.pen?.barnId} submitting={submitting} onSave={handleMove} onCancel={deactivateAction} />
          ) : activeAction.kind === 'food' ? (
            <FoodForm farmId={farmId} token={token} penId={pen.id} lactating={cycle?.status === 'LACTATING'} submitting={submitting} onSave={handleFood} onCancel={deactivateAction} />
          ) : activeAction.kind === 'treatment' ? (
            <TreatmentForm farmId={farmId} token={token} animalId={basic.id} submitting={submitting} onSave={handleTreatment} onPlan={handleTreatmentPlan} onCancel={deactivateAction} />
          ) : activeAction.kind === 'observation' ? (
            <ObservationForm submitting={submitting} onSave={handleObservation} onCancel={deactivateAction} />
          ) : activeAction.kind === 'new-cycle' ? (
            <NewCycleForm submitting={submitting} onSave={handleNewCycle} onCancel={deactivateAction} />
          ) : activeAction.kind === 'service' ? (
            <ServiceForm farmId={farmId} token={token} submitting={submitting} onSave={handleService} onCancel={deactivateAction} />
          ) : activeAction.kind === 'service-repeat' ? (
            <ServiceForm farmId={farmId} token={token} submitting={submitting} onSave={handleService} onCancel={deactivateAction} repeat />
          ) : activeAction.kind === 'pregnancy-check' ? (
            <PregnancyCheckForm submitting={submitting} onSave={(p) => void handlePregnancyCheck(p)} onCancel={deactivateAction} />
          ) : activeAction.kind === 'parto' ? (
            <PartoForm submitting={submitting} onSave={(p) => handleParto(p)} onCancel={deactivateAction} />
          ) : activeAction.kind === 'destete' && cycle ? (
            <DesteteForm
              bornAlive={cycle.bornAlive}
              fosteredIn={cycle.fosteredIn}
              fosteredOut={cycle.fosteredOut}
              actualFarrowDate={cycle.actualFarrowDate}
              avgBirthWeightKg={cycle.avgBirthWeightKg}
              preWeaningDeaths={cycle.preWeaningDeaths}
              submitting={submitting}
              onSave={handleDestete}
              onCancel={deactivateAction}
            />
          ) : activeAction.kind === 'loss' ? (
            <LossForm submitting={submitting} onSave={(t, n) => void handleLoss(t, n)} onCancel={deactivateAction} />
          ) : activeAction.kind === 'foster' && cycle ? (
            <FosterForm
              farmId={farmId}
              token={token}
              motherId={basic.id}
              available={Math.max((cycle.bornAlive ?? 0) + (cycle.fosteredIn ?? 0) - (cycle.fosteredOut ?? 0) - (cycle.preWeaningDeaths ?? 0), 0)}
              submitting={submitting}
              onSave={(id, c) => void handleFoster(id, c)}
              onCancel={deactivateAction}
            />
          ) : activeAction.kind === 'piglet-death' && cycle ? (
            <PigletDeathForm
              available={Math.max((cycle.bornAlive ?? 0) + (cycle.fosteredIn ?? 0) - (cycle.fosteredOut ?? 0) - (cycle.preWeaningDeaths ?? 0), 0)}
              alreadyDead={cycle.preWeaningDeaths ?? 0}
              submitting={submitting}
              onSave={(c, cause, notes) => void handlePigletDeath(c, cause, notes)}
              onCancel={deactivateAction}
            />
          ) : null}
        </>
      )}

      <View style={{ height: Spacing.five }} />
    </BottomSheetScrollView>
  );
}
