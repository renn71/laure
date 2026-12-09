"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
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
  const refresh = () => qc.invalidateQueries({ queryKey: ["visitors", farmId] });
  const { data = [] } = useQuery({ queryKey: ["visitors", farmId], queryFn: () => listVisitors(farmId), enabled: !!farmId });

  const add = useMutation({
    mutationFn: () => createVisitor(farmId, { ...v, lastPigContact: v.lastPigContact ? new Date(v.lastPigContact).toISOString() : null }),
    onSuccess: (r) => {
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
      {canRecord && (
        <div className="flex justify-end">
          <Button onClick={() => setOpen(true)}>Registrar ingreso</Button>
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Registrar ingreso</DialogTitle>
            <DialogDescription>Personas y vehículos que entran con animales, alimento u otros.</DialogDescription>
          </DialogHeader>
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
      <Card>
        <CardContent className="overflow-x-auto pt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ingreso</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Placa</TableHead>
                <TableHead>Desinfección</TableHead>
                <TableHead>Salida</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((x) => (
                <TableRow key={x.id}>
                  <TableCell>{when(x.enteredAt)}</TableCell>
                  <TableCell>{x.visitorName}{x.company ? ` (${x.company})` : ""}</TableCell>
                  <TableCell>{x.purpose}</TableCell>
                  <TableCell>{x.vehiclePlate || "—"}</TableCell>
                  <TableCell>{x.disinfected ? "Sí" : "No"}</TableCell>
                  <TableCell>
                    {x.exitedAt ? when(x.exitedAt) : canRecord ? (
                      <Button size="sm" variant="outline" disabled={exit.isPending} onClick={() => exit.mutate(x.id)}>Marcar salida</Button>
                    ) : "Dentro"}
                  </TableCell>
                </TableRow>
              ))}
              {data.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Sin ingresos registrados</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

const EMPTY_LOG = { type: "CLEANING_DISINFECTION" as LogType, area: "", method: "", quantity: "", responsible: "", description: "" };

function Logs({ farmId, canRecord, canDelete }: { farmId: string; canRecord: boolean; canDelete: boolean }) {
  const qc = useQueryClient();
  const [f, setF] = useState(EMPTY_LOG);
  const [open, setOpen] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["biosecurity-logs", farmId] });
  const { data = [] } = useQuery({ queryKey: ["biosecurity-logs", farmId], queryFn: () => listLogs(farmId), enabled: !!farmId });
  const onError = (e: Error) => toast.error(e.message);
  const add = useMutation({
    mutationFn: () => createLog(farmId, f),
    onSuccess: () => {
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
      {canRecord && (
        <div className="flex justify-end">
          <Button onClick={() => setOpen(true)}>Registrar actividad</Button>
        </div>
      )}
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
      <Card>
        <CardContent className="overflow-x-auto pt-4">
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
              {data.map((x) => (
                <TableRow key={x.id}>
                  <TableCell>{when(x.occurredAt)}</TableCell>
                  <TableCell>{LOG_TYPES[x.type]}</TableCell>
                  <TableCell>{x.area || "—"}</TableCell>
                  <TableCell>{[x.method, x.quantity].filter(Boolean).join(" · ") || "—"}</TableCell>
                  <TableCell className="max-w-xs truncate">{x.description || "—"}</TableCell>
                  <TableCell className="space-x-2 whitespace-nowrap text-right">
                    {x.type === "DISEASE_SUSPICION" &&
                      (x.notifiedAt ? (
                        <span className="text-xs text-muted-foreground">Avisado {when(x.notifiedAt)}</span>
                      ) : canRecord ? (
                        <Button size="sm" onClick={() => notified.mutate(x.id)}>Ya avisé a SENASAG</Button>
                      ) : null)}
                    {canDelete && (
                      <ConfirmButton size="sm" variant="ghost" destructive title="¿Eliminar este registro?" description="Se borra de la bitácora." disabled={remove.isPending} onConfirm={() => remove.mutate(x.id)}>
                        Eliminar
                      </ConfirmButton>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {data.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Sin registros</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

export function BiosecurityPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { canAny } = useAccess();
  const canRecord = canAny(["biosecurity.record"]);
  return (
    <Tabs defaultValue="visitors" className="gap-4">
      <TabsList>
        <TabsTrigger value="visitors">Visitas y vehículos</TabsTrigger>
        <TabsTrigger value="logs">Actividades</TabsTrigger>
      </TabsList>
      <TabsContent value="visitors"><Visitors farmId={farmId} canRecord={canRecord} /></TabsContent>
      <TabsContent value="logs"><Logs farmId={farmId} canRecord={canRecord} canDelete={canAny(["biosecurity.manage"])} /></TabsContent>
    </Tabs>
  );
}
