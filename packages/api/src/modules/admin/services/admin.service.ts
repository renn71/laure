import bcrypt from "bcryptjs";
import { prisma } from "@greeet/database";
import { membershipRowDto } from "../../../core/mapper.js";
import { AppError } from "../../../core/errors.js";
import type { z } from "zod";
import type { createFarmSchema, createFarmUserSchema, patchFarmUserSchema } from "../schemas/admin.schema.js";

export async function createFarm(data: z.infer<typeof createFarmSchema>) {
  const { name, city, country, admin } = data;
  const email = admin.email.toLowerCase().trim();
  const existsUser = await prisma.user.findUnique({ where: { email } });
  if (existsUser) throw new AppError(409, "Email already registered", "EMAIL_IN_USE");

  const passwordHash = await bcrypt.hash(admin.password, 10);

  const result = await prisma.$transaction(async (tx) => {
    const farm = await tx.farm.create({
      data: { name, city: city ?? "", country: country ?? "BO" },
    });
    const usr = await tx.user.create({
      data: {
        email,
        passwordHash,
        firstName: admin.firstName,
        lastName: admin.lastName,
        activeFarmId: farm.id,
      },
    });
    await tx.farmMembership.create({
      data: { userId: usr.id, farmId: farm.id, role: "FARM_ADMIN" },
    });
    return { farm, userId: usr.id };
  });

  return { farm: { id: result.farm.id, name: result.farm.name }, adminUserId: result.userId };
}

export async function listFarms() {
  const list = await prisma.farm.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, city: true, country: true, createdAt: true },
  });
  return list.map((f) => ({
    id: f.id,
    name: f.name,
    city: f.city,
    country: f.country,
    createdAt: f.createdAt.toISOString(),
  }));
}

export async function listFarmUsers(farmId: string) {
  const farm = await prisma.farm.findUnique({ where: { id: farmId }, select: { id: true } });
  if (!farm) throw new AppError(404, "Farm not found");

  const list = await prisma.farmMembership.findMany({
    where: { farmId },
    include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    orderBy: { createdAt: "asc" },
  });
  return list.map(membershipRowDto);
}

export async function createFarmUser(farmId: string, data: z.infer<typeof createFarmUserSchema>) {
  const farmOk = await prisma.farm.findUnique({ where: { id: farmId }, select: { id: true } });
  if (!farmOk) throw new AppError(404, "Farm not found");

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

export async function patchFarmUser(farmId: string, membershipId: string, data: z.infer<typeof patchFarmUserSchema>) {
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
