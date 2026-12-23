"use client";

import { LoginRedirect } from "@/components/login-redirect";
import { Callout, PageHeader, RowActions, StatusBadge } from "@/components/ds";
import type { ColumnDef } from "@tanstack/react-table";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Filter, Loader2, Pencil, Plus, UserCheck, UserX } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import type { FarmMembershipRowDto, MeResponse } from "@/features/auth/types";
import { Badge } from "@/components/ui/badge";
import { EditRolesDialog } from "@/features/users/components/edit-roles-dialog";
import { fetchMe } from "@/features/auth/lib/fetch-me";
import { CreateUserDialog } from "@/features/users/components/create-user-dialog";
import {
  farmMembershipPath,
  usersCollectionPath,
  type UsersCrudScope,
} from "@/features/users/lib/paths";
import { apiFetch } from "@/lib/api";
import { markSignedIn } from "@/lib/auth-storage";

type FarmSummary = { id: string; name: string; city: string; country: string; createdAt: string };

function canTenantManageFarm(me: MeResponse, farmId: string) {
  // Gestionar usuarios lo concede el permiso settings.users (de cualquiera de sus roles).
  return me.activeFarmId === farmId && !!me.access?.permissions.includes("settings.users");
}

function defaultFarmId(me: MeResponse, farms?: FarmSummary[]): string | undefined {
  if (me.platformLevel === "superadmin" && farms?.length) return farms[0].id;
  if (me.activeFarmId) return me.activeFarmId;
  const first = me.memberships[0];
  return first?.farmId;
}

/** Farm membership table — SuperAdmin uses `/admin/...`; farm admin uses active farm JWT. */
export function UsersPage() {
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
      return res.json();
    },
    onSuccess: async () => {
      markSignedIn();
      await qc.invalidateQueries({ queryKey: ["me"] });
      toast.success("Granja activa actualizada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const { mutate: patchMembership, isPending: isPatching } = useMutation({
    mutationFn: async ({
      membershipId,
      isActive,
    }: {
      membershipId: string;
      isActive?: boolean;
    }) => {
      if (!farmId || !scope) throw new Error("No farm selected");
      const res = await apiFetch(farmMembershipPath(scope, farmId, membershipId), {
        method: "PATCH",
        json: { isActive },
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.message ?? j.error ?? "Update rejected");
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
  const [roleFilter, setRoleFilter] = useState<string>("");
  const [editing, setEditing] = useState<FarmMembershipRowDto | null>(null);
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");

  const roleNames = useMemo(() => [...new Set((membersRaw ?? []).flatMap((m) => m.roles.map((r) => r.name)))].sort(), [membersRaw]);

  const filteredMembers = useMemo(() => {
    let rows = membersRaw ?? [];
    const q = searchText.trim().toLowerCase();
    if (q) {
      rows = rows.filter((m) =>
        [m.email, m.firstName, m.lastName].some((field) => field.toLowerCase().includes(q)),
      );
    }
    if (roleFilter) rows = rows.filter((m) => m.roles.some((r) => r.name === roleFilter));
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
        id: "roles",
        header: "Roles",
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1">
            {row.original.roles.map((r) => (
              <Badge key={r.id} variant="secondary">
                {r.name}
              </Badge>
            ))}
          </div>
        ),
      },
      {
        id: "isActive",
        header: "Estado",
        cell: ({ row }) => (
          <StatusBadge tone={row.original.isActive ? "success" : "neutral"}>{row.original.isActive ? "Activo" : "Inactivo"}</StatusBadge>
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const m = row.original;
          return (
            <RowActions
              actions={[
                { label: "Editar roles", icon: <Pencil />, primary: true, onSelect: () => setEditing(m) },
                m.isActive
                  ? {
                      label: "Dar de baja", icon: <UserX />, destructive: true, disabled: isPatching,
                      onSelect: () => patchMembership({ membershipId: m.membershipId, isActive: false }),
                      confirm: { title: `¿Dar de baja a ${m.firstName} ${m.lastName}?`, description: "Ya no podrá entrar a esta granja. Puedes reactivarlo cuando quieras." },
                    }
                  : { label: "Reactivar", icon: <UserCheck />, disabled: isPatching, onSelect: () => patchMembership({ membershipId: m.membershipId, isActive: true }) },
              ]}
            />
          );
        },
      },
    ],
    [patchMembership, isPatching],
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

  if (error || !me || !scope) return <LoginRedirect />;

  const showManage = !!(farmId && canManage);
  const noFarmSelected = !farmId;
  const tenantLacksAdminRole = !isSuperAdmin && !!farmId && !canTenantManageFarm(me, farmId);

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Usuarios"
        description="Alta de usuarios, roles (uno o varios) y alta/baja."
        actions={<><Drawer>
            <DrawerTrigger asChild>
              <Button type="button" variant="outline">
                <Filter className="size-3.5" />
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
                  <Select value={roleFilter || "_all"} onValueChange={(v) => setRoleFilter(v === "_all" ? "" : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_all">Todos</SelectItem>
                      {roleNames.map((r) => (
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
                <Plus className="size-3.5" /> Nuevo
              </Button>
            </CreateUserDialog>
          )}</>}
      />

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
                  <SelectValue placeholder={farms?.length ? "Elige granja" : "Sin granjas"} />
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
            <Callout tone="warning">
              Tus roles actuales en esta granja no permiten administrar usuarios.
            </Callout>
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

      {editing && farmId && scope && (
        <EditRolesDialog
          farmId={farmId}
          scope={scope}
          membershipId={editing.membershipId}
          userName={`${editing.firstName} ${editing.lastName}`}
          initialRoleIds={editing.roles.map((r) => r.id)}
          onClose={() => setEditing(null)}
        />
      )}

      {isSuperAdmin && (
        <p className="text-muted-foreground text-xs">
          SuperAdmin opera por <code>/admin/farms/…</code>. JWT no exige granja activa igual.
        </p>
      )}
    </div>
  );
}
