import type { TaskTreatment } from './api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useFarm } from '@/common/hooks/use-farm';
import { canPerform, useActiveRole } from '@/features/auth';
import {
  completeTask,
  createTask,
  fetchTaskSummary,
  listTasks,
  startTask,
  type FarmTask,
  type NewTaskInput,
  type TaskStatus,
} from './api';

export const taskKeys = {
  all: (farmId: string) => ['tasks', farmId] as const,
  list: (farmId: string, scope: 'all' | 'me', status?: TaskStatus) => ['tasks', farmId, 'list', scope, status ?? 'open'] as const,
  summary: (farmId: string) => ['tasks', farmId, 'summary'] as const,
};

export function useTaskSummary() {
  const { token, farmId, ready } = useFarm();
  const role = useActiveRole();
  return useQuery({
    queryKey: taskKeys.summary(farmId ?? ''),
    queryFn: () => fetchTaskSummary(token!, farmId!),
    enabled: ready && canPerform(role, 'view_tasks'),
    staleTime: 60_000,
  });
}

export function useTasks(scope: 'all' | 'me', status?: TaskStatus) {
  const { token, farmId, ready } = useFarm();
  return useQuery({
    queryKey: taskKeys.list(farmId ?? '', scope, status),
    queryFn: () => listTasks(token!, farmId!, { scope, status }),
    enabled: ready,
  });
}

/** Actualiza la tarea en todas las listas en caché (optimista). */
function patchTaskInCache(qc: ReturnType<typeof useQueryClient>, farmId: string, id: string, patch: Partial<FarmTask>) {
  qc.setQueriesData<FarmTask[]>({ queryKey: [...taskKeys.all(farmId), 'list'] }, (old) =>
    old?.map((t) => (t.id === id ? { ...t, ...patch } : t)),
  );
}

export function useCompleteTask() {
  const { token, farmId } = useFarm();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, notes, treatment }: { id: string; notes?: string; treatment?: TaskTreatment }) =>
      completeTask(token!, farmId!, id, notes, treatment),
    onMutate: ({ id }) => patchTaskInCache(qc, farmId!, id, { status: 'DONE', completedAt: new Date().toISOString() }),
    onSettled: () => qc.invalidateQueries({ queryKey: taskKeys.all(farmId!) }),
  });
}

export function useStartTask() {
  const { token, farmId } = useFarm();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => startTask(token!, farmId!, id),
    onMutate: (id) => patchTaskInCache(qc, farmId!, id, { status: 'IN_PROGRESS' }),
    onSettled: () => qc.invalidateQueries({ queryKey: taskKeys.all(farmId!) }),
  });
}

export function useCreateTask() {
  const { token, farmId } = useFarm();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: NewTaskInput) => createTask(token!, farmId!, input),
    onSettled: () => qc.invalidateQueries({ queryKey: taskKeys.all(farmId!) }),
  });
}
