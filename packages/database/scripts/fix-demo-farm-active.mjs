import { prisma } from "../src/index.js";

const canonical = await prisma.farm.findFirst({ where: { name: "Demo Farm" } });
if (!canonical) {
  console.error("Demo Farm not found");
  process.exit(1);
}

const userDefs = [
  { email: "admin@farm.local", role: "FARM_ADMIN" },
  { email: "caretaker@farm.local", role: "CARETAKER" },
  { email: "vet@farm.local", role: "VETERINARIAN" },
  { email: "security@farm.local", role: "SECURITY" },
  { email: "warehouse@farm.local", role: "WAREHOUSE" },
];

for (const d of userDefs) {
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  if (!user) continue;

  await prisma.farmMembership.upsert({
    where: { userId_farmId: { userId: user.id, farmId: canonical.id } },
    create: { userId: user.id, farmId: canonical.id, role: d.role },
    update: { role: d.role, isActive: true },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { activeFarmId: canonical.id },
  });

  console.log(`${d.email} → membership + activeFarm on Demo Farm`);
}

await prisma.$disconnect();
