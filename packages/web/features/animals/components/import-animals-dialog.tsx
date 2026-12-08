"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { importAnimals, type ImportResult } from "../lib/api";

const TEMPLATE =
  "arete;tipo;raza;linea;nacimiento;ingreso;peso;origen;granja_origen;guia;notas\n" +
  "M-001;madre;Landrace;;15/03/2025;;180;comprado;Granja ejemplo;GMA-123;\n" +
  "V-001;verraco;Duroc;;01/02/2025;;220;nacido;;;\n";

/** Excel en español guarda el CSV en Windows-1252; se detecta para no perder tildes y eñes. */
async function readCsv(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function ImportAnimalsDialog({ farmId }: { farmId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);

  const run = useMutation({
    mutationFn: ({ text, dryRun }: { text: string; dryRun: boolean }) => importAnimals(farmId, text, dryRun),
    onSuccess: (r) => {
      setResult(r);
      if (r.dryRun) return;
      qc.invalidateQueries({ queryKey: ["animals"] });
      toast.success(`${r.ok} animales importados`);
      setCsv("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const template = `data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + TEMPLATE)}`;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) {
          setCsv("");
          setResult(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload className="size-4" /> Importar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importar reproductores</DialogTitle>
          <DialogDescription>
            Llena la plantilla en Excel y guárdala como CSV. Primero se revisa el archivo; no se crea nada hasta que confirmes.
          </DialogDescription>
        </DialogHeader>
        <a href={template} download="plantilla_reproductores.csv" className="text-sm font-medium underline">
          Descargar plantilla
        </a>
        <Input
          type="file"
          accept=".csv,text/csv"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const text = await readCsv(file);
            setCsv(text);
            setResult(null);
            run.mutate({ text, dryRun: true });
          }}
        />
        {result && (
          <div className="space-y-2 text-sm">
            <p>
              {result.ok} {result.dryRun ? "listos para importar" : "importados"}
              {result.errors.length ? `, ${result.errors.length} con problemas` : ""}.
            </p>
            {result.errors.length > 0 && (
              <ul className="max-h-48 overflow-y-auto rounded-md border p-2 text-xs">
                {result.errors.map((e) => (
                  <li key={e.line}>
                    Fila {e.line}
                    {e.earTag ? ` (${e.earTag})` : ""}: {e.error}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <DialogFooter>
          <Button disabled={run.isPending || !csv || !result?.dryRun || result.ok === 0} onClick={() => run.mutate({ text: csv, dryRun: false })}>
            Importar {result?.dryRun && result.ok > 0 ? result.ok : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
