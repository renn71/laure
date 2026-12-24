"use client";

import { DraftNotice, DraftLabel } from "@/components/form-draft";
import { useFormDraft } from "@/hooks/use-form-draft";
import { matchesSearch } from "@/lib/search";
import { Can } from "@/components/can";
import { PageHeader, SearchField, Toolbar } from "@/components/ds";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Truck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/data-table-helpers";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { dispatchOrder, getGmaPrefill, getSalesOrder, listSalesOrders } from "../lib/api";

type GmaPrefill = {
  originFarmName?: string;
  originLocation?: string | null;
  originSenasagCode?: string | null;
  originOwnerName?: string | null;
  destinationName?: string;
  destinationSenasagCode?: string | null;
  destinationLocation?: string | null;
  destinationOwnerName?: string | null;
};

type FieldErrors = Record<string, string>;

function FormField({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className={cn(error && "text-destructive")}>
        {label}
        {required ? " *" : ""}
      </Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
      {!error && hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function validateDispatchForm(params: {
  heads: number;
  remainingHeads: number;
  avg: number;
  shrink: number;
  guideNumber: string;
  vehiclePlate: string;
  applicantName: string;
  applicantCi: string;
  originFarmName: string;
  destinationName: string;
}): FieldErrors {
  const errors: FieldErrors = {};

  if (!params.heads || params.heads < 1) {
    errors.headCount = "Indica cuántas cabezas salen en este despacho.";
  } else if (params.remainingHeads > 0 && params.heads > params.remainingHeads) {
    errors.headCount = `Máximo ${params.remainingHeads} cabezas pendientes en el pedido.`;
  }

  if (!params.avg || params.avg <= 0) {
    errors.avgWeightKg = "Ingresa el peso promedio del grupo en kg.";
  }

  if (params.shrink < 0 || params.shrink > 50) {
    errors.shrinkPct = "El desbaste debe estar entre 0% y 50%.";
  }

  if (!params.guideNumber.trim()) {
    errors.guideNumber = "Ingresa el número de la guía GMA.";
  }

  if (!params.vehiclePlate.trim()) {
    errors.vehiclePlate = "Ingresa la placa del vehículo.";
  }

  if (!params.applicantName.trim()) {
    errors.applicantName = "Ingresa el nombre del solicitante.";
  }

  if (!params.applicantCi.trim()) {
    errors.applicantCi = "Ingresa el C.I. del solicitante.";
  }

  if (!params.originFarmName.trim()) {
    errors.originFarmName = "Falta el nombre de la granja origen.";
  }

  if (!params.destinationName.trim()) {
    errors.destinationName = "Falta el destino del envío.";
  }

  return errors;
}

export function DispatchPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const searchParams = useSearchParams();
  const preselect = searchParams.get("orderId");
  const [dispatchOrderId, setDispatchOrderId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["sales-orders", farmId],
    queryFn: () => listSalesOrders(farmId),
    enabled: !!farmId,
  });

  const ready = orders.filter((o) => o.status === "CONFIRMED" || o.status === "PARTIALLY_DISPATCHED");
  const filtered = ready.filter((o) => matchesSearch(search, o.customer.name, o.environment.name, o.environment.code));

  useEffect(() => {
    if (preselect) setDispatchOrderId(preselect);
  }, [preselect]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Despachos"
        description="Peso promedio del grupo, GMA y salida de camión"
      />

      {ready.length > 0 && (
        <Toolbar>
          <SearchField value={search} onChange={setSearch} placeholder="Buscar por cliente, ambiente…" />
        </Toolbar>
      )}

      {isLoading ? (
        <div className="rounded-lg border divide-y">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-4">
              <div className="space-y-1.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-3 w-48" /></div>
              <Skeleton className="h-9 w-36" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title={ready.length === 0 ? "Sin pedidos listos" : "Sin resultados"}
          description={ready.length === 0 ? "Los pedidos confirmados aparecerán aquí, listos para despachar." : "No hay coincidencias con tu búsqueda."}
          hasFilters={ready.length > 0}
          onClear={() => setSearch("")}
        />
      ) : (
        <div className="rounded-lg border divide-y">
          {filtered.map((o) => (
            <div key={o.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">{o.customer.name}</p>
                <p className="text-sm text-muted-foreground">
                  {o.plannedHeadCount} cab · {o.environment.name ?? o.environment.code} · Bs {o.pricePerKgBob}/kg
                </p>
              </div>
              <Can permission="sales.dispatch.create"><Button onClick={() => setDispatchOrderId(o.id)}><DraftLabel form={`sales.dispatch.${o.id}`}>Registrar despacho</DraftLabel></Button></Can>
            </div>
          ))}
        </div>
      )}

      {dispatchOrderId && (
        <DispatchWizard
          farmId={farmId}
          orderId={dispatchOrderId}
          open
          onOpenChange={(v) => { if (!v) setDispatchOrderId(null); }}
        />
      )}
    </div>
  );
}

function DispatchWizard({
  farmId, orderId, open, onOpenChange,
}: { farmId: string; orderId: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  const { data: order, isLoading: loadingOrder } = useQuery({
    queryKey: ["sales-order", farmId, orderId],
    queryFn: () => getSalesOrder(farmId, orderId),
    enabled: !!farmId && open,
  });
  const { data: prefill, isLoading: loadingPrefill } = useQuery({
    queryKey: ["gma-prefill", farmId, orderId],
    queryFn: () => getGmaPrefill(farmId, orderId) as Promise<GmaPrefill>,
    enabled: !!farmId && open,
  });

  const [headCount, setHeadCount] = useState("");
  const [avgWeightKg, setAvgWeightKg] = useState("");
  const [shrinkPct, setShrinkPct] = useState("5");
  const [guideNumber, setGuideNumber] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [rtaNumber, setRtaNumber] = useState("");
  const [driverName, setDriverName] = useState("");
  const [driverCi, setDriverCi] = useState("");
  const [applicantName, setApplicantName] = useState("");
  const [applicantCi, setApplicantCi] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const dispatchedHeads = order?.executions.reduce((s, e) => s + e.farmHeadCount, 0) ?? 0;
  const remainingHeads = order ? Math.max(0, order.plannedHeadCount - dispatchedHeads) : 0;

  const gmaPrefill = prefill as GmaPrefill | undefined;
  const originFarmName = (gmaPrefill?.originFarmName || applicantName).trim();
  const destinationName = (gmaPrefill?.destinationName || order?.customer.name || "").trim();

  useEffect(() => {
    if (!open) {
      setHeadCount("");
      setAvgWeightKg("");
      setShrinkPct("5");
      setGuideNumber("");
      setVehiclePlate("");
      setRtaNumber("");
      setDriverName("");
      setDriverCi("");
      setApplicantName("");
      setApplicantCi("");
      setFieldErrors({});
      setSubmitAttempted(false);
      return;
    }
    if (order && remainingHeads > 0) {
      setHeadCount(String(remainingHeads));
    }
  }, [open, order?.id, remainingHeads]);

  useEffect(() => {
    if (gmaPrefill?.originFarmName) {
      setApplicantName(gmaPrefill.originFarmName);
    }
  }, [gmaPrefill?.originFarmName]);

  // Después de los efectos que precargan datos del pedido: lo del borrador manda.
  const draft = useFormDraft(`sales.dispatch.${orderId}`, {
    open: open && !!order && !!gmaPrefill,
    fields: {
      headCount: [headCount, setHeadCount], avgWeightKg: [avgWeightKg, setAvgWeightKg], shrinkPct: [shrinkPct, setShrinkPct], guideNumber: [guideNumber, setGuideNumber], vehiclePlate: [vehiclePlate, setVehiclePlate],
      rtaNumber: [rtaNumber, setRtaNumber], driverName: [driverName, setDriverName], driverCi: [driverCi, setDriverCi], applicantName: [applicantName, setApplicantName], applicantCi: [applicantCi, setApplicantCi],
    },
    initial: { headCount: remainingHeads > 0 ? String(remainingHeads) : "", applicantName: gmaPrefill?.originFarmName ?? "" },
  });

  const heads = parseInt(headCount, 10) || 0;
  const avg = parseFloat(avgWeightKg) || 0;
  const shrink = parseFloat(shrinkPct);
  const shrinkValid = Number.isFinite(shrink) && shrink >= 0 && shrink <= 50;
  const totalWeight = heads > 0 && avg > 0 ? heads * avg : 0;
  const netWeight = totalWeight > 0 && shrinkValid ? totalWeight * (1 - shrink / 100) : 0;

  const validation = useMemo(
    () =>
      validateDispatchForm({
        heads,
        remainingHeads,
        avg,
        shrink: shrinkValid ? shrink : NaN,
        guideNumber,
        vehiclePlate,
        applicantName,
        applicantCi,
        originFarmName,
        destinationName,
      }),
    [
      heads,
      remainingHeads,
      avg,
      shrink,
      shrinkValid,
      guideNumber,
      vehiclePlate,
      applicantName,
      applicantCi,
      originFarmName,
      destinationName,
    ],
  );

  const isValid = Object.keys(validation).length === 0;
  const showError = (key: string) => (submitAttempted ? validation[key] : fieldErrors[key]);

  const mut = useMutation({
    mutationFn: () => {
      if (!order || !gmaPrefill) throw new Error("Espera a que carguen los datos del pedido.");
      const now = new Date();
      const validUntil = new Date(now.getTime() + 7 * 86400000);
      const originLocation = gmaPrefill.originLocation?.trim();

      return dispatchOrder(farmId, orderId, {
        executedAt: now.toISOString(),
        headCount: heads,
        avgWeightKg: avg,
        shrinkPct: shrinkValid ? shrink : 5,
        gmaGuide: {
          guideNumber: guideNumber.trim(),
          issuedAt: now.toISOString(),
          validUntilAt: validUntil.toISOString(),
          applicantName: applicantName.trim(),
          applicantCi: applicantCi.trim(),
          originFarmName,
          ...(originLocation ? { originLocation } : {}),
          ...(gmaPrefill.originSenasagCode ? { originSenasagCode: gmaPrefill.originSenasagCode } : {}),
          ...(gmaPrefill.originOwnerName ? { originOwnerName: gmaPrefill.originOwnerName } : {}),
          destinationName,
          ...(gmaPrefill.destinationSenasagCode ? { destinationSenasagCode: gmaPrefill.destinationSenasagCode } : {}),
          ...(gmaPrefill.destinationLocation ? { destinationLocation: gmaPrefill.destinationLocation } : {}),
          ...(gmaPrefill.destinationOwnerName ? { destinationOwnerName: gmaPrefill.destinationOwnerName } : {}),
          vehiclePlate: vehiclePlate.trim(),
          ...(rtaNumber.trim() ? { rtaNumber: rtaNumber.trim() } : {}),
          ...(driverName.trim() ? { driverName: driverName.trim() } : {}),
          ...(driverCi.trim() ? { driverCi: driverCi.trim() } : {}),
          totalSwine: heads,
          countOver24: heads,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales-orders", farmId] });
      qc.invalidateQueries({ queryKey: ["sale-executions", farmId] });
      draft.clear();
      toast.success("Despacho registrado — lotes actualizados");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function handleSubmit() {
    setSubmitAttempted(true);
    setFieldErrors(validation);
    if (!isValid) {
      const first = Object.values(validation)[0];
      toast.error(first ?? "Revisa los campos marcados.");
      return;
    }
    mut.mutate();
  }

  const loading = loadingOrder || loadingPrefill;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(640px,calc(100vw-1.5rem))] max-w-none sm:max-w-none max-h-[min(90vh,calc(100vh-1.5rem))] flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0 space-y-1">
          <DialogTitle className="text-xl">Despacho — {order?.customer.name ?? "…"}</DialogTitle>
          {order && (
            <p className="text-sm text-muted-foreground font-normal">
              {order.environment.name ?? order.environment.code} · Bs {order.pricePerKgBob}/kg
              {dispatchedHeads > 0 ? ` · ${dispatchedHeads} ya despachadas` : ""}
              {remainingHeads > 0 ? ` · ${remainingHeads} pendientes` : ""}
            </p>
          )}
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          <DraftNotice draft={draft} />
          {loading && (
            <p className="text-sm text-muted-foreground">Cargando datos del pedido…</p>
          )}

          {!loading && remainingHeads === 0 && (
            <p className="text-sm text-destructive">Este pedido no tiene cabezas pendientes de despacho.</p>
          )}

          {!loading && remainingHeads > 0 && (
            <>
              <section className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold">Pesaje en granja</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Registra el promedio del grupo y cuántas cabezas salen en este camión.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField label="Cabezas a despachar" required error={showError("headCount")}>
                    <Input
                      className="h-11"
                      type="number"
                      min={1}
                      max={remainingHeads}
                      value={headCount}
                      onChange={(e) => setHeadCount(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Peso promedio (kg)" required error={showError("avgWeightKg")}>
                    <Input
                      className="h-11"
                      type="number"
                      step="0.1"
                      min={0}
                      placeholder="Ej. 85.5"
                      value={avgWeightKg}
                      onChange={(e) => setAvgWeightKg(e.target.value)}
                    />
                  </FormField>
                </div>
                <FormField label="Desbaste (%)" error={showError("shrinkPct")}>
                  <Input
                    className="h-11 max-w-[140px]"
                    type="number"
                    min={0}
                    max={50}
                    value={shrinkPct}
                    onChange={(e) => setShrinkPct(e.target.value)}
                  />
                </FormField>
                {heads > 0 && avg > 0 && shrinkValid && (
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: "Cabezas", value: String(heads) },
                      { label: "Peso total", value: `${totalWeight.toFixed(1)} kg` },
                      { label: "Peso neto", value: `${netWeight.toFixed(1)} kg` },
                    ].map((item) => (
                      <div key={item.label} className="rounded-lg border bg-muted/40 px-3 py-2.5">
                        <p className="text-xs text-muted-foreground">{item.label}</p>
                        <p className="text-base font-semibold tabular-nums mt-0.5">{item.value}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <Separator />

              <section className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold">GMA SENASAG</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Destino: <span className="text-foreground font-medium">{destinationName || "—"}</span>
                    {gmaPrefill?.destinationLocation ? ` · ${gmaPrefill.destinationLocation}` : ""}
                  </p>
                </div>
                <FormField label="Nº GMA" required error={showError("guideNumber")}>
                  <Input className="h-11" value={guideNumber} onChange={(e) => setGuideNumber(e.target.value)} />
                </FormField>
                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField label="Solicitante" required error={showError("applicantName")}>
                    <Input className="h-11" value={applicantName} onChange={(e) => setApplicantName(e.target.value)} />
                  </FormField>
                  <FormField label="C.I. solicitante" required error={showError("applicantCi")}>
                    <Input className="h-11" value={applicantCi} onChange={(e) => setApplicantCi(e.target.value)} />
                  </FormField>
                </div>
                {(showError("originFarmName") || showError("destinationName")) && (
                  <p className="text-xs text-destructive">
                    {showError("originFarmName") ?? showError("destinationName")}
                  </p>
                )}
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-semibold">Transporte</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <FormField label="Placa" required error={showError("vehiclePlate")}>
                    <Input className="h-11" value={vehiclePlate} onChange={(e) => setVehiclePlate(e.target.value)} />
                  </FormField>
                  <FormField label="RTA">
                    <Input className="h-11" value={rtaNumber} onChange={(e) => setRtaNumber(e.target.value)} />
                  </FormField>
                  <FormField label="Conductor">
                    <Input className="h-11" value={driverName} onChange={(e) => setDriverName(e.target.value)} />
                  </FormField>
                  <FormField label="C.I. conductor">
                    <Input className="h-11" value={driverCi} onChange={(e) => setDriverCi(e.target.value)} />
                  </FormField>
                </div>
              </section>
            </>
          )}
        </div>

        <DialogFooter className="px-6 py-4 border-t shrink-0 gap-3 sm:justify-between">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button
            disabled={loading || remainingHeads === 0 || mut.isPending}
            onClick={handleSubmit}
          >
            {mut.isPending ? "Registrando…" : "Confirmar despacho"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
