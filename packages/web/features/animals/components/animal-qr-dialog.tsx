"use client";

import { useRef } from "react";
import QRCode from "react-qr-code";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AnimalRow } from "../types";

type Props = { animal: AnimalRow; onClose: () => void };

export function AnimalQrDialog({ animal, onClose }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  function downloadSvg() {
    const svg = containerRef.current?.querySelector("svg");
    if (!svg) return;
    const serialized = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([serialized], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qr-madre-${animal.earTag}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>QR Madre — {animal.earTag}</DialogTitle>
          <DialogDescription>
            Escanea este código desde la app para acceder al perfil de la madre y su trazabilidad.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-4">
          <div ref={containerRef} className="rounded-xl border bg-white p-4 shadow-sm">
            <QRCode value={animal.id} size={200} level="M" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium">{animal.earTag}</p>
            {animal.breed && <p className="text-xs text-muted-foreground">{animal.breed}</p>}
            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{animal.id}</p>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>Cerrar</Button>
          <Button type="button" variant="outline" onClick={downloadSvg}>
            <Download className="mr-1 size-4" />Descargar SVG
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
