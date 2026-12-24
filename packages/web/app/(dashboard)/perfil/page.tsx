"use client";

import { useAuth } from "@/hooks/use-auth";
import { PageHeader } from "@/components/ds";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ChangePasswordCard } from "@/features/auth/components/change-password-card";

export default function PerfilPage() {
  const { user } = useAuth();

  if (!user) return null;

  const roles = user.access?.roles ?? [];

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <PageHeader title="Mi perfil" description="Tus datos de cuenta, granja activa y contraseña." />
      <Card>
        <CardHeader>
          <CardTitle>Datos personales</CardTitle>
          <CardDescription>Tu información de cuenta en el sistema.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted font-brand text-xl font-bold">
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
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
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
              <p className="text-muted-foreground mb-1">{roles.length > 1 ? "Puestos" : "Puesto"}</p>
              <div className="flex flex-wrap gap-1">
                {roles.length ? roles.map((r) => <Badge key={r.id} variant="secondary">{r.name}</Badge>) : <span className="font-medium">—</span>}
              </div>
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
                Tienes acceso a {user.memberships.length} granjas.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <ChangePasswordCard />
    </div>
  );
}
