import { View } from 'react-native';

import { Icon, type IconName } from '@/common/components/icon';
import { Fonts, Radius, Spacing } from '@/common/constants/theme';
import { useTheme } from '@/common/hooks/use-theme';
import { makeStyles } from '@/common/theme/make-styles';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import type { Tone } from '@/components/ui/tone';
import { TASK_PRIORITY_LABELS, TASK_TYPE_LABELS, type FarmTask, type TaskPriority, type TaskType } from '../lib/api';

const PRIORITY_TONE: Record<TaskPriority, Tone> = { LOW: 'neutral', NORMAL: 'info', HIGH: 'warning', URGENT: 'danger' };

export const TASK_TYPE_ICON: Record<TaskType, IconName> = {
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
    padding: Spacing.three,
    gap: 12,
  },
  overdue: { borderColor: c.danger, borderLeftWidth: 4 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4 },
  title: { fontFamily: Fonts.semibold, fontSize: 17, lineHeight: 22, color: c.text },
  meta: { fontFamily: Fonts.sans, fontSize: 14, color: c.textMuted },
  desc: { fontFamily: Fonts.sans, fontSize: 15, lineHeight: 21, color: c.text },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  due: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 120 },
  dueText: { fontFamily: Fonts.medium, fontSize: 14 },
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
    <View style={[s.card, due.overdue && !done && s.overdue, done && s.done]}>
      <View style={s.head}>
        <View style={[s.icon, { backgroundColor: done ? c.successSoft : c.surfaceMuted }]}>
          <Icon name={done ? 'check' : TASK_TYPE_ICON[task.type]} size={22} color={done ? c.success : c.text} />
        </View>
        <View style={s.body}>
          <Text style={[s.title, done && { textDecorationLine: 'line-through' }]}>{task.title}</Text>
          <Text style={s.meta}>{[TASK_TYPE_LABELS[task.type], ...location].join(' · ')}</Text>
        </View>
        <StatusPill label={TASK_PRIORITY_LABELS[task.priority]} tone={PRIORITY_TONE[task.priority]} />
      </View>

      {task.description ? <Text style={s.desc}>{task.description}</Text> : null}

      <View style={s.footer}>
        <View style={s.due}>
          <Icon name={due.overdue ? 'alert-circle' : 'clock'} size={16} color={dueColor} />
          <Text style={[s.dueText, { color: dueColor }]}>
            {done ? 'Completada' : task.status === 'IN_PROGRESS' ? `En curso · ${due.text}` : due.text}
          </Text>
        </View>
        {!done && onStart && task.status === 'PENDING' ? (
          <Button variant="outline" size="sm" icon="play" label="Iniciar" onPress={() => onStart(task)} disabled={busy} />
        ) : null}
        {!done && onComplete ? (
          <Button size="sm" icon="check" label="Hecha" haptic loading={busy} onPress={() => onComplete(task)} />
        ) : null}
      </View>
    </View>
  );
}
