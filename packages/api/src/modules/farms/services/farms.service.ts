import bcrypt from "bcryptjs";
import { prisma } from "@greeet/database";
import { membershipRowDto } from "../../../core/mapper.js";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type { createUserSchema, patchUserSchema } from "../schemas/farms.schema.js";

export async function listMyFarms(userId: string) {
  const rows = await prisma.farmMembership.findMany({
    where: { userId, isActive: true },
    include: { farm: { select: { id: true, name: true, city: true, country: true } } },
  });
  return rows.map((m) => ({
    farmId: m.farmId,
    name: m.farm.name,
    city: m.farm.city,
    country: m.farm.country,
    role: m.role,
  }));
}

export async function listFarmUsers(farmId: string) {
  const list = await prisma.farmMembership.findMany({
    where: { farmId },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    orderBy: { createdAt: "asc" },
  });
  return list.map(membershipRowDto);
}

export async function createFarmUser(farmId: string, data: z.infer<typeof createUserSchema>) {
  const { email, password, firstName, lastName, role } = data;
  const mail = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({
    where: { email: mail },
    include: { memberships: { where: { farmId } } },
  });

  if (existing?.memberships.length) {
    throw new AppError(409, "Already a member of this farm", "ALREADY_MEMBER");
  }

  const passwordHash = await bcrypt.hash(password, 10);

  if (existing) {
    const row = await prisma.farmMembership.create({
      data: { userId: existing.id, farmId, role },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    });
    return membershipRowDto(row);
  }

  const created = await prisma.$transaction(async (tx) => {
    const usr = await tx.user.create({
      data: { email: mail, passwordHash, firstName, lastName },
    });
    return tx.farmMembership.create({
      data: { userId: usr.id, farmId, role },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    });
  });

  return membershipRowDto(created);
}

export async function patchFarmUser(farmId: string, membershipId: string, data: z.infer<typeof patchUserSchema>) {
  const membership = await prisma.farmMembership.findFirst({
    where: { id: membershipId, farmId },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
  });
  if (!membership) throw new AppError(404, "Membership not found");

  const updated = await prisma.farmMembership.update({
    where: { id: membership.id },
    data: {
      ...(data.role !== undefined && { role: data.role }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
    },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
  });
  return membershipRowDto(updated);
}
