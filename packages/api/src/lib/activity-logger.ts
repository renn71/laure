import type { PrismaClient, AnimalActivityAction } from "@greeet/database";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export type ActivityPayload = {
  farmId: string;
  animalId: string;
  action: AnimalActivityAction;
  userId?: string | null;
  notes?: string | null;
  details?: Record<string, unknown>;
  recordedAt?: Date;
};

/** Write one activity log row. Pass a Prisma transaction client when inside a $transaction. */
export async function logActivity(client: Tx | PrismaClient, payload: ActivityPayload) {
  const { farmId, animalId, action, userId, notes, details, recordedAt } = payload;
  await (client as PrismaClient).animalActivityLog.create({
    data: {
      farmId,
      animalId,
      action,
      userId: userId ?? null,
      notes: notes ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      details: (details ?? undefined) as any,
      recordedAt: recordedAt ?? new Date(),
    },
  });
}
