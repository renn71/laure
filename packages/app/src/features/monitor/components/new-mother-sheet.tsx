import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useBackToClose } from '@/common/hooks/use-back-to-close';
import { Spacing } from '@/common/constants/theme';
import { QueuedOfflineError } from '@/features/offline/lib/outbox';
import { createAnimal } from '../lib/api';

export function NewMotherSheet({
  token,
  farmId,
  onClose,
  onCreated,
}: {
  token: string;
  farmId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const ref = useRef<BottomSheet>(null);
  useBackToClose(onClose);
  const snapPoints = useMemo(() => ['75%'], []);

  const [type, setType] = useState<'MOTHER' | 'BOAR'>('MOTHER');
  const [origin, setOrigin] = useState<'BORN' | 'PURCHASED'>('BORN');
  const [originFarm, setOriginFarm] = useState('');
  const [line, setLine] = useState('');
  const [earTag, setEarTag] = useState('');
  const [breed, setBreed] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [weight, setWeight] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        opacity={0.5}
        pressBehavior="close"
      />
    ),
    [],
  );

  async function handleSave() {
    if (!earTag.trim()) { setError('El arete es obligatorio.'); return; }
    setError(null);
    setSaving(true);
    try {
      let isoDate: string | undefined;
      if (birthDate.trim()) {
        const [d, m, y] = birthDate.trim().split('/');
        const parsed = new Date(`${y}-${m}-${d}`);
        if (isNaN(parsed.getTime())) { setError('Fecha inválida. Usar DD/MM/AAAA.'); return; }
        isoDate = parsed.toISOString().split('T')[0];
      }
      await createAnimal(token, farmId, {
        earTag: earTag.trim(),
        type,
        breed: breed.trim() || undefined,
        line: line.trim() || undefined,
        origin,
        originFarmName: origin === 'PURCHASED' && originFarm.trim() ? originFarm.trim() : undefined,
        birthDate: isoDate,
        weight: weight.trim() ? parseFloat(weight) : undefined,
        notes: notes.trim() || undefined,
      });
      onCreated();
    } catch (e) {
      if (e instanceof QueuedOfflineError) onCreated();
      else setError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      ref={ref}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      onClose={onClose}
      backdropComponent={backdrop}
      handleIndicatorStyle={s.handle}
      backgroundStyle={s.sheetBg}
      keyboardBehavior="fillParent"
      keyboardBlurBehavior="restore">
      <BottomSheetScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>{type === 'BOAR' ? 'Nuevo verraco' : 'Nueva madre'}</Text>

        <View style={s.chipRow}>
          {([['MOTHER', 'Madre'], ['BOAR', 'Verraco']] as const).map(([v, label]) => (
            <Pressable key={v} style={[s.chip, type === v && s.chipOn]} onPress={() => setType(v)} disabled={saving}>
              <Text style={[s.chipText, type === v && s.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={s.label}>Arete *</Text>
        <TextInput
          style={s.input}
          value={earTag}
          onChangeText={setEarTag}
          placeholder="ej. M-0123"
          placeholderTextColor="#94a3b8"
          autoCapitalize="characters"
          autoCorrect={false}
        />

        <Text style={s.label}>Raza</Text>
        <TextInput
          style={s.input}
          value={breed}
          onChangeText={setBreed}
          placeholder="ej. Landrace"
          placeholderTextColor="#94a3b8"
          autoCorrect={false}
        />

        <Text style={s.label}>Línea genética</Text>
        <TextInput
          style={s.input}
          value={line}
          onChangeText={setLine}
          placeholder={type === 'BOAR' ? 'ej. Pietrain terminal' : 'ej. Camborough'}
          placeholderTextColor="#94a3b8"
          autoCorrect={false}
        />

        <Text style={s.label}>Origen</Text>
        <View style={s.chipRow}>
          {([['BORN', 'Nacido en la granja'], ['PURCHASED', 'Comprado']] as const).map(([v, label]) => (
            <Pressable key={v} style={[s.chip, origin === v && s.chipOn]} onPress={() => setOrigin(v)} disabled={saving}>
              <Text style={[s.chipText, origin === v && s.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {origin === 'PURCHASED' ? (
          <TextInput
            style={[s.input, { marginTop: Spacing.two }]}
            value={originFarm}
            onChangeText={setOriginFarm}
            placeholder="Granja de procedencia"
            placeholderTextColor="#94a3b8"
          />
        ) : null}

        <Text style={s.label}>Fecha de nacimiento (DD/MM/AAAA)</Text>
        <TextInput
          style={s.input}
          value={birthDate}
          onChangeText={setBirthDate}
          placeholder="01/01/2023"
          placeholderTextColor="#94a3b8"
          keyboardType="numbers-and-punctuation"
          autoCorrect={false}
        />

        <Text style={s.label}>Peso (kg)</Text>
        <TextInput
          style={s.input}
          value={weight}
          onChangeText={setWeight}
          placeholder="ej. 145.5"
          placeholderTextColor="#94a3b8"
          keyboardType="decimal-pad"
        />

        <Text style={s.label}>Notas</Text>
        <TextInput
          style={[s.input, s.textarea]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Observaciones opcionales…"
          placeholderTextColor="#94a3b8"
          multiline
          numberOfLines={3}
        />

        {error && <Text style={s.errorText}>{error}</Text>}

        <Pressable style={[s.btn, saving && s.btnDisabled]} onPress={handleSave} disabled={saving}>
          {saving
            ? <ActivityIndicator size="small" color="#ffffff" />
            : <Text style={s.btnText}>{type === 'BOAR' ? 'Registrar verraco' : 'Registrar madre'}</Text>}
        </Pressable>

        <View style={{ height: Spacing.five }} />
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  sheetBg: { borderTopLeftRadius: 20, borderTopRightRadius: 20, backgroundColor: '#ffffff' },
  handle: { backgroundColor: '#cbd5e1', width: 36 },
  scroll: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },

  title: { fontSize: 26, fontFamily: 'GeistMono_700Bold', color: '#0f172a', letterSpacing: 1, marginBottom: Spacing.four },

  label: { fontSize: 12, fontFamily: 'GeistMono_600SemiBold', color: '#64748b', letterSpacing: 0.8, marginBottom: 6, marginTop: Spacing.two },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: 'GeistMono_400Regular',
    fontSize: 14,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  textarea: { height: 80, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#f8fafc' },
  chipOn: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#334155' },
  chipTextOn: { color: '#ffffff' },
  errorText: { marginTop: Spacing.two, fontSize: 13, fontFamily: 'GeistMono_500Medium', color: '#dc2626' },
  btn: {
    marginTop: Spacing.four,
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { fontSize: 15, fontFamily: 'GeistMono_600SemiBold', color: '#ffffff', letterSpacing: 0.5 },
});
