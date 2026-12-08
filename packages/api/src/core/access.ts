import { prisma } from "@greeet/database";
import type { FarmRole } from "@greeet/database";
import { activeModules, featureState, resolveFeatureSettings } from "./features.js";
import { isKnownPermission, moduleOfPermission, permissionsOfModules } from "./modules.js";
import { ROLE_TEMPLATES } from "./role-templates.js";

export type FarmAccess = {
  farmId: string;
  membershipId: string;
  isAdmin: boolean;
  modules: string[];
  /** Funciones de detalle encendidas o apagadas en la granja. */
  features: Record<string, boolean>;
  permissions: string[];
  roles: { id: string; name: string }[];
  /** Estado de la suscripción de la granja (null = sin suscripción registrada). */
  subscriptionStatus: string | null;
  /** Suspendida o cancelada: se puede consultar y exportar, pero no registrar nada nuevo. */
  subscriptionBlocked: boolean;
};

type CacheEntry = { at: number; access: FarmAccess | null };
const CACHE_MS = 15_000;
const cache = new Map<string, CacheEntry>();

/** Descarta el caché de permisos (de una granja o de todo). Llamar tras cambiar roles, módulos o miembros. */
export function invalidateAccess(farmId?: string): void {
  if (!farmId) return cache.clear();
  for (const key of cache.keys()) if (key.endsWith(`:${farmId}`)) cache.delete(key);
}

/**
 * Crea los roles de plantilla de la granja si aún no tiene ninguno y asigna a cada miembro sin rol el
 * equivalente a su `role` antiguo. Es idempotente; sirve también para migrar granjas existentes.
 */
export async function ensureFarmRoles(farmId: string): Promise<void> {
  const count = await prisma.role.count({ where: { farmId } });
  if (count === 0) {
    await prisma.role.createMany({
      data: ROLE_TEMPLATES.filter((t) => t.seed).map((t) => ({
        farmId,
        name: t.name,
        description: t.description,
        permissions: t.permissions,
        isAdmin: t.isAdmin,
        isSystem: true,
        legacyRole: t.legacyRole,
      })),
      skipDuplicates: true,
    });
  }

  const orphans = await prisma.farmMembership.findMany({
    where: { farmId, roleAssignments: { none: {} } },
    select: { id: true, role: true },
  });
  if (orphans.length === 0) return;
  const roles = await prisma.role.findMany({ where: { farmId, legacyRole: { not: null } }, select: { id: true, legacyRole: true } });
  const byLegacy = new Map(roles.map((r) => [r.legacyRole as FarmRole, r.id]));
  const data = orphans
    .map((m) => ({ membershipId: m.id, roleId: byLegacy.get(m.role) }))
    .filter((x): x is { membershipId: string; roleId: string } => !!x.roleId);
  if (data.length) await prisma.membershipRole.createMany({ data, skipDuplicates: true });
}

export async function ensureAllFarmsRoles(): Promise<void> {
  const farms = await prisma.farm.findMany({ select: { id: true } });
  for (const f of farms) await ensureFarmRoles(f.id);
}

/** Alinea el enum `FarmMembership.role` (compatibilidad) con los roles asignados. */
export async function syncLegacyRole(membershipId: string): Promise<void> {
  const assignments = await prisma.membershipRole.findMany({
    where: { membershipId },
    include: { role: { select: { isAdmin: true, legacyRole: true } } },
  });
  if (assignments.length === 0) return;
  const role: FarmRole = assignments.some((a) => a.role.isAdmin)
    ? "FARM_ADMIN"
    : (assignments.map((a) => a.role.legacyRole).find((r) => r && r !== "FARM_ADMIN") ?? "CARETAKER");
  await prisma.farmMembership.update({ where: { id: membershipId }, data: { role } });
}

async function loadAccess(userId: string, farmId: string): Promise<FarmAccess | null> {
  const membership = await prisma.farmMembership.findFirst({
    where: { userId, farmId, isActive: true },
    include: {
      farm: { select: { enabledModules: true, featureSettings: true, subscription: { select: { status: true } } } },
      roleAssignments: { include: { role: true } },
    },
  });
  if (!membership) return null;

  if (membership.roleAssignments.length === 0) {
    await ensureFarmRoles(farmId);
    return loadAccess(userId, farmId);
  }

  const featureSettings = resolveFeatureSettings(membership.farm.featureSettings);
  const modules = activeModules(membership.farm.enabledModules, featureSettings);
  const moduleSet = new Set(modules);
  const roles = membership.roleAssignments.map((a) => a.role);
  const isAdmin = roles.some((r) => r.isAdmin);

  const granted = new Set<string>();
  if (isAdmin) {
    for (const k of permissionsOfModules(modules)) granted.add(k);
  }
  for (const r of roles) {
    const list = Array.isArray(r.permissions) ? r.permissions : [];
    for (const k of list) {
      if (typeof k === "string" && isKnownPermission(k) && moduleSet.has(moduleOfPermission(k))) granted.add(k);
    }
  }

  return {
    farmId,
    membershipId: membership.id,
    isAdmin,
    modules,
    features: featureState(modules, featureSettings),
    permissions: [...granted].sort(),
    roles: roles.map((r) => ({ id: r.id, name: r.name })),
    subscriptionStatus: membership.farm.subscription?.status ?? null,
    subscriptionBlocked: membership.farm.subscription?.status === "SUSPENDED" || membership.farm.subscription?.status === "CANCELLED",
  };
}

export async function getFarmAccess(userId: string, farmId: string): Promise<FarmAccess | null> {
  const key = `${userId}:${farmId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.access;
  const access = await loadAccess(userId, farmId);
  cache.set(key, { at: Date.now(), access });
  return access;
}

/** ¿Tiene al menos uno de los permisos? Los administradores ya los traen todos. */
export function hasAnyPermission(access: FarmAccess, needed: string[]): boolean {
  return needed.some((k) => access.permissions.includes(k));
}
