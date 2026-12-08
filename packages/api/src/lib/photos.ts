import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { AppError } from "../core/errors.js";

/** Fotos en disco (`UPLOADS_DIR`); en la base solo queda su registro. */
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** El base64 crece un tercio; con el resto del cuerpo cabe holgado. */
export const PHOTO_BODY_LIMIT = 5 * 1024 * 1024;

export const photoSchema = z.object({ data: z.string().min(16).max(PHOTO_BODY_LIMIT) });

const TYPES = [
  { mimeType: "image/jpeg", ext: "jpg", match: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mimeType: "image/png", ext: "png", match: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mimeType: "image/webp", ext: "webp", match: (b: Buffer) => b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" },
];

/** El tipo se decide por el contenido, no por lo que diga quien sube. */
export function decodePhoto(data: string) {
  const bytes = Buffer.from(data.replace(/^data:[^,]*,/, ""), "base64");
  if (bytes.length > MAX_PHOTO_BYTES) throw new AppError(413, "La foto pesa más de 3 MB", "PHOTO_TOO_LARGE");
  const type = TYPES.find((t) => t.match(bytes));
  if (!type) throw new AppError(400, "La foto debe ser JPG, PNG o WEBP", "PHOTO_INVALID");
  return { bytes, mimeType: type.mimeType, ext: type.ext };
}

const root = () => path.resolve(process.env.UPLOADS_DIR || "uploads");
export const photoPath = (farmId: string, fileName: string) => path.join(root(), path.basename(farmId), path.basename(fileName));

export async function writePhoto(farmId: string, fileName: string, bytes: Buffer) {
  await mkdir(path.dirname(photoPath(farmId, fileName)), { recursive: true });
  await writeFile(photoPath(farmId, fileName), bytes);
}

export async function removePhotoFile(farmId: string, fileName: string) {
  await rm(photoPath(farmId, fileName), { force: true });
}
