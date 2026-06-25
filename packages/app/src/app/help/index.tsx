import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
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
  const insets = useSafeAreaInsets();
  const role = useActiveRole();

  const showCaretaker = role === 'CARETAKER' || role === 'FARM_ADMIN';
  const showVet = role === 'VETERINARIAN' || role === 'FARM_ADMIN';
  const showSecurity = role === 'SECURITY' || role === 'FARM_ADMIN';
  const showWarehouse = role === 'WAREHOUSE' || role === 'FARM_ADMIN';
  const showFarmParams = role === 'FARM_ADMIN';

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={[s.content, { paddingBottom: insets.bottom + Spacing.six }]}>
      <Text style={s.title}>Ayuda y referencia</Text>
      <Text style={s.subtitle}>
        {role ? `Contenido para tu rol: ${ROLE_LABELS[role]}` : 'Cifras del flujo estándar de granja'}
      </Text>

      <HelpSection title="Ciclo productivo estándar" icon="trending-up">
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
        <HelpSection title="Señales de alerta de salud" icon="heart-pulse">
          <ReferenceList items={HEALTH_SYMPTOMS.map((symptom) => `Síntoma visible: ${symptom}`)} />
        </HelpSection>
      )}

      {showCaretaker && (
        <HelpSection title="Consumo: normal vs. bajo" icon="utensils">
          <ReferenceList items={ALERT_THRESHOLDS.consumption.items} />
        </HelpSection>
      )}

      {showVet && (
        <HelpSection title="Umbrales de mortalidad por sección" icon="skull">
          <ReferenceList items={ALERT_THRESHOLDS.mortality.items} />
        </HelpSection>
      )}

      {showVet && (
        <HelpSection title="Síntomas de enfermedad" icon="stethoscope">
          <ReferenceList items={ALERT_THRESHOLDS.health.items} />
        </HelpSection>
      )}

      {showCaretaker && (
        <HelpSection title="Peso / crecimiento" icon="scale">
          <ReferenceList items={ALERT_THRESHOLDS.weight.items} />
        </HelpSection>
      )}

      {showSecurity && (
        <HelpSection title="Eventos críticos a reportar" icon="shield">
          <ReferenceList items={SECURITY_CRITICAL_EVENTS} />
        </HelpSection>
      )}

      {showWarehouse && (
        <HelpSection title="Stock e inventario" icon="warehouse">
          <Text style={s.note}>{LOW_STOCK_CRITERIA}</Text>
          <ReferenceList items={STOCK_MOVEMENT_TYPES.map((m) => m.label)} />
        </HelpSection>
      )}

      {showFarmParams && (
        <HelpSection title="Parámetros estándar de granja" icon="clipboard-list">
          <ReferenceTable rows={FARM_PARAMETERS_REFERENCE} />
        </HelpSection>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    gap: Spacing.one,
  },
  title: {
    fontSize: 22,
    fontFamily: 'GeistMono_700Bold',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 13,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
    marginBottom: Spacing.three,
  },
  phaseList: {
    gap: Spacing.two,
  },
  totalRow: {
    marginTop: Spacing.two,
    padding: Spacing.three,
    borderRadius: 10,
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  totalText: {
    fontSize: 12,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0c4a6e',
  },
  note: {
    fontSize: 12,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
    marginBottom: Spacing.two,
  },
});
