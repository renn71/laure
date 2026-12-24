"use client";

import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { AccessLink } from "@/components/access-link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";

import { listExecutions } from "../lib/api";
import {
  ORDER_STATUS_LABELS, PAYMENT_TRIGGER_LABELS, PRICING_MODE_LABELS,
  type SaleExecutionDetail, type SaleGmaGuide, type SalesOrder,
} from "../types";

const bob = (n: number) => `${n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs`;
const date = (iso: string) => new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(iso));

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

function esc(v: string | number | null | undefined) {
  return String(v ?? "—").replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/** Abre una hoja imprimible con los datos de la guía GMA registrada en el despacho. */
function printGma(g: SaleGmaGuide) {
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) return;
  const row = (k: string, v: string | number | null) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>GMA ${esc(g.guideNumber)}</title>
<style>body{font-family:system-ui,sans-serif;padding:32px;color:#111}h1{font-size:18px}table{border-collapse:collapse;width:100%;margin-bottom:16px}
th,td{border:1px solid #999;padding:6px 10px;text-align:left;font-size:13px}th{width:34%;background:#f3f3f3}</style></head><body>
<h1>Guía de Movimiento Animal (GMA) — N° ${esc(g.guideNumber)}</h1>
<table>${row("N° interno", g.internalGuideNumber)}${row("Emitida", date(g.issuedAt))}${row("Válida hasta", date(g.validUntilAt))}
${row("Solicitante", g.applicantName)}${row("C.I. solicitante", g.applicantCi)}</table>
<table>${row("Origen", g.originFarmName)}${row("Código SENASAG origen", g.originSenasagCode)}${row("Ubicación origen", g.originLocation)}</table>
<table>${row("Destino", g.destinationName)}${row("Código SENASAG destino", g.destinationSenasagCode)}${row("Ubicación destino", g.destinationLocation)}</table>
<table>${row("Placa", g.vehiclePlate)}${row("Conductor", g.driverName)}${row("C.I. conductor", g.driverCi)}${row("Total porcinos", g.totalSwine)}</table>
<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
}

function ExecutionBlock({ ex }: { ex: SaleExecutionDetail }) {
  const paid = ex.paymentRecords?.reduce((s, p) => s + p.amountBob, 0) ?? 0;
  const total = ex.settlement?.finalAmountBob ?? ex.estimatedAmountBob;
  return (
    <div className="rounded-lg border p-3 space-y-2 text-sm">
      <div className="flex items-center justify-between">
        <p className="font-medium">Despacho del {date(ex.executedAt)} · {ex.farmHeadCount} cabezas</p>
        <Badge variant={ex.status === "SETTLED" ? "success" : "secondary"}>
          {ex.status === "SETTLED" ? "Liquidado" : "Pendiente de liquidar"}
        </Badge>
      </div>
      <p className="text-muted-foreground">
        Peso promedio {ex.farmAvgWeightKg.toFixed(1)} kg · neto {ex.farmNetWeightKg.toFixed(1)} kg · estimado {bob(ex.estimatedAmountBob)}
      </p>
      {ex.lines?.length > 0 && (
        <p className="text-muted-foreground">Lotes: {ex.lines.map((l) => `${l.batch.code} (${l.headCount})`).join(", ")}</p>
      )}
      {ex.gmaGuide && (
        <div className="flex items-center justify-between rounded bg-muted/50 px-2 py-1.5">
          <span>GMA {ex.gmaGuide.guideNumber} · {ex.gmaGuide.vehiclePlate} · hasta {date(ex.gmaGuide.validUntilAt)}</span>
          <Button size="sm" variant="ghost" onClick={() => printGma(ex.gmaGuide!)}>
            <Printer className="size-3.5 mr-1" /> Imprimir
          </Button>
        </div>
      )}
      {ex.settlement ? (
        <p>
          Liquidación: <strong>{bob(ex.settlement.finalAmountBob)}</strong> · peso matadero {ex.settlement.slaughterhouseNetWeightKg.toFixed(1)} kg
          {ex.settlement.weightDifferenceKg != null && ` (dif. ${ex.settlement.weightDifferenceKg.toFixed(1)} kg)`}
        </p>
      ) : (
        <p className="text-muted-foreground">
          Aún sin liquidar <AccessLink className="underline" href="/ventas/liquidaciones">registrar liquidación</AccessLink>
        </p>
      )}
      {ex.installments.length > 0 && (
        <div className="space-y-1">
          {ex.installments.map((i) => (
            <div key={i.id} className="flex justify-between text-xs">
              <span>Cuota #{i.installmentNumber} · vence {date(i.dueDate)}</span>
              <span>{bob(i.paidAmountBob)} / {bob(i.amountBob)} · {i.status}</span>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">Cobrado {bob(paid)} de {bob(total)} — saldo {bob(Math.max(total - paid, 0))}</p>
    </div>
  );
}

export function OrderDetailDialog({ order, farmId, onClose }: { order: SalesOrder; farmId: string; onClose: () => void }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ["sale-executions", farmId],
    queryFn: () => listExecutions(farmId),
  });
  const executions = (data as unknown as SaleExecutionDetail[]).filter((e) => e.salesOrder.id === order.id);
  const dispatched = executions.reduce((s, e) => s + e.farmHeadCount, 0);

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Pedido — {order.customer.name}
            <Badge variant="outline">{ORDER_STATUS_LABELS[order.status]}</Badge>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-x-6 gap-y-1">
            <span className="text-muted-foreground">Sección</span>
            <span>{order.environment.name ?? order.environment.code}</span>
            <span className="text-muted-foreground">Cabezas</span>
            <span>{dispatched} despachadas de {order.plannedHeadCount}</span>
            <span className="text-muted-foreground">Precio</span>
            <span>
              {PRICING_MODE_LABELS[order.pricingMode]}
              {order.pricePerKgBob ? ` · ${order.pricePerKgBob.toFixed(2)} Bs/kg` : ""}
            </span>
            <span className="text-muted-foreground">Pago</span>
            <span>{PAYMENT_TRIGGER_LABELS[order.paymentTrigger]}</span>
            {order.plannedDate && (
              <>
                <span className="text-muted-foreground">Fecha prevista</span>
                <span>{date(order.plannedDate)}</span>
              </>
            )}
            {order.destinationCustomer && (
              <>
                <span className="text-muted-foreground">Destino</span>
                <span>{order.destinationCustomer.name}</span>
              </>
            )}
          </div>
          {order.negotiationNotes && <p className="text-muted-foreground">Negociación: {order.negotiationNotes}</p>}

          {order.lines.length > 0 && (
            <>
              <Separator />
              <div>
                <p className="font-medium mb-1">Lotes asignados</p>
                {order.lines.map((l) => (
                  <div key={l.id} className="flex justify-between">
                    <span>{l.batch.code}</span>
                    <span>{l.plannedHeadCount} cabezas</span>
                  </div>
                ))}
              </div>
            </>
          )}

          <Separator />
          <p className="font-medium">Despachos, liquidación y cobros</p>
          {isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : executions.length === 0 ? (
            <p className="text-muted-foreground">Todavía no hay despachos.</p>
          ) : (
            executions.map((ex) => <ExecutionBlock key={ex.id} ex={ex} />)
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
