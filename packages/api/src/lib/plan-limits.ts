import { prisma } from "@greeet/database";
import { AppError } from "../core/errors.js";

export type PlanResource = "users" | "animals" | "barns";

const LABEL: Record<PlanResource, string> = { users: "usuarios", animals: "animales", barns: "galpones" };

/** Impide crear por encima del límite del plan. Sin suscripción o sin límite definido no restringe. */
export async function assertPlanLimit(farmId: string, resource: PlanResource): Promise<void> {
  const sub = await prisma.subscription.findUnique({
    where: { farmId },
    select: { plan: { select: { name: true, maxUsers: true, maxAnimals: true, maxBarns: true } } },
  });
  if (!sub) return;
  const limit = { users: sub.plan.maxUsers, animals: sub.plan.maxAnimals, barns: sub.plan.maxBarns }[resource];
  if (limit == null) return;

  const used =
    resource === "users"
      ? await prisma.farmMembership.count({ where: { farmId, isActive: true } })
      : resource === "animals"
        ? await prisma.animal.count({ where: { farmId, status: "ALIVE" } })
        : await prisma.barn.count({ where: { farmId } });

  if (used >= limit) {
    throw new AppError(402, `El plan ${sub.plan.name} permite hasta ${limit} ${LABEL[resource]}; cambia de plan para agregar más`, "PLAN_LIMIT_REACHED");
  }
}
