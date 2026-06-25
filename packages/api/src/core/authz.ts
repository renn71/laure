import { prisma } from "@greeet/database";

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

export async function assertFarmAdmin(userId: string, farmId: string) {
  const m = await prisma.farmMembership.findFirst({
    where: {
      userId,
      farmId,
      isActive: true,
      role: "FARM_ADMIN",
    },
  });
  if (!m) {
    const err = new Error("FORBIDDEN_FARM_ADMIN") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return m;
}

/** Active JWT farm must match `farmId` in the URL; SuperAdmin must not use these tenant routes. */
export async function assertFarmTenant(
  claims: { sub: string; platformLevel: string | null; activeFarmId: string | null },
  farmId: string,
) {
  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: { id: true, platformLevel: true },
  });
  if (!user) {
    const err = new Error("UNAUTHORIZED") as Error & { status: number };
    err.status = 401;
    throw err;
  }
  if (user.platformLevel === "superadmin") {
    const err = new Error("SUPERADMIN_NO_TENANT_ROUTE") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  if (!claims.activeFarmId || claims.activeFarmId !== farmId) {
    const err = new Error("ACTIVE_FARM_MISMATCH") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  const m = await prisma.farmMembership.findFirst({
    where: { userId: user.id, farmId, isActive: true },
  });
  if (!m) {
    const err = new Error("NOT_MEMBER") as Error & { status: number };
    err.status = 403;
    throw err;
  }
  return { user, membership: m };
}
