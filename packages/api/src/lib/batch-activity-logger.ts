import type { PrismaClient, BatchActivityAction } from "@greeet/database";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export type BatchActivityPayload = {
  farmId: string;
  batchId: string;
  action: BatchActivityAction;
  userId?: string | null;
  notes?: string | null;
  details?: Record<string, unknown>;
  recordedAt?: Date;
};

/** Write one batch activity log row. Pass a Prisma transaction client when inside a $transaction. */
export async function logBatchActivity(client: Tx | PrismaClient, payload: BatchActivityPayload) {
  const { farmId, batchId, action, userId, notes, details, recordedAt } = payload;
  await (client as PrismaClient).batchActivityLog.create({
    data: {
      farmId,
      batchId,
      action,
      userId: userId ?? null,
      notes: notes ?? null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      details: (details ?? undefined) as any,
      recordedAt: recordedAt ?? new Date(),
    },
  });
}
