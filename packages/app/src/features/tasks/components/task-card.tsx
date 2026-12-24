import { View } from 'react-native';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import type { Tone } from '@/components/ui/tone';
import { TASK_PRIORITY_LABELS, TASK_TYPE_LABELS, type FarmTask, type TaskPriority, type TaskType } from '../lib/api';

const PRIORITY_TONE: Record<TaskPriority, Tone> = { LOW: 'neutral', NORMAL: 'info', HIGH: 'warning', URGENT: 'danger' };

const TASK_TYPE_ICON: Record<TaskType, IconName> = {
  FEEDING: 'utensils',
  VACCINATION: 'syringe',
  WEIGHING: 'scale',
  CLEANING: 'droplet',
  MOVE: 'arrow-right-left',
  INSEMINATION: 'heart-pulse',
  WEANING: 'baby',
  MAINTENANCE: 'settings',
  OTHER: 'clipboard-list',
};

export function dueInfo(dueDate: string | null): { text: string; overdue: boolean; today: boolean } {
  if (!dueDate) return { text: 'Sin fecha', overdue: false, today: false };
  const due = new Date(dueDate);
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);
  const days = Math.round((dueDay.getTime() - start.getTime()) / 86_400_000);
  if (days < 0) return { text: `Vencida hace ${Math.abs(days)} d`, overdue: true, today: false };
  if (days === 0) return { text: 'Para hoy', overdue: false, today: true };
  if (days === 1) return { text: 'Mañana', overdue: false, today: false };
  return { text: `En ${days} días`, overdue: false, today: false };
}

const useStyles = makeStyles((c) => ({
  card: {
    backgroundColor: c.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
    gap: 8,
  },
  head: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  icon: { paddingTop: 1 },
  body: { flex: 1, gap: 1 },
  title: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 18, color: c.text },
  meta: { fontFamily: Fonts.sans, fontSize: 12, lineHeight: 16, color: c.textMuted },
  desc: { fontFamily: Fonts.sans, fontSize: 12.5, lineHeight: 17, color: c.text },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  due: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 120 },
  dueText: { fontFamily: Fonts.semibold, fontSize: 12, lineHeight: 16 },
  done: { opacity: 0.6 },
}));

export function TaskCard({
  task,
  onComplete,
  onStart,
  busy,
}: {
  task: FarmTask;
  onComplete?: (task: FarmTask) => void;
  onStart?: (task: FarmTask) => void;
  busy?: boolean;
}) {
  const s = useStyles();
  const c = useTheme();
  const due = dueInfo(task.dueDate);
  const done = task.status === 'DONE';
  const location = [
    task.pen ? `Jaula ${task.pen.code}` : null,
    task.batch ? `Lote ${task.batch.code}` : null,
    task.animal ? `Arete ${task.animal.earTag}` : null,
  ].filter(Boolean);
  const dueColor = due.overdue ? c.danger : due.today ? c.warning : c.textMuted;

  return (
    <View style={[s.card, done && s.done]}>
      <View style={s.head}>
        <View style={s.icon}>
          <Icon name={done ? 'check' : TASK_TYPE_ICON[task.type]} size={16} color={done ? c.success : c.primaryStrong} strokeWidth={2.3} />
        </View>
        <View style={s.body}>
          <Text style={[s.title, done && { textDecorationLine: 'line-through' }]}>{task.title}</Text>
          <Text style={s.meta}>{[TASK_TYPE_LABELS[task.type], ...location].join(' · ')}</Text>
        </View>
        {task.priority === 'HIGH' || task.priority === 'URGENT' ? <StatusPill label={TASK_PRIORITY_LABELS[task.priority]} tone={PRIORITY_TONE[task.priority]} /> : null}
      </View>

      {task.description ? <Text style={s.desc}>{task.description}</Text> : null}

      <View style={s.footer}>
        <View style={s.due}>
          <Text style={[s.dueText, { color: dueColor }]}>
            {done ? 'Completada' : task.status === 'IN_PROGRESS' ? `En curso · ${due.text}` : due.text}
          </Text>
        </View>
        {!done && onStart && task.status === 'PENDING' ? (
          <Button variant="outline" size="sm" label="Iniciar" onPress={() => onStart(task)} disabled={busy} />
        ) : null}
        {!done && onComplete ? (
          <Button size="sm" icon="check" label="Hecha" haptic loading={busy} onPress={() => onComplete(task)} />
        ) : null}
      </View>
    </View>
  );
}
