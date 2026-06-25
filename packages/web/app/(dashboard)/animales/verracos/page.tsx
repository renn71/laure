"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import type { MeResponse } from "@/features/auth/types";
import { listAnimals, createAnimal } from "@/features/animals/lib/api";
import { ANIMAL_STATUS_LABELS, ANIMAL_STATUS_STYLES } from "@/features/animals/types";
import type { AnimalRow } from "@/features/animals/types";

// ── API ───────────────────────────────────────────────────────────────────────

async function fetchMe(): Promise<MeResponse> {
  const res = await apiFetch("/auth/me");
  if (!res.ok) throw new Error("Unauthorized");
  return res.json() as Promise<MeResponse>;
}

// ── Create boar dialog ────────────────────────────────────────────────────────

function CreateBoarDialog({ farmId, onClose }: { farmId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [earTag, setEarTag] = useState("");
  const [breed, setBreed] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [weight, setWeight] = useState("");
  const [notes, setNotes] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      createAnimal(farmId, {
        earTag: earTag.trim(),
        type: "BOAR",
        breed: breed.trim() || undefined,
        birthDate: birthDate ? new Date(birthDate).toISOString() : undefined,
        weight: weight ? parseFloat(weight) : undefined,
        notes: notes.trim() || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["animals", farmId, "BOAR"] });
      toast.success("Verraco registrado");
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Registrar verraco</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Identificador (arete) *</Label>
            <Input placeholder="Ej: V-001" value={earTag} onChange={(e) => setEarTag(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Raza</Label>
            <Input placeholder="Ej: Pietrain" value={breed} onChange={(e) => setBreed(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Nacimiento</Label>
              <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Peso (kg)</Label>
              <Input type="number" step="0.1" min={0} placeholder="Ej: 120" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notas</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!earTag.trim() || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Guardando..." : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Boar detail card ──────────────────────────────────────────────────────────

function BoarCard({ boar }: { boar: AnimalRow }) {
  const age = boar.birthDate
    ? Math.floor((Date.now() - new Date(boar.birthDate).getTime()) / (365.25 * 86400_000))
    : null;

  return (
    <Card>
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-mono">{boar.earTag}</CardTitle>
          <span className={`text-xs px-2 py-0.5 rounded-full border ${ANIMAL_STATUS_STYLES[boar.status]}`}>
            {ANIMAL_STATUS_LABELS[boar.status]}
          </span>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 space-y-1 text-sm">
        {boar.breed && <p className="text-muted-foreground">{boar.breed}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
          {age !== null && <span>{age} años</span>}
          {boar.weight != null && <span>{boar.weight} kg</span>}
          {boar.pen && <span>Jaula: <span className="font-mono">{boar.pen.code}</span></span>}
        </div>
        {boar.notes && <p className="text-xs text-muted-foreground mt-1 italic">{boar.notes}</p>}
      </CardContent>
    </Card>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function VerracosPage() {
  const [showCreate, setShowCreate] = useState(false);

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: fetchMe });
  const farmId = me?.activeFarmId ?? "";

  const { data: boars = [], isLoading } = useQuery({
    queryKey: ["animals", farmId, "BOAR"],
    queryFn: () => listAnimals(farmId, { type: "BOAR" }),
    enabled: !!farmId,
  });

  const alive = boars.filter((b) => b.status === "ALIVE");
  const inactive = boars.filter((b) => b.status !== "ALIVE");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Verracos</h1>
          <p className="text-muted-foreground text-sm">
            {alive.length} activo{alive.length !== 1 ? "s" : ""} · {boars.length} total
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Registrar verraco
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      ) : boars.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
          <Heart className="h-8 w-8" />
          <p className="text-sm">No hay verracos registrados</p>
          <Button variant="outline" size="sm" onClick={() => setShowCreate(true)}>Registrar primero</Button>
        </div>
      ) : (
        <div className="space-y-6">
          {alive.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Activos
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {alive.map((b) => <BoarCard key={b.id} boar={b} />)}
              </div>
            </section>
          )}
          {inactive.length > 0 && (
            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Inactivos / Histórico
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {inactive.map((b) => <BoarCard key={b.id} boar={b} />)}
              </div>
            </section>
          )}
        </div>
      )}

      {showCreate && <CreateBoarDialog farmId={farmId} onClose={() => setShowCreate(false)} />}
    </div>
  );
}
