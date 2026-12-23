import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import type { FastifyPluginAsync } from "fastify";
import { Prisma, prisma } from "@greeet/database";
import { requireAuth } from "../../plugins/require-auth.js";
import { toCsv } from "../../lib/csv.js";
import { buildZip, type ZipEntry } from "../../lib/zip.js";
import { photoPath } from "../../lib/photos.js";

/**
 * Exportación completa de una granja: los datos son del cliente y se los puede llevar (ver LEGAL_BORRADOR.md).
 * Un ZIP con un CSV por tabla (para Excel), `datos.json` con todo sin tocar y las fotos.
 *
 * Las tablas salen del esquema: toda tabla con `farmId`, y las que cuelgan de una de ellas (líneas de venta,
 * de compra, etc.). Así una tabla nueva entra sola. Quedan fuera la facturación de Dehesa y lo de seguridad.
 */

/** Tablas que no son datos de la granja (cobro del servicio, sesiones, claves). */
const SKIP = new Set(["Subscription", "SubscriptionInvoice", "User", "DeviceToken", "PasswordResetToken", "IdempotencyKey", "Plan", "DemoRequest", "Farm"]);
/** Columnas que nunca se exportan. */
const SECRET_FIELDS = new Set(["passwordHash", "tokenHash", "tokenVersion"]);
/** Por encima de esto las fotos no entran (el ZIP se arma en memoria); se avisa en el LEEME. */
const MAX_PHOTO_BYTES = 300 * 1024 * 1024;

type Table = { model: string; where: (farmId: string) => object; fields: string[] };

const delegate = (model: string) => (prisma as unknown as Record<string, { findMany: (a: object) => Promise<Record<string, unknown>[]> }>)[model[0].toLowerCase() + model.slice(1)];

/** Qué tablas se exportan y cómo se filtran por granja. */
export function exportTables(): Table[] {
  const models = Prisma.dmmf.datamodel.models;
  const direct = new Set(models.filter((m) => m.fields.some((f) => f.name === "farmId")).map((m) => m.name));
  const tables: Table[] = [];
  for (const m of models) {
    if (SKIP.has(m.name)) continue;
    const fields = m.fields.filter((f) => (f.kind === "scalar" || f.kind === "enum") && !SECRET_FIELDS.has(f.name)).map((f) => f.name);
    if (direct.has(m.name)) {
      tables.push({ model: m.name, fields, where: (farmId) => ({ farmId }) });
      continue;
    }
    // Hija de una tabla de la granja (relación obligatoria).
    const parent = m.fields.find((f) => f.kind === "object" && !f.isList && f.isRequired && direct.has(f.type) && !SKIP.has(f.type));
    if (parent) tables.push({ model: m.name, fields, where: (farmId) => ({ [parent.name]: { farmId } }) });
  }
  return tables;
}

/** Nombre de archivo: `SalesOrderLine` → `sales_order_line`. */
const fileName = (model: string) => model.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

const flat = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v]));

export async function buildFarmExport(farmId: string, withPhotos: boolean): Promise<{ zip: Buffer; name: string }> {
  const farm = await prisma.farm.findUniqueOrThrow({ where: { id: farmId } });
  const entries: ZipEntry[] = [];
  const all: Record<string, unknown> = { exportadoEl: new Date().toISOString(), granja: farm };
  const counts: string[] = [];

  const members = await prisma.farmMembership.findMany({ where: { farmId }, select: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } });
  const users = members.map((m) => m.user);
  all.usuarios = users;
  entries.push({ name: "tablas/usuarios.csv", data: Buffer.from(toCsv(users, ["id", "firstName", "lastName", "email"])) });

  for (const t of exportTables()) {
    const select = Object.fromEntries(t.fields.map((f) => [f, true]));
    const rows = await delegate(t.model).findMany({ where: t.where(farmId), select });
    all[t.model] = rows;
    if (rows.length === 0) continue;
    counts.push(`${fileName(t.model)}.csv: ${rows.length}`);
    entries.push({ name: `tablas/${fileName(t.model)}.csv`, data: Buffer.from(toCsv(rows.map(flat), t.fields)) });
  }

  let photoNote = "Las fotos no se incluyeron (se pidió sin fotos).";
  if (withPhotos) {
    const photos = (all.Photo ?? []) as { fileName: string; size: number }[];
    const total = photos.reduce((s, p) => s + p.size, 0);
    if (total > MAX_PHOTO_BYTES) {
      photoNote = `Las fotos (${Math.round(total / 1048576)} MB) no entran en una sola descarga: pídelas a soporte.`;
    } else {
      let n = 0;
      for (const p of photos) {
        const file = photoPath(farmId, p.fileName);
        if (!existsSync(file)) continue;
        entries.push({ name: `fotos/${p.fileName}`, data: await readFile(file) });
        n++;
      }
      photoNote = `Fotos: ${n} en la carpeta fotos/ (el nombre coincide con fileName en photo.csv).`;
    }
  }

  const readme = [
    `Exportación de datos de ${farm.name}`,
    `Fecha: ${new Date().toLocaleString("es-BO")}`,
    "",
    "tablas/  Un CSV por tabla, se abre con Excel. Las columnas que terminan en Id enlazan con el id de otra tabla.",
    "datos.json  Todo lo mismo en un solo archivo, sin ningún cambio (para pasarlo a otro sistema).",
    photoNote,
    "",
    "Filas por tabla:",
    ...counts,
  ].join("\r\n");
  entries.unshift({ name: "LEEME.txt", data: Buffer.from(readme, "utf8") });
  entries.push({ name: "datos.json", data: Buffer.from(JSON.stringify(all, null, 1)) });

  const slug = farm.name.normalize("NFD").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "granja";
  return { zip: buildZip(entries), name: `dehesa-${slug}-${new Date().toISOString().slice(0, 10)}.zip` };
}

/** `GET /farms/:farmId/export` (solo administradores, lo aplica el hook global). */
export const farmExportModule: FastifyPluginAsync = async (fastify) => {
  fastify.addHook("onRequest", requireAuth);
  fastify.get("/:farmId/export", async (req, reply) => {
    const { farmId } = req.params as { farmId: string };
    const { photos } = req.query as { photos?: string };
    const { zip, name } = await buildFarmExport(farmId, photos !== "0");
    return reply
      .header("Content-Type", "application/zip")
      .header("Content-Disposition", `attachment; filename="${name}"`)
      .header("Cache-Control", "no-store")
      .send(zip);
  });
};
