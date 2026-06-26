"use client";

import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

const ROLE_LABELS: Record<string, string> = {
  FARM_ADMIN: "Administrador",
  CARETAKER: "Encargado",
  VETERINARIAN: "Veterinario",
  SECURITY: "Seguridad",
  WAREHOUSE: "Almacén",
};

export default function PerfilPage() {
  const { user } = useAuth();

  if (!user) return null;

  const activeMembership = user.memberships.find((m) => m.farmId === user.activeFarmId);
  const role = activeMembership?.role ?? "";

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Datos personales</CardTitle>
          <CardDescription>Tu información de cuenta en el sistema.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-xl font-bold">
              {`${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase() || "?"}
            </div>
            <div>
              <p className="text-base font-semibold">
                {`${user.firstName} ${user.lastName}`.trim() || "—"}
              </p>
              <p className="text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <Separator />
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground mb-1">Nombre</p>
              <p className="font-medium">{user.firstName || "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Apellido</p>
              <p className="font-medium">{user.lastName || "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Email</p>
              <p className="font-medium">{user.email}</p>
            </div>
            <div>
              <p className="text-muted-foreground mb-1">Rol</p>
              <Badge variant="secondary">
                {ROLE_LABELS[role] ?? role}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {user.activeFarm && (
        <Card>
          <CardHeader>
            <CardTitle>Granja activa</CardTitle>
            <CardDescription>La granja a la que estás conectado actualmente.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            <p className="font-medium text-base">{user.activeFarm.name}</p>
            {user.memberships.length > 1 && (
              <p className="text-muted-foreground mt-1">
                Tenés acceso a {user.memberships.length} granjas.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
