"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";

import { DataSurface, Page, PageHeader, SearchField, StatusBadge, Toolbar } from "@/components/ds";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { LoadingTable, SimpleEmpty } from "@/components/ui/panel-states";
import { cn } from "@/lib/utils";

import { shortDate } from "@/features/finance/lib/format";
import {
  DEMO_STATUS, DEMO_STATUS_ORDER, HERD_SIZE_LABELS, listDemoRequests, updateDemoRequest, whatsappLink,
  type DemoRequest, type DemoRequestStatus,
} from "../lib/demo-requests";

const QK = ["platform", "demo-requests"];

export function DemoRequestsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<DemoRequestStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const query = useQuery({ queryKey: QK, queryFn: listDemoRequests });
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const counts = query.data?.counts ?? {};

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (r) =>
        (filter === "ALL" || r.status === filter) &&
        (!q || [r.name, r.email, r.phone, r.farmName, r.city ?? ""].some((v) => v.toLowerCase().includes(q))),
    );
  }, [items, filter, search]);

  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; status?: DemoRequestStatus; notes?: string | null }) =>
      updateDemoRequest(id, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: QK }),
    onError: (e: Error) => toast.error(e.message),
  });

  const selected = items.find((r) => r.id === openId) ?? null;

  return (
    <Page>
      <PageHeader
        title="Solicitudes de demo"
        description="Granjas que pidieron una demo desde la página pública. Contáctalas y registra el avance."
      />

      <div className="flex flex-wrap gap-2">
        <FilterChip active={filter === "ALL"} onClick={() => setFilter("ALL")} label="Todas" count={items.length} />
        {DEMO_STATUS_ORDER.map((s) => (
          <FilterChip
            key={s}
            active={filter === s}
            onClick={() => setFilter(s)}
            label={DEMO_STATUS[s].label}
            count={counts[s] ?? 0}
          />
        ))}
      </div>

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por nombre, granja, correo…" />
      </Toolbar>

      <DataSurface>
        {query.isLoading ? (
          <LoadingTable />
        ) : rows.length === 0 ? (
          <SimpleEmpty
            title={items.length ? "Sin resultados" : "Aún no hay solicitudes"}
            description={items.length ? "Ninguna solicitud coincide con el filtro." : "Las solicitudes de demo de la landing aparecerán aquí."}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Contacto</TableHead>
                <TableHead>Granja</TableHead>
                <TableHead className="hidden lg:table-cell">Plantel</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-0" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => setOpenId(r.id)}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{shortDate(r.createdAt)}</TableCell>
                  <TableCell>
                    <p className="font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">{r.email} · {r.phone}</p>
                  </TableCell>
                  <TableCell>
                    <p>{r.farmName}</p>
                    {r.city && <p className="text-xs text-muted-foreground">{r.city}</p>}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {r.herdSize ? HERD_SIZE_LABELS[r.herdSize] ?? r.herdSize : "—"}
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <StatusSelect value={r.status} onChange={(status) => update.mutate({ id: r.id, status })} />
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Button asChild variant="outline" size="sm">
                      <a href={whatsappLink(r.phone, r.name)} target="_blank" rel="noreferrer">
                        <MessageCircle className="size-3.5" /> WhatsApp
                      </a>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataSurface>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="sm:max-w-md">
          {selected && (
            <DemoRequestDetail
              key={selected.id}
              request={selected}
              saving={update.isPending}
              onSave={(body) =>
                update.mutate({ id: selected.id, ...body }, { onSuccess: () => toast.success("Solicitud actualizada") })
              }
            />
          )}
        </SheetContent>
      </Sheet>
    </Page>
  );
}

function FilterChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
        active ? "border-foreground bg-foreground text-background" : "hover:bg-muted",
      )}
    >
      {label}
      <span className={cn("tabular-nums", active ? "opacity-70" : "text-muted-foreground")}>{count}</span>
    </button>
  );
}

function StatusSelect({ value, onChange }: { value: DemoRequestStatus; onChange: (s: DemoRequestStatus) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as DemoRequestStatus)}>
      <SelectTrigger className="h-8 w-[150px] border-0 bg-transparent px-1 shadow-none">
        <SelectValue>
          <StatusBadge tone={DEMO_STATUS[value].tone}>{DEMO_STATUS[value].label}</StatusBadge>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {DEMO_STATUS_ORDER.map((s) => (
          <SelectItem key={s} value={s}>
            {DEMO_STATUS[s].label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DemoRequestDetail({
  request: r,
  saving,
  onSave,
}: {
  request: DemoRequest;
  saving: boolean;
  onSave: (body: { status: DemoRequestStatus; notes: string | null }) => void;
}) {
  const [status, setStatus] = useState(r.status);
  const [notes, setNotes] = useState(r.notes ?? "");

  return (
    <div className="flex h-full flex-col">
      <SheetHeader>
        <SheetTitle>{r.farmName}</SheetTitle>
        <SheetDescription>
          Solicitud del {shortDate(r.createdAt)}
          {r.contactedAt && ` · contactada el ${shortDate(r.contactedAt)}`}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        <div className="space-y-1 rounded-lg border p-3 text-sm">
          <p className="font-medium">{r.name}</p>
          <a href={`mailto:${r.email}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
            <Mail className="size-3.5" /> {r.email}
          </a>
          <a href={`tel:${r.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
            <Phone className="size-3.5" /> {r.phone}
          </a>
          <p className="pt-1 text-xs text-muted-foreground">
            {[r.city, r.herdSize ? HERD_SIZE_LABELS[r.herdSize] ?? r.herdSize : null].filter(Boolean).join(" · ") || "Sin ciudad ni plantel"}
          </p>
        </div>

        {r.message && (
          <div>
            <Label className="mb-1.5 block text-xs text-muted-foreground">Mensaje</Label>
            <p className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{r.message}</p>
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Estado</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as DemoRequestStatus)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DEMO_STATUS_ORDER.map((s) => (
                <SelectItem key={s} value={s}>
                  {DEMO_STATUS[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="demo-notes">Notas internas</Label>
          <Textarea
            id="demo-notes"
            rows={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Llamé el lunes, demo agendada para el jueves 10:00."
          />
        </div>
      </div>

      <div className="flex gap-2 border-t p-4">
        <Button asChild variant="outline" className="flex-1">
          <a href={whatsappLink(r.phone, r.name)} target="_blank" rel="noreferrer">
            <MessageCircle className="size-4" /> WhatsApp
          </a>
        </Button>
        <Button className="flex-1" disabled={saving} onClick={() => onSave({ status, notes: notes.trim() || null })}>
          Guardar
        </Button>
      </div>
    </div>
  );
}
