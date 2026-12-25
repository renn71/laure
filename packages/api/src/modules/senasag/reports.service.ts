import { prisma, AnimalType, BatchOrigin, BatchStatus, CycleStatus, MovementType } from "@greeet/database";
import { herdBalance, type HerdMovement } from "../../lib/herd-balance.js";
import { assignedPigletsByCycle } from "../batches/services/batches.service.js";

/** Bolivia no tiene horario de verano: UTC-4 fijo. */
const BO_OFFSET_MS = 4 * 3_600_000;

export function monthRange(month: string): { from: Date; to: Date } {
  const [y, m] = month.split("-").map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1) + BO_OFFSET_MS), to: new Date(Date.UTC(y, m, 1) + BO_OFFSET_MS) };
}

const boDate = (d: Date | null | undefined) => {
  if (!d) return "";
  const l = new Date(d.getTime() - BO_OFFSET_MS);
  return `${String(l.getUTCDate()).padStart(2, "0")}/${String(l.getUTCMonth() + 1).padStart(2, "0")}/${l.getUTCFullYear()}`;
};

/**
 * Altas y bajas del mes (actualización de población que SENASAG pide cada mes a las granjas porcinas).
 * Las existencias se reconstruyen hacia atrás desde lo que hay hoy, así que son tan exactas como los registros.
 */
export async function getHerdReport(farmId: string, month: string) {
  const { from, to } = monthRange(month);
  const [animals, batches, cycles, executions, animalSales, animalDeaths, batchDeaths, farm] = await Promise.all([
    prisma.animal.findMany({
      where: { farmId },
      select: { type: true, status: true, origin: true, entryDate: true, createdAt: true, exitDate: true, updatedAt: true },
    }),
    prisma.animalBatch.findMany({
      where: { farmId },
      select: { origin: true, status: true, initialQuantity: true, currentQuantity: true, entryDate: true, closedAt: true },
    }),
    prisma.reproductiveCycle.findMany({
      where: { farmId, actualFarrowDate: { not: null } },
      select: { id: true, status: true, actualFarrowDate: true, weaningDate: true, updatedAt: true, bornAlive: true, fosteredIn: true, fosteredOut: true, preWeaningDeaths: true, weanedCount: true },
    }),
    prisma.saleExecution.findMany({ where: { farmId }, select: { executedAt: true, farmHeadCount: true } }),
    prisma.animalSale.findMany({ where: { farmId }, select: { soldAt: true } }),
    prisma.animalActivityLog.findMany({
      where: { farmId, action: "STATUS_CHANGE", details: { path: ["to"], equals: "DEAD" } },
      select: { recordedAt: true },
    }),
    prisma.batchActivityLog.findMany({
      where: { farmId, action: "QUANTITY_UPDATED", details: { path: ["reason"], equals: "MORTALITY" } },
      select: { recordedAt: true, details: true },
    }),
    prisma.farm.findUniqueOrThrow({ where: { id: farmId } }),
  ]);

  const movements: HerdMovement[] = [];
  const add = (date: Date, kind: HerdMovement["kind"], heads: number) => {
    if (heads > 0) movements.push({ date, kind, heads });
  };
  let current = 0;

  for (const a of animals) {
    if (a.status === "ALIVE") current += 1;
    add(a.entryDate ?? a.createdAt, a.origin === "PURCHASED" ? "purchases" : "registrations", 1);
    // Muertes y ventas salen de sus propios registros; aquí solo los descartes sin venta.
    if (a.status === "DISCARDED") add(a.exitDate ?? a.updatedAt, "culls", 1);
  }
  for (const x of animalDeaths) add(x.recordedAt, "deaths", 1);
  for (const x of animalSales) add(x.soldAt, "sales", 1);

  const inBatches = await assignedPigletsByCycle(prisma, cycles.map((c) => c.id));
  for (const b of batches) {
    if (b.status === BatchStatus.ACTIVE) current += b.currentQuantity;
    if (b.origin === BatchOrigin.EXTERNAL) add(b.entryDate, "purchases", b.initialQuantity);
    // Lote cerrado a mano con cabezas adentro: salida sin venta ni muerte registrada.
    if (b.status === BatchStatus.CLOSED && b.currentQuantity > 0 && b.closedAt) add(b.closedAt, "culls", b.currentQuantity);
  }
  for (const x of batchDeaths) add(x.recordedAt, "deaths", Number((x.details as { count?: number } | null)?.count ?? 0));
  for (const x of executions) add(x.executedAt, "sales", x.farmHeadCount);

  for (const c of cycles) {
    const born = c.bornAlive ?? 0;
    add(c.actualFarrowDate!, "births", born);
    const available = born + (c.fosteredIn ?? 0) - (c.fosteredOut ?? 0);
    if (c.status === CycleStatus.LACTATING) {
      current += Math.max(0, available - (c.preWeaningDeaths ?? 0));
      add(c.updatedAt, "deaths", c.preWeaningDeaths ?? 0);
    } else if (c.status === CycleStatus.WEANED) {
      const weaned = c.weanedCount ?? 0;
      add(c.weaningDate ?? c.updatedAt, "deaths", available - weaned);
      current += Math.max(0, weaned - (inBatches.get(c.id) ?? 0)); // destetados que aún no tienen lote
    }
  }

  const breeders = animals.filter((a) => a.status === "ALIVE");
  return {
    month,
    farm: { name: farm.name, senasagCode: farm.senasagCode, ownerName: farm.ownerName, department: farm.department },
    ...herdBalance(current, movements, from, to),
    presentToday: {
      total: current,
      sows: breeders.filter((a) => a.type === AnimalType.MOTHER).length,
      boars: breeders.filter((a) => a.type === AnimalType.BOAR).length,
    },
  };
}

/** Libro sanitario: cada tratamiento o vacuna con su período de retiro. */
export async function getSanitaryBook(farmId: string, from: Date, to: Date) {
  const rows = await prisma.inventoryMovement.findMany({
    where: { farmId, voidedAt: null, type: { in: [MovementType.ANIMAL_TREATMENT, MovementType.BATCH_TREATMENT] }, recordedAt: { gte: from, lte: to } },
    include: {
      item: { select: { name: true, unit: true, withdrawalDays: true } },
      animal: { select: { earTag: true } },
      batch: { select: { code: true } },
      user: { select: { firstName: true, lastName: true } },
    },
    orderBy: { recordedAt: "asc" },
  });
  return rows.map((r, i) => {
    const days = r.item.withdrawalDays ?? 0;
    return {
      numero: i + 1,
      fecha: boDate(r.recordedAt),
      destino: r.animal ? `Arete ${r.animal.earTag}` : r.batch ? `Lote ${r.batch.code}` : "",
      producto: r.item.name,
      lote_producto: r.lotNumber ?? "",
      cantidad: r.quantity,
      unidad: r.item.unit,
      diagnostico: r.diagnosis ?? "",
      retiro_dias: days,
      retiro_hasta: days > 0 ? boDate(new Date(r.recordedAt.getTime() + days * 86_400_000)) : "",
      responsable: r.user ? `${r.user.firstName} ${r.user.lastName}` : "",
      observaciones: r.notes ?? "",
    };
  });
}

/** Registro numerado de servicios (REGENSA pide registro foliado a las granjas con inseminación artificial). */
export async function getServiceRegister(farmId: string, from: Date, to: Date) {
  const rows = await prisma.cycleService.findMany({
    where: { farmId, serviceDate: { gte: from, lte: to } },
    include: { cycle: { select: { cycleNumber: true, mother: { select: { earTag: true } } } }, boar: { select: { earTag: true } } },
    orderBy: [{ serviceDate: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((s, i) => ({
    numero: i + 1,
    fecha: boDate(s.serviceDate),
    madre: s.cycle.mother.earTag,
    ciclo: s.cycle.cycleNumber,
    tipo: s.serviceType === "AI" ? "Inseminación artificial" : "Monta natural",
    verraco: s.boar?.earTag ?? "",
    dosis: s.doseCode ?? "",
    tecnico: s.technician ?? "",
    observaciones: s.notes ?? "",
  }));
}
