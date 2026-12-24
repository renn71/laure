"use client";

import { matchesSearch } from "@/lib/search";
import { Can } from "@/components/can";
import {
  ConfirmDialog, FilterBar, FilterMultiSelect, FilterSelect, MobileList, PageHeader, RowActions, SearchField,
  StatGrid, StatTile, StatusBadge, type Tone, Toolbar, usePagedRows,
} from "@/components/ds";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlarmClock, CalendarCheck, Check, ClipboardList, Pencil, Plus, Repeat, Trash2, UserCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { usersCollectionPath } from "@/features/users/lib/paths";
import type { FarmMembershipRowDto } from "@/features/auth/types";
import { shortDate, toDateInput, todayInput, dateInputToIso } from "@/features/finance/lib/format";
import {
  createTask, deleteTask, fetchTaskSummary, listTasks, updateTask,
  TASK_PRIORITY_LABELS, TASK_STATUS_LABELS, TASK_TYPE_LABELS,
  type FarmTask as Task, type TaskPriority, type TaskStatus, type TaskType,
} from "../lib/api";
import { useCompleteTask } from "./use-complete-task";

const TYPES = Object.keys(TASK_TYPE_LABELS) as TaskType[];
const PRIORITIES = Object.keys(TASK_PRIORITY_LABELS) as TaskPriority[];

// La pantalla abre con lo que falta hacer.
const DEFAULT_STATUS: TaskStatus = "PENDING";

const PRIORITY_TONE: Record<TaskPriority, Tone> = {
  LOW: "neutral",
  NORMAL: "info",
  HIGH: "warning",
  URGENT: "danger",
};

function TaskMenu({ task, onComplete, onEdit, onDelete }: { task: Task; onComplete: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <RowActions
      actions={[
        { label: "Completar", icon: <Check />, primary: true, permission: "tasks.list.complete", onSelect: onComplete, hidden: task.status === "DONE" },
        { label: "Editar", icon: <Pencil />, permission: "tasks.list.edit", onSelect: onEdit, hidden: task.status === "DONE" },
        { label: "Eliminar", icon: <Trash2 />, onSelect: onDelete, destructive: true, permission: "tasks.list.delete" },
      ]}
    />
  );
}


export function TasksPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">(DEFAULT_STATUS);
  const [search, setSearch] = useState("");
  const [person, setPerson] = useState("");
  const [types, setTypes] = useState<TaskType[]>([]);
  const [priorities, setPriorities] = useState<TaskPriority[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<TaskType>("FEEDING");
  const [priority, setPriority] = useState<TaskPriority>("NORMAL");
  const [dueDate, setDueDate] = useState(todayInput());
  const [assignedToId, setAssignedToId] = useState("");
  const [recurrenceDays, setRecurrenceDays] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks", farmId, statusFilter],
    queryFn: () => listTasks(farmId, { status: statusFilter || undefined }),
    enabled: Boolean(farmId),
  });

  const { data: summary } = useQuery({
    queryKey: ["tasks", "summary", farmId],
    queryFn: () => fetchTaskSummary(farmId),
    enabled: Boolean(farmId),
  });

  const { data: members = [] } = useQuery<FarmMembershipRowDto[]>({
    queryKey: ["farm", "members", farmId],
    queryFn: async () => {
      const res = await apiFetch(usersCollectionPath("tenant", farmId));
      if (!res.ok) return [];
      return res.json();
    },
    enabled: Boolean(farmId),
  });

  const filtered = tasks.filter(
    (t) =>
      matchesSearch(search, t.title, t.description, t.batch?.code, t.animal?.earTag, t.pen?.code) &&
      (!person || t.assignedTo?.id === (person === "me" ? user?.id : person)) &&
      (types.length === 0 || types.includes(t.type)) &&
      (priorities.length === 0 || priorities.includes(t.priority)),
  );
  const { pageRows, pager } = usePagedRows(filtered);
  const filterCount = [statusFilter !== DEFAULT_STATUS, person, types.length, priorities.length].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setStatusFilter(DEFAULT_STATUS); setPerson(""); setTypes([]); setPriorities([]); };

  const invalidate = () => qc.invalidateQueries({ queryKey: ["tasks"] });

  const openForm = (t: Task | null) => {
    setEditing(t);
    setTitle(t?.title ?? "");
    setDescription(t?.description ?? "");
    setType(t?.type ?? "FEEDING");
    setPriority(t?.priority ?? "NORMAL");
    setDueDate(t ? (t.dueDate ? toDateInput(new Date(t.dueDate)) : "") : todayInput());
    setAssignedToId(t?.assignedTo?.id ?? "");
    setRecurrenceDays(t?.recurrenceDays ? String(t.recurrenceDays) : "");
    setOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      // Al editar, vaciar un campo lo borra (null); al crear, simplemente no se envía.
      const empty = editing ? null : undefined;
      const body = {
        title: title.trim(),
        description: description.trim() || empty,
        type,
        priority,
        dueDate: dueDate ? dateInputToIso(dueDate) : undefined,
        assignedToId: assignedToId || empty,
        recurrenceDays: recurrenceDays ? Number(recurrenceDays) : empty,
      };
      return editing ? updateTask(farmId, editing.id, body) : createTask(farmId, body);
    },
    onSuccess: () => {
      toast.success(editing ? "Tarea actualizada" : "Tarea creada");
      setOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { complete: onCompleteTask, dialog: completeDialog } = useCompleteTask(farmId);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTask(farmId, id),
    onSuccess: () => {
      toast.success("Tarea eliminada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Tareas"
        description="Lo que el personal debe hacer hoy en la granja. Se sincroniza con la app móvil."
        actions={
          <Can permission="tasks.list.create"><Button onClick={() => openForm(null)}>
            <Plus className="size-3.5" />
            Nueva tarea
          </Button></Can>
        }
      />

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por tarea, lote o arete…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <FilterSelect
            label="Estado"
            allLabel="Todos"
            defaultValue={DEFAULT_STATUS}
            value={statusFilter}
            onChange={setStatusFilter}
            options={(Object.keys(TASK_STATUS_LABELS) as TaskStatus[]).map((s) => ({ value: s, label: TASK_STATUS_LABELS[s] }))}
          />
          <FilterSelect
            label="Responsable"
            allLabel="Todos"
            value={person}
            onChange={setPerson}
            options={[{ value: "me", label: "Yo" }, ...members.filter((m) => m.userId !== user?.id).map((m) => ({ value: m.userId, label: `${m.firstName} ${m.lastName}` }))]}
          />
          <FilterMultiSelect label="Prioridad" allLabel="Todas" selected={priorities} onChange={setPriorities} options={PRIORITIES} labels={TASK_PRIORITY_LABELS} />
          <FilterMultiSelect label="Tipo" allLabel="Todos" selected={types} onChange={setTypes} options={TYPES} labels={TASK_TYPE_LABELS} />
        </FilterBar>
      </Toolbar>

      {summary ? (
        <StatGrid>
          <StatTile label="Pendientes" value={summary.pending} icon={ClipboardList} />
          <StatTile label="Vencidas" value={summary.overdue} icon={AlarmClock} tone={summary.overdue > 0 ? "danger" : undefined} />
          <StatTile label="Para hoy" value={summary.today} icon={CalendarCheck} tone={summary.today > 0 ? "warning" : undefined} />
          <StatTile label="Asignadas a mí" value={summary.mine} icon={UserCheck} tone={summary.mine > 0 ? "info" : undefined} />
        </StatGrid>
      ) : null}

      {isLoading ? (
        <LoadingTable cols={7} />
      ) : filtered.length === 0 ? (
        <SimpleEmpty title="Sin tareas" description={hasFilters ? "Ninguna tarea coincide con los filtros." : "No hay tareas con ese estado."} />
      ) : (
        <>
          <MobileList>
            {pageRows.map((t) => {
              const overdue = !!t.dueDate && t.status !== "DONE" && new Date(t.dueDate) < new Date();
              return (
                <li key={t.id} className="flex items-center gap-3 py-3 pl-3.5 pr-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <StatusBadge tone={PRIORITY_TONE[t.priority]}>{TASK_PRIORITY_LABELS[t.priority]}</StatusBadge>
                      <span className={cn(overdue && "text-danger-soft-foreground")}>{shortDate(t.dueDate)}</span>
                      <span>{t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : "Sin asignar"}</span>
                    </div>
                  </div>
                  <TaskMenu task={t} onComplete={() => onCompleteTask(t)} onEdit={() => openForm(t)} onDelete={() => setDeleteTarget(t)} />
                </li>
              );
            })}
          </MobileList>

          <Table containerClassName="hidden md:block">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Tarea</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Responsable</TableHead>
                <TableHead>Vence</TableHead>
                <TableHead>Prioridad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((t) => {
                const overdue = !!t.dueDate && t.status !== "DONE" && new Date(t.dueDate) < new Date();
                return (
                  <TableRow key={t.id}>
                    <TableCell className="max-w-80">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-medium">{t.title}</span>
                        {t.recurrenceDays ? (
                          <Repeat className="size-3 shrink-0 text-muted-foreground" aria-label="Recurrente" />
                        ) : null}
                      </div>
                      {t.description ? (
                        <p className="truncate text-xs text-muted-foreground">{t.description}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{TASK_TYPE_LABELS[t.type]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : "Sin asignar"}
                    </TableCell>
                    <TableCell className={cn("whitespace-nowrap tabular-nums", overdue ? "text-danger-soft-foreground" : "text-muted-foreground")}>
                      {shortDate(t.dueDate)}
                    </TableCell>
                    <TableCell><StatusBadge tone={PRIORITY_TONE[t.priority]}>{TASK_PRIORITY_LABELS[t.priority]}</StatusBadge></TableCell>
                    <TableCell>
                      <StatusBadge tone={t.status === "DONE" ? "success" : "neutral"}>{TASK_STATUS_LABELS[t.status]}</StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      <TaskMenu task={t} onComplete={() => onCompleteTask(t)} onEdit={() => openForm(t)} onDelete={() => setDeleteTarget(t)} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {pager}
        </>
      )}


      {deleteTarget && (
        <ConfirmDialog
          title="Eliminar tarea"
          description={`Se eliminará "${deleteTarget.title}". Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          pending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(deleteTarget.id, { onSettled: () => setDeleteTarget(null) })}
          onClose={() => setDeleteTarget(null)}
        />
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar tarea" : "Nueva tarea"}</DialogTitle>
            <DialogDescription>
              Al completarse, una tarea recurrente vuelve a crearse automáticamente con la nueva fecha.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Título *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Vacunar lote L-023" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Descripción</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={type} onValueChange={(v) => setType(v as TaskType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => <SelectItem key={t} value={t}>{TASK_TYPE_LABELS[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Prioridad</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => <SelectItem key={p} value={p}>{TASK_PRIORITY_LABELS[p]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Vence</Label>
              <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Responsable</Label>
              <Select value={assignedToId || "none"} onValueChange={(v) => setAssignedToId(v === "none" ? "" : v)}>
                <SelectTrigger><SelectValue placeholder="Sin asignar" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin asignar</SelectItem>
                  {members.map((m) => (
                    <SelectItem key={m.userId} value={m.userId}>
                      {m.firstName} {m.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Repetir cada (días)</Label>
              <Input
                type="number"
                min={1}
                value={recurrenceDays}
                onChange={(e) => setRecurrenceDays(e.target.value)}
                placeholder="Sin repetición"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => saveMutation.mutate()} disabled={!title.trim() || saveMutation.isPending}>
              {editing ? "Guardar" : "Crear tarea"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {completeDialog}
    </div>
  );
}
