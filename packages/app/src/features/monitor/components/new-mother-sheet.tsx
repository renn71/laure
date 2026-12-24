import { useState } from 'react';
import { View } from 'react-native';

import { useDraft } from '@/common/hooks/use-draft';
import { Button } from '@/components/ui/button';
import { ChipGroup, SegmentedControl } from '@/components/ui/chip';
import { DraftNotice } from '@/components/ui/draft-notice';
import { Banner } from '@/components/ui/feedback';
import { FormField, TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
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
  const draft = useDraft('animals.new', {
    type: [type, setType],
    origin: [origin, setOrigin],
    originFarm: [originFarm, setOriginFarm],
    line: [line, setLine],
    earTag: [earTag, setEarTag],
    breed: [breed, setBreed],
    birthDate: [birthDate, setBirthDate],
    weight: [weight, setWeight],
    notes: [notes, setNotes],
  });
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!earTag.trim()) { setError('El arete es obligatorio.'); return; }
    setError(null);
    setSaving(true);
    try {
      let isoDate: string | undefined;
      if (birthDate.trim()) {
        const [d, m, y] = birthDate.trim().split('/');
        const parsed = new Date(`${y}-${m}-${d}`);
        if (isNaN(parsed.getTime())) { setError('Revisa la fecha de nacimiento: día, mes y año.'); return; }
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
        weight: weight.trim() ? parseFloat(weight.replace(',', '.')) : undefined,
        notes: notes.trim() || undefined,
      });
      draft.clear();
      onCreated();
    } catch (e) {
      if (e instanceof QueuedOfflineError) {
        draft.clear();
        onCreated();
      } else setError(e instanceof Error ? e.message : 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={type === 'BOAR' ? 'Nuevo verraco' : 'Nueva madre'}
      footer={<Button size="lg" block label={type === 'BOAR' ? 'Registrar verraco' : 'Registrar madre'} loading={saving} onPress={() => void handleSave()} />}>
      <DraftNotice draft={draft} />
      <SegmentedControl
        value={type}
        onChange={setType}
        options={[
          { value: 'MOTHER', label: 'Madre' },
          { value: 'BOAR', label: 'Verraco' },
        ]}
      />
      {error ? <Banner tone="danger" message={error} /> : null}
      <TextField label="Arete" value={earTag} onChangeText={setEarTag} placeholder={type === 'BOAR' ? 'V-05' : 'M-0123'} autoCapitalize="characters" autoCorrect={false} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <TextField label="Raza" value={breed} onChangeText={setBreed} placeholder="Landrace" autoCorrect={false} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Línea genética" value={line} onChangeText={setLine} placeholder={type === 'BOAR' ? 'Pietrain' : 'Camborough'} autoCorrect={false} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <TextField label="Nacimiento" value={birthDate} onChangeText={(v) => setBirthDate(maskDate(v))} placeholder="día/mes/año" keyboardType="number-pad" maxLength={10} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Peso (kg)" value={weight} onChangeText={setWeight} placeholder="145,5" keyboardType="decimal-pad" />
        </View>
      </View>
      <FormField label="Origen">
        <ChipGroup
          value={origin}
          onChange={(v) => v && setOrigin(v)}
          options={[
            { value: 'BORN', label: 'Nacido en la granja' },
            { value: 'PURCHASED', label: 'Comprado' },
          ]}
        />
      </FormField>
      {origin === 'PURCHASED' ? <TextField label="Granja de procedencia" optional value={originFarm} onChangeText={setOriginFarm} /> : null}
      <TextField label="Notas" optional multiline value={notes} onChangeText={setNotes} />
    </Sheet>
  );
}

/** Pone las barras solo: "01022023" → "01/02/2023". */
function maskDate(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}
