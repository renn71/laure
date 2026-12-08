import bcrypt from "bcryptjs";
import { prisma } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { ensureFarmRoles, invalidateAccess, syncLegacyRole } from "../../../core/access.js";
import { effectiveModules, normalizeModules } from "../../../core/modules.js";
import { assignPlan } from "../../billing/services/billing.service.js";
import { createMember, listMembers, patchMember } from "../../access/services/access.service.js";
import type { z } from "zod";
import type { createFarmSchema, createFarmUserSchema, patchFarmUserSchema } from "../schemas/admin.schema.js";

export async function createFarm(data: z.infer<typeof createFarmSchema>) {
  const { name, city, country, admin } = data;
  const email = admin.email.toLowerCase().trim();
  const existsUser = await prisma.user.findUnique({ where: { email } });
  if (existsUser) throw new AppError(409, "Email already registered", "EMAIL_IN_USE");

  const plan = data.planId ? await prisma.plan.findUnique({ where: { id: data.planId } }) : null;
  if (data.planId && !plan) throw new AppError(404, "Plan no encontrado", "PLAN_NOT_FOUND");

  const requested = data.modules ?? (Array.isArray(plan?.features) && plan.features.length ? (plan.features as string[]) : null);
  const enabledModules = requested ? normalizeModules(requested) : null;

  const passwordHash = await bcrypt.hash(admin.password, 10);

  const result = await prisma.$transaction(async (tx) => {
    const farm = await tx.farm.create({
      data: { name, city: city ?? "", country: country ?? "BO", ...(enabledModules && { enabledModules }) },
    });
    const usr = await tx.user.create({
      data: { email, passwordHash, firstName: admin.firstName, lastName: admin.lastName, activeFarmId: farm.id },
    });
    const membership = await tx.farmMembership.create({ data: { userId: usr.id, farmId: farm.id, role: "FARM_ADMIN" } });
    return { farm, userId: usr.id, membershipId: membership.id };
  });

  // Roles base de la granja y el rol Administrador para quien la creó.
  await ensureFarmRoles(result.farm.id);
  await syncLegacyRole(result.membershipId);
  if (plan) await assignPlan(result.farm.id, plan.id, { startTrial: data.startTrial });

  return {
    farm: { id: result.farm.id, name: result.farm.name, modules: effectiveModules(enabledModules) },
    adminUserId: result.userId,
  };
}

export async function listFarms() {
  const list = await prisma.farm.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      city: true,
      country: true,
      createdAt: true,
      enabledModules: true,
      subscription: { select: { status: true, plan: { select: { id: true, name: true } } } },
      _count: { select: { memberships: true } },
    },
  });
  return list.map((f) => ({
    id: f.id,
    name: f.name,
    city: f.city,
    country: f.country,
    createdAt: f.createdAt.toISOString(),
    modules: effectiveModules(f.enabledModules),
    users: f._count.memberships,
    plan: f.subscription ? { id: f.subscription.plan.id, name: f.subscription.plan.name, status: f.subscription.status } : null,
  }));
}

export async function listFarmUsers(farmId: string) {
  return listMembers(farmId);
}

export async function createFarmUser(farmId: string, data: z.infer<typeof createFarmUserSchema>) {
  return createMember(farmId, null, data);
}

export async function patchFarmUser(farmId: string, membershipId: string, data: z.infer<typeof patchFarmUserSchema>) {
  const out = await patchMember(farmId, membershipId, null, data);
  invalidateAccess(farmId);
  return out;
}
