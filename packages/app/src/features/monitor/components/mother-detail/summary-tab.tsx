import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui/text';
import type {
  AnimalWeightRecord, CycleStatus, FoodConsumptionRecord, FullAnimalRow, ReproductiveCycle,
} from '../../types';
import { REPRO_LOSS_LABELS, SERVICE_TYPE_LABELS } from '../../types';
import type { ActiveAction } from './use-mother-detail';
import {
  ActionButton, CycleBadge, daysSince, Divider, fmt, formatDate, InfoRow, s,
} from './shared';

// ── Cycle section ─────────────────────────────────────────────────────────────

export function CycleSection({
  cycle, loading, animalStatus, onAction,
}: {
  cycle: ReproductiveCycle | null;
  loading: boolean;
  animalStatus: string;
  onAction: (kind: ActiveAction['kind']) => void;
}) {
  if (animalStatus !== 'ALIVE') return null;

  const canStartNew = !cycle || cycle.status === 'WEANED' || cycle.status === 'FAILED';
  const cycleActionLabel: Record<CycleStatus, string> = {
    OPEN: 'Registrar servicio',
    GESTATING: 'Registrar parto',
    LACTATING: 'Registrar destete',
    WEANED: 'Iniciar nuevo ciclo',
    FAILED: 'Iniciar nuevo ciclo',
  };
  const cycleActionKind: Record<CycleStatus, ActiveAction['kind']> = {
    OPEN: 'service',
    GESTATING: 'parto',
    LACTATING: 'destete',
    WEANED: 'new-cycle',
    FAILED: 'new-cycle',
  };

  return (
    <>
      <Divider title="CICLO REPRODUCTIVO" />
      <View style={s.cycleSection}>
        {loading ? (
          <ActivityIndicator size="small" color="#94a3b8" style={{ alignSelf: 'flex-start' }} />
        ) : !cycle || (canStartNew && cycle.status !== 'OPEN' && cycle.status !== 'GESTATING' && cycle.status !== 'LACTATING') ? (
          <>
            {!cycle && <Text style={s.emptyText}>Sin ciclo activo.</Text>}
            {cycle && (
              <>
                <View style={s.cycleRow}>
                  <CycleBadge status={cycle.status} />
                  <Text style={s.cycleNum}>Ciclo #{cycle.cycleNumber}</Text>
                </View>
                {cycle.status === 'FAILED' && cycle.failureType ? (
                  <Text style={s.cycleInfo}>Pérdida: {REPRO_LOSS_LABELS[cycle.failureType]}</Text>
                ) : null}
                {cycle.weaningDate && (
                  <View style={s.dayStatRow}>
                    <View style={s.dayStat}>
                      <Text style={s.dayStatNum}>{daysSince(cycle.weaningDate)}</Text>
                      <Text style={s.dayStatLabel}>{'días desde\nel destete'}</Text>
                    </View>
                  </View>
                )}
              </>
            )}
            <ActionButton label="Iniciar nuevo ciclo" onPress={() => onAction('new-cycle')} />
          </>
        ) : cycle ? (
          <>
            <View style={s.cycleRow}>
              <CycleBadge status={cycle.status} />
              <Text style={s.cycleNum}>Ciclo #{cycle.cycleNumber}</Text>
            </View>
            {cycle.status === 'OPEN' && (
              <Text style={s.cycleInfo}>Sin servicio registrado.</Text>
            )}
            {cycle.status === 'GESTATING' && cycle.serviceDate && (() => {
              const daysGest = daysSince(cycle.serviceDate);
              const rem = cycle.expectedFarrowDate
                ? Math.floor((new Date(cycle.expectedFarrowDate).getTime() - Date.now()) / 86400000)
                : null;
              const isLate = rem != null && rem < 0;
              const isClose = rem != null && rem >= 0 && rem <= 5;
              return (
                <>
                  <Text style={s.cycleInfo}>
                    Servicio: {formatDate(cycle.serviceDate)}{cycle.serviceType ? ` · ${SERVICE_TYPE_LABELS[cycle.serviceType]}` : ''}
                  </Text>
                  <View style={s.dayStatRow}>
                    <View style={s.dayStat}>
                      <Text style={s.dayStatNum}>{daysGest}</Text>
                      <Text style={s.dayStatLabel}>{'días en\ngestación'}</Text>
                    </View>
                    {rem != null && (
                      <View style={[s.dayStat, isLate ? s.dayStatAlert : isClose ? s.dayStatWarn : null]}>
                        <Text style={[s.dayStatNum, isLate && { color: '#dc2626' }, isClose && !isLate && { color: '#d97706' }]}>
                          {Math.abs(rem)}
                        </Text>
                        <Text style={s.dayStatLabel}>
                          {isLate ? 'días de\nretraso' : 'días para\nel parto'}
                        </Text>
                      </View>
                    )}
                  </View>
                  {cycle.expectedFarrowDate && (
                    <Text style={s.cycleInfo}>Parto esperado: {formatDate(cycle.expectedFarrowDate)}</Text>
                  )}
                </>
              );
            })()}
            {cycle.status === 'LACTATING' && cycle.actualFarrowDate && (() => {
              const daysLact = daysSince(cycle.actualFarrowDate);
              const isOptimal = daysLact >= 21 && daysLact <= 28;
              const isLate = daysLact > 28;
              return (
                <>
                  <Text style={s.cycleInfo}>Parto: {formatDate(cycle.actualFarrowDate)}</Text>
                  <View style={s.dayStatRow}>
                    <View style={[s.dayStat, isLate ? s.dayStatAlert : isOptimal ? s.dayStatGood : null]}>
                      <Text style={[s.dayStatNum, isLate ? { color: '#dc2626' } : isOptimal ? { color: '#16a34a' } : {}]}>
                        {daysLact}
                      </Text>
                      <Text style={s.dayStatLabel}>{'días en\nlactancia'}</Text>
                    </View>
                    {isOptimal && (
                      <View style={[s.dayStat, s.dayStatGood]}>
                        <Text style={[s.dayStatNum, { color: '#16a34a', fontSize: 14, lineHeight: 18 }]}>{'Zona\nóptima'}</Text>
                        <Text style={s.dayStatLabel}>21 – 28 días</Text>
                      </View>
                    )}
                    {isLate && (
                      <View style={[s.dayStat, s.dayStatAlert]}>
                        <Text style={[s.dayStatNum, { color: '#dc2626', fontSize: 14, lineHeight: 18 }]}>{'Destete\nurgente'}</Text>
                        <Text style={s.dayStatLabel}>{`> 28 días`}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.cycleInfo}>
                    Nacidos vivos: {cycle.bornAlive ?? '—'}
                    {cycle.bornDead ? `  ·  Muertos: ${cycle.bornDead}` : ''}
                  </Text>
                  {cycle.bornAlive != null && (
                    <Text style={s.cycleInfo}>
                      Lechones al pie: {Math.max(cycle.bornAlive + (cycle.fosteredIn ?? 0) - (cycle.fosteredOut ?? 0) - (cycle.preWeaningDeaths ?? 0), 0)}
                      {cycle.preWeaningDeaths ? `  ·  Muertos en lactancia: ${cycle.preWeaningDeaths}` : ''}
                    </Text>
                  )}
                </>
              );
            })()}
            <ActionButton
              label={cycleActionLabel[cycle.status]}
              onPress={() => onAction(cycleActionKind[cycle.status])}
              primary
            />
            {cycle.status === 'GESTATING' && !cycle.pregnancyCheckDate && (
              <>
                <ActionButton label="Diagnóstico de preñez" onPress={() => onAction('pregnancy-check')} />
                <ActionButton label="Repetir servicio (IA)" onPress={() => onAction('service-repeat')} />
              </>
            )}
            {cycle.status === 'GESTATING' && cycle.pregnancyConfirmed && (
              <Text style={s.cycleInfo}>Preñez confirmada</Text>
            )}
            {(cycle.status === 'OPEN' || cycle.status === 'GESTATING') && (
              <ActionButton label="Registrar pérdida" onPress={() => onAction('loss')} danger />
            )}
            {cycle.status === 'LACTATING' && (
              <>
                <ActionButton label="Murió un lechón" onPress={() => onAction('piglet-death')} danger />
                <ActionButton label="Pasar lechones a una nodriza" onPress={() => onAction('foster')} />
              </>
            )}
          </>
        ) : null}
      </View>
    </>
  );
}

// ── Summary (resumen) tab ─────────────────────────────────────────────────────

export type SummaryTabPermissions = {
  weight: boolean;
  food: boolean;
  treatment: boolean;
  observation: boolean;
  move: boolean;
  baja: boolean;
};

export function SummaryTab({
  animal, weights, todayFood, cycle, cycleLoading, animalStatus, onAction, permissions,
}: {
  animal: FullAnimalRow | null;
  weights: AnimalWeightRecord[];
  todayFood: FoodConsumptionRecord[];
  cycle: ReproductiveCycle | null;
  cycleLoading: boolean;
  animalStatus: string;
  onAction: (kind: ActiveAction['kind']) => void;
  permissions: SummaryTabPermissions;
}) {
  return (
    <>
      <CycleSection cycle={cycle} loading={cycleLoading} animalStatus={animalStatus} onAction={onAction} />

      <Divider title="INFORMACIÓN" />
      <View style={s.block}>
        {animal?.breed && <InfoRow label="Raza" value={animal.breed} />}
        {animal?.birthDate && (() => {
          const totalDays = daysSince(animal.birthDate!);
          const months = Math.floor(totalDays / 30.44);
          const years = Math.floor(months / 12);
          const remM = months % 12;
          const ageStr = years > 0 ? `${years} año${years > 1 ? 's' : ''} ${remM} mes${remM !== 1 ? 'es' : ''}` : `${months} mes${months !== 1 ? 'es' : ''}`;
          return (
            <>
              <InfoRow label="Nacimiento" value={formatDate(animal.birthDate!)} />
              <InfoRow label="Edad" value={ageStr} />
            </>
          );
        })()}
        <InfoRow label="Último peso" value={fmt(animal?.weight)} />
        {weights.length > 0 && (() => {
          const last = [...weights].sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())[0];
          const d = daysSince(last.recordedAt);
          return <InfoRow label="Sin pesar" value={d === 0 ? 'Hoy' : `${d} día${d !== 1 ? 's' : ''}`} />;
        })()}
        {weights.length > 0 && <InfoRow label="Pesajes" value={`${weights.length} registros`} />}
        {animal?.notes && <InfoRow label="Notas" value={animal.notes} />}
      </View>

      {todayFood.length > 0 && (() => {
        const totalKg = todayFood.reduce((sum, c) => sum + c.quantityKg, 0);
        const lastTime = new Date(todayFood[0].recordedAt).toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
        return (
          <>
            <Divider title="ALIMENTO HOY" />
            <View style={s.block}>
              <InfoRow label="Total" value={`${totalKg.toFixed(1)} kg`} />
              <InfoRow label="Veces" value={String(todayFood.length)} />
              <InfoRow label="Última vez" value={lastTime} />
            </View>
          </>
        );
      })()}

      <Divider title="ACCIONES" />
      <View style={s.actionGrid}>
        <ActionButton symbol={{ ios: 'scalemass.fill', android: 'monitor_weight', web: 'monitor_weight' }} accent="#dbeafe" tint="#2563eb" label="Peso" onPress={() => onAction('weight')} disabled={!permissions.weight} />
        <ActionButton symbol={{ ios: 'leaf.fill', android: 'grass', web: 'grass' }} accent="#dcfce7" tint="#16a34a" label="Alimento" onPress={() => onAction('food')} disabled={!permissions.food} />
        <ActionButton symbol={{ ios: 'syringe.fill', android: 'vaccines', web: 'vaccines' }} accent="#f3e8ff" tint="#9333ea" label="Tratamiento" onPress={() => onAction('treatment')} disabled={!permissions.treatment} />
        <ActionButton symbol={{ ios: 'note.text', android: 'description', web: 'description' }} accent="#fef9c3" tint="#b45309" label="Observación" onPress={() => onAction('observation')} disabled={!permissions.observation} />
        <ActionButton symbol={{ ios: 'arrow.right.square.fill', android: 'swap_horiz', web: 'swap_horiz' }} accent="#e0f2fe" tint="#0284c7" label="Cambiar jaula" onPress={() => onAction('move')} disabled={!permissions.move} />
        {cycle?.status === 'GESTATING' && (
          <ActionButton symbol={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} accent="#fce7f3" tint="#db2777" label="Nacimiento" onPress={() => onAction('parto')} />
        )}
        {cycle?.status === 'LACTATING' && (
          <ActionButton symbol={{ ios: 'figure.and.child.holdinghands', android: 'child_care', web: 'child_care' }} accent="#f0fdf4" tint="#16a34a" label="Destete" onPress={() => onAction('destete')} />
        )}
        {animalStatus === 'ALIVE' && (
          <ActionButton symbol={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }} accent="#fee2e2" tint="#dc2626" label="Baja" danger onPress={() => onAction('baja')} disabled={!permissions.baja} />
        )}
      </View>
    </>
  );
}
