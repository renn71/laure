import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { useFarm } from '@/common/hooks/use-farm';
import { apiGet, apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Spacing } from '@/common/constants/theme';
import { Button } from '@/components/ui/button';
import { ListItem, Section } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip';
import { FormField, TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toast';
import { formatShortDate } from '@/lib/format';

type Visitor = { id: string; visitorName: string; purpose: string; vehiclePlate: string | null; enteredAt: string; exitedAt: string | null };
type Contact = 'none' | 'today' | 'yesterday';

const EMPTY = { visitorName: '', purpose: '', vehiclePlate: '', company: '' };

/** Registro de ingreso de personas y vehículos (bioseguridad). Sin señal queda en cola. */
export default function VisitasScreen() {
  const { token, farmId, ready } = useFarm();
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [contact, setContact] = useState<Contact>('none');
  const [disinfected, setDisinfected] = useState<'yes' | 'no'>('no');
  const [saving, setSaving] = useState(false);

  const visitors = useQuery({
    queryKey: ['visitors', farmId],
    queryFn: () => apiGet<Visitor[]>(token!, `/farms/${farmId}/biosecurity/visitors`),
    enabled: ready,
  });
  const inside = (visitors.data ?? []).filter((v) => !v.exitedAt);
  const refresh = () => qc.invalidateQueries({ queryKey: ['visitors', farmId] });
  const field = (key: keyof typeof EMPTY) => ({ value: form[key], onChangeText: (t: string) => setForm((f) => ({ ...f, [key]: t })) });

  async function register() {
    setSaving(true);
    const now = Date.now();
    const lastPigContact = contact === 'none' ? null : new Date(now - (contact === 'yesterday' ? 24 * 3_600_000 : 0)).toISOString();
    try {
      const res = await apiPost<{ warning: string | null }>(token!, `/farms/${farmId}/biosecurity/visitors`, {
        ...form,
        lastPigContact,
        disinfected: disinfected === 'yes',
        enteredAt: new Date(now).toISOString(),
      });
      if (res.warning) toast.error('No debería entrar al área limpia', res.warning);
      else toast.success('Ingreso registrado');
    } catch (e) {
      toast.fromError(e);
      if (!(e instanceof QueuedOfflineError)) return setSaving(false);
    }
    setForm(EMPTY);
    setContact('none');
    setDisinfected('no');
    setSaving(false);
    void refresh();
  }

  async function exit(id: string) {
    try {
      await apiPost(token!, `/farms/${farmId}/biosecurity/visitors/${id}/exit`);
      toast.success('Salida registrada');
    } catch (e) {
      toast.fromError(e);
    }
    void refresh();
  }

  return (
    <Screen tabs={false} keyboard refreshing={visitors.isRefetching} onRefresh={() => void visitors.refetch()} header={<ScreenHeader title="Visitas" back />}>
      <View style={{ gap: Spacing.four }}>
        <View style={{ gap: Spacing.three }}>
          <TextField label="Nombre" {...field('visitorName')} />
          <TextField label="Motivo" {...field('purpose')} />
          <TextField label="Placa del vehículo" optional autoCapitalize="characters" {...field('vehiclePlate')} />
          <TextField label="Empresa" optional {...field('company')} />
          <FormField label="¿Estuvo con otros cerdos?">
            <ChipGroup<Contact>
              value={contact}
              onChange={(v) => setContact(v ?? 'none')}
              options={[
                { value: 'none', label: 'No (2 días o más)' },
                { value: 'today', label: 'Hoy' },
                { value: 'yesterday', label: 'Ayer' },
              ]}
            />
          </FormField>
          <FormField label="¿Pasó desinfección?">
            <ChipGroup<'yes' | 'no'>
              value={disinfected}
              onChange={(v) => setDisinfected(v ?? 'no')}
              options={[
                { value: 'yes', label: 'Sí' },
                { value: 'no', label: 'No' },
              ]}
            />
          </FormField>
          <Button disabled={saving || form.visitorName.trim().length < 2 || form.purpose.trim().length < 2} onPress={() => void register()}>
            <Text>Registrar ingreso</Text>
          </Button>
        </View>

        <Section title={`Dentro de la granja (${inside.length})`}>
          {inside.length === 0 ? <Text variant="muted">Nadie pendiente de salida.</Text> : null}
          {inside.map((v, i) => (
            <ListItem
              key={v.id}
              first={i === 0}
              title={v.visitorName}
              subtitle={`${v.purpose}${v.vehiclePlate ? ` · ${v.vehiclePlate}` : ''} · ${formatShortDate(v.enteredAt)}`}
              chevron={false}
              right={
                <Button variant="outline" onPress={() => void exit(v.id)}>
                  <Text>Salida</Text>
                </Button>
              }
            />
          ))}
        </Section>
      </View>
    </Screen>
  );
}
