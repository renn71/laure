import { prisma } from "@greeet/database";
import { getFarmAccess } from "./access.js";

export async function loadSessionUser(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        where: { isActive: true },
        include: { farm: { select: { id: true, name: true } } },
      },
      activeFarm: { select: { id: true, name: true } },
    },
  });
}

export async function assertSuperAdmin(userId: string) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, platformLevel: true },
  });
  if (!u || u.platformLevel !== "superadmin") {
    const err = new Error("FORBIDDEN_SUPERADMIN") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return u;
}

/**
 * La granja activa del JWT debe coincidir con la de la URL y el usuario debe ser miembro activo.
 * El superadmin no usa estas rutas. La pertenencia sale del caché de accesos (15 s, se invalida al cambiar
 * miembros o roles), así que normalmente no cuesta ninguna consulta a la base.
 */
export async function assertFarmTenant(
  claims: { sub: string; platformLevel: string | null; activeFarmId: string | null },
  farmId: string,
) {
  if (claims.platformLevel === "superadmin") {
    const err = new Error("SUPERADMIN_NO_TENANT_ROUTE") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  if (!claims.activeFarmId || claims.activeFarmId !== farmId) {
    const err = new Error("ACTIVE_FARM_MISMATCH") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  const access = await getFarmAccess(claims.sub, farmId);
  if (!access) {
    const err = new Error("NOT_MEMBER") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return { membershipId: access.membershipId };
}
