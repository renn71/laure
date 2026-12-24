"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { matchesSearch } from "@/lib/search";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, MailCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  DateRangeFilter, FilterBar, FilterSelect, inDateRange, RowActions, SearchField, StatusBadge, Toolbar,
  usePagedRows,
} from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAccess } from "@/features/access/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { closeVisit, createLog, createVisitor, deleteLog, listLogs, listVisitors, markNotified, LOG_TYPES, type LogType } from "../lib/api";

const when = (iso: string) => new Date(iso).toLocaleString("es-BO", { dateStyle: "short", timeStyle: "short" });

const EMPTY_VISITOR = { visitorName: "", documentId: "", company: "", vehiclePlate: "", purpose: "", lastPigContact: "", disinfected: false };

function Visitors({ farmId, canRecord }: { farmId: string; canRecord: boolean }) {
  const qc = useQueryClient();
  const [v, setV] = useState(EMPTY_VISITOR);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [where, setWhere] = useState<"inside" | "">("");
  const [range, setRange] = useState({ from: "", to: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["visitors", farmId] });
  const { data = [] } = useQuery({ queryKey: ["visitors", farmId], queryFn: () => listVisitors(farmId), enabled: !!farmId });
  const rows = data.filter(
    (x) => matchesSearch(search, x.visitorName, x.company, x.purpose, x.vehiclePlate) && (!where || !x.exitedAt) && inDateRange(x.enteredAt, range.from, range.to),
  );
  const { pageRows, pager } = usePagedRows(rows);
  const filterCount = [where, range.from || range.to].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setWhere(""); setRange({ from: "", to: "" }); };

  const draft = useFormDraft("biosecurity.visitor", { open, fields: { v: [v, setV] } });
  const add = useMutation({
    mutationFn: () => createVisitor(farmId, { ...v, lastPigContact: v.lastPigContact ? new Date(v.lastPigContact).toISOString() : null }),
    onSuccess: (r) => {
      draft.clear();
      if (r.warning) toast.warning(r.warning, { duration: 10000 });
      else toast.success("Ingreso registrado");
      setV(EMPTY_VISITOR);
      setOpen(false);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const exit = useMutation({ mutationFn: (id: string) => closeVisit(farmId, id), onSuccess: refresh, onError: (e: Error) => toast.error(e.message) });

  const field = (k: "visitorName" | "documentId" | "company" | "vehiclePlate" | "purpose", label: string) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </div>
  );

  return (
    <div className="space-y-4">
      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por nombre, empresa o placa…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <FilterSelect
            label="Estado"
            allLabel="Todas"
            value={where}
            onChange={setWhere}
            options={[{ value: "inside", label: "Dentro ahora", count: data.filter((x) => !x.exitedAt).length }]}
          />
          <DateRangeFilter optional from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        </FilterBar>
        {canRecord && <Button className="sm:ml-auto" onClick={() => setOpen(true)}><DraftLabel form="biosecurity.visitor">Registrar ingreso</DraftLabel></Button>}
      </Toolbar>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar ingreso</DialogTitle>
            <DialogDescription>Personas y vehículos que entran con animales, alimento u otros.</DialogDescription>
          </DialogHeader>
          <DraftNotice draft={draft} />
          <div className="grid gap-3 sm:grid-cols-2">
            {field("visitorName", "Nombre *")}
            {field("purpose", "Motivo *")}
            {field("documentId", "Carnet")}
            {field("company", "Empresa")}
            {field("vehiclePlate", "Placa del vehículo")}
            <div className="space-y-1.5">
              <Label>Último contacto con cerdos</Label>
              <Input type="datetime-local" value={v.lastPigContact} onChange={(e) => setV({ ...v, lastPigContact: e.target.value })} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={v.disinfected} onChange={(e) => setV({ ...v, disinfected: e.target.checked })} />
            Pasó desinfección
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button disabled={add.isPending || v.visitorName.trim().length < 2 || v.purpose.trim().length < 2} onClick={() => add.mutate()}>
              Registrar ingreso
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Ingreso</TableHead>
            <TableHead>Nombre</TableHead>
            <TableHead>Motivo</TableHead>
            <TableHead>Placa</TableHead>
            <TableHead>Desinfección</TableHead>
            <TableHead>Salida</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.map((x) => (
            <TableRow key={x.id}>
              <TableCell>{when(x.enteredAt)}</TableCell>
              <TableCell>{x.visitorName}{x.company ? ` (${x.company})` : ""}</TableCell>
              <TableCell>{x.purpose}</TableCell>
              <TableCell>{x.vehiclePlate || "—"}</TableCell>
              <TableCell>{x.disinfected ? "Sí" : "No"}</TableCell>
              <TableCell>
                {!x.exitedAt ? <StatusBadge tone="info">Dentro</StatusBadge> : x.autoExit ? <span className="text-muted-foreground" title="Nadie marcó la salida: se cerró al terminar el día">Sin marcar</span> : when(x.exitedAt)}
              </TableCell>
              <TableCell className="text-right">
                <RowActions
                  actions={[
                    { label: "Marcar salida", icon: <LogOut />, primary: true, permission: "biosecurity.visits.create", hidden: !!x.exitedAt, disabled: exit.isPending, onSelect: () => exit.mutate(x.id) },
                  ]}
                />
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">{hasFilters ? "Ningún ingreso coincide con los filtros" : "Sin ingresos registrados"}</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
      {pager}
    </div>
  );
}

const EMPTY_LOG = { type: "CLEANING_DISINFECTION" as LogType, area: "", method: "", quantity: "", responsible: "", description: "" };

function Logs({ farmId, canRecord }: { farmId: string; canRecord: boolean }) {
  const qc = useQueryClient();
  const [f, setF] = useState(EMPTY_LOG);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<LogType | "">("");
  const [range, setRange] = useState({ from: "", to: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["biosecurity-logs", farmId] });
  const { data = [] } = useQuery({ queryKey: ["biosecurity-logs", farmId], queryFn: () => listLogs(farmId), enabled: !!farmId });
  const rows = data.filter(
    (x) => matchesSearch(search, x.area, x.method, x.description, x.responsible) && (!type || x.type === type) && inDateRange(x.occurredAt, range.from, range.to),
  );
  const { pageRows, pager } = usePagedRows(rows);
  const filterCount = [type, range.from || range.to].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setType(""); setRange({ from: "", to: "" }); };
  const onError = (e: Error) => toast.error(e.message);
  const draft = useFormDraft("biosecurity.log", { open, fields: { f: [f, setF] } });
  const add = useMutation({
    mutationFn: () => createLog(farmId, f),
    onSuccess: () => {
      draft.clear();
      toast.success("Registrado");
      setF({ ...EMPTY_LOG, type: f.type });
      setOpen(false);
      refresh();
    },
    onError,
  });
  const notified = useMutation({ mutationFn: (id: string) => markNotified(farmId, id), onSuccess: refresh, onError });
  const remove = useMutation({ mutationFn: (id: string) => deleteLog(farmId, id), onSuccess: refresh, onError });

  const field = (k: "area" | "method" | "quantity" | "responsible" | "description", label: string) => (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </div>
  );

  return (
    <div className="space-y-4">
      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por zona, producto o detalle…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <FilterSelect label="Actividad" allLabel="Todas" value={type} onChange={setType} options={(Object.keys(LOG_TYPES) as LogType[]).map((t) => ({ value: t, label: LOG_TYPES[t] }))} />
          <DateRangeFilter optional from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
        </FilterBar>
        {canRecord && <Button className="sm:ml-auto" onClick={() => setOpen(true)}><DraftLabel form="biosecurity.log">Registrar actividad</DraftLabel></Button>}
      </Toolbar>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar actividad</DialogTitle>
            <DialogDescription>
              {f.type === "DISEASE_SUSPICION"
                ? "Las enfermedades de notificación obligatoria deben avisarse a SENASAG de inmediato."
                : "Limpieza, desinfección, control de plagas y demás tareas de bioseguridad."}
            </DialogDescription>
          </DialogHeader>
          <DraftNotice draft={draft} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={f.type} onValueChange={(t) => setF({ ...f, type: t as LogType })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(LOG_TYPES).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {field("area", "Zona o galpón")}
            {field("method", "Producto o método")}
            {field("quantity", "Cantidad")}
            {field("responsible", "Responsable")}
            {field("description", "Detalle")}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button disabled={add.isPending} onClick={() => add.mutate()}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Fecha</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead>Zona</TableHead>
            <TableHead>Producto o método</TableHead>
            <TableHead>Detalle</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {pageRows.map((x) => (
            <TableRow key={x.id}>
              <TableCell>{when(x.occurredAt)}</TableCell>
              <TableCell>
                <span className="flex flex-wrap items-center gap-2">
                  {LOG_TYPES[x.type]}
                  {x.type === "DISEASE_SUSPICION" && (
                    <StatusBadge tone={x.notifiedAt ? "success" : "warning"}>{x.notifiedAt ? `Avisado ${when(x.notifiedAt)}` : "Falta avisar a SENASAG"}</StatusBadge>
                  )}
                </span>
              </TableCell>
              <TableCell>{x.area || "—"}</TableCell>
              <TableCell>{[x.method, x.quantity].filter(Boolean).join(" · ") || "—"}</TableCell>
              <TableCell className="max-w-xs truncate">{x.description || "—"}</TableCell>
              <TableCell className="text-right">
                <RowActions
                  actions={[
                    { label: "Ya avisé a SENASAG", icon: <MailCheck />, primary: true, permission: "biosecurity.logs.create", hidden: x.type !== "DISEASE_SUSPICION" || !!x.notifiedAt, onSelect: () => notified.mutate(x.id) },
                    {
                      label: "Eliminar", icon: <Trash2 />, destructive: true, permission: "biosecurity.logs.delete", disabled: remove.isPending, onSelect: () => remove.mutate(x.id),
                      confirm: { title: "¿Eliminar este registro?", description: "Se borra de la bitácora." },
                    },
                  ]}
                />
              </TableCell>
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">{hasFilters ? "Ningún registro coincide con los filtros" : "Sin registros"}</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
      {pager}
    </div>
  );
}

export function BiosecurityPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { canAny } = useAccess();
  const visits = canAny(["biosecurity.visits.view", "biosecurity.visits.create"]);
  const logs = canAny(["biosecurity.logs.view", "biosecurity.logs.create"]);
  return (
    <Tabs key={visits ? "visitors" : "logs"} defaultValue={visits ? "visitors" : "logs"} className="gap-4">
      <TabsList>
        {visits && <TabsTrigger value="visitors">Visitas y vehículos</TabsTrigger>}
        {logs && <TabsTrigger value="logs">Actividades</TabsTrigger>}
      </TabsList>
      {visits && <TabsContent value="visitors"><Visitors farmId={farmId} canRecord={canAny(["biosecurity.visits.create"])} /></TabsContent>}
      {logs && <TabsContent value="logs"><Logs farmId={farmId} canRecord={canAny(["biosecurity.logs.create"])} /></TabsContent>}
    </Tabs>
  );
}
