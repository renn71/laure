import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { ChipGroup } from '@/components/ui/chip';
import { FormField, TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { toast } from '@/components/ui/toast';
import { Spacing } from '@/common/constants/theme';
import { isFeatureOn, useAuth } from '@/features/auth';
import { postObservation } from '@/features/observations/lib/api';
import { PhotoCapture } from '@/features/observations/components/photo-capture';
import { QueuedOfflineError } from '@/common/lib/api-client';
import { OBSERVATION_TYPE_LABELS, OBSERVATION_TYPES } from '@/features/observations/types';
import type { ObservationType } from '@/features/observations/types';

export default function ObserveScreen() {
  const { token, user } = useAuth();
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

  const context = params.earTag ? `Animal ${params.earTag}` : params.penCode ? `Jaula ${params.penCode}` : 'De la granja en general';

  async function save() {
    if (!farmId) {
      toast.error('No tienes una granja activa');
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
      toast.success('Observación guardada');
      router.back();
    } catch (err) {
      toast.fromError(err, 'No se pudo guardar'); // sin señal avisa que queda en cola
      if (err instanceof QueuedOfflineError) router.back();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen tabs={false} keyboard header={<ScreenHeader title="Observación" subtitle={context} back />}>
      <View style={{ gap: Spacing.four }}>
        <FormField label="¿Qué viste?">
          <ChipGroup<ObservationType>
            value={type}
            onChange={(v) => v && setType(v)}
            options={OBSERVATION_TYPES.map((t) => ({ value: t, label: OBSERVATION_TYPE_LABELS[t] }))}
          />
        </FormField>
        <TextField label="Notas" optional multiline value={notes} onChangeText={setNotes} placeholder="Describe lo observado…" style={{ minHeight: 120 }} />
        {isFeatureOn('photos') ? <PhotoCapture value={photo} onChange={setPhoto} /> : null}
        <Button size="lg" block haptic label="Guardar observación" loading={saving} onPress={() => void save()} />
      </View>
    </Screen>
  );
}
