import { prisma } from "@greeet/database";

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
