import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@greeet/database";
import { env } from "../../../config/env.js";
import { AppError } from "../../../core/errors.js";
import { revokeUserSessions } from "../../../core/session.js";
import { sendMail } from "../../../lib/mailer.js";

const TTL_MINUTES = 60;
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** No revela si el correo existe: el llamador responde igual en ambos casos. */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() }, select: { id: true, email: true, isActive: true } });
  if (!user?.isActive) return;
  const token = randomBytes(32).toString("hex");
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + TTL_MINUTES * 60_000) },
  });
  const link = `${env.WEB_ORIGIN.replace(/\/+$/, "")}/restablecer?token=${token}`;
  await sendMail(
    user.email,
    "Restablece tu contraseña de Dehesa",
    `Para crear una contraseña nueva abre este enlace (vale ${TTL_MINUTES} minutos):\n\n${link}\n\nSi no lo pediste, ignora este correo.`,
  );
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) } });
  const invalid = new AppError(400, "El enlace no es válido o ya venció; pide uno nuevo", "RESET_TOKEN_INVALID");
  if (!row || row.usedAt || row.expiresAt < new Date()) throw invalid;
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.$transaction(async (tx) => {
    // Marcado condicional: dos envíos simultáneos del mismo enlace no pueden usarlo dos veces.
    const used = await tx.passwordResetToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count === 0) throw invalid;
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
  });
  await revokeUserSessions(row.userId);
}
