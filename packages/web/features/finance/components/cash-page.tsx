"use client";

import { matchesSearch } from "@/lib/search";
import { Can } from "@/components/can";
import { DateRangeFilter, FilterBar, FilterSelect, PageHeader, SearchField, StatGrid, StatTile, Toolbar, usePagedRows } from "@/components/ds";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Download, Landmark, Plus, SlidersHorizontal, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { useAuth } from "@/hooks/use-auth";
import {
  createAdjustment, createCashAccount, downloadCsv, listCashAccounts, listCashMovements, transferCash,
} from "../lib/api";
import { bob, dateInputToIso, monthStartInput, shortDate, todayInput } from "../lib/format";
import { CASH_ACCOUNT_TYPE_LABELS, CASH_SOURCE_LABELS, type CashAccountType, type CashDirection } from "../types";

export function CashPage() {
  const { user } = useAuth();
  const farmId = user?.activeFarmId ?? "";
  const qc = useQueryClient();

  const [from, setFrom] = useState(monthStartInput());
  const [to, setTo] = useState(todayInput());
  const [accountFilter, setAccountFilter] = useState("");
  const [directionFilter, setDirectionFilter] = useState<CashDirection | "">("");
  const [search, setSearch] = useState("");

  const [accountOpen, setAccountOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState<CashAccountType>("CASH");
  const [bankName, setBankName] = useState("");
  const [openingBalanceBob, setOpeningBalanceBob] = useState("0");
  const [isDefault, setIsDefault] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [fromAccountId, setFromAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferConcept, setTransferConcept] = useState("");

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjustAccountId, setAdjustAccountId] = useState("");
  const [adjustDirection, setAdjustDirection] = useState<CashDirection>("IN");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustConcept, setAdjustConcept] = useState("");

  const fromIso = dateInputToIso(from);
  const toIso = dateInputToIso(to, true);

  const { data: accounts = [], isLoading: loadingAccounts } = useQuery({
    queryKey: ["finance", "cash-accounts", farmId],
    queryFn: () => listCashAccounts(farmId),
    enabled: Boolean(farmId),
  });

  const { data: movements = [], isLoading } = useQuery({
    queryKey: ["finance", "cash-movements", farmId, fromIso, toIso, accountFilter],
    queryFn: () =>
      listCashMovements(farmId, {
        from: fromIso,
        to: toIso,
        cashAccountId: accountFilter || undefined,
      }),
    enabled: Boolean(farmId),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["finance"] });

  const accountMutation = useMutation({
    mutationFn: () =>
      createCashAccount(farmId, {
        name: name.trim(),
        type,
        bankName: type === "BANK" ? bankName.trim() || undefined : undefined,
        openingBalanceBob: Number(openingBalanceBob) || 0,
        isDefault,
      }),
    onSuccess: () => {
      toast.success("Cuenta creada");
      setAccountOpen(false);
      setName("");
      setBankName("");
      setOpeningBalanceBob("0");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const transferMutation = useMutation({
    mutationFn: () =>
      transferCash(farmId, {
        fromAccountId,
        toAccountId,
        amountBob: Number(transferAmount),
        concept: transferConcept.trim() || "Transferencia entre cuentas",
      }),
    onSuccess: () => {
      toast.success("Transferencia registrada");
      setTransferOpen(false);
      setTransferAmount("");
      setTransferConcept("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const adjustMutation = useMutation({
    mutationFn: () =>
      createAdjustment(farmId, adjustAccountId, {
        direction: adjustDirection,
        amountBob: Number(adjustAmount),
        concept: adjustConcept.trim() || "Ajuste de caja",
      }),
    onSuccess: () => {
      toast.success("Ajuste registrado");
      setAdjustOpen(false);
      setAdjustAmount("");
      setAdjustConcept("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const filtered = movements.filter((m) => matchesSearch(search, m.concept, CASH_SOURCE_LABELS[m.source]) && (!directionFilter || m.direction === directionFilter));
  const { pageRows, pager } = usePagedRows(filtered);
  const filterCount = [accountFilter, directionFilter].filter(Boolean).length;
  const hasFilters = !!search.trim() || filterCount > 0;
  const clearAll = () => { setSearch(""); setAccountFilter(""); setDirectionFilter(""); };

  const totalBalance = accounts.filter((a) => a.isActive).reduce((acc, a) => acc + (a.balanceBob ?? 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Caja y bancos"
        description="Cajas y cuentas bancarias: saldos, transferencias entre cuentas y ajustes"
        actions={<Can permission="finance.cash.create"><Button variant="outline" onClick={() => setAdjustOpen(true)} disabled={accounts.length === 0}>
            <SlidersHorizontal className="size-3.5" />
            Ajuste
          </Button>
          <Button variant="outline" onClick={() => setTransferOpen(true)} disabled={accounts.length < 2}>
            <ArrowLeftRight className="size-3.5" />
            Transferir
          </Button>
          <Button onClick={() => setAccountOpen(true)}>
            <Plus className="size-3.5" />
            Nueva cuenta
          </Button></Can>}
      />

      {loadingAccounts ? (
        <LoadingTable />
      ) : accounts.length === 0 ? (
        <SimpleEmpty
          title="Sin cuentas de caja"
          description="Cree una caja o cuenta bancaria para que las ventas, compras y gastos generen movimientos."
        />
      ) : (
        <StatGrid>
          <StatTile
            label="Saldo total"
            value={bob(totalBalance)}
            hint={`${accounts.filter((a) => a.isActive).length} cuentas activas`}
            icon={ArrowLeftRight}
            tone="success"
          />
          {accounts.map((a) => (
            <StatTile
              key={a.id}
              className={a.isActive ? "" : "opacity-50"}
              label={a.isDefault ? `${a.name} · predeterminada` : a.name}
              value={bob(a.balanceBob)}
              hint={`${CASH_ACCOUNT_TYPE_LABELS[a.type]}${a.bankName ? ` · ${a.bankName}` : ""}`}
              icon={a.type === "BANK" ? Landmark : Wallet}
            />
          ))}
        </StatGrid>
      )}

      <Toolbar>
        <SearchField value={search} onChange={setSearch} placeholder="Buscar por concepto…" />
        <FilterBar count={filterCount} canClear={hasFilters} onClear={clearAll}>
          <DateRangeFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
          <FilterSelect label="Cuenta" allLabel="Todas" value={accountFilter} onChange={setAccountFilter} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          <FilterSelect label="Tipo" allLabel="Todos" value={directionFilter} onChange={setDirectionFilter} options={[{ value: "IN", label: "Ingresos" }, { value: "OUT", label: "Egresos" }]} />
        </FilterBar>
        <Button
          variant="outline"
          className="sm:ml-auto"
          onClick={() => downloadCsv(farmId, "cash-movements", { from: fromIso, to: toIso }).catch((e: Error) => toast.error(e.message))}
        >
          <Download className="size-3.5" />
          CSV
        </Button>
      </Toolbar>

      {isLoading ? (
        <LoadingTable />
      ) : filtered.length === 0 ? (
        <SimpleEmpty title="Sin movimientos" description="No hay movimientos de caja con esos filtros en el periodo." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Cuenta</TableHead>
              <TableHead>Origen</TableHead>
              <TableHead>Concepto</TableHead>
              <TableHead className="text-right">Ingreso</TableHead>
              <TableHead className="text-right">Egreso</TableHead>
              <TableHead className="text-right">Saldo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((m) => (
              <TableRow key={m.id}>
                <TableCell>{shortDate(m.occurredAt)}</TableCell>
                <TableCell>{m.cashAccount.name}</TableCell>
                <TableCell>{CASH_SOURCE_LABELS[m.source] ?? m.source}</TableCell>
                <TableCell className="max-w-[24rem] truncate">{m.concept}</TableCell>
                <TableCell className="text-right tabular-nums text-success-soft-foreground">
                  {m.direction === "IN" ? bob(m.amountBob) : "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums text-destructive">
                  {m.direction === "OUT" ? bob(m.amountBob) : "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums">{bob(m.balanceAfterBob)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {!isLoading && pager}

      {/* Nueva cuenta */}
      <Dialog open={accountOpen} onOpenChange={setAccountOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva cuenta</DialogTitle>
            <DialogDescription>El saldo inicial es el punto de partida contable de la cuenta.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label>Nombre *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Caja chica / BNB cuenta corriente" />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={type} onValueChange={(v) => setType(v as CashAccountType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Caja</SelectItem>
                  <SelectItem value="BANK">Banco</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {type === "BANK" && (
              <div className="space-y-1.5">
                <Label>Banco</Label>
                <Input value={bankName} onChange={(e) => setBankName(e.target.value)} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Saldo inicial (Bs)</Label>
              <Input type="number" step="0.01" value={openingBalanceBob} onChange={(e) => setOpeningBalanceBob(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
              Usar como cuenta predeterminada
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAccountOpen(false)}>Cancelar</Button>
            <Button onClick={() => accountMutation.mutate()} disabled={!name.trim() || accountMutation.isPending}>
              Crear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transferencia */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transferir entre cuentas</DialogTitle>
            <DialogDescription>Genera un egreso y un ingreso espejo con el mismo concepto.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label>Desde</Label>
              <Select value={fromAccountId} onValueChange={setFromAccountId}>
                <SelectTrigger><SelectValue placeholder="Cuenta origen" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.name} · {bob(a.balanceBob)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Hacia</Label>
              <Select value={toAccountId} onValueChange={setToAccountId}>
                <SelectTrigger><SelectValue placeholder="Cuenta destino" /></SelectTrigger>
                <SelectContent>
                  {accounts.filter((a) => a.id !== fromAccountId).map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Monto</Label>
              <Input type="number" min={0} step="0.01" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Concepto</Label>
              <Input value={transferConcept} onChange={(e) => setTransferConcept(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => transferMutation.mutate()}
              disabled={!fromAccountId || !toAccountId || !Number(transferAmount) || transferMutation.isPending}
            >
              Transferir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Ajuste */}
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajuste de caja</DialogTitle>
            <DialogDescription>Para corregir diferencias de arqueo o registrar un ingreso/egreso suelto.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label>Cuenta</Label>
              <Select value={adjustAccountId} onValueChange={setAdjustAccountId}>
                <SelectTrigger><SelectValue placeholder="Seleccione…" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => <SelectItem key={a.id} value={a.id}>{a.name} · {bob(a.balanceBob)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Sentido</Label>
              <Select value={adjustDirection} onValueChange={(v) => setAdjustDirection(v as CashDirection)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN">Ingreso</SelectItem>
                  <SelectItem value="OUT">Egreso</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Monto</Label>
              <Input type="number" min={0} step="0.01" value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Concepto</Label>
              <Input value={adjustConcept} onChange={(e) => setAdjustConcept(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustOpen(false)}>Cancelar</Button>
            <Button
              onClick={() => adjustMutation.mutate()}
              disabled={!adjustAccountId || !Number(adjustAmount) || adjustMutation.isPending}
            >
              Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
