"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Filter, Loader2, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { FarmMembershipRowDto, FarmRole, MeResponse } from "@/features/auth/types";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { CreateUserDialog } from "@/features/users/components/create-user-dialog";
import {
  farmMembershipPath,
  usersCollectionPath,
  type UsersCrudScope,
} from "@/features/users/lib/paths";
import { FARM_ROLES } from "@/features/users/lib/roles";
import { apiFetch } from "@/lib/api";
import { persistAccessToken } from "@/lib/auth-storage";

type FarmSummary = { id: string; name: string; city: string; country: string; createdAt: string };

function canTenantManageFarm(me: MeResponse, farmId: string) {
  return me.memberships.some((m) => m.farmId === farmId && m.isActive && m.role === "FARM_ADMIN");
}

function defaultFarmId(me: MeResponse, farms?: FarmSummary[]): string | undefined {
  if (me.platformLevel === "superadmin" && farms?.length) return farms[0].id;
  if (me.activeFarmId) return me.activeFarmId;
  const first = me.memberships[0];
  return first?.farmId;
}

/** Farm membership table — SuperAdmin uses `/admin/...`; farm admin uses active farm JWT. */
export function UsersPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me, error, isLoading } = useQuery({ queryKey: ["me"], queryFn: fetchMe });

  const isSuperAdmin = me?.platformLevel === "superadmin";
  const scope: UsersCrudScope | null = !me ? null : isSuperAdmin ? "admin" : "tenant";

  const { data: farms } = useQuery({
    enabled: !!isSuperAdmin,
    queryKey: ["adminFarms"],
    queryFn: async (): Promise<FarmSummary[]> => {
      const res = await apiFetch("/admin/farms");
      if (!res.ok) throw new Error("Admin access required");
      return res.json() as Promise<FarmSummary[]>;
    },
  });

  const baseDefault = me ? defaultFarmId(me, farms) : undefined;
  const [pickedFarmId, setPickedFarmId] = useState<string | undefined>(undefined);

  useEffect(() => {
    setPickedFarmId(undefined);
  }, [baseDefault]);

  const farmId = pickedFarmId ?? baseDefault ?? undefined;

  const membersQueryPath = farmId && scope ? usersCollectionPath(scope, farmId) : null;

  const canManage = !!me && !!farmId && (!!isSuperAdmin || canTenantManageFarm(me, farmId));

  const { data: membersRaw, isLoading: loadingMembers } = useQuery({
    enabled: !!membersQueryPath && canManage,
    queryKey: ["farmMemberships", scope ?? "none", farmId ?? ""],
    queryFn: async (): Promise<FarmMembershipRowDto[]> => {
      const res = await apiFetch(membersQueryPath!);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Failed to load users");
      }
      return res.json();
    },
  });

  const setActiveFarmMutation = useMutation({
    mutationFn: async (nextFarmId: string) => {
      const res = await apiFetch("/auth/me/active-farm", {
        method: "PATCH",
        json: { farmId: nextFarmId },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Could not switch active farm");
      }
      return res.json() as Promise<{ accessToken: string }>;
    },
    onSuccess: async (payload) => {
      persistAccessToken(payload.accessToken);
      await qc.invalidateQueries({ queryKey: ["me"] });
      toast.success("Granja activa actualizada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const patchMembership = useMutation({
    mutationFn: async ({
      membershipId,
      role,
      isActive,
    }: {
      membershipId: string;
      role?: FarmRole;
      isActive?: boolean;
    }) => {
      if (!farmId || !scope) throw new Error("No farm selected");
      const res = await apiFetch(farmMembershipPath(scope, farmId, membershipId), {
        method: "PATCH",
        json: { role, isActive },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "Update rejected");
      }
      return res.json();
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["farmMemberships", scope, farmId] });
      toast.success("Usuario actualizado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [searchText, setSearchText] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | FarmRole>("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");

  const filteredMembers = useMemo(() => {
    let rows = membersRaw ?? [];
    const q = searchText.trim().toLowerCase();
    if (q) {
      rows = rows.filter((m) =>
        [m.email, m.firstName, m.lastName].some((field) => field.toLowerCase().includes(q)),
      );
    }
    if (roleFilter) rows = rows.filter((m) => m.role === roleFilter);
    if (activeFilter === "true") rows = rows.filter((m) => m.isActive);
    if (activeFilter === "false") rows = rows.filter((m) => !m.isActive);
    return rows;
  }, [membersRaw, searchText, roleFilter, activeFilter]);

  const columns = useMemo<ColumnDef<FarmMembershipRowDto>[]>(
    () => [
      {
        accessorKey: "firstName",
        header: "Nombre",
        cell: ({ row }) => (
          <span className="whitespace-normal">{`${row.original.firstName} ${row.original.lastName}`}</span>
        ),
      },
      {
        accessorKey: "email",
        header: "Email",
      },
      {
        id: "role",
        header: "Rol",
        cell: ({ row }) => (
          <Select
            value={row.original.role}
            disabled={patchMembership.isPending}
            onValueChange={(nextRole) =>
              patchMembership.mutate({ membershipId: row.original.membershipId, role: nextRole as FarmRole })
            }
          >
            <SelectTrigger className="max-w-[12rem] md:h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FARM_ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ),
      },
      {
        id: "isActive",
        header: "Activo",
        cell: ({ row }) => (
          <Button
            type="button"
            variant={row.original.isActive ? "secondary" : "outline"}
            size="sm"
            disabled={patchMembership.isPending}
            onClick={() =>
              patchMembership.mutate({
                membershipId: row.original.membershipId,
                isActive: !row.original.isActive,
              })
            }
          >
            {row.original.isActive ? "Sí" : "No"}
          </Button>
        ),
      },
    ],
    [patchMembership],
  );

  const table = useReactTable({
    data: filteredMembers,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Cargando…
      </div>
    );
  }

  if (error || !me || !scope) {
    router.replace("/login");
    return null;
  }

  const showManage = !!(farmId && canManage);
  const noFarmSelected = !farmId;
  const tenantLacksAdminRole = !isSuperAdmin && !!farmId && !canTenantManageFarm(me, farmId);

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-48">
          <h1 className="font-semibold text-2xl tracking-tight">Usuarios de granja</h1>
          <p className="text-muted-foreground text-sm">Alta de usuarios, rol y alta/baja sólo admins.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Drawer>
            <DrawerTrigger asChild>
              <Button type="button" variant="outline">
                <Filter className="mr-2 size-4" />
                Filtros
              </Button>
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Filtros</DrawerTitle>
              </DrawerHeader>
              <div className="space-y-4 px-2">
                <div className="space-y-2">
                  <Label>Buscar</Label>
                  <Input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Email o nombre…" />
                </div>
                <div className="space-y-2">
                  <Label>Rol</Label>
                  <Select
                    value={roleFilter || "_all"}
                    onValueChange={(v) => setRoleFilter((v === "_all" ? "" : v) as "" | FarmRole)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_all">Todos</SelectItem>
                      {FARM_ROLES.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Estado activo</Label>
                  <Select value={activeFilter} onValueChange={(v) => setActiveFilter(v as typeof activeFilter)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="true">Activos</SelectItem>
                      <SelectItem value="false">Inactivos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DrawerFooter className="pt-6">
                <DrawerClose asChild>
                  <Button type="button" variant="outline">
                    Cerrar
                  </Button>
                </DrawerClose>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>

          {farmId && scope && (
            <CreateUserDialog farmId={farmId} scope={scope}>
              <Button disabled={!showManage} type="button">
                <Plus className="mr-2 size-4" /> Nuevo
              </Button>
            </CreateUserDialog>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Granja</CardTitle>
            <CardDescription>
              {isSuperAdmin ? "Selecciona cualquier granja (SuperAdmin)." : "Sólo ves la granja activa en JWT."}
            </CardDescription>
          </div>
          <div className="flex min-w-[12rem] max-w-xs flex-col gap-2 md:min-w-64">
            {isSuperAdmin && (
              <Select
                disabled={!(farms && farms.length)}
                value={farmId ?? ""}
                onValueChange={(id) => setPickedFarmId(id)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={farms?.length ? "Elegí granja" : "Sin granjas"} />
                </SelectTrigger>
                <SelectContent>
                  {(farms ?? []).map((farm) => (
                    <SelectItem key={farm.id} value={farm.id}>
                      {farm.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {!isSuperAdmin && me.memberships.length > 1 && (
              <Select
                value={farmId ?? ""}
                onValueChange={(id) => setActiveFarmMutation.mutate(id)}
              >
                <SelectTrigger disabled={setActiveFarmMutation.isPending}>
                  <SelectValue placeholder="Granja activa…" />
                </SelectTrigger>
                <SelectContent>
                  {me.memberships.map((membership) => (
                    <SelectItem key={membership.farmId} value={membership.farmId}>
                      {membership.farmName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {!isSuperAdmin && me.memberships.length <= 1 && (
              <p className="text-muted-foreground text-sm">
                {me.activeFarm?.name ?? "Sin granja activa"}
              </p>
            )}
          </div>
        </CardHeader>
        <Separator />
        <CardContent className="space-y-4 pt-6">
          {tenantLacksAdminRole && (
            <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-950 text-sm dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
              Tu rol actual en esta granja no permite administrar usuarios (se requiere FARM_ADMIN).
            </p>
          )}
          {noFarmSelected && (
            <p className="text-muted-foreground text-sm">Selecciona o configura una granja para cargar usuarios.</p>
          )}
          {!noFarmSelected && loadingMembers && showManage && (
            <div className="flex items-center gap-2">
              <Loader2 className="size-5 animate-spin" /> Cargando miembros…
            </div>
          )}
          {!noFarmSelected && showManage && !loadingMembers && (
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead key={header.id}>
                        {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length}>
                      Sin resultados para los filtros actuales.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {isSuperAdmin && (
        <p className="text-muted-foreground text-xs">
          SuperAdmin opera por <code>/admin/farms/…</code>. JWT no exige granja activa igual.
        </p>
      )}
    </div>
  );
}
