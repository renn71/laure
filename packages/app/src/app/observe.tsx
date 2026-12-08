import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Spacing } from '@/common/constants/theme';
import { isFeatureOn, useAuth } from '@/features/auth';
import { postObservation } from '@/features/observations/lib/api';
import { PhotoCapture } from '@/features/observations/components/photo-capture';
import { QueuedOfflineError } from '@/common/lib/api-client';
import { OBSERVATION_TYPE_LABELS, OBSERVATION_TYPES } from '@/features/observations/types';
import type { ObservationType } from '@/features/observations/types';

export default function ObserveScreen() {
  const { token, user } = useAuth();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    animalId?: string;
    earTag?: string;
    penId?: string;
    penCode?: string;
  }>();

  const farmId = user?.activeFarmId ?? user?.memberships?.[0]?.farmId ?? '';

  const [type, setType] = useState<ObservationType>('GENERAL');
  const [notes, setNotes] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const contextLabel = params.earTag
    ? `Animal: ${params.earTag}`
    : params.penCode
      ? `Jaula: ${params.penCode}`
      : 'Sin contexto escaneado';

  async function save() {
    if (!farmId) {
      Alert.alert('Error', 'Sin granja activa');
      return;
    }
    setSaving(true);
    const payload = {
      farmId,
      type,
      ...(params.animalId ? { animalId: params.animalId } : {}),
      ...(params.penId ? { penId: params.penId } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(photo ? { photo: { data: photo } } : {}),
      recordedAt: new Date().toISOString(),
    };
    try {
      if (!token) throw Object.assign(new Error('Sin sesión activa'), { offline: true });
      await postObservation(token, payload);
      Alert.alert('Guardado', 'Observación registrada.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err) {
      if (err instanceof QueuedOfflineError) {
        Alert.alert(
          'Guardado offline',
          'Sin conexión. La observación se sincronizará automáticamente.',
          [{ text: 'OK', onPress: () => router.back() }]
        );
      } else {
        Alert.alert('Error', err instanceof Error ? err.message : 'No se pudo guardar');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.safe, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView contentContainerStyle={styles.inner} keyboardShouldPersistTaps="handled">
        <Text variant="h3">Nueva observación</Text>
        <Text variant="muted" className="mt-1">
          {contextLabel}
        </Text>

        <Text variant="small" className="mt-4 mb-2">
          Tipo
        </Text>
        <View style={styles.typeGrid}>
          {OBSERVATION_TYPES.map((t) => (
            <Pressable
              key={t}
              onPress={() => setType(t)}
              className={cn(
                'rounded-md border px-3 py-2',
                type === t ? 'bg-primary border-primary' : 'border-border bg-background'
              )}>
              <Text
                className={cn(
                  'text-sm',
                  type === t ? 'text-primary-foreground font-mono-bold' : 'text-foreground'
                )}>
                {OBSERVATION_TYPE_LABELS[t]}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text variant="small" className="mt-4 mb-2">
          Notas
        </Text>
        <Input
          multiline
          numberOfLines={4}
          value={notes}
          onChangeText={setNotes}
          placeholder="Describe lo observado…"
          className="min-h-[100px] py-3 font-mono"
          style={{ textAlignVertical: 'top' }}
        />

        {isFeatureOn('photos') ? <PhotoCapture value={photo} onChange={setPhoto} /> : null}

        <View style={styles.actions}>
          <Button
            variant="outline"
            onPress={() => router.back()}
            disabled={saving}
            className="flex-1">
            <Text>Cancelar</Text>
          </Button>
          <Button
            onPress={() => void save()}
            disabled={saving}
            className="flex-1">
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text>Guardar</Text>
            )}
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  inner: { padding: Spacing.four, gap: Spacing.two },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
});
