import bcrypt from "bcryptjs";
import { prisma } from "@greeet/database";
import { loadSessionUser } from "../../../core/authz.js";
import { signAccessToken } from "../../../core/jwt.js";
import { userToDto } from "../../../core/mapper.js";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type { patchProfileSchema, activeFarmSchema } from "../schemas/auth.schema.js";

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      memberships: {
        where: { isActive: true },
        include: { farm: { select: { id: true, name: true } } },
      },
      activeFarm: { select: { id: true, name: true } },
    },
  });

  if (!user) throw new AppError(401, "Invalid credentials", "LOGIN_FAILED");

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw new AppError(401, "Invalid credentials", "LOGIN_FAILED");

  let activeFarmId = user.activeFarmId;
  const members = user.memberships.filter((m) => m.isActive);
  const memberFarmIds = new Set(members.map((m) => m.farmId));
  if (activeFarmId && !memberFarmIds.has(activeFarmId)) {
    activeFarmId = null;
  }
  if (!activeFarmId && user.platformLevel !== "superadmin") {
    if (members.length === 1) activeFarmId = members[0].farmId;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { activeFarmId },
  });

  const fresh = await loadSessionUser(user.id);
  if (!fresh) throw new AppError(500, "Incomplete session load");

  const token = signAccessToken({
    sub: fresh.id,
    platformLevel: fresh.platformLevel,
    activeFarmId,
  });

  return {
    accessToken: token,
    tokenType: "Bearer",
    user: userToDto(fresh),
  };
}

export async function getMe(userId: string) {
  const user = await loadSessionUser(userId);
  if (!user) return null;
  return userToDto(user);
}

export async function patchProfile(userId: string, data: z.infer<typeof patchProfileSchema>) {
  const user = await prisma.user.update({
    where: { id: userId },
    data,
    include: {
      memberships: {
        where: { isActive: true },
        include: { farm: { select: { id: true, name: true } } },
      },
      activeFarm: { select: { id: true, name: true } },
    },
  });
  const token = signAccessToken({
    sub: user.id,
    platformLevel: user.platformLevel,
    activeFarmId: user.activeFarmId,
  });
  return { accessToken: token, user: userToDto(user) };
}

export async function setActiveFarm(userId: string, farmId: string) {
  const hasMembership = await prisma.farmMembership.findFirst({
    where: { userId, farmId, isActive: true },
  });
  if (!hasMembership) throw new AppError(403, "Not a member of this farm", "NOT_MEMBER");

  await prisma.user.update({
    where: { id: userId },
    data: { activeFarmId: farmId },
  });

  const user = await loadSessionUser(userId);
  if (!user) throw new AppError(500, "Failed to load user");

  const token = signAccessToken({
    sub: user.id,
    platformLevel: user.platformLevel,
    activeFarmId: farmId,
  });
  return { accessToken: token, user: userToDto(user) };
}
