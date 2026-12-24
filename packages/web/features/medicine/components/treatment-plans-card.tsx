"use client";

import { DraftLabel, DraftNotice } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { fmtQty } from "@/lib/format";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Printer } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAccess } from "@/features/access/hooks/use-access";
import { listAnimals } from "@/features/animals/lib/api";
import { listBatches } from "@/features/batches/lib/api";
import { getProfile } from "@/features/compliance/lib/api";
import { listInventory } from "@/features/inventory/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { cancelTreatmentPlan, createTreatmentPlan, listTreatmentPlans } from "../lib/api";
import { printPrescription } from "../lib/print-prescription";

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const EMPTY = { itemId: "", target: "batch", targetId: "", diagnosis: "", dose: "", applications: "1", intervalDays: "1", startDate: "", prescribedBy: "", notes: "" };

export function TreatmentPlansCard() {
  const featureOn = useAccess().isOn("treatmentPlans");
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const { canAny } = useAccess();
  const canCreate = canAny(["medicine.treatments.plan"]);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));

  const draft = useFormDraft("medicine.plan", { open, fields: { form: [form, setForm] } });

  const { data: plans = [] } = useQuery({ queryKey: ["treatment-plans", farmId], queryFn: () => listTreatmentPlans(farmId), enabled: !!farmId });
  const { data: farm } = useQuery({ queryKey: ["farm-profile", farmId], queryFn: () => getProfile(farmId), enabled: !!farmId, retry: false });
  const { data: items = [] } = useQuery({ queryKey: ["inventory", farmId, "for-plans"], queryFn: () => listInventory(farmId), enabled: open });
  const { data: batches = [] } = useQuery({ queryKey: ["batches", farmId, "ACTIVE"], queryFn: () => listBatches(farmId, { status: "ACTIVE" }), enabled: open });
  const { data: animals = [] } = useQuery({ queryKey: ["animals", farmId], queryFn: () => listAnimals(farmId), enabled: open && form.target === "animal" });
  const medicines = items.filter((i) => i.category === "MEDICINE");
  const targets =
    form.target === "batch"
      ? batches.map((b) => ({ id: b.id, label: `${b.code} · ${b.currentQuantity} cabezas` }))
      : animals.filter((a) => a.status === "ALIVE").map((a) => ({ id: a.id, label: a.earTag }));

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["treatment-plans", farmId] });
    void qc.invalidateQueries({ queryKey: ["tasks"] });
  };
  const onError = (e: Error) => toast.error(e.message);
  const create = useMutation({
    mutationFn: () =>
      createTreatmentPlan(farmId, {
        itemId: form.itemId,
        ...(form.target === "batch" ? { batchId: form.targetId } : { animalId: form.targetId }),
        dose: Number(form.dose),
        applications: Number(form.applications),
        intervalDays: Number(form.intervalDays) || 1,
        startDate: new Date(`${form.startDate || today()}T08:00:00`).toISOString(),
        diagnosis: form.diagnosis.trim() || undefined,
        prescribedBy: form.prescribedBy.trim() || undefined,
        notes: form.notes.trim() || undefined,
      }),
    onSuccess: (plan) => {
      draft.clear();
      toast.success("Tratamiento programado: cada dosis quedó en Tareas");
      if (plan.warning) toast.warning(plan.warning, { duration: 12000 });
      setForm(EMPTY);
      setOpen(false);
      refresh();
    },
    onError,
  });
  const cancel = useMutation({ mutationFn: (id: string) => cancelTreatmentPlan(farmId, id), onSuccess: refresh, onError });

  if (!featureOn) return null;
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle className="text-base">Tratamientos programados</CardTitle>
          <CardDescription>Varias dosis con su receta. Cada una aparece en Tareas y descuenta del almacén al marcarla hecha.</CardDescription>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" /> <DraftLabel form="medicine.plan">Programar</DraftLabel>
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sin tratamientos programados.</p>
        ) : (
          <ul className="max-h-96 divide-y overflow-y-auto rounded-lg border">
            {plans.map((p) => {
              const done = p.tasks.filter((t) => t.status === "DONE").length;
              const next = p.tasks.find((t) => t.status === "PENDING" || t.status === "IN_PROGRESS");
              return (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <div>
                    <p className="font-medium">
                      {p.item.name} · {p.animal ? `arete ${p.animal.earTag}` : `lote ${p.batch?.code ?? "—"}`}
                    </p>
                    <p className="text-muted-foreground">
                      {fmtQty(p.dose)} {p.item.unit} · {done} de {p.applications} aplicadas
                      {next ? ` · próxima ${new Date(next.dueDate).toLocaleDateString("es-BO")}` : ""}
                      {p.diagnosis ? ` · ${p.diagnosis}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {p.cancelledAt ? <Badge variant="outline">Suspendido</Badge> : !next ? <Badge variant="success">Completo</Badge> : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!printPrescription(p, farm)) toast.error("El navegador bloqueó la ventana de la receta");
                      }}
                    >
                      <Printer className="size-3.5" /> Receta
                    </Button>
                    {canCreate && next && (
                      <Button size="sm" variant="ghost" disabled={cancel.isPending} onClick={() => cancel.mutate(p.id)}>
                        Suspender
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Programar tratamiento</DialogTitle>
            <DialogDescription>Para un lote, la dosis es el total que se aplica a todo el lote cada vez.</DialogDescription>
          </DialogHeader>
          <DraftNotice draft={draft} />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1.5">
              <Label>Medicamento *</Label>
              <Select value={form.itemId} onValueChange={(itemId) => set({ itemId })}>
                <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                <SelectContent>
                  {medicines.map((i) => (
                    <SelectItem key={i.id} value={i.id}>{i.name} · hay {fmtQty(i.stock)} {i.unit}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Para</Label>
              <Select value={form.target} onValueChange={(target) => set({ target, targetId: "" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="batch">Un lote</SelectItem>
                  <SelectItem value="animal">Un animal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{form.target === "batch" ? "Lote *" : "Animal *"}</Label>
              <Select value={form.targetId} onValueChange={(targetId) => set({ targetId })}>
                <SelectTrigger><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                <SelectContent>
                  {targets.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Dosis por aplicación *</Label>
              <Input type="number" min="0" step="any" value={form.dose} onChange={(e) => set({ dose: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Nº de aplicaciones</Label>
              <Input type="number" min="1" max="30" value={form.applications} onChange={(e) => set({ applications: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Cada cuántos días</Label>
              <Input type="number" min="1" value={form.intervalDays} onChange={(e) => set({ intervalDays: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Primera aplicación</Label>
              <Input type="date" value={form.startDate || today()} onChange={(e) => set({ startDate: e.target.value })} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Diagnóstico</Label>
              <Input value={form.diagnosis} onChange={(e) => set({ diagnosis: e.target.value })} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Veterinario que indica</Label>
              <Input value={form.prescribedBy} placeholder={farm?.vetName ?? ""} onChange={(e) => set({ prescribedBy: e.target.value })} />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Indicaciones</Label>
              <Input value={form.notes} placeholder="Vía de aplicación, cuidados…" onChange={(e) => set({ notes: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button disabled={create.isPending || !form.itemId || !form.targetId || !(Number(form.dose) > 0) || !(Number(form.applications) >= 1)} onClick={() => create.mutate()}>
              Programar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
