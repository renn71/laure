import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Chip } from '@/components/ui/chip';
import { FieldLabel } from '@/components/ui/fields';
import { Text } from '@/components/ui/text';
import { C, Spacing } from '@/common/constants/theme';
import { isFeatureOn } from '@/features/auth';

export type PlanInput = { applications: number; intervalDays: number; prescribedBy?: string };

/**
 * «Una vez» o «Varias dosis» en el formulario de tratamiento. Con varias dosis no se descuenta nada ahora:
 * cada aplicación queda como tarea (la primera hoy) y se descuenta del almacén al completarla.
 * Solo aparece con la función «Tratamientos programados y receta» encendida.
 */
export function useTreatmentPlan() {
  const enabled = isFeatureOn('treatmentPlans');
  const [multi, setMulti] = useState(false);
  const [applications, setApplications] = useState('3');
  const [intervalDays, setIntervalDays] = useState('1');
  const [prescribedBy, setPrescribedBy] = useState('');
  const apps = parseInt(applications);
  const every = parseInt(intervalDays);
  const valid = !multi || (apps >= 1 && apps <= 30 && every >= 1 && every <= 365);
  return {
    enabled,
    multi: enabled && multi,
    valid,
    plan: (): PlanInput => ({ applications: apps, intervalDays: every, prescribedBy: prescribedBy.trim() || undefined }),
    fields: (submitting: boolean, unit: string) =>
      !enabled ? null : (
        <View style={st.wrap}>
          <View style={st.row}>
            {([[false, 'Una vez'], [true, 'Varias dosis']] as const).map(([v, label]) => (
              <Chip key={label} label={label} selected={multi === v} onPress={() => setMulti(v)} disabled={submitting} />
            ))}
          </View>
          {multi ? (
            <>
              <View style={st.row}>
                <View style={st.col}>
                  <FieldLabel label="Aplicaciones" />
                  <Input keyboardType="number-pad" value={applications} onChangeText={setApplications} editable={!submitting} />
                </View>
                <View style={st.col}>
                  <FieldLabel label="Cada (días)" />
                  <Input keyboardType="number-pad" value={intervalDays} onChangeText={setIntervalDays} editable={!submitting} />
                </View>
              </View>
              <FieldLabel label="Indicado por" optional />
              <Input value={prescribedBy} onChangeText={setPrescribedBy} placeholder="Veterinario" editable={!submitting} />
              <Text style={st.hint}>
                La cantidad de arriba es por aplicación ({unit}). Cada dosis queda como tarea, la primera para hoy, y se descuenta del almacén al completarla.
              </Text>
            </>
          ) : null}
        </View>
      ),
  };
}

const st = StyleSheet.create({
  wrap: { gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  col: { flex: 1, minWidth: 120, gap: Spacing.one },
  hint: { fontSize: 12, color: C.textMuted, lineHeight: 18 },
});
