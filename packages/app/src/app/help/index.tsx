import { StyleSheet, View } from 'react-native';

import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Fonts, C, Spacing } from '@/common/constants/theme';
import { ROLE_LABELS, useActiveRole } from '@/features/auth';
import { HelpSection } from '@/features/help/components/help-section';
import { PhaseReferenceCard, ReferenceList, ReferenceTable } from '@/features/help/components/reference-table';
import {
  ALERT_THRESHOLDS,
  FARM_PARAMETERS_REFERENCE,
  HEALTH_SYMPTOMS,
  LOW_STOCK_CRITERIA,
  PHASE_REFERENCE,
  SECURITY_CRITICAL_EVENTS,
  STOCK_MOVEMENT_TYPES,
  TOTAL_CYCLE_REFERENCE,
} from '@/features/help/content/reference-data';

export default function HelpScreen() {
  const role = useActiveRole();

  const showCaretaker = role === 'CARETAKER' || role === 'FARM_ADMIN';
  const showVet = role === 'VETERINARIAN' || role === 'FARM_ADMIN';
  const showSecurity = role === 'SECURITY' || role === 'FARM_ADMIN';
  const showWarehouse = role === 'WAREHOUSE' || role === 'FARM_ADMIN';
  const showFarmParams = role === 'FARM_ADMIN';

  return (
    <Screen tabs={false} header={<ScreenHeader title="Ayuda" subtitle={role ? `Lo que usa un ${ROLE_LABELS[role].toLowerCase()}` : 'Cifras de una granja estándar'} back />}>
      <View style={{ gap: Spacing.four }}>
      <HelpSection title="Ciclo productivo estándar">
        <View style={s.phaseList}>
          {PHASE_REFERENCE.map((phase) => (
            <PhaseReferenceCard key={phase.phase} phase={phase} />
          ))}
        </View>
        <View style={s.totalRow}>
          <Text style={s.totalText}>
            {TOTAL_CYCLE_REFERENCE.label}: {TOTAL_CYCLE_REFERENCE.duration} · promedio{' '}
            {TOTAL_CYCLE_REFERENCE.avgDailyGainG} g/día · venta {TOTAL_CYCLE_REFERENCE.saleWeightRange}
          </Text>
        </View>
      </HelpSection>

      {showCaretaker && (
        <HelpSection title="Señales de alerta de salud">
          <ReferenceList items={HEALTH_SYMPTOMS.map((symptom) => `Síntoma visible: ${symptom}`)} />
        </HelpSection>
      )}

      {showCaretaker && (
        <HelpSection title="Consumo: normal vs. bajo">
          <ReferenceList items={ALERT_THRESHOLDS.consumption.items} />
        </HelpSection>
      )}

      {showVet && (
        <HelpSection title="Umbrales de mortalidad por sección">
          <ReferenceList items={ALERT_THRESHOLDS.mortality.items} />
        </HelpSection>
      )}

      {showVet && (
        <HelpSection title="Síntomas de enfermedad">
          <ReferenceList items={ALERT_THRESHOLDS.health.items} />
        </HelpSection>
      )}

      {showCaretaker && (
        <HelpSection title="Peso / crecimiento">
          <ReferenceList items={ALERT_THRESHOLDS.weight.items} />
        </HelpSection>
      )}

      {showSecurity && (
        <HelpSection title="Eventos críticos a reportar">
          <ReferenceList items={SECURITY_CRITICAL_EVENTS} />
        </HelpSection>
      )}

      {showWarehouse && (
        <HelpSection title="Stock e inventario">
          <Text style={s.note}>{LOW_STOCK_CRITERIA}</Text>
          <ReferenceList items={STOCK_MOVEMENT_TYPES.map((m) => m.label)} />
        </HelpSection>
      )}

      {showFarmParams && (
        <HelpSection title="Parámetros estándar de granja">
          <ReferenceTable rows={FARM_PARAMETERS_REFERENCE} />
        </HelpSection>
      )}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  phaseList: {
    gap: Spacing.two,
  },
  totalRow: {
    marginTop: Spacing.two,
    padding: Spacing.three,
    borderRadius: 14,
    backgroundColor: C.primary,
  },
  totalText: {
    fontSize: 12,
    fontFamily: Fonts.semibold,
    lineHeight: 17,
    color: C.onPrimary,
  },
  note: {
    fontSize: 12,
    fontFamily: Fonts.sans,
    color: C.textMuted,
    marginBottom: Spacing.two,
  },
});
