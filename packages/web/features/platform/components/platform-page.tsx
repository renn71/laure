"use client";

import { PageHeader, RowActions } from "@/components/ds";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ban, Building2, CreditCard, Plus, Power, RefreshCw, TrendingUp, Users, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { bob, shortDate } from "@/features/finance/lib/format";
import { ModulePicker } from "@/features/access/components/module-picker";
import { getCatalog } from "@/features/access/lib/api";
import { FarmsTab } from "./farms-tab";
import { PaymentInfoCard } from "@/features/billing/components/payment-info-card";
import {
  assignPlan, createPlan, fetchMetrics, listFarms, listInvoices, listPlans, listSubscriptions,
  payInvoice, renewSubscription, runDunning, setSubscriptionStatus, updatePlan,
  INVOICE_STATUS_LABELS, SUBSCRIPTION_STATUS_LABELS,
  type PlanInterval, type SubscriptionStatus,
} from "../lib/api";

const STATUS_VARIANT: Record<SubscriptionStatus, "default" | "secondary" | "destructive" | "outline" | "success"> = {
  TRIALING: "secondary",
  ACTIVE: "success",
  PAST_DUE: "destructive",
  SUSPENDED: "destructive",
  CANCELLED: "outline",
};

function Kpi({ title, value, hint, icon: Icon }: { title: string; value: string; hint?: string; icon: typeof Users }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-lg font-semibold tabular-nums">{value}</div>
        {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

export function PlatformPage() {
  const qc = useQueryClient();

  const [planOpen, setPlanOpen] = useState(false);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priceBob, setPriceBob] = useState("");
  const [interval, setInterval] = useState<PlanInterval>("MONTHLY");
  const [trialDays, setTrialDays] = useState("14");
  const [maxUsers, setMaxUsers] = useState("");
  const [maxAnimals, setMaxAnimals] = useState("");
  const [maxBarns, setMaxBarns] = useState("");
  const [planModules, setPlanModules] = useState<string[]>([]);
  const [applyModules, setApplyModules] = useState(false);

  const [assignOpen, setAssignOpen] = useState(false);
  const [farmId, setFarmId] = useState("");
  const [planId, setPlanId] = useState("");
  const [startTrial, setStartTrial] = useState(true);

  const metrics = useQuery({ queryKey: ["platform", "metrics"], queryFn: fetchMetrics });
  const plans = useQuery({ queryKey: ["platform", "plans"], queryFn: () => listPlans(true) });
  const subscriptions = useQuery({ queryKey: ["platform", "subscriptions"], queryFn: listSubscriptions });
  const invoices = useQuery({ queryKey: ["platform", "invoices"], queryFn: listInvoices });
  const farms = useQuery({ queryKey: ["platform", "farms"], queryFn: listFarms });
  const catalog = useQuery({ queryKey: ["access", "catalog"], queryFn: getCatalog, staleTime: 5 * 60 * 1000 });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["platform"] });

  const planMutation = useMutation({
    mutationFn: () =>
      createPlan({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        priceBob: Number(priceBob) || 0,
        interval,
        trialDays: Number(trialDays) || 0,
        maxUsers: maxUsers ? Number(maxUsers) : undefined,
        maxAnimals: maxAnimals ? Number(maxAnimals) : undefined,
        maxBarns: maxBarns ? Number(maxBarns) : undefined,
        features: planModules,
      }),
    onSuccess: () => {
      toast.success("Plan creado");
      setPlanOpen(false);
      setPlanModules([]);
      setCode("");
      setName("");
      setPriceBob("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const togglePlan = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => updatePlan(id, { isActive }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  const assignMutation = useMutation({
    mutationFn: () => assignPlan(farmId, { planId, startTrial, applyModules }),
    onSuccess: () => {
      toast.success("Plan asignado");
      setAssignOpen(false);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: SubscriptionStatus }) => setSubscriptionStatus(id, status),
    onSuccess: () => {
      toast.success("Estado actualizado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const renewMutation = useMutation({
    mutationFn: (id: string) => renewSubscription(id),
    onSuccess: () => {
      toast.success("Periodo renovado y factura emitida");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const payMutation = useMutation({
    mutationFn: ({ id, amountBob, method, reference }: { id: string; amountBob: number; method?: string | null; reference?: string | null }) =>
      payInvoice(id, { amountBob, paymentMethod: method ?? "TRANSFER", ...(reference ? { paymentReference: reference } : {}) }),
    onSuccess: () => {
      toast.success("Factura cobrada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dunningMutation = useMutation({
    mutationFn: runDunning,
    onSuccess: (r) => {
      toast.success(`${r.markedOverdue} facturas vencidas · ${r.pastDue} suscripciones en mora`);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const m = metrics.data;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Plataforma"
        description="Planes, suscripciones y facturación de las granjas clientes."
        actions={<><Button variant="outline" onClick={() => dunningMutation.mutate()} disabled={dunningMutation.isPending}>
          <RefreshCw className="size-3.5" />
          Revisar morosidad
        </Button></>}
      />

      {m ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Kpi title="MRR" value={bob(m.mrrBob)} hint={`ARR ${bob(m.arrBob)}`} icon={TrendingUp} />
          <Kpi title="Granjas activas" value={String(m.activeFarms)} hint={`${m.farms} en total`} icon={Building2} />
          <Kpi title="Usuarios" value={String(m.users)} icon={Users} />
          <Kpi
            title="Cobrado este mes"
            value={bob(m.collectedThisMonthBob)}
            hint={`${bob(m.openReceivableBob)} por cobrar · ${m.openInvoices} facturas`}
            icon={Wallet}
          />
        </div>
      ) : null}

      <Tabs defaultValue="farms">
        <TabsList>
          <TabsTrigger value="farms">Empresas</TabsTrigger>
          <TabsTrigger value="subscriptions">Suscripciones</TabsTrigger>
          <TabsTrigger value="plans">Planes</TabsTrigger>
          <TabsTrigger value="invoices">Facturas</TabsTrigger>
          <TabsTrigger value="billing">Cobro</TabsTrigger>
        </TabsList>

        <TabsContent value="farms">
          <FarmsTab />
        </TabsContent>

        <TabsContent value="subscriptions" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setAssignOpen(true)}>
              <Plus className="size-3.5" />
              Asignar plan a granja
            </Button>
          </div>
          {subscriptions.isLoading ? (
            <LoadingTable />
          ) : (subscriptions.data ?? []).length === 0 ? (
            <SimpleEmpty title="Sin suscripciones" description="Asigne un plan a una granja para empezar a facturar." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Granja</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Periodo actual</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead className="w-56" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(subscriptions.data ?? []).map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.farm.name}</TableCell>
                    <TableCell>{s.plan.name}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[s.status]}>{SUBSCRIPTION_STATUS_LABELS[s.status]}</Badge>
                    </TableCell>
                    <TableCell>
                      {shortDate(s.currentPeriodStart)} → {shortDate(s.currentPeriodEnd)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{bob(s.priceBob)}</TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        actions={[
                          {
                            label: "Renovar", icon: <RefreshCw />, primary: true, onSelect: () => renewMutation.mutate(s.farmId),
                            confirm: { title: `¿Renovar a ${s.farm.name}?`, description: `Empieza un periodo nuevo y se emite el cobro de ${bob(s.priceBob)}.` },
                          },
                          s.status === "SUSPENDED"
                            ? { label: "Reactivar", icon: <Power />, onSelect: () => statusMutation.mutate({ id: s.farmId, status: "ACTIVE" }) }
                            : {
                                label: "Suspender", icon: <Ban />, destructive: true, onSelect: () => statusMutation.mutate({ id: s.farmId, status: "SUSPENDED" }),
                                confirm: { title: `¿Suspender a ${s.farm.name}?`, description: "La granja pierde el acceso normal hasta que la reactives." },
                              },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="plans" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setPlanOpen(true)}>
              <Plus className="size-3.5" />
              Nuevo plan
            </Button>
          </div>
          {plans.isLoading ? (
            <LoadingTable />
          ) : (plans.data ?? []).length === 0 ? (
            <SimpleEmpty title="Sin planes" description="Cree el primer plan comercial del SaaS." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead>Ciclo</TableHead>
                  <TableHead>Prueba</TableHead>
                  <TableHead>Límites</TableHead>
                  <TableHead>Módulos</TableHead>
                  <TableHead>Granjas</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(plans.data ?? []).map((p) => (
                  <TableRow key={p.id} className={p.isActive ? "" : "opacity-50"}>
                    <TableCell className="font-mono text-xs">{p.code}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{bob(p.priceBob)}</TableCell>
                    <TableCell>{p.interval === "MONTHLY" ? "Mensual" : "Anual"}</TableCell>
                    <TableCell>{p.trialDays} días</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {[
                        p.maxUsers ? `${p.maxUsers} usuarios` : null,
                        p.maxAnimals ? `${p.maxAnimals} animales` : null,
                        p.maxBarns ? `${p.maxBarns} galpones` : null,
                      ].filter(Boolean).join(" · ") || "Sin límites"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {p.features?.length ? `${p.features.length} módulos` : "Los de siempre"}
                    </TableCell>
                    <TableCell className="tabular-nums">{p._count?.subscriptions ?? 0}</TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        actions={[
                          { label: p.isActive ? "Desactivar" : "Activar", icon: <Power />, onSelect: () => togglePlan.mutate({ id: p.id, isActive: !p.isActive }) },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="invoices">
          {invoices.isLoading ? (
            <LoadingTable />
          ) : (invoices.data ?? []).length === 0 ? (
            <SimpleEmpty title="Sin facturas" description="Las facturas se emiten al activar o renovar una suscripción." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Granja</TableHead>
                  <TableHead>Periodo</TableHead>
                  <TableHead>Vence</TableHead>
                  <TableHead className="text-right">Monto</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="w-28" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(invoices.data ?? []).map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-xs">{i.number}</TableCell>
                    <TableCell>{i.subscription?.farm.name ?? "—"}</TableCell>
                    <TableCell>{shortDate(i.periodStart)} → {shortDate(i.periodEnd)}</TableCell>
                    <TableCell className={i.isOverdue ? "text-destructive" : ""}>{shortDate(i.dueDate)}</TableCell>
                    <TableCell className="text-right tabular-nums">{bob(i.amountBob)}</TableCell>
                    <TableCell>
                      <Badge variant={i.status === "PAID" ? "success" : i.status === "OVERDUE" ? "destructive" : "outline"}>
                        {INVOICE_STATUS_LABELS[i.status]}
                      </Badge>
                      {i.status !== "PAID" && i.reportedAt ? (
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300" title={i.reportedNote ?? undefined}>
                          Pago avisado {shortDate(i.reportedAt)} · comp. {i.reportedReference}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        actions={[
                          {
                            label: "Cobrar", icon: <CreditCard />, primary: true, hidden: i.status === "PAID",
                            onSelect: () =>
                              payMutation.mutate({
                                id: i.id,
                                amountBob: Number(i.amountBob) - Number(i.paidAmountBob),
                                method: i.reportedMethod,
                                reference: i.reportedReference,
                              }),
                            confirm: { title: "¿Registrar el cobro?", description: `Se marcarán como cobrados ${bob(Number(i.amountBob) - Number(i.paidAmountBob))}.` },
                          },
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>
        <TabsContent value="billing">
          <PaymentInfoCard />
        </TabsContent>
      </Tabs>

      <Dialog open={planOpen} onOpenChange={setPlanOpen}>
        <DialogContent className="max-h-[92vh] sm:max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nuevo plan</DialogTitle>
            <DialogDescription>Los límites vacíos equivalen a uso ilimitado.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Código *</Label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="PRO" />
            </div>
            <div className="space-y-1.5">
              <Label>Nombre *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Profesional" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Descripción</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Precio (Bs)</Label>
              <Input type="number" min={0} step="0.01" value={priceBob} onChange={(e) => setPriceBob(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Ciclo</Label>
              <Select value={interval} onValueChange={(v) => setInterval(v as PlanInterval)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MONTHLY">Mensual</SelectItem>
                  <SelectItem value="YEARLY">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Días de prueba</Label>
              <Input type="number" min={0} value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Máx. usuarios</Label>
              <Input type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Máx. animales</Label>
              <Input type="number" min={1} value={maxAnimals} onChange={(e) => setMaxAnimals(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Máx. galpones</Label>
              <Input type="number" min={1} value={maxBarns} onChange={(e) => setMaxBarns(e.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Módulos incluidos</Label>
              {catalog.data ? (
                <ModulePicker
                  catalog={catalog.data.modules}
                  value={planModules.length ? planModules : catalog.data.modules.filter((m) => m.core).map((m) => m.key)}
                  onChange={setPlanModules}
                />
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPlanOpen(false)}>Cancelar</Button>
            <Button onClick={() => planMutation.mutate()} disabled={!code.trim() || !name.trim() || planMutation.isPending}>
              Crear plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Asignar plan</DialogTitle>
            <DialogDescription>
              Con prueba activa no se emite factura hasta que termine el periodo gratuito.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label>Granja</Label>
              <Select value={farmId} onValueChange={setFarmId}>
                <SelectTrigger><SelectValue placeholder="Seleccione…" /></SelectTrigger>
                <SelectContent>
                  {(farms.data ?? []).map((f) => <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Plan</Label>
              <Select value={planId} onValueChange={setPlanId}>
                <SelectTrigger><SelectValue placeholder="Seleccione…" /></SelectTrigger>
                <SelectContent>
                  {(plans.data ?? []).filter((p) => p.isActive).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.name} · {bob(p.priceBob)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={startTrial} onChange={(e) => setStartTrial(e.target.checked)} />
              Iniciar con periodo de prueba
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={applyModules} onChange={(e) => setApplyModules(e.target.checked)} />
              Aplicar a la granja los módulos de este plan
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancelar</Button>
            <Button onClick={() => assignMutation.mutate()} disabled={!farmId || !planId || assignMutation.isPending}>
              Asignar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
