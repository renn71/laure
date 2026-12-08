import { createReadStream, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { assertTenant } from "../../core/route-authz.js";
import { AppError } from "../../core/errors.js";
import { decodePhoto, PHOTO_BODY_LIMIT, photoPath, photoSchema, removePhotoFile, writePhoto } from "../../lib/photos.js";

const MAX_PER_RECORD = 6;

const uploadSchema = photoSchema
  .extend({ observationId: z.string().optional(), movementId: z.string().optional() })
  .refine((v) => !v.observationId !== !v.movementId, { message: "Indica la observación o el tratamiento" });

/** Guarda la foto de una observación o de un tratamiento. */
export async function attachPhoto(
  farmId: string,
  userId: string,
  target: { observationId?: string; movementId?: string },
  data: string,
) {
  const { bytes, mimeType, ext } = decodePhoto(data);
  const found = target.observationId
    ? await prisma.observation.findFirst({ where: { id: target.observationId, farmId }, select: { id: true } })
    : await prisma.inventoryMovement.findFirst({ where: { id: target.movementId, farmId }, select: { id: true } });
  if (!found) throw new AppError(404, "Registro no encontrado", "PHOTO_TARGET_NOT_FOUND");
  if ((await prisma.photo.count({ where: { farmId, ...target } })) >= MAX_PER_RECORD) {
    throw new AppError(409, `Máximo ${MAX_PER_RECORD} fotos por registro`, "PHOTO_LIMIT");
  }
  const fileName = `${randomUUID()}.${ext}`;
  await writePhoto(farmId, fileName, bytes);
  return prisma.photo.create({ data: { farmId, ...target, fileName, mimeType, size: bytes.length, uploadedById: userId } });
}

export const photosModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("preHandler", requireAuth);

  fastify.post("/:farmId/photos", { bodyLimit: PHOTO_BODY_LIMIT }, async (request, reply) => {
    const { farmId } = request.params as { farmId: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const { data, ...target } = uploadSchema.parse(request.body);
    return reply.code(201).send(await attachPhoto(farmId, request.claims!.sub, target, data));
  });

  fastify.get("/:farmId/photos/:id", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const photo = await prisma.photo.findFirst({ where: { id, farmId } });
    if (!photo || !existsSync(photoPath(farmId, photo.fileName))) throw new AppError(404, "Foto no encontrada", "PHOTO_NOT_FOUND");
    return reply
      .header("Cache-Control", "private, max-age=86400")
      .type(photo.mimeType)
      .send(createReadStream(photoPath(farmId, photo.fileName)));
  });

  fastify.delete("/:farmId/photos/:id", async (request, reply) => {
    const { farmId, id } = request.params as { farmId: string; id: string };
    if (!(await assertTenant(reply, request.claims!, farmId))) return;
    const photo = await prisma.photo.findFirst({ where: { id, farmId } });
    if (!photo) throw new AppError(404, "Foto no encontrada", "PHOTO_NOT_FOUND");
    await prisma.photo.delete({ where: { id } });
    await removePhotoFile(farmId, photo.fileName);
    return reply.code(204).send();
  });
};
