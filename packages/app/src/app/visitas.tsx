import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { useFarm } from '@/common/hooks/use-farm';
import { canPerform, useActiveRole } from '@/features/auth';
import { apiGet, apiPost, QueuedOfflineError } from '@/common/lib/api-client';
import { Spacing } from '@/common/constants/theme';
import { Button } from '@/components/ui/button';
import { ListItem, Section } from '@/components/ui/card';
import { ChipGroup, SegmentedControl } from '@/components/ui/chip';
import { FormField, TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toast';
import { formatShortDate } from '@/lib/format';

type Visitor = { id: string; visitorName: string; purpose: string; vehiclePlate: string | null; enteredAt: string; exitedAt: string | null };
type Contact = 'none' | 'today' | 'yesterday';

const EMPTY = { visitorName: '', purpose: '', vehiclePlate: '', company: '' };

type LogType = 'CLEANING_DISINFECTION' | 'PEST_CONTROL' | 'CARCASS_DISPOSAL' | 'WASTE_MANAGEMENT' | 'DISEASE_SUSPICION';
type Log = { id: string; type: LogType; occurredAt: string; area: string | null; method: string | null; description: string | null; notifiedAt: string | null };
const LOG_TYPES: Record<LogType, string> = {
  CLEANING_DISINFECTION: 'Limpieza y desinfección',
  PEST_CONTROL: 'Control de plagas',
  CARCASS_DISPOSAL: 'Disposición de mortalidad',
  WASTE_MANAGEMENT: 'Manejo de residuos',
  DISEASE_SUSPICION: 'Sospecha de enfermedad',
};
const EMPTY_LOG = { area: '', method: '', quantity: '', description: '' };

/** Bitácora de bioseguridad desde el teléfono: limpieza, plagas, mortalidad, residuos y sospechas. */
function Activities({ token, farmId, ready }: { token: string; farmId: string; ready: boolean }) {
  const qc = useQueryClient();
  const [type, setType] = useState<LogType>('CLEANING_DISINFECTION');
  const [form, setForm] = useState(EMPTY_LOG);
  const [saving, setSaving] = useState(false);
  const logs = useQuery({
    queryKey: ['biosecurity-logs', farmId],
    queryFn: () => apiGet<Log[]>(token, `/farms/${farmId}/biosecurity/logs`),
    enabled: ready,
  });
  const field = (key: keyof typeof EMPTY_LOG) => ({ value: form[key], onChangeText: (t: string) => setForm((f) => ({ ...f, [key]: t })) });

  async function save() {
    setSaving(true);
    try {
      await apiPost(token, `/farms/${farmId}/biosecurity/logs`, { type, ...form, occurredAt: new Date().toISOString() });
      toast.success(type === 'DISEASE_SUSPICION' ? 'Registrado. Si es de notificación obligatoria, avisa a SENASAG.' : 'Actividad registrada');
    } catch (e) {
      toast.fromError(e);
      if (!(e instanceof QueuedOfflineError)) return setSaving(false);
    }
    setForm(EMPTY_LOG);
    setSaving(false);
    void qc.invalidateQueries({ queryKey: ['biosecurity-logs', farmId] });
  }

  const recent = (logs.data ?? []).slice(0, 15);
  return (
    <View style={{ gap: Spacing.four }}>
      <View style={{ gap: Spacing.three }}>
        <FormField label="Tipo">
          <ChipGroup<LogType>
            value={type}
            onChange={(v) => setType(v ?? 'CLEANING_DISINFECTION')}
            options={(Object.keys(LOG_TYPES) as LogType[]).map((k) => ({ value: k, label: LOG_TYPES[k] }))}
          />
        </FormField>
        {type === 'DISEASE_SUSPICION' ? (
          <Text variant="muted">Las enfermedades de notificación obligatoria deben avisarse a SENASAG de inmediato.</Text>
        ) : null}
        <TextField label="Zona o galpón" optional {...field('area')} />
        <TextField label="Producto o método" optional {...field('method')} />
        <TextField label="Cantidad" optional {...field('quantity')} />
        <TextField label="Detalle" optional {...field('description')} />
        <Button size="lg" block label="Guardar actividad" loading={saving} onPress={() => void save()} />
      </View>
      <Section title="Últimas actividades" list={recent.length > 0}>
        {recent.length === 0 ? <Text variant="muted">Sin actividades registradas.</Text> : null}
        {recent.map((l, i) => (
          <ListItem
            key={l.id}
            first={i === 0}
            title={LOG_TYPES[l.type]}
            subtitle={[formatShortDate(l.occurredAt), l.area, l.method, l.description].filter(Boolean).join(' · ')}
            chevron={false}
          />
        ))}
      </Section>
    </View>
  );
}

/** Registro de ingreso de personas y vehículos (bioseguridad). Sin señal queda en cola. */
export default function VisitasScreen() {
  const { token, farmId, ready } = useFarm();
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  const [contact, setContact] = useState<Contact>('none');
  const [disinfected, setDisinfected] = useState<'yes' | 'no'>('no');
  const [saving, setSaving] = useState(false);
  const role = useActiveRole();
  const doVisits = canPerform(role, 'record_visitor');
  const doLogs = canPerform(role, 'record_activity');
  const [picked, setTab] = useState<'visits' | 'logs'>('visits');
  const tab = !doVisits ? 'logs' : !doLogs ? 'visits' : picked;

  const visitors = useQuery({
    queryKey: ['visitors', farmId],
    queryFn: () => apiGet<Visitor[]>(token!, `/farms/${farmId}/biosecurity/visitors`),
    enabled: ready && doVisits,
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
    <Screen tabs={false} keyboard refreshing={visitors.isRefetching} onRefresh={() => void visitors.refetch()} header={<ScreenHeader title="Bioseguridad" back />}>
      <View style={{ gap: Spacing.four }}>
        {doVisits && doLogs ? <SegmentedControl<'visits' | 'logs'>
          value={tab}
          onChange={(v) => setTab(v)}
          options={[
            { value: 'visits', label: 'Visitas y vehículos' },
            { value: 'logs', label: 'Actividades' },
          ]}
        /> : null}
        {tab === 'logs' ? <Activities token={token!} farmId={farmId!} ready={ready} /> : (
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
          <Button size="lg" block label="Registrar ingreso" loading={saving} disabled={form.visitorName.trim().length < 2 || form.purpose.trim().length < 2} onPress={() => void register()} />
        </View>

        <Section title={`Dentro de la granja (${inside.length})`} list={inside.length > 0}>
          {inside.length === 0 ? <Text variant="muted">Nadie pendiente de salida.</Text> : null}
          {inside.map((v, i) => (
            <ListItem
              key={v.id}
              first={i === 0}
              title={v.visitorName}
              subtitle={`${v.purpose}${v.vehiclePlate ? ` · ${v.vehiclePlate}` : ''} · ${formatShortDate(v.enteredAt)}`}
              chevron={false}
              right={
                <Button size="sm" variant="outline" label="Salida" onPress={() => void exit(v.id)} />
              }
            />
          ))}
        </Section>
        </View>
        )}
      </View>
    </Screen>
  );
}
