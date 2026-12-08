import type { FastifyPluginAsync } from "fastify";
import { prisma } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { getFarmFeatures } from "../../core/farm-features.js";

export type Step = { key: string; label: string; hint: string; href: string; done: boolean };

/**
 * Primeros pasos de una granja nueva: qué falta cargar para que el sistema sirva. Se calcula con lo que ya hay,
 * así se marca solo. Solo entran los pasos de módulos en uso. Se apaga con la función `gettingStarted`.
 */
export async function gettingStarted(farmId: string): Promise<{ on: boolean; steps: Step[] }> {
  const { modules, state } = await getFarmFeatures(farmId);
  if (!state.gettingStarted) return { on: false, steps: [] };
  const has = (m: string) => modules.includes(m);
  const [farm, pens, animals, batches, items, members] = await Promise.all([
    prisma.farm.findUniqueOrThrow({ where: { id: farmId }, select: { ownerName: true, senasagCode: true, department: true } }),
    prisma.pen.count({ where: { farmId } }),
    prisma.animal.count({ where: { farmId } }),
    prisma.animalBatch.count({ where: { farmId } }),
    prisma.inventoryItem.count({ where: { farmId } }),
    prisma.farmMembership.count({ where: { farmId, isActive: true } }),
  ]);
  const steps: Step[] = [
    { key: "farm", label: "Datos de la granja", hint: "Titular, departamento y código SENASAG: salen en las guías y reportes.", href: "/configuracion/granja", done: !!(farm.ownerName || farm.senasagCode || farm.department) },
    { key: "features", label: "Elige qué usar", hint: "Apaga lo que tu granja no necesita y el sistema pide menos datos.", href: "/configuracion/funciones", done: false },
  ];
  if (has("infrastructure")) steps.push({ key: "pens", label: "Galpones y corrales", hint: "Dónde están los animales.", href: "/configuracion/infraestructura", done: pens > 0 });
  if (has("animals")) steps.push({ key: "animals", label: "Madres y verracos", hint: "Uno por uno o todos juntos desde una planilla.", href: "/animales", done: animals > 0 });
  if (has("batches")) steps.push({ key: "batches", label: "Lotes de engorde", hint: "Los grupos de cerdos que están creciendo.", href: "/lotes", done: batches > 0 });
  if (has("warehouse") || has("medicine")) steps.push({ key: "items", label: "Alimento y medicamentos", hint: "Lo que tienes en el almacén, con su cantidad.", href: "/almacen", done: items > 0 });
  steps.push({ key: "team", label: "Tu equipo", hint: "Invita a quien trabaja en la granja; cada uno ve solo lo suyo.", href: "/configuracion/usuarios", done: members > 1 });
  // "Elige qué usar" cuenta como hecho cuando lo demás ya está.
  steps[1].done = steps.filter((s) => s.key !== "features").every((s) => s.done);
  return { on: true, steps };
}

/** `GET /farms/:farmId/getting-started` (administradores). */
export const gettingStartedModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.get("/:farmId/getting-started", async (req) => gettingStarted((req.params as { farmId: string }).farmId));
};
