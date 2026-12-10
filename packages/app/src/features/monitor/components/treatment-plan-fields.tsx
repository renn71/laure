import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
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
              <Pressable key={label} style={[st.chip, multi === v && st.chipOn]} onPress={() => setMulti(v)} disabled={submitting}>
                <Text style={[st.chipText, multi === v && st.chipTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {multi ? (
            <>
              <View style={st.row}>
                <View style={st.col}>
                  <Text style={st.label}>Aplicaciones</Text>
                  <Input keyboardType="number-pad" value={applications} onChangeText={setApplications} editable={!submitting} className="font-mono" />
                </View>
                <View style={st.col}>
                  <Text style={st.label}>Cada (días)</Text>
                  <Input keyboardType="number-pad" value={intervalDays} onChangeText={setIntervalDays} editable={!submitting} className="font-mono" />
                </View>
              </View>
              <Text style={st.label}>Indicado por (opcional)</Text>
              <Input value={prescribedBy} onChangeText={setPrescribedBy} placeholder="Veterinario" editable={!submitting} className="font-mono" />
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
  chip: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one + 2, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc' },
  chipOn: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 13, color: '#475569' },
  chipTextOn: { color: '#ffffff' },
  label: { fontSize: 12, fontFamily: 'GeistMono_600SemiBold', color: '#64748b', letterSpacing: 0.5 },
  hint: { fontSize: 12, color: '#64748b', lineHeight: 18 },
});
