import { invalidateFarmFeatures } from "../../../core/farm-features.js";
import bcrypt from "bcryptjs";
import { assertPlanLimit } from "../../../lib/plan-limits.js";
import { prisma } from "@greeet/database";
import type { FarmRole } from "@greeet/database";
import { AppError } from "../../../core/errors.js";
import { membershipRowDto } from "../../../core/mapper.js";
import {
  ensureFarmRoles,
  getFarmAccess,
  invalidateAccess,
  syncLegacyRole,
  type FarmAccess,
} from "../../../core/access.js";
import { effectiveModules, expandPermissions, legacyPermissions, MODULES, normalizeModules } from "../../../core/modules.js";
import { ROLE_TEMPLATES } from "../../../core/role-templates.js";

/** Quien ejecuta el cambio: `null` = superadmin de plataforma (sin límites); si no, su acceso en la granja. */
export type Actor = FarmAccess | null;

const memberInclude = {
  user: { select: { id: true, email: true, firstName: true, lastName: true } },
  roleAssignments: { include: { role: { select: { id: true, name: true } } } },
} as const;

// ── Catálogo ──────────────────────────────────────────────────────────────────

export function catalogDto(moduleKeys?: string[]) {
  const enabled = moduleKeys ? new Set(moduleKeys) : null;
  return {
    modules: MODULES.filter((m) => !enabled || enabled.has(m.key)).map((m) => ({
      key: m.key,
      label: m.label,
      description: m.description,
      group: m.group,
      core: !!m.core,
      defaultEnabled: m.defaultEnabled,
      dependsOn: m.dependsOn ?? [],
      views: m.views,
      permissions: m.permissions,
    })),
    templates: ROLE_TEMPLATES.map((t) => ({
      key: t.key,
      name: t.name,
      description: t.description,
      isAdmin: t.isAdmin,
      permissions: expandPermissions(t.permissions),
    })),
  };
}

// ── Módulos de la granja ─────────────────────────────────────────────────────

export async function getFarmModules(farmId: string): Promise<string[]> {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { enabledModules: true } });
  if (!farm) throw new AppError(404, "Farm not found");
  return effectiveModules(farm.enabledModules);
}

export async function setFarmModules(farmId: string, modules: string[]): Promise<string[]> {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { id: true } });
  if (!farm) throw new AppError(404, "Farm not found");
  const normalized = normalizeModules(modules);
  await prisma.farm.update({ where: { id: farmId }, data: { enabledModules: normalized } });
  invalidateAccess(farmId);
  invalidateFarmFeatures(farmId);
  return normalized;
}

// ── Roles ─────────────────────────────────────────────────────────────────────

function cleanPermissions(list: string[]): string[] {
  return expandPermissions(list);
}

function roleDto(r: {
  id: string;
  name: string;
  description: string | null;
  permissions: unknown;
  isAdmin: boolean;
  isSystem: boolean;
  _count?: { members: number };
}) {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    permissions: expandPermissions(r.permissions),
    isAdmin: r.isAdmin,
    isSystem: r.isSystem,
    members: r._count?.members ?? 0,
  };
}

/** Un usuario sin acceso total no puede dar más de lo que tiene ni crear roles administrador. */
function assertCanGrant(actor: Actor, role: { isAdmin: boolean; permissions: string[] }) {
  if (!actor || actor.isAdmin) return;
  if (role.isAdmin) throw new AppError(403, "Solo un administrador puede dar acceso total", "CANNOT_GRANT");
  const missing = role.permissions.filter((k) => !actor.permissions.includes(k));
  if (missing.length) throw new AppError(403, "No puedes conceder permisos que no tienes", "CANNOT_GRANT");
}

export async function listRoles(farmId: string) {
  await ensureFarmRoles(farmId);
  const roles = await prisma.role.findMany({
    where: { farmId },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
    include: { _count: { select: { members: true } } },
  });
  return roles.map(roleDto);
}

export async function createRole(
  farmId: string,
  actor: Actor,
  data: { name: string; description?: string | null; permissions: string[]; isAdmin?: boolean },
) {
  await ensureFarmRoles(farmId);
  const permissions = cleanPermissions(data.permissions);
  const isAdmin = !!data.isAdmin;
  assertCanGrant(actor, { isAdmin, permissions });
  const name = data.name.trim();
  const dup = await prisma.role.findUnique({ where: { farmId_name: { farmId, name } } });
  if (dup) throw new AppError(409, "Ya existe un rol con ese nombre", "ROLE_NAME_TAKEN");
  const role = await prisma.role.create({
    data: { farmId, name, description: data.description ?? null, permissions, isAdmin },
    include: { _count: { select: { members: true } } },
  });
  invalidateAccess(farmId);
  return roleDto(role);
}

async function assertFarmKeepsAdmin(farmId: string) {
  const admins = await prisma.farmMembership.count({
    where: { farmId, isActive: true, roleAssignments: { some: { role: { isAdmin: true } } } },
  });
  if (admins === 0) throw new AppError(409, "La granja debe conservar al menos un administrador activo", "LAST_ADMIN");
}

export async function updateRole(
  farmId: string,
  roleId: string,
  actor: Actor,
  data: { name?: string; description?: string | null; permissions?: string[]; isAdmin?: boolean },
) {
  const role = await prisma.role.findFirst({ where: { id: roleId, farmId } });
  if (!role) throw new AppError(404, "Rol no encontrado", "ROLE_NOT_FOUND");

  const permissions = data.permissions ? cleanPermissions(data.permissions) : expandPermissions(role.permissions);
  const isAdmin = data.isAdmin ?? role.isAdmin;
  assertCanGrant(actor, { isAdmin, permissions });
  if (role.isAdmin && actor && !actor.isAdmin) throw new AppError(403, "Solo un administrador puede editar este rol", "CANNOT_GRANT");

  const name = data.name?.trim();
  if (name && name !== role.name) {
    const dup = await prisma.role.findUnique({ where: { farmId_name: { farmId, name } } });
    if (dup) throw new AppError(409, "Ya existe un rol con ese nombre", "ROLE_NAME_TAKEN");
  }

  const updated = await prisma.role.update({
    where: { id: role.id },
    data: {
      ...(name && { name }),
      ...(data.description !== undefined && { description: data.description }),
      permissions,
      isAdmin,
    },
    include: { _count: { select: { members: true } } },
  });
  if (role.isAdmin && !isAdmin) await assertFarmKeepsAdmin(farmId);
  const members = await prisma.membershipRole.findMany({ where: { roleId: role.id }, select: { membershipId: true } });
  await Promise.all(members.map((m) => syncLegacyRole(m.membershipId)));
  invalidateAccess(farmId);
  return roleDto(updated);
}

export async function deleteRole(farmId: string, roleId: string, actor: Actor) {
  const role = await prisma.role.findFirst({ where: { id: roleId, farmId }, include: { _count: { select: { members: true } } } });
  if (!role) throw new AppError(404, "Rol no encontrado", "ROLE_NOT_FOUND");
  if (actor && !actor.isAdmin && (role.isAdmin || !expandPermissions(role.permissions).every((k) => actor.permissions.includes(k)))) {
    throw new AppError(403, "No puedes eliminar un rol con más permisos que los tuyos", "CANNOT_GRANT");
  }
  if (role.isSystem) throw new AppError(409, "Los roles base no se pueden eliminar; puedes editarlos", "ROLE_IS_SYSTEM");
  if (role._count.members > 0) throw new AppError(409, "Hay usuarios con este rol; quítaselo primero", "ROLE_IN_USE");
  await prisma.role.delete({ where: { id: role.id } });
  invalidateAccess(farmId);
}

// ── Miembros ──────────────────────────────────────────────────────────────────

/** Valida que los roles existan en la granja y que el actor pueda concederlos. */
async function resolveRoles(farmId: string, actor: Actor, roleIds: string[]) {
  const unique = [...new Set(roleIds)];
  if (unique.length === 0) throw new AppError(400, "Asigna al menos un rol", "ROLE_REQUIRED");
  const roles = await prisma.role.findMany({ where: { farmId, id: { in: unique } } });
  if (roles.length !== unique.length) throw new AppError(400, "Algún rol no existe en esta granja", "ROLE_NOT_FOUND");
  for (const r of roles) assertCanGrant(actor, { isAdmin: r.isAdmin, permissions: expandPermissions(r.permissions) });
  return roles;
}

/** Acepta `roleIds` o, por compatibilidad, el enum antiguo `role`. */
async function roleIdsFrom(farmId: string, data: { roleIds?: string[]; role?: FarmRole }): Promise<string[] | undefined> {
  if (data.roleIds) return data.roleIds;
  if (!data.role) return undefined;
  await ensureFarmRoles(farmId);
  const r = await prisma.role.findFirst({ where: { farmId, legacyRole: data.role }, select: { id: true } });
  if (!r) throw new AppError(400, "No hay un rol equivalente", "ROLE_NOT_FOUND");
  return [r.id];
}

export async function listMembers(farmId: string) {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { id: true } });
  if (!farm) throw new AppError(404, "Farm not found");
  await ensureFarmRoles(farmId);
  const list = await prisma.farmMembership.findMany({ where: { farmId }, include: memberInclude, orderBy: { createdAt: "asc" } });
  return list.map(membershipRowDto);
}

export async function createMember(
  farmId: string,
  actor: Actor,
  data: { email: string; password: string; firstName: string; lastName: string; roleIds?: string[]; role?: FarmRole },
) {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { id: true } });
  if (!farm) throw new AppError(404, "Farm not found");
  await ensureFarmRoles(farmId);

  const roleIds = await roleIdsFrom(farmId, data);
  const roles = await resolveRoles(farmId, actor, roleIds ?? []);

  const mail = data.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email: mail }, include: { memberships: { where: { farmId } } } });
  if (existing?.memberships.length) throw new AppError(409, "Already a member of this farm", "ALREADY_MEMBER");
  await assertPlanLimit(farmId, "users");

  const passwordHash = await bcrypt.hash(data.password, 10);
  const membership = await prisma.$transaction(async (tx) => {
    const userId =
      existing?.id ??
      (await tx.user.create({ data: { email: mail, passwordHash, firstName: data.firstName, lastName: data.lastName } })).id;
    const m = await tx.farmMembership.create({ data: { userId, farmId, role: "CARETAKER" } });
    await tx.membershipRole.createMany({ data: roles.map((r) => ({ membershipId: m.id, roleId: r.id })) });
    return m;
  });
  await syncLegacyRole(membership.id);
  invalidateAccess(farmId);
  const row = await prisma.farmMembership.findUniqueOrThrow({ where: { id: membership.id }, include: memberInclude });
  return membershipRowDto(row);
}

export async function patchMember(
  farmId: string,
  membershipId: string,
  actor: Actor,
  data: { roleIds?: string[]; role?: FarmRole; isActive?: boolean },
  actorUserId?: string,
) {
  const membership = await prisma.farmMembership.findFirst({ where: { id: membershipId, farmId }, include: { roleAssignments: { include: { role: true } } } });
  if (!membership) throw new AppError(404, "Membership not found");

  // Nadie se quita el acceso ni se cambia los roles a sí mismo: evita quedarse fuera por error y subirse permisos.
  if (actorUserId && membership.userId === actorUserId) {
    throw new AppError(409, "No puedes cambiar tu propio acceso; pídeselo a otro administrador", "SELF_ACCESS");
  }

  // Un no-administrador no puede tocar a un administrador.
  if (actor && !actor.isAdmin && membership.roleAssignments.some((a) => a.role.isAdmin)) {
    throw new AppError(403, "Solo un administrador puede modificar a otro administrador", "CANNOT_GRANT");
  }

  const roleIds = await roleIdsFrom(farmId, data);
  const roles = roleIds ? await resolveRoles(farmId, actor, roleIds) : null;

  await prisma.$transaction(async (tx) => {
    if (roles) {
      await tx.membershipRole.deleteMany({ where: { membershipId } });
      await tx.membershipRole.createMany({ data: roles.map((r) => ({ membershipId, roleId: r.id })) });
    }
    if (data.isActive !== undefined) await tx.farmMembership.update({ where: { id: membershipId }, data: { isActive: data.isActive } });
  });
  if (roles) await syncLegacyRole(membershipId);
  try {
    await assertFarmKeepsAdmin(farmId);
  } catch (e) {
    // Deshace el cambio que dejó la granja sin administradores.
    await prisma.$transaction(async (tx) => {
      await tx.membershipRole.deleteMany({ where: { membershipId } });
      await tx.membershipRole.createMany({ data: membership.roleAssignments.map((a) => ({ membershipId, roleId: a.roleId })) });
      await tx.farmMembership.update({ where: { id: membershipId }, data: { isActive: membership.isActive } });
    });
    await syncLegacyRole(membershipId);
    throw e;
  } finally {
    invalidateAccess(farmId);
  }
  const row = await prisma.farmMembership.findUniqueOrThrow({ where: { id: membershipId }, include: memberInclude });
  return membershipRowDto(row);
}

/** Accesos del usuario en su granja activa, para `/auth/me`. */
export async function accessForSession(userId: string, farmId: string | null) {
  if (!farmId) return null;
  const a = await getFarmAccess(userId, farmId);
  if (!a) return null;
  return {
    isAdmin: a.isAdmin,
    modules: a.modules,
    features: a.features,
    permissions: [...a.permissions, ...legacyPermissions(a.permissions)],
    roles: a.roles,
    subscriptionStatus: a.subscriptionStatus,
    readOnly: a.subscriptionBlocked,
  };
}
