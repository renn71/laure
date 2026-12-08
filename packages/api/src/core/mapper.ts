import type { FarmMembership, FarmRole, User } from "@greeet/database";

export function userToDto(
  user: User & {
    memberships?: (FarmMembership & { farm: { id: string; name: string } })[];
    activeFarm?: { id: string; name: string } | null;
  },
) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    platformLevel: user.platformLevel,
    activeFarmId: user.activeFarmId,
    activeFarm: user.activeFarm ? { id: user.activeFarm.id, name: user.activeFarm.name } : null,
    memberships:
      user.memberships?.map((m) => ({
        id: m.id,
        farmId: m.farmId,
        farmName: m.farm.name,
        role: m.role,
        isActive: m.isActive,
      })) ?? [],
  };
}

type MembershipRoleRef = { role: { id: string; name: string } };

export function membershipRowDto(
  row: FarmMembership & {
    user: Pick<User, "id" | "email" | "firstName" | "lastName">;
    roleAssignments?: MembershipRoleRef[];
  },
) {
  return {
    membershipId: row.id,
    userId: row.userId,
    email: row.user.email,
    firstName: row.user.firstName,
    lastName: row.user.lastName,
    role: row.role as FarmRole,
    roles: (row.roleAssignments ?? []).map((a) => ({ id: a.role.id, name: a.role.name })),
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}
