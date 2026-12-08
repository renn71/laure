import bcrypt from "bcryptjs";
import { prisma } from "@greeet/database";
import { loadSessionUser } from "../../../core/authz.js";
import { signAccessToken } from "../../../core/jwt.js";
import { revokeUserSessions } from "../../../core/session.js";
import { userToDto } from "../../../core/mapper.js";
import { AppError } from "../../../core/errors.js";
import { accessForSession } from "../../access/services/access.service.js";
import type { z } from "zod";
import type { patchProfileSchema, activeFarmSchema } from "../schemas/auth.schema.js";

/** Datos de sesión + módulos y permisos efectivos en la granja activa (los clientes se guían por esto). */
async function sessionUser(user: NonNullable<Awaited<ReturnType<typeof loadSessionUser>>>) {
  const access = user.platformLevel === "superadmin" ? null : await accessForSession(user.id, user.activeFarmId);
  return { ...userToDto(user), access };
}

const DUMMY_HASH = bcrypt.hashSync("no-such-user-placeholder", 10);

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new AppError(400, "La contraseña actual no es correcta", "WRONG_PASSWORD");
  }
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(newPassword, 10) } });
  // Cierra las demás sesiones (otro dispositivo o un token robado) y entrega un token nuevo para este.
  return issueSession(userId);
}

/** Invalida todos los tokens del usuario y entrega uno nuevo para la sesión actual. */
export async function logoutAll(userId: string) {
  await revokeUserSessions(userId);
}

async function issueSession(userId: string) {
  await revokeUserSessions(userId);
  const user = await loadSessionUser(userId);
  if (!user) throw new AppError(401, "Usuario no encontrado", "USER_NOT_FOUND");
  const token = signAccessToken({
    sub: user.id,
    platformLevel: user.platformLevel,
    activeFarmId: user.activeFarmId,
    tv: user.tokenVersion,
  });
  return { accessToken: token, tokenType: "Bearer", user: await sessionUser(user) };
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    include: {
      memberships: {
        where: { isActive: true },
        include: { farm: { select: { id: true, name: true } } },
      },
      activeFarm: { select: { id: true, name: true } },
    },
  });

  // Con usuario inexistente igual se hace una comparación: así el tiempo de respuesta no revela qué correos existen.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new AppError(401, "Correo o contraseña incorrectos", "LOGIN_FAILED");
  if (!user.isActive) throw new AppError(403, "Tu cuenta está desactivada; habla con tu administrador", "USER_DISABLED");

  let activeFarmId = user.activeFarmId;
  const members = user.memberships.filter((m) => m.isActive);
  const memberFarmIds = new Set(members.map((m) => m.farmId));
  if (activeFarmId && !memberFarmIds.has(activeFarmId)) {
    activeFarmId = null;
  }
  if (!activeFarmId && user.platformLevel !== "superadmin") {
    if (members.length === 1) activeFarmId = members[0].farmId;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { activeFarmId },
  });

  const fresh = await loadSessionUser(user.id);
  if (!fresh) throw new AppError(500, "Incomplete session load");

  const token = signAccessToken({
    sub: fresh.id,
    platformLevel: fresh.platformLevel,
    activeFarmId,
    tv: fresh.tokenVersion,
  });

  return {
    accessToken: token,
    tokenType: "Bearer",
    user: await sessionUser(fresh),
  };
}

export async function getMe(userId: string) {
  const user = await loadSessionUser(userId);
  if (!user) return null;
  return sessionUser(user);
}

export async function patchProfile(userId: string, data: z.infer<typeof patchProfileSchema>) {
  const user = await prisma.user.update({
    where: { id: userId },
    data,
    include: {
      memberships: {
        where: { isActive: true },
        include: { farm: { select: { id: true, name: true } } },
      },
      activeFarm: { select: { id: true, name: true } },
    },
  });
  const token = signAccessToken({
    sub: user.id,
    platformLevel: user.platformLevel,
    activeFarmId: user.activeFarmId,
    tv: user.tokenVersion,
  });
  return { accessToken: token, user: await sessionUser(user) };
}

export async function setActiveFarm(userId: string, farmId: string) {
  const hasMembership = await prisma.farmMembership.findFirst({
    where: { userId, farmId, isActive: true },
  });
  if (!hasMembership) throw new AppError(403, "No perteneces a esta granja", "NOT_MEMBER");

  await prisma.user.update({
    where: { id: userId },
    data: { activeFarmId: farmId },
  });

  const user = await loadSessionUser(userId);
  if (!user) throw new AppError(500, "Failed to load user");

  const token = signAccessToken({
    sub: user.id,
    platformLevel: user.platformLevel,
    activeFarmId: farmId,
    tv: user.tokenVersion,
  });
  return { accessToken: token, user: await sessionUser(user) };
}

/**
 * Renueva la sesión (ventana deslizante): con un token vigente y no revocado entrega uno nuevo de 7 días.
 * Así el celular en el campo no pide contraseña mientras se use al menos una vez por semana; revocar
 * (cambio de contraseña, "cerrar en todos", desactivar) sigue cortando todos los tokens por `tokenVersion`.
 */
export async function refreshSession(userId: string) {
  const user = await loadSessionUser(userId);
  if (!user) throw new AppError(401, "Usuario no encontrado", "USER_NOT_FOUND");
  const token = signAccessToken({
    sub: user.id,
    platformLevel: user.platformLevel,
    activeFarmId: user.activeFarmId,
    tv: user.tokenVersion,
  });
  return { accessToken: token, tokenType: "Bearer", user: await sessionUser(user) };
}
