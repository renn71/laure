import { SheetScroll } from '@/components/ui/sheet';
import { isFeatureOn } from '@/features/auth';
import { useState } from 'react';
import { ActivityIndicator, LogBox, View } from 'react-native';

import { C, Spacing } from '@/common/constants/theme';
import { canPerform, useActiveRole } from '@/features/auth';
import type { AnimalRow, PenRow } from '../../types';
import { CyclesTab } from './cycles-tab';
import { FoodTab } from './food-tab';
import {
  BajaForm, DesteteForm, FoodForm, FosterForm, LossForm, PigletDeathForm, MoveForm, NewCycleForm, ObservationForm, PregnancyCheckForm,
  PartoForm, ServiceForm, TreatmentForm, WeightForm,
} from './forms';
import { BackToDetail, DetailHeader, DetailTabs, SectionTitle, ErrorBanner, s, StatusBadge, SuccessBanner, type ActiveTab } from './shared';
import { SummaryTab } from './summary-tab';
import { useMotherDetail } from './use-mother-detail';
import { WeightsTab } from './weights-tab';

LogBox.ignoreLogs([
  '[Reanimated] Tried to dispatch command "scrollTo"',
  "Couldn't find the scrollable node handle id",
  'SafeAreaView has been deprecated',
]);

const TABS: { value: ActiveTab; label: string }[] = [{ value: 'resumen', label: 'Resumen' }, { value: 'ciclos', label: 'Ciclos' }, { value: 'pesos', label: 'Pesos' }, { value: 'alimento', label: 'Alimento' }];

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
  const seeFood = canPerform(role, 'view_food') && isFeatureOn('feedBags');
  const permissions = {
    weight: canPerform(role, 'weigh_animal'),
    food: canPerform(role, 'record_food') && isFeatureOn('feedBags'),
    treatment: canPerform(role, 'apply_treatment'),
    observation: canPerform(role, 'record_observation'),
    move: canPerform(role, 'move_animal'),
    baja: canPerform(role, 'discard_animal'),
    cycles: canPerform(role, 'record_cycles'),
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
    <SheetScroll style={s.scroll}>
      <DetailHeader
        onClose={onClose}
        title={basic.earTag}
        subtitle={`Jaula ${pen.code} · fila ${pen.row}, columna ${pen.col}`}
        badge={<StatusBadge status={animalStatus} />}
      />

      {successMsg && <SuccessBanner msg={successMsg} />}
      {errorMsg && <ErrorBanner msg={errorMsg} />}

      {loading ? (
        <ActivityIndicator size="large" color={C.textSubtle} style={{ marginVertical: Spacing.five }} />
      ) : activeAction.kind === 'none' ? (
        <>
          <DetailTabs<ActiveTab> active={activeTab} onChange={setActiveTab} tabs={TABS.filter((t) => t.value !== 'alimento' || seeFood)} />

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
              <SectionTitle title="Ciclos" />
              <CyclesTab token={token} farmId={farmId} animalId={basic.id} />
            </>
          )}

          {activeTab === 'pesos' && (
            <>
              <SectionTitle title="Historial de pesos" />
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
          <BackToDetail onPress={goBackToMain} disabled={submitting} />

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
          ) : activeAction.kind === 'parto' && cycle ? (
            <PartoForm cycleId={cycle.id} submitting={submitting} onSave={handleParto} onCancel={deactivateAction} />
          ) : activeAction.kind === 'destete' && cycle ? (
            <DesteteForm
              cycleId={cycle.id}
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
    </SheetScroll>
  );
}
