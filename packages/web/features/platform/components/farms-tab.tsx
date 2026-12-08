"use client";

import { FeaturesEditor } from "@/features/access/components/features-editor";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus, Settings2 } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SimpleEmpty, LoadingTable } from "@/components/ui/panel-states";

import { ModulePicker } from "@/features/access/components/module-picker";
import { RolesManager } from "@/features/access/components/roles-manager";
import { getCatalog, setFarmModules } from "@/features/access/lib/api";
import {
  createFarm, getFarmInventorySettings, listFarms, listPlans, saveFarmInventorySettings, SUBSCRIPTION_STATUS_LABELS, type PlatformFarm,
} from "../lib/api";
import { InventorySettingsForm } from "@/features/warehouses/components/inventory-settings-form";

const NONE = "_none";

function useCatalog() {
  return useQuery({ queryKey: ["access", "catalog"], queryFn: getCatalog, staleTime: 5 * 60 * 1000 });
}

/** Módulos que se marcan por defecto en una empresa nueva (los `defaultEnabled` del catálogo). */
function defaultModules(catalog?: { modules: { key: string; defaultEnabled: boolean; core: boolean }[] }): string[] {
  return (catalog?.modules ?? []).filter((m) => m.defaultEnabled || m.core).map((m) => m.key);
}

function CreateFarmDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const catalog = useCatalog();
  const plans = useQuery({ queryKey: ["platform", "plans"], queryFn: () => listPlans(true) });

  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [adminFirst, setAdminFirst] = useState("");
  const [adminLast, setAdminLast] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPass, setAdminPass] = useState("");
  const [planId, setPlanId] = useState(NONE);
  const [modules, setModules] = useState<string[]>([]);

  useEffect(() => {
    if (open && catalog.data) setModules(defaultModules(catalog.data));
  }, [open, catalog.data]);

  /** Elegir un plan que trae módulos los marca como punto de partida; después se pueden ajustar. */
  function pickPlan(id: string) {
    setPlanId(id);
    const plan = plans.data?.find((p) => p.id === id);
    if (plan?.features?.length && catalog.data) {
      const all = catalog.data.modules.filter((m) => m.core || plan.features!.includes(m.key)).map((m) => m.key);
      setModules(all);
    }
  }

  const create = useMutation({
    mutationFn: () =>
      createFarm({
        name: name.trim(),
        city: city.trim() || undefined,
        modules,
        planId: planId === NONE ? undefined : planId,
        admin: { email: adminEmail.trim(), password: adminPass, firstName: adminFirst.trim(), lastName: adminLast.trim() },
      }),
    onSuccess: () => {
      toast.success("Empresa creada");
      qc.invalidateQueries({ queryKey: ["platform"] });
      qc.invalidateQueries({ queryKey: ["adminFarms"] });
      setName(""); setCity(""); setAdminFirst(""); setAdminLast(""); setAdminEmail(""); setAdminPass(""); setPlanId(NONE);
      onClose();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = name.trim() && adminFirst.trim() && adminLast.trim() && adminEmail.includes("@") && adminPass.length >= 8;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] sm:max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nueva empresa</DialogTitle>
          <DialogDescription>
            Elige qué módulos va a usar. Podrás activar o quitar módulos después, y cada empresa define sus propios roles.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <section className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nombre de la empresa *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Granja Los Andes" />
            </div>
            <div className="space-y-1.5">
              <Label>Ciudad</Label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} />
            </div>
          </section>

          <section className="space-y-3">
            <p className="text-sm font-medium">Administrador principal</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Nombre *</Label>
                <Input value={adminFirst} onChange={(e) => setAdminFirst(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Apellido *</Label>
                <Input value={adminLast} onChange={(e) => setAdminLast(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Email *</Label>
                <Input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Contraseña * (mín. 8)</Label>
                <Input type="password" value={adminPass} onChange={(e) => setAdminPass(e.target.value)} />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <p className="text-sm font-medium">Módulos contratados</p>
              <div className="flex items-center gap-2">
                <Label className="text-xs text-muted-foreground">Partir de un plan</Label>
                <Select value={planId} onValueChange={pickPlan}>
                  <SelectTrigger className="h-8 w-48 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Sin plan (elegir a mano)</SelectItem>
                    {(plans.data ?? []).filter((p) => p.isActive).map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {catalog.data ? (
              <ModulePicker catalog={catalog.data.modules} value={modules} onChange={setModules} />
            ) : (
              <LoadingTable />
            )}
          </section>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button disabled={!valid || create.isPending} onClick={() => create.mutate()}>Crear empresa</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FarmInventorySettings({ farmId }: { farmId: string }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["platform", "inventory-settings", farmId],
    queryFn: () => getFarmInventorySettings(farmId),
  });
  const save = useMutation({
    mutationFn: (body: Parameters<typeof saveFarmInventorySettings>[1]) => saveFarmInventorySettings(farmId, body),
    onSuccess: (next) => {
      qc.setQueryData(["platform", "inventory-settings", farmId], (prev: typeof data) => (prev ? { ...prev, ...next } : prev));
      toast.success("Configuración de inventario guardada");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (isLoading || !data) return <LoadingTable />;
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Los valores que definas aquí aplican a esta empresa. Con el candado cerrado, la empresa no podrá cambiar esa opción desde su configuración.
      </p>
      <InventorySettingsForm
        key={JSON.stringify([data.settings, data.locks])}
        mode="admin"
        settings={data.settings}
        locks={data.locks}
        saving={save.isPending}
        onSave={(body) => save.mutate(body)}
      />
    </div>
  );
}

function ManageFarmDialog({ farm, onClose }: { farm: PlatformFarm; onClose: () => void }) {
  const qc = useQueryClient();
  const catalog = useCatalog();
  const [modules, setModules] = useState(farm.modules);

  const save = useMutation({
    mutationFn: () => setFarmModules(farm.id, modules),
    onSuccess: () => {
      toast.success("Módulos actualizados");
      qc.invalidateQueries({ queryKey: ["platform", "farms"] });
      qc.invalidateQueries({ queryKey: ["access", "roles"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const changed = modules.slice().sort().join() !== farm.modules.slice().sort().join();

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] sm:max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{farm.name}</DialogTitle>
          <DialogDescription>Módulos que usa esta empresa, los roles de su personal y su configuración de inventario.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="modules">
          <TabsList>
            <TabsTrigger value="modules">Módulos</TabsTrigger>
            <TabsTrigger value="features">Funciones</TabsTrigger>
            <TabsTrigger value="roles">Roles y permisos</TabsTrigger>
            <TabsTrigger value="inventory">Inventario</TabsTrigger>
          </TabsList>
          <TabsContent value="modules" className="space-y-4 pt-2">
            {catalog.data ? (
              <ModulePicker catalog={catalog.data.modules} value={modules} onChange={setModules} />
            ) : (
              <LoadingTable />
            )}
            <p className="text-xs text-muted-foreground">
              Al quitar un módulo, sus pantallas desaparecen para todos y la API lo rechaza. Los datos no se borran: si lo vuelves
              a activar, todo sigue ahí.
            </p>
            <div className="flex justify-end">
              <Button disabled={!changed || save.isPending} onClick={() => save.mutate()}>Guardar módulos</Button>
            </div>
          </TabsContent>
          <TabsContent value="features" className="pt-2">
            <FeaturesEditor farmId={farm.id} scope="admin" />
          </TabsContent>
          <TabsContent value="roles" className="pt-2">
            <RolesManager farmId={farm.id} scope="admin" />
          </TabsContent>
          <TabsContent value="inventory" className="pt-2">
            <FarmInventorySettings farmId={farm.id} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export function FarmsTab() {
  const farms = useQuery({ queryKey: ["platform", "farms"], queryFn: listFarms });
  const catalog = useCatalog();
  const [creating, setCreating] = useState(false);
  const [managing, setManaging] = useState<PlatformFarm | null>(null);

  const label = (key: string) => catalog.data?.modules.find((m) => m.key === key)?.label ?? key;
  const total = catalog.data?.modules.length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-3.5" />
          Nueva empresa
        </Button>
      </div>

      {farms.isLoading ? (
        <LoadingTable />
      ) : (farms.data ?? []).length === 0 ? (
        <SimpleEmpty title="Sin empresas" description="Crea la primera empresa y elige sus módulos." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Empresa</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Módulos</TableHead>
              <TableHead className="text-right">Usuarios</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {(farms.data ?? []).map((f) => {
              const shown = f.modules.filter((k) => k !== "dashboard" && k !== "settings");
              return (
                <TableRow key={f.id}>
                  <TableCell>
                    <div className="flex items-center gap-2 font-medium">
                      <Building2 className="size-4 text-muted-foreground" />
                      {f.name}
                    </div>
                    <p className="pl-6 text-xs text-muted-foreground">{f.city || "—"}</p>
                  </TableCell>
                  <TableCell>
                    {f.plan ? (
                      <div className="space-y-0.5">
                        <span className="text-sm">{f.plan.name}</span>
                        <Badge variant="outline" className="ml-2 text-[10px]">{SUBSCRIPTION_STATUS_LABELS[f.plan.status]}</Badge>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">Sin plan</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex max-w-md flex-wrap gap-1">
                      {shown.slice(0, 6).map((k) => (
                        <Badge key={k} variant="secondary" className="text-[10px]">{label(k)}</Badge>
                      ))}
                      {shown.length > 6 && <Badge variant="outline" className="text-[10px]">+{shown.length - 6}</Badge>}
                      {total > 0 && shown.length === 0 && <span className="text-xs text-muted-foreground">Solo lo básico</span>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{f.users}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => setManaging(f)}>
                      <Settings2 className="size-3.5" />
                      Configurar
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <CreateFarmDialog open={creating} onClose={() => setCreating(false)} />
      {managing && <ManageFarmDialog farm={managing} onClose={() => setManaging(null)} />}
    </div>
  );
}
