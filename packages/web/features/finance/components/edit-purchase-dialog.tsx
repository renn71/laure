"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { updatePurchase } from "../lib/api";
import { bob } from "../lib/format";
import type { Purchase } from "../types";

/** Corrige documento, factura y notas. Montos e insumos no: ya movieron stock y caja (se anula y se rehace). */
export function EditPurchaseDialog({ farmId, purchase, onClose, onSaved }: { farmId: string; purchase: Purchase; onClose: () => void; onSaved: () => void }) {
  const [documentNumber, setDocumentNumber] = useState(purchase.documentNumber ?? "");
  const [invoiceNumber, setInvoiceNumber] = useState(purchase.invoiceNumber ?? "");
  const [invoiceAuthCode, setInvoiceAuthCode] = useState(purchase.invoiceAuthCode ?? "");
  const [notes, setNotes] = useState(purchase.notes ?? "");
  const hasPayments = purchase.paidBob > 0;

  const save = useMutation({
    mutationFn: () =>
      updatePurchase(farmId, purchase.id, {
        ...(hasPayments ? {} : { documentNumber: documentNumber.trim() || null }),
        invoiceNumber: invoiceNumber.trim() || null,
        invoiceAuthCode: (invoiceNumber.trim() && invoiceAuthCode.trim()) || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      toast.success("Compra actualizada");
      onSaved();
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar documento</DialogTitle>
          <DialogDescription>
            {purchase.supplier.name} · {bob(purchase.totalBob)}. Para cambiar montos o insumos, anula la compra y regístrala de nuevo.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {!hasPayments && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="edit-doc">Documento</Label>
              <Input id="edit-doc" maxLength={80} value={documentNumber} onChange={(e) => setDocumentNumber(e.target.value)} placeholder="Nota de remisión o recibo" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="edit-invoice">Nº de factura</Label>
            <Input id="edit-invoice" maxLength={80} value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="Para el Libro de Compras" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-auth">Código de autorización / CUF</Label>
            <Input id="edit-auth" maxLength={120} value={invoiceAuthCode} disabled={!invoiceNumber.trim()} onChange={(e) => setInvoiceAuthCode(e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="edit-notes">Notas</Label>
            <Textarea id="edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Guardando…" : "Guardar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
