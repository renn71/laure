import { prisma } from "@greeet/database";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

export type PushPayload = {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  alertId?: string;
};

/**
 * Envía una notificación push (Expo) a los usuarios indicados y deja constancia en `NotificationLog`.
 * Nunca lanza: un fallo de entrega no debe romper el flujo que la originó.
 */
export async function sendPushToUsers(farmId: string, userIds: string[], payload: PushPayload): Promise<void> {
  if (userIds.length === 0) return;
  try {
    const devices = await prisma.deviceToken.findMany({
      where: { userId: { in: userIds }, isActive: true, token: { startsWith: "ExponentPushToken" } },
      select: { token: true, userId: true },
    });

    let delivered = false;
    let error: string | null = null;
    if (devices.length > 0) {
      try {
        const res = await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(
            devices.map((d) => ({ to: d.token, sound: "default", title: payload.title, body: payload.body, data: payload.data })),
          ),
        });
        if (!res.ok) error = `Expo push HTTP ${res.status}`;
        else {
          // Expo responde 200 aunque un teléfono falle: el resultado de cada uno viene en `data`, en el mismo orden.
          const { data = [] } = (await res.json()) as { data?: { status: string; message?: string; details?: { error?: string } }[] };
          delivered = data.some((t) => t.status === "ok");
          error = data.find((t) => t.status !== "ok")?.message ?? null;
          const gone = devices.filter((_, i) => data[i]?.details?.error === "DeviceNotRegistered").map((d) => d.token);
          if (gone.length > 0) await prisma.deviceToken.updateMany({ where: { token: { in: gone } }, data: { isActive: false } });
        }
      } catch (e) {
        error = e instanceof Error ? e.message : "push failed";
      }
    } else {
      error = "Sin dispositivos registrados";
    }

    await prisma.notificationLog.createMany({
      data: userIds.map((userId) => ({
        farmId,
        userId,
        title: payload.title,
        body: payload.body,
        data: (payload.data ?? undefined) as never,
        alertId: payload.alertId ?? null,
        delivered,
        error,
      })),
    });
  } catch (e) {
    console.error("[push] error", e);
  }
}
