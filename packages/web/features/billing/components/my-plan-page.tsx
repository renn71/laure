"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, QrCode } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { SimpleEmpty } from "@/components/ui/panel-states";
import { useAccess } from "@/features/access/hooks/use-access";
import { bob, shortDate } from "@/features/finance/lib/format";
import { INVOICE_STATUS_LABELS, SUBSCRIPTION_STATUS_LABELS } from "@/features/platform/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { balance, getFarmSubscription, reportPayment, unpaid, type FarmInvoice, type ReportMethod } from "../lib/api";

const METHODS: { value: ReportMethod; label: string }[] = [
  { value: "TRANSFER", label: "QR o transferencia" },
  { value: "DEPOSIT", label: "Depósito en banco" },
  { value: "CASH", label: "Efectivo" },
  { value: "OTHER", label: "Otro" },
];

function UsageRow({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-muted-foreground">{limit ? `${used} de ${limit}` : `${used} · sin límite`}</span>
      </div>
      {limit ? (
        <div className="h-1.5 rounded-full bg-muted">
          <div className={`h-1.5 rounded-full ${used > limit ? "bg-destructive" : "bg-primary-strong"}`} style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}

/** Plan de la granja, uso frente a los límites, facturas pendientes y cómo pagarlas (QR / transferencia). */
export function MyPlanPage() {
  const { user } = useAuth();
  const { isAdmin } = useAccess();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["farm-subscription", farmId], queryFn: () => getFarmSubscription(farmId), enabled: !!farmId });

  const [paying, setPaying] = useState<FarmInvoice | null>(null);
  const [method, setMethod] = useState<ReportMethod>("TRANSFER");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  const report = useMutation({
    mutationFn: () => reportPayment(farmId, paying!.id, { method, reference, note: note || undefined }),
    onSuccess: async () => {
      toast.success("Listo: avisamos tu pago. Lo confirmamos apenas se acredite.");
      setPaying(null);
      setReference("");
      setNote("");
      await qc.invalidateQueries({ queryKey: ["farm-subscription", farmId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (q.isLoading || !q.data) {
    return <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-lg" />)}</div>;
  }
  const { subscription: sub, usage, paymentInfo } = q.data;
  if (!sub) {
    return <SimpleEmpty title="Sin plan asignado" description="Tu granja todavía no tiene un plan. Escribinos y te lo activamos." />;
  }
  const pending = sub.invoices.filter(unpaid);
  const hasPaymentInfo = !!(paymentInfo.instructions || paymentInfo.qrImage || paymentInfo.contact);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              Plan {sub.plan.name}
              <Badge variant={sub.status === "ACTIVE" ? "success" : sub.status === "TRIALING" ? "secondary" : "destructive"}>
                {SUBSCRIPTION_STATUS_LABELS[sub.status]}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-lg font-semibold tabular-nums">
              {bob(Number(sub.priceBob))} <span className="text-sm font-normal text-muted-foreground">/ {sub.plan.interval === "YEARLY" ? "año" : "mes"}</span>
            </p>
            <p className="text-muted-foreground">
              {sub.status === "TRIALING"
                ? `Prueba gratis hasta el ${shortDate(sub.currentPeriodEnd)} (${Math.max(0, sub.daysLeft)} días).`
                : `Periodo actual hasta el ${shortDate(sub.currentPeriodEnd)}${pending.length ? "" : ", ya pagado"}.`}
            </p>
            {sub.status === "SUSPENDED" ? (
              <p className="text-destructive">La granja está en solo lectura por una factura impaga. Apenas confirmemos el pago vuelve a funcionar normal.</p>
            ) : sub.status === "PAST_DUE" ? (
              <p className="text-destructive">Tienes una factura vencida. Puedes seguir trabajando, pero regularízala para no pasar a solo lectura.</p>
            ) : null}
          </CardContent>
        </Card>

        {usage ? (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Uso del plan</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <UsageRow label="Usuarios" used={usage.users.used} limit={usage.users.limit} />
              <UsageRow label="Animales" used={usage.animals.used} limit={usage.animals.limit} />
              <UsageRow label="Galpones" used={usage.barns.used} limit={usage.barns.limit} />
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Facturas pendientes</CardTitle></CardHeader>
        <CardContent>
          {pending.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground"><CheckCircle2 className="size-4 text-emerald-600" /> Estás al día.</p>
          ) : (
            <ul className="divide-y">
              {pending.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {i.number} · {bob(balance(i))}
                      <Badge variant={i.status === "OVERDUE" ? "destructive" : "outline"} className="ml-2">{INVOICE_STATUS_LABELS[i.status]}</Badge>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Periodo {shortDate(i.periodStart)} al {shortDate(i.periodEnd)} · vence el {shortDate(i.dueDate)}
                    </p>
                  </div>
                  {i.reportedAt ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="size-3.5" /> Pago avisado el {shortDate(i.reportedAt)} · comprobante {i.reportedReference}
                    </span>
                  ) : isAdmin ? (
                    <Button size="sm" onClick={() => setPaying(i)}>Ya pagué</Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {hasPaymentInfo ? (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><QrCode className="size-4" /> Cómo pagar</CardTitle></CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row">
            {paymentInfo.qrImage ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL cargada por el superadmin
              <img src={paymentInfo.qrImage} alt="QR de pago" className="size-48 shrink-0 rounded-md border bg-white object-contain p-2" />
            ) : null}
            <div className="space-y-2 text-sm">
              {paymentInfo.instructions ? <p className="whitespace-pre-line">{paymentInfo.instructions}</p> : null}
              {paymentInfo.contact ? <p className="text-muted-foreground">Consultas de cobro: {paymentInfo.contact}</p> : null}
              <p className="text-muted-foreground">Después de pagar tocá <strong>Ya pagué</strong> en la factura y poné el número de comprobante.</p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={!!paying} onOpenChange={(o) => !o && setPaying(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Avisar pago</DialogTitle>
            <DialogDescription>{paying ? `Factura ${paying.number} por ${bob(balance(paying))}.` : null}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Cómo pagaste</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as ReportMethod)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Número de comprobante *</Label>
              <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Ej. 004512873" />
            </div>
            <div className="space-y-1.5">
              <Label>Nota</Label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opcional: banco, quién pagó…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaying(null)}>Cancelar</Button>
            <Button disabled={!reference.trim() || report.isPending} onClick={() => report.mutate()}>Avisar pago</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
