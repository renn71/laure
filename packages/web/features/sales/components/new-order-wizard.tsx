"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { DraftNotice } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { listEnvironments } from "@/features/infrastructure/lib/api";
import { ENV_TYPE_LABELS } from "@/features/infrastructure/types";
import { listBatches } from "@/features/batches/lib/api";
import { confirmSalesOrder, createSalesOrder, fetchCostReference, listCustomers } from "../lib/api";
import {
  PAYMENT_TRIGGER_LABELS,
  PRICING_MODE_LABELS,
  type CostReference,
  type PaymentStructure,
  type PaymentTrigger,
  type PricingMode,
} from "../types";

const STEPS = [
  { id: 1, label: "Comercial", description: "Cliente y origen del lote" },
  { id: 2, label: "Precio", description: "Costos y negociación" },
  { id: 3, label: "Pago", description: "Condiciones de cobro" },
  { id: 4, label: "Confirmar", description: "Revisión final" },
] as const;

function WizardStepper({ step }: { step: number }) {
  return (
    <nav aria-label="Progreso del pedido" className="flex items-start gap-0 w-full pt-1">
      {STEPS.map((s, i) => {
        const done = step > s.id;
        const active = step === s.id;
        return (
          <div key={s.id} className="flex items-start flex-1 min-w-0 last:flex-none">
            <div className="flex flex-col items-start gap-1.5 min-w-0 flex-1">
              <div className="flex items-center gap-2 w-full">
                <div
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                    done && "border-primary-strong bg-primary text-primary-foreground",
                    active && !done && "border-primary-strong bg-primary/30 text-primary-strong",
                    !active && !done && "border-muted-foreground/25 text-muted-foreground",
                  )}
                >
                  {done ? <Check className="size-4" /> : s.id}
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    className={cn(
                      "h-0.5 flex-1 rounded-full mt-0",
                      step > s.id ? "bg-primary-strong" : "bg-muted",
                    )}
                  />
                )}
              </div>
              <div className="pl-0.5">
                <span
                  className={cn(
                    "block text-sm font-medium",
                    active ? "text-foreground" : done ? "text-foreground/80" : "text-muted-foreground",
                  )}
                >
                  {s.label}
                </span>
                <span className="hidden sm:block text-xs text-muted-foreground">{s.description}</span>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

function FormField({ label, hint, children }: { label: string; hint?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label className="text-sm">{label}</Label>
      {children}
      {hint}
    </div>
  );
}

function StepHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="text-sm font-semibold text-foreground">{children}</h3>;
}

function SummaryRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right">{value ?? "—"}</span>
    </div>
  );
}

function OrderSummaryPanel({
  customerName,
  destinationName,
  environmentLabel,
  plannedHeadCount,
  availableHeads,
  marketRef,
  pricingMode,
  pricePerKgBob,
  paymentTrigger,
  paymentStructure,
  installmentCount,
  costRef,
}: {
  customerName?: string;
  destinationName?: string;
  environmentLabel?: string;
  plannedHeadCount: string;
  availableHeads: number;
  marketRef: string;
  pricingMode: PricingMode;
  pricePerKgBob: string;
  paymentTrigger: PaymentTrigger;
  paymentStructure: PaymentStructure;
  installmentCount: string;
  costRef: CostReference | null;
}) {
  const heads = parseInt(plannedHeadCount, 10) || 0;
  const price = parseFloat(pricePerKgBob) || 0;
  const estimatedMargin =
    costRef?.totals.estimatedWeightKg != null && price > 0
      ? price * costRef.totals.estimatedWeightKg - costRef.totals.totalCostBob
      : null;
  const estimatedRevenue =
    costRef?.totals.estimatedWeightKg != null && price > 0
      ? price * costRef.totals.estimatedWeightKg
      : null;

  return (
    <aside className="space-y-6 min-w-0 lg:pl-8 lg:border-l">
      <div>
        <p className="text-lg font-semibold">Resumen del pedido</p>
        <p className="text-sm text-muted-foreground mt-1">
          Revisa todos los datos antes de confirmar.
        </p>
      </div>

      {estimatedMargin != null && (
        <div className="space-y-1 pb-2">
          <p className="text-xs text-muted-foreground uppercase tracking-wide">Margen estimado</p>
          <p className={cn("font-brand text-3xl font-bold tabular-nums", estimatedMargin >= 0 ? "text-success-soft-foreground" : "text-destructive")}>
            {estimatedMargin.toFixed(2)} Bs
          </p>
          {estimatedRevenue != null && (
            <p className="text-sm text-muted-foreground">
              Ingreso estimado: <span className="font-medium text-foreground tabular-nums">{estimatedRevenue.toFixed(2)} Bs</span>
            </p>
          )}
        </div>
      )}

      <Separator />

      <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold pb-1">Comercial</p>
          <SummaryRow label="Comprador" value={customerName} />
          <SummaryRow label="Matadero" value={destinationName ?? "—"} />
          <SummaryRow label="Sección" value={environmentLabel} />
          <SummaryRow
            label="Cabezas"
            value={
              heads > 0 ? (
                <span>
                  {heads}
                  {environmentLabel ? (
                    <span className="text-muted-foreground font-normal"> / {availableHeads} disp.</span>
                  ) : null}
                </span>
              ) : null
            }
          />
        </div>

        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold pb-1">Negociación y pago</p>
          <SummaryRow label="ADEPOR ref." value={marketRef ? `${marketRef} Bs/kg` : "—"} />
          <SummaryRow label="Modalidad" value={PRICING_MODE_LABELS[pricingMode]} />
          <SummaryRow label="Precio acordado" value={pricePerKgBob ? `${pricePerKgBob} Bs/kg` : "—"} />
          <SummaryRow label="Cobro" value={PAYMENT_TRIGGER_LABELS[paymentTrigger]} />
          <SummaryRow
            label="Forma de pago"
            value={paymentStructure === "INSTALLMENTS" ? `${installmentCount} cuotas` : "Pago único"}
          />
        </div>
      </div>

      {costRef && (
        <>
          <Separator />
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Costos (FIFO)</p>
            <SummaryRow label="Alimento" value={`${costRef.totals.foodCostBob.toFixed(2)} Bs`} />
            <SummaryRow label="Medicina" value={`${costRef.totals.medicineCostBob.toFixed(2)} Bs`} />
            <SummaryRow label="Gastos del lote" value={`${(costRef.totals.expenseCostBob ?? 0).toFixed(2)} Bs`} />
            <SummaryRow label="Costo de la cría (madre)" value={`${(costRef.totals.originCostBob ?? 0).toFixed(2)} Bs`} />
            <SummaryRow label="Total costo" value={`${costRef.totals.totalCostBob.toFixed(2)} Bs`} />
            <SummaryRow label="Costo/cabeza" value={`${costRef.totals.costPerHeadBob?.toFixed(2) ?? "—"} Bs`} />
            {costRef.lines.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Lotes asignados</p>
                {costRef.lines.map((l) => (
                  <p key={l.batchId} className="text-sm flex justify-between gap-2 text-muted-foreground">
                    <span className="font-mono text-foreground">{l.batchCode}</span>
                    <span>{l.headCount} cab · {l.avgWeightKg?.toFixed(1) ?? "—"} kg</span>
                  </p>
                ))}
              </div>
            )}
            {costRef.allocationWarning && (
              <p className="text-sm text-warning-soft-foreground">
                Solo {costRef.allocationWarning.availableHeadCount} de {costRef.allocationWarning.requestedHeadCount} cabezas
                pueden asignarse en esta sección.
              </p>
            )}
          </div>
        </>
      )}

      <p className="text-sm text-muted-foreground pt-2">
        Al confirmar el pedido queda registrado y disponible en Despachos.
      </p>
    </aside>
  );
}

export function NewOrderWizard({
  open,
  onOpenChange,
  farmId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  farmId: string;
}) {
  const qc = useQueryClient();
  const [step, setStep] = useState(1);
  const [customerId, setCustomerId] = useState("");
  const [destinationCustomerId, setDestinationCustomerId] = useState("");
  const [environmentId, setEnvironmentId] = useState("");
  const [plannedHeadCount, setPlannedHeadCount] = useState("");
  const [pricePerKgBob, setPricePerKgBob] = useState("");
  const [marketRef, setMarketRef] = useState("");
  const [pricingMode, setPricingMode] = useState<PricingMode>("LIVE_WEIGHT");
  const [paymentTrigger, setPaymentTrigger] = useState<PaymentTrigger>("ON_SLAUGHTERHOUSE_WEIGHT");
  const [paymentStructure, setPaymentStructure] = useState<PaymentStructure>("SINGLE");
  const [installmentCount, setInstallmentCount] = useState("3");
  const [costRef, setCostRef] = useState<CostReference | null>(null);
  const [loadingCost, setLoadingCost] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manualQty, setManualQty] = useState<Record<string, string>>({});

  const draft = useFormDraft("sales.order", {
    open,
    fields: {
      step: [step, setStep], customerId: [customerId, setCustomerId], destinationCustomerId: [destinationCustomerId, setDestinationCustomerId], environmentId: [environmentId, setEnvironmentId], plannedHeadCount: [plannedHeadCount, setPlannedHeadCount],
      pricePerKgBob: [pricePerKgBob, setPricePerKgBob], marketRef: [marketRef, setMarketRef], pricingMode: [pricingMode, setPricingMode], paymentTrigger: [paymentTrigger, setPaymentTrigger], paymentStructure: [paymentStructure, setPaymentStructure], installmentCount: [installmentCount, setInstallmentCount],
      costRef: [costRef, setCostRef], manualMode: [manualMode, setManualMode], manualQty: [manualQty, setManualQty],
    },
  });

  const { data: customers = [] } = useQuery({
    queryKey: ["customers", farmId],
    queryFn: () => listCustomers(farmId),
    enabled: !!farmId && open,
  });
  const { data: environments = [] } = useQuery({
    queryKey: ["environments", farmId],
    queryFn: () => listEnvironments(farmId),
    enabled: !!farmId && open,
  });
  const { data: envBatches = [] } = useQuery({
    queryKey: ["batches", farmId, "ACTIVE", environmentId],
    queryFn: () => listBatches(farmId, { status: "ACTIVE", environmentId }),
    enabled: !!farmId && !!environmentId && open,
  });

  const availableHeads = envBatches.reduce((sum, b) => sum + b.currentQuantity, 0);
  const manualLines = envBatches
    .map((b) => ({ batchId: b.id, plannedHeadCount: parseInt(manualQty[b.id] ?? "", 10) || 0 }))
    .filter((l) => l.plannedHeadCount > 0);

  function setBatchQty(batchId: string, value: string, max: number) {
    const next = { ...manualQty, [batchId]: String(Math.min(Math.max(parseInt(value, 10) || 0, 0), max) || "") };
    setManualQty(next);
    const total = Object.values(next).reduce((s, v) => s + (parseInt(v, 10) || 0), 0);
    setPlannedHeadCount(total > 0 ? String(total) : "");
    setCostRef(null);
  }
  const requestedHeads = parseInt(plannedHeadCount, 10) || 0;
  const headsShortfall = requestedHeads > availableHeads ? requestedHeads - availableHeads : 0;

  const selectedEnv = environments.find((e) => e.id === environmentId);
  const environmentLabel = selectedEnv
    ? `${selectedEnv.name ?? selectedEnv.code} (${ENV_TYPE_LABELS[selectedEnv.type]})`
    : undefined;

  const customerName = customers.find((c) => c.id === customerId)?.name;
  const destinationName = destinationCustomerId
    ? customers.find((c) => c.id === destinationCustomerId)?.name
    : undefined;

  function resetForm() {
    setStep(1);
    setCustomerId("");
    setDestinationCustomerId("");
    setEnvironmentId("");
    setPlannedHeadCount("");
    setPricePerKgBob("");
    setMarketRef("");
    setPricingMode("LIVE_WEIGHT");
    setPaymentTrigger("ON_SLAUGHTERHOUSE_WEIGHT");
    setPaymentStructure("SINGLE");
    setInstallmentCount("3");
    setCostRef(null);
    setManualMode(false);
    setManualQty({});
  }

  useEffect(() => {
    if (!open) resetForm();
  }, [open]);

  async function loadCostPreview() {
    if (!environmentId || !plannedHeadCount) return;
    setLoadingCost(true);
    try {
      const ref = await fetchCostReference(farmId, {
        environmentId,
        plannedHeadCount: parseInt(plannedHeadCount, 10),
        allocationMode: manualMode ? "MANUAL_BATCHES" : "AUTO_FIFO_ENV",
        ...(manualMode ? { manualLines: JSON.stringify(manualLines) } : {}),
        ...(pricePerKgBob ? { pricePerKgBob: parseFloat(pricePerKgBob) } : {}),
      });
      setCostRef(ref);
      if (ref.allocationWarning) {
        toast.warning(
          `Solo hay ${ref.allocationWarning.availableHeadCount} cabezas activas (pediste ${ref.allocationWarning.requestedHeadCount}).`,
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al calcular costos");
    } finally {
      setLoadingCost(false);
    }
  }

  const createMut = useMutation({
    mutationFn: async () => {
      const order = await createSalesOrder(farmId, {
        customerId,
        destinationCustomerId: destinationCustomerId || undefined,
        environmentId,
        plannedHeadCount: parseInt(plannedHeadCount, 10),
        pricingMode,
        ...(manualMode ? { allocationMode: "MANUAL_BATCHES", manualLines } : {}),
        pricePerKgBob: parseFloat(pricePerKgBob),
        paymentTrigger,
        paymentStructure,
        installmentCount: paymentStructure === "INSTALLMENTS" ? parseInt(installmentCount, 10) : undefined,
        marketReferencePriceBob: marketRef ? parseFloat(marketRef) : undefined,
      });
      return confirmSalesOrder(farmId, order.id);
    },
    onSuccess: () => {
      draft.clear();
      qc.invalidateQueries({ queryKey: ["sales-orders", farmId] });
      toast.success("Pedido confirmado");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const step1Valid = !!customerId && !!environmentId && !!plannedHeadCount && headsShortfall === 0;
  const step2Valid = !!pricePerKgBob && !!costRef && !costRef.allocationWarning;
  const step3Valid = paymentStructure !== "INSTALLMENTS" || (parseInt(installmentCount, 10) >= 2);

  const canNext = useMemo(() => {
    if (step === 1) return step1Valid;
    if (step === 2) return step2Valid;
    if (step === 3) return step3Valid;
    return false;
  }, [step, step1Valid, step2Valid, step3Valid]);

  async function handleNext() {
    if (step === 1) await loadCostPreview();
    if (step < 4) setStep(step + 1);
  }

  const currentStepMeta = STEPS[step - 1];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(1120px,calc(100vw-1.5rem))] max-w-none sm:max-w-none h-[min(820px,calc(100vh-1.5rem))] max-h-[calc(100vh-1.5rem)] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-8 pt-7 pb-5 border-b shrink-0 space-y-5 bg-muted/20">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pr-8">
            <div>
              <DialogTitle className="text-xl">Nuevo pedido de venta</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1.5">
                Paso {step} de {STEPS.length} · {currentStepMeta.description}
              </p>
            </div>
          </div>
          <WizardStepper step={step} />
          <DraftNotice draft={draft} />
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-8 py-6 bg-background">
          <div
            className={cn(
              "min-h-[420px]",
              step === 4
                ? "grid lg:grid-cols-[minmax(280px,0.75fr)_minmax(0,1.25fr)] gap-8 items-start"
                : "max-w-3xl mx-auto w-full",
            )}
          >
            {step < 4 && (
            <div className="space-y-8 min-w-0">
              {step === 1 && (
                <div className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField label="Comprador *">
                      <Select value={customerId} onValueChange={setCustomerId}>
                        <SelectTrigger className="h-11 w-full"><SelectValue placeholder="Seleccionar…" /></SelectTrigger>
                        <SelectContent>
                          {customers.map((c) => (
                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label="Matadero destino">
                      <Select value={destinationCustomerId} onValueChange={setDestinationCustomerId}>
                        <SelectTrigger className="h-11 w-full"><SelectValue placeholder="Opcional…" /></SelectTrigger>
                        <SelectContent>
                          {customers
                            .filter((c) => c.customerType === "FRIGORIFICO" || c.customerType === "OTHER")
                            .map((c) => (
                              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField label="Ambiente origen *">
                      <Select value={environmentId} onValueChange={setEnvironmentId}>
                        <SelectTrigger className="h-11 w-full"><SelectValue placeholder="Ej. Engorde" /></SelectTrigger>
                        <SelectContent>
                          {environments.map((e) => (
                            <SelectItem key={e.id} value={e.id}>
                              {e.name ?? e.code} — {ENV_TYPE_LABELS[e.type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField
                      label="Cabezas *"
                      hint={
                        environmentId ? (
                          <p className="text-xs text-muted-foreground">
                            Disponibles en sección: <span className="font-medium text-foreground">{availableHeads}</span>
                          </p>
                        ) : undefined
                      }
                    >
                      <Input
                        className="h-11"
                        type="number"
                        min={1}
                        value={plannedHeadCount}
                        onChange={(e) => setPlannedHeadCount(e.target.value)}
                        readOnly={manualMode}
                      />
                      {headsShortfall > 0 && (
                        <p className="text-xs text-warning-soft-foreground mt-1">
                          Faltan {headsShortfall} cabezas (hay {availableHeads} en lotes activos).
                        </p>
                      )}
                    </FormField>
                  </div>
                  {environmentId && envBatches.length > 0 && (
                    <div className="space-y-3 rounded-lg border p-4">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={manualMode}
                          onChange={(e) => {
                            setManualMode(e.target.checked);
                            setManualQty({});
                            setPlannedHeadCount("");
                            setCostRef(null);
                          }}
                        />
                        Elegir los lotes manualmente (por defecto se toman los más antiguos primero)
                      </label>
                      {manualMode && (
                        <div className="space-y-2">
                          {envBatches.map((b) => (
                            <div key={b.id} className="flex items-center justify-between gap-3 text-sm">
                              <span>
                                <span className="font-medium">{b.code}</span>
                                <span className="text-muted-foreground">
                                  {" "}· {b.currentQuantity} cabezas
                                  {b.avgCurrentWeightKg != null ? ` · ${b.avgCurrentWeightKg.toFixed(1)} kg prom.` : ""}
                                </span>
                              </span>
                              <Input
                                className="h-9 w-24"
                                type="number"
                                min={0}
                                max={b.currentQuantity}
                                placeholder="0"
                                value={manualQty[b.id] ?? ""}
                                onChange={(e) => setBatchQty(b.id, e.target.value, b.currentQuantity)}
                              />
                            </div>
                          ))}
                          <p className="text-xs text-muted-foreground">
                            Total elegido: <strong>{requestedHeads}</strong> cabezas
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-8">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <StepHeading>Referencia de costos</StepHeading>
                      <Button variant="outline" onClick={() => void loadCostPreview()} disabled={loadingCost}>
                        {loadingCost ? "Calculando…" : "Recalcular costos"}
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Costos FIFO según lotes asignados en la sección elegida.
                    </p>
                    {costRef?.totals.missingUnitCosts && (
                      <p className="text-sm text-warning-soft-foreground">
                        Falta costo unitario en almacén — registre entradas con Bs.
                      </p>
                    )}
                    {costRef && (
                      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                        {[
                          { label: "Alimento", value: costRef.totals.foodCostBob },
                          { label: "Medicina", value: costRef.totals.medicineCostBob },
                          { label: "Gastos", value: costRef.totals.expenseCostBob ?? 0 },
                          { label: "Cría", value: costRef.totals.originCostBob ?? 0 },
                          { label: "Total", value: costRef.totals.totalCostBob, highlight: true },
                          { label: "Por cabeza", value: costRef.totals.costPerHeadBob ?? 0 },
                        ].map((item) => (
                          <div key={item.label} className="rounded-lg border bg-muted/40 px-4 py-3">
                            <p className="text-xs text-muted-foreground">{item.label}</p>
                            <p className={cn("text-lg font-semibold tabular-nums mt-1", item.highlight && "text-primary-strong")}>
                              {item.value.toFixed(2)} Bs
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <Separator />

                  <div className="space-y-6">
                    <StepHeading>Negociación de precio</StepHeading>
                    <div className="grid sm:grid-cols-2 gap-6">
                      <FormField label="Precio mercado ref. (ADEPOR) Bs/kg">
                        <Input
                          className="h-11"
                          type="number"
                          step="0.01"
                          placeholder="Ej. 12.80"
                          value={marketRef}
                          onChange={(e) => setMarketRef(e.target.value)}
                        />
                      </FormField>
                      <FormField label="Modalidad precio">
                        <Select value={pricingMode} onValueChange={(v) => setPricingMode(v as PricingMode)}>
                          <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {Object.entries(PRICING_MODE_LABELS).map(([k, v]) => (
                              <SelectItem key={k} value={k}>{v}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormField>
                    </div>
                    <FormField label="Precio acordado Bs/kg *">
                      <Input
                        className="h-11 max-w-xs"
                        type="number"
                        step="0.01"
                        value={pricePerKgBob}
                        onChange={(e) => setPricePerKgBob(e.target.value)}
                      />
                    </FormField>
                  </div>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-6">
                  <StepHeading>Condiciones de pago</StepHeading>
                  <div className="grid sm:grid-cols-2 gap-6">
                    <FormField label="Cuándo se cobra">
                      <Select value={paymentTrigger} onValueChange={(v) => setPaymentTrigger(v as PaymentTrigger)}>
                        <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Object.entries(PAYMENT_TRIGGER_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormField>
                    <FormField label="Forma de pago">
                      <Select value={paymentStructure} onValueChange={(v) => setPaymentStructure(v as PaymentStructure)}>
                        <SelectTrigger className="h-11 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SINGLE">Pago único</SelectItem>
                          <SelectItem value="INSTALLMENTS">Crédito / N cuotas</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormField>
                  </div>
                  {paymentStructure === "INSTALLMENTS" && (
                    <FormField label="Número de cuotas">
                      <Input
                        className="h-11 max-w-xs"
                        type="number"
                        min={2}
                        max={24}
                        value={installmentCount}
                        onChange={(e) => setInstallmentCount(e.target.value)}
                      />
                    </FormField>
                  )}
                </div>
              )}
            </div>
            )}

            {step === 4 && (
              <>
                <div className="space-y-4">
                  <StepHeading>Confirmación</StepHeading>
                  <ul className="space-y-2 text-sm">
                    <li className="flex items-center gap-2 text-muted-foreground">
                      <Check className="size-4 text-primary-strong shrink-0" />
                      Datos comerciales completos
                    </li>
                    <li className="flex items-center gap-2 text-muted-foreground">
                      <Check className={cn("size-4 shrink-0", step2Valid ? "text-primary-strong" : "text-muted-foreground/40")} />
                      Precio y costos calculados
                    </li>
                    <li className="flex items-center gap-2 text-muted-foreground">
                      <Check className="size-4 text-primary-strong shrink-0" />
                      Condiciones de pago definidas
                    </li>
                  </ul>
                  {!step2Valid && (
                    <p className="text-sm text-destructive">
                      Falta precio acordado o referencia de costos. Vuelve al paso Precio.
                    </p>
                  )}
                </div>

                <OrderSummaryPanel
                  customerName={customerName}
                  destinationName={destinationName}
                  environmentLabel={environmentLabel}
                  plannedHeadCount={plannedHeadCount}
                  availableHeads={availableHeads}
                  marketRef={marketRef}
                  pricingMode={pricingMode}
                  pricePerKgBob={pricePerKgBob}
                  paymentTrigger={paymentTrigger}
                  paymentStructure={paymentStructure}
                  installmentCount={installmentCount}
                  costRef={costRef}
                />
              </>
            )}
          </div>
        </div>

        <DialogFooter className="px-8 py-5 border-t shrink-0 gap-3 sm:justify-between bg-muted/20">
          <Button variant="ghost" size="lg" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <div className="flex gap-3">
            {step > 1 && (
              <Button variant="outline" size="lg" onClick={() => setStep(step - 1)}>
                Atrás
              </Button>
            )}
            {step < 4 ? (
              <Button size="lg" disabled={!canNext} onClick={() => void handleNext()}>
                Siguiente
              </Button>
            ) : (
              <Button
                size="lg"
                disabled={createMut.isPending || !step2Valid || !step3Valid}
                onClick={() => createMut.mutate()}
              >
                {createMut.isPending ? "Confirmando…" : "Confirmar pedido"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
