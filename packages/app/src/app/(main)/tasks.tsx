import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { ApiError, QueuedOfflineError } from '@/common/lib/api-client';
import { useLayout } from '@/common/hooks/use-layout';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/card';
import { ChipGroup, SegmentedControl } from '@/components/ui/chip';
import { EmptyState, ErrorState, LoadingState, StatTile } from '@/components/ui/feedback';
import { DateField, NumberField, TextField } from '@/components/ui/fields';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toast';
import { canPerform, useActiveRole } from '@/features/auth';
import { OfflineBanner } from '@/features/offline/components/offline-banner';
import { SyncIndicator } from '@/features/offline/components/sync-indicator';
import { dueInfo, TaskCard } from '@/features/tasks/components/task-card';
import {
  TASK_PRIORITY_LABELS,
  TASK_TYPE_LABELS,
  type FarmTask,
  type TaskPriority,
  type TaskType,
  taskNeedsTreatment,
} from '@/features/tasks/lib/api';
import { useCompleteTask, useCreateTask, useStartTask, useTaskSummary, useTasks } from '@/features/tasks/lib/queries';
import { dateKeyToISO, todayKey } from '@/lib/format';

type Filter = 'today' | 'overdue' | 'open' | 'done';
type Scope = 'me' | 'all';

const PRIORITY_ORDER: Record<TaskPriority, number> = { URGENT: 0, HIGH: 1, NORMAL: 2, LOW: 3 };

function sortTasks(a: FarmTask, b: FarmTask) {
  const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
  const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
  if (da !== db) return da - db;
  return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
}

export default function TasksScreen() {
  const role = useActiveRole();
  const layout = useLayout();
  const [pickedScope, setScope] = useState<Scope | null>(null);
  const [filter, setFilter] = useState<Filter>('today');
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [treatTask, setTreatTask] = useState<FarmTask | null>(null);
  const [treatQty, setTreatQty] = useState('');
  /** Mensaje de la API cuando el almacén no tiene lo que se aplicó. */
  const [shortage, setShortage] = useState<string | null>(null);

  const summary = useTaskSummary();
  // Quien no tiene tareas propias (p. ej. el administrador) entra viendo las de la granja.
  const scope: Scope = pickedScope ?? (summary.data && summary.data.mine === 0 ? 'all' : 'me');
  const list = useTasks(scope);
  const complete = useCompleteTask();
  const start = useStartTask();

  const canComplete = canPerform(role, 'complete_task');
  const canManage = canPerform(role, 'manage_tasks');
  const canEdit = canPerform(role, 'edit_tasks');

  const groups = useMemo(() => {
    const rows = list.data ?? [];
    const open = rows.filter((t) => t.status === 'PENDING' || t.status === 'IN_PROGRESS').sort(sortTasks);
    const overdue = open.filter((t) => dueInfo(t.dueDate).overdue);
    const today = open.filter((t) => {
      const d = dueInfo(t.dueDate);
      return d.overdue || d.today || !t.dueDate;
    });
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const done = rows
      .filter((t) => t.status === 'DONE' && t.completedAt && new Date(t.completedAt) >= startOfDay)
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    return { open, overdue, today, done };
  }, [list.data]);

  const shown = filter === 'today' ? groups.today : filter === 'overdue' ? groups.overdue : filter === 'open' ? groups.open : groups.done;

  async function onComplete(t: FarmTask, quantity?: number, withoutStock = false) {
    if (quantity == null && taskNeedsTreatment(t) && treatTask?.id !== t.id) {
      setTreatQty(t.dose ? String(t.dose) : '');
      setShortage(null);
      setTreatTask(t);
      return;
    }
    setBusyId(t.id);
    try {
      await complete.mutateAsync({ id: t.id, ...(quantity ? { treatment: { quantity, ...(withoutStock ? { withoutStock } : {}) } } : {}) });
      setTreatTask(null);
      toast.success(quantity ? 'Vacunación registrada' : 'Tarea completada', t.title);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'INSUFFICIENT_STOCK') setShortage(e.message);
      else toast.fromError(e, 'No se pudo completar');
    } finally {
      setBusyId(null);
    }
  }

  async function onStart(t: FarmTask) {
    setBusyId(t.id);
    try {
      await start.mutateAsync(t.id);
    } catch (e) {
      toast.fromError(e, 'No se pudo iniciar');
    } finally {
      setBusyId(null);
    }
  }

  const cols = layout.columns;

  return (
    <Screen
      refreshing={list.isRefetching}
      onRefresh={() => {
        void list.refetch();
        void summary.refetch();
      }}
      header={
        <ScreenHeader
          title="Tareas"
          subtitle={summary.data ? `${summary.data.mine} asignadas a ti` : undefined}
          right={canManage ? <Button size="sm" icon="plus" label="Nueva" onPress={() => setCreating(true)} /> : <SyncIndicator compact />}
        />
      }>
      <View style={{ gap: Spacing.three }}>
        <OfflineBanner />
        <SegmentedControl<Scope>
          value={scope}
          onChange={setScope}
          options={[
            { value: 'me', label: 'Mías' },
            { value: 'all', label: 'De la granja' },
          ]}
        />
        <ChipGroup<Filter>
          scroll
          value={filter}
          onChange={(v) => v && setFilter(v)}
          options={[
            { value: 'today', label: 'Hoy', count: groups.today.length },
            { value: 'overdue', label: 'Vencidas', count: groups.overdue.length },
            { value: 'open', label: 'Pendientes', count: groups.open.length },
            { value: 'done', label: 'Hechas hoy', count: groups.done.length },
          ]}
        />

        {list.isLoading ? (
          <LoadingState label="Cargando tareas…" />
        ) : list.isError && !list.data ? (
          <ErrorState message={(list.error as Error)?.message} onRetry={() => void list.refetch()} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={filter === 'done' ? 'inbox' : 'check-circle'}
            title={filter === 'done' ? 'Aún no completaste tareas hoy' : '¡Todo al día!'}
            message={filter === 'done' ? undefined : 'No hay tareas en esta lista.'}
          />
        ) : (
          <Section title={filter === 'done' ? 'Completadas hoy' : `${shown.length} ${shown.length === 1 ? 'tarea' : 'tareas'}`}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {shown.map((t) => (
                <View key={t.id} style={{ width: cols === 1 ? '100%' : `${100 / Math.min(cols, 2) - 2}%` }}>
                  <TaskCard
                    task={t}
                    busy={busyId === t.id}
                    onComplete={canComplete ? onComplete : undefined}
                    onStart={canEdit ? onStart : undefined}
                  />
                </View>
              ))}
            </View>
          </Section>
        )}
      </View>

      <NewTaskSheet open={creating} onClose={() => setCreating(false)} />
      <Sheet
        open={!!treatTask}
        onClose={() => setTreatTask(null)}
        title="Registrar vacunación"
        footer={
          <View style={{ gap: Spacing.two }}>
            <Button
              size="lg"
              label={shortage ? 'Registrar sin descontar' : 'Completar y registrar'}
              icon="check"
              haptic
              block
              disabled={!(Number(treatQty.replace(',', '.')) > 0)}
              loading={!!treatTask && busyId === treatTask.id}
              onPress={() => treatTask && onComplete(treatTask, Number(treatQty.replace(',', '.')), !!shortage)}
            />
            {shortage && canPerform(role, 'operate_warehouse') ? (
              <Button
                variant="outline"
                label="Ir al almacén a cargarlo"
                block
                onPress={() => {
                  setTreatTask(null);
                  router.push('/almacen');
                }}
              />
            ) : null}
            <Button variant="ghost" label="Completar sin registrar" block onPress={() => treatTask && onComplete(treatTask, 0)} />
          </View>
        }>
        {treatTask && (
          <NumberField
            label={`${treatTask.inventoryItem?.name} · ${treatTask.batch ? `lote ${treatTask.batch.code}` : `animal ${treatTask.animal?.earTag}`}`}
            unit={treatTask.inventoryItem?.unit}
            value={treatQty}
            onChangeText={(v) => {
              setTreatQty(v);
              setShortage(null);
            }}
            decimals={2}
            error={shortage}
            hint="Se descuenta del almacén y queda en el historial sanitario."
          />
        )}
        {shortage ? <Text variant="muted">Si ya la aplicaste, regístrala sin descontar: queda en el historial y cuenta el tiempo de retiro.</Text> : null}
      </Sheet>
    </Screen>
  );
}

const TYPES: TaskType[] = ['FEEDING', 'VACCINATION', 'WEIGHING', 'CLEANING', 'MOVE', 'WEANING', 'MAINTENANCE', 'OTHER'];
const PRIORITIES: TaskPriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

function NewTaskSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateTask();
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('OTHER');
  const [priority, setPriority] = useState<TaskPriority>('NORMAL');
  const [due, setDue] = useState(todayKey());
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setTitle('');
    setType('OTHER');
    setPriority('NORMAL');
    setDue(todayKey());
    setNotes('');
    setError(null);
  }

  async function save() {
    if (!title.trim()) {
      setError('Escribe qué hay que hacer');
      return;
    }
    try {
      await create.mutateAsync({
        title: title.trim(),
        type,
        priority,
        dueDate: dateKeyToISO(due),
        description: notes.trim() || undefined,
      });
      toast.success('Tarea creada');
      reset();
      onClose();
    } catch (e) {
      toast.fromError(e, 'No se pudo crear la tarea');
      if (e instanceof QueuedOfflineError) {
        reset();
        onClose();
      }
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Nueva tarea"
      footer={<Button size="lg" label="Crear tarea" icon="check" haptic loading={create.isPending} onPress={save} block />}>
      <TextField
        label="¿Qué hay que hacer?"
        value={title}
        onChangeText={(t) => {
          setTitle(t);
          setError(null);
        }}
        placeholder="Ej.: Revisar bebedero del galpón 2"
        error={error}
        returnKeyType="done"
      />
      <ChipGroup<TaskType>
        value={type}
        onChange={(v) => v && setType(v)}
        options={TYPES.map((t) => ({ value: t, label: TASK_TYPE_LABELS[t] }))}
      />
      <SegmentedControl<TaskPriority>
        value={priority}
        onChange={setPriority}
        options={PRIORITIES.map((p) => ({ value: p, label: TASK_PRIORITY_LABELS[p] }))}
      />
      <DateField label="Para cuándo" value={due} onChange={setDue} allowFuture />
      <TextField label="Detalle" optional value={notes} onChangeText={setNotes} multiline placeholder="Notas para quien la haga" />
    </Sheet>
  );
}
