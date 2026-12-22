"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlayCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getPaymentInfo, runBillingCycle, savePaymentInfo, type PaymentInfo } from "../lib/api";

const MAX_QR_BYTES = 1_000_000;

function PaymentInfoForm({ initial }: { initial: PaymentInfo }) {
  const qc = useQueryClient();
  const [instructions, setInstructions] = useState(initial.instructions);
  const [contact, setContact] = useState(initial.contact);
  const [qrImage, setQrImage] = useState<string | null>(initial.qrImage);

  const save = useMutation({
    mutationFn: () => savePaymentInfo({ instructions, contact, qrImage }),
    onSuccess: (next) => {
      qc.setQueryData(["platform", "payment-info"], next);
      toast.success("Datos de pago guardados");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const run = useMutation({
    mutationFn: runBillingCycle,
    onSuccess: async (r) => {
      toast.success(`Cobro al día: ${r.renewed} facturas nuevas, ${r.overdue} vencidas, ${r.suspended} en solo lectura`);
      await qc.invalidateQueries({ queryKey: ["platform"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_QR_BYTES) {
      toast.error("La imagen del QR pesa más de 1 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setQrImage(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label>Datos para transferir</Label>
          <Textarea
            rows={5}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder={"Banco …\nCuenta …\nTitular …\nNIT / CI …"}
          />
        </div>
        <div className="space-y-1.5">
          <Label>WhatsApp o teléfono para consultas</Label>
          <Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="+591 7…" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => save.mutate()} disabled={save.isPending}>Guardar</Button>
          <Button variant="outline" onClick={() => run.mutate()} disabled={run.isPending}>
            <PlayCircle className="size-4" /> Correr cobro ahora
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          El cobro corre solo cada 30 minutos: emite la factura del siguiente periodo 7 días antes, marca vencidas las impagas
          y pasa a solo lectura las que siguen impagas después del periodo de gracia. Cada granja recibe aviso por correo y en el celular.
        </p>
      </div>
      <div className="space-y-2">
        <Label>QR de cobro</Label>
        {qrImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa de una data URL
          <img src={qrImage} alt="QR de cobro" className="size-48 rounded-md border bg-white object-contain p-2" />
        ) : (
          <div className="flex size-48 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">Sin QR</div>
        )}
        <div className="flex gap-2">
          <Input type="file" accept="image/png,image/jpeg,image/webp" className="w-48" onChange={(e) => onFile(e.target.files?.[0])} />
          {qrImage ? <Button variant="ghost" size="sm" onClick={() => setQrImage(null)}>Quitar</Button> : null}
        </div>
      </div>
    </div>
  );
}

/** Datos de pago que ve cada granja en Mi plan (texto, QR y contacto) y el ciclo de cobro. */
export function PaymentInfoCard() {
  const q = useQuery({ queryKey: ["platform", "payment-info"], queryFn: getPaymentInfo });
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base">Datos de pago para las granjas</CardTitle></CardHeader>
      <CardContent>
        {q.data ? <PaymentInfoForm initial={q.data} /> : <Skeleton className="h-48 w-full" />}
      </CardContent>
    </Card>
  );
}
