import bcrypt from "bcryptjs";
import { prisma } from "../src/index.js";

async function main() {
  // Crea usuarios con contraseñas de ejemplo: nunca contra una base real.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("El seed de demostración no se ejecuta con NODE_ENV=production (usa ALLOW_DEMO_SEED=true si es una base de pruebas).");
  }
  const adminPass = await bcrypt.hash("admin12345", 10);
  const farmPass = await bcrypt.hash("farmAdmin12345", 10);
  const userPass = await bcrypt.hash("user12345", 10);

  // ─── SUPERADMIN ───────────────────────────────────────────────────────────────
  let superAdmin = await prisma.user.findUnique({ where: { email: "super@greeet.local" } });
  if (!superAdmin) {
    superAdmin = await prisma.user.create({
      data: { email: "super@greeet.local", passwordHash: adminPass, firstName: "Super", lastName: "Admin", platformLevel: "superadmin" },
    });
  }

  // ─── GRANJA ───────────────────────────────────────────────────────────────────
  let farm = await prisma.farm.findFirst({ where: { name: "Demo Farm" } });
  if (!farm) {
    farm = await prisma.farm.create({ data: { name: "Demo Farm", city: "La Paz", country: "BO" } });
  }

  // ─── USUARIOS DE GRANJA ───────────────────────────────────────────────────────
  const userDefs = [
    { email: "admin@farm.local",     firstName: "Ana",    lastName: "García",  role: "FARM_ADMIN",   pass: farmPass },
    { email: "caretaker@farm.local", firstName: "Juan",   lastName: "Quispe",  role: "CARETAKER",    pass: userPass },
    { email: "vet@farm.local",       firstName: "María",  lastName: "Flores",  role: "VETERINARIAN", pass: userPass },
    { email: "security@farm.local",  firstName: "Carlos", lastName: "Mamani",  role: "SECURITY",     pass: userPass },
    { email: "warehouse@farm.local", firstName: "Pedro",  lastName: "Copa",    role: "WAREHOUSE",    pass: userPass },
  ];
  const users: Record<string, any> = {};
  for (const d of userDefs) {
    let u = await prisma.user.findUnique({ where: { email: d.email } });
    if (!u) {
      u = await prisma.user.create({
        data: { email: d.email, passwordHash: d.pass, firstName: d.firstName, lastName: d.lastName, activeFarmId: farm.id },
      });
    }

    await prisma.farmMembership.upsert({
      where: { userId_farmId: { userId: u.id, farmId: farm.id } },
      create: { userId: u.id, farmId: farm.id, role: d.role as any },
      update: { role: d.role as any, isActive: true },
    });

    if (u.activeFarmId !== farm.id) {
      u = await prisma.user.update({
        where: { id: u.id },
        data: { activeFarmId: farm.id },
      });
    }

    users[d.role] = u;
  }

  // ─── AMBIENTES ────────────────────────────────────────────────────────────────
  const envDefs = [
    { code: "REP-01", name: "Reproducción", type: "REPRODUCTION" },
    { code: "MAT-01", name: "Maternidad",   type: "MATERNITY"    },
    { code: "QUA-01", name: "Cuarentena",   type: "QUARANTINE"   },
    { code: "NUR-01", name: "Destete",      type: "NURSERY"      },
    { code: "REA-01", name: "Recría",       type: "REARING"      },
    { code: "FIN-01", name: "Engorde",      type: "FINISHING"    },
    { code: "OTH-01", name: "Otros",        type: "OTHER"        },
  ];
  const envs: Record<string, any> = {};
  for (const d of envDefs) {
    let e = await prisma.environment.findUnique({ where: { farmId_code: { farmId: farm.id, code: d.code } } });
    if (!e) {
      e = await prisma.environment.create({ data: { farmId: farm.id, code: d.code, name: d.name, type: d.type as any } });
    }
    envs[d.type] = e;
  }

  // ─── GALPONES ────────────────────────────────────────────────────────────────
  const barnDefs = [
    { code: "G-REP", name: "Galpón Reproducción", envType: "REPRODUCTION", rows: 2, cols: 5 },
    { code: "G-MAT", name: "Galpón Maternidad",   envType: "MATERNITY",    rows: 2, cols: 6 },
    { code: "G-NUR", name: "Galpón Destete",       envType: "NURSERY",      rows: 3, cols: 4 },
    { code: "G-REA", name: "Galpón Recría",        envType: "REARING",      rows: 3, cols: 4 },
    { code: "G-FIN", name: "Galpón Engorde",       envType: "FINISHING",    rows: 4, cols: 5 },
    { code: "G-QUA", name: "Galpón Cuarentena",    envType: "QUARANTINE",   rows: 1, cols: 4 },
  ];
  const barns: Record<string, any> = {};
  for (const d of barnDefs) {
    let b = await prisma.barn.findUnique({ where: { farmId_code: { farmId: farm.id, code: d.code } } });
    if (!b) {
      b = await prisma.barn.create({
        data: { farmId: farm.id, environmentId: envs[d.envType].id, code: d.code, name: d.name, rows: d.rows, cols: d.cols },
      });
    }
    barns[d.envType] = b;
  }

  // ─── CORRALES ────────────────────────────────────────────────────────────────
  const ensurePens = async (barn: any, count: number, prefix: string) => {
    const pens: any[] = [];
    let n = 0;
    for (let row = 1; row <= barn.rows && n < count; row++) {
      for (let col = 1; col <= barn.cols && n < count; col++) {
        const code = `${prefix}-${row}-${col}`;
        let p = await prisma.pen.findUnique({ where: { code } });
        if (!p) {
          p = await prisma.pen.create({ data: { farmId: farm.id, barnId: barn.id, code, row, col } });
        }
        pens.push(p);
        n++;
      }
    }
    return pens;
  };

  const repPens = await ensurePens(barns["REPRODUCTION"], 8,  "REP");
  const matPens = await ensurePens(barns["MATERNITY"],    10, "MAT");
  const nurPens = await ensurePens(barns["NURSERY"],      8,  "NUR");
  const reaPens = await ensurePens(barns["REARING"],      8,  "REA");
  const finPens = await ensurePens(barns["FINISHING"],    12, "FIN");
  const quaPens = await ensurePens(barns["QUARANTINE"],   4,  "QUA");

  // ─── INVENTARIO ───────────────────────────────────────────────────────────────
  const itemDefs = [
    { key: "VIT-A",   name: "Vitamina A",          cat: "MEDICINE", unit: "ml",    stock: 500,  min: 100 },
    { key: "AMX-500", name: "Amoxicilina 500mg",   cat: "MEDICINE", unit: "dosis", stock: 200,  min: 50  },
    { key: "IVE-1",   name: "Ivermectina 1%",      cat: "MEDICINE", unit: "ml",    stock: 300,  min: 80  },
    { key: "VAC-FMD", name: "Vacuna Fiebre Aftosa", cat: "MEDICINE", unit: "dosis", stock: 150, min: 30  },
    { key: "ANT-TET", name: "Antitetánica",         cat: "MEDICINE", unit: "dosis", stock: 80,  min: 20  },
    { key: "JER-5",   name: "Jeringa 5ml",          cat: "TOOL",     unit: "unid",  stock: 100, min: 20  },
    { key: "BIS-10",  name: "Bisturí #10",          cat: "TOOL",     unit: "unid",  stock: 30,  min: 5   },
    { key: "ALC-70",  name: "Alcohol 70%",          cat: "MEDICINE", unit: "litro", stock: 20,  min: 5   },
    { key: "ALI-MAT", name: "Alimento Maternidad",  cat: "FOOD",     unit: "kg",    stock: 1000, min: 200 },
    { key: "ALI-LEC", name: "Alimento Lechones",    cat: "FOOD",     unit: "kg",    stock: 800,  min: 200 },
    { key: "ALI-CRE", name: "Alimento Crecimiento", cat: "FOOD",     unit: "kg",    stock: 2000, min: 400 },
    { key: "ALI-ENG", name: "Alimento Engorde",     cat: "FOOD",     unit: "kg",    stock: 3000, min: 600 },
  ];
  // ─── ALMACENES ───────────────────────────────────────────────────────────────
  let mainWarehouse = await prisma.warehouse.findFirst({ where: { farmId: farm.id, isDefault: true } });
  if (!mainWarehouse) {
    mainWarehouse = await prisma.warehouse.create({
      data: { farmId: farm.id, name: "Almacén principal", code: "ALM-01", location: "Galpón central", isDefault: true },
    });
  }
  if (!(await prisma.warehouse.findFirst({ where: { farmId: farm.id, name: "Botiquín sanitario" } }))) {
    await prisma.warehouse.create({
      data: { farmId: farm.id, name: "Botiquín sanitario", code: "ALM-02", description: "Medicinas y material veterinario" },
    });
  }

  const items: Record<string, any> = {};
  for (const d of itemDefs) {
    let item = await prisma.inventoryItem.findFirst({ where: { farmId: farm.id, name: d.name } });
    if (!item) {
      item = await prisma.inventoryItem.create({
        data: { farmId: farm.id, name: d.name, category: d.cat as any, unit: d.unit, stock: d.stock, minStock: d.min },
      });
      // El stock inicial vive en el almacén principal (InventoryItem.stock es el total).
      await prisma.warehouseStock.create({
        data: { farmId: farm.id, warehouseId: mainWarehouse.id, itemId: item.id, quantity: d.stock },
      });
    }
    items[d.key] = item;
  }

  // ─── BOLSAS DE ALIMENTO ───────────────────────────────────────────────────────
  type BagDef = { num: number; weight: number; status: string; openedAt?: Date; emptyAt?: Date };
  const bagDefs: { key: string; bags: BagDef[] }[] = [
    { key: "ALI-MAT", bags: [
      { num: 1, weight: 40,   status: "OPEN",   openedAt: new Date("2026-05-10") },
      { num: 2, weight: 40,   status: "SEALED" },
      { num: 3, weight: 38.5, status: "EMPTY",  openedAt: new Date("2026-04-20"), emptyAt: new Date("2026-05-09") },
    ]},
    { key: "ALI-LEC", bags: [
      { num: 1, weight: 25, status: "OPEN",   openedAt: new Date("2026-05-26") },
      { num: 2, weight: 25, status: "SEALED" },
    ]},
    { key: "ALI-CRE", bags: [
      { num: 1, weight: 50, status: "OPEN",   openedAt: new Date("2026-04-10") },
      { num: 2, weight: 50, status: "SEALED" },
      { num: 3, weight: 50, status: "SEALED" },
    ]},
    { key: "ALI-ENG", bags: [
      { num: 1, weight: 50, status: "OPEN",   openedAt: new Date("2026-05-01") },
      { num: 2, weight: 50, status: "SEALED" },
      { num: 3, weight: 50, status: "SEALED" },
      { num: 4, weight: 50, status: "SEALED" },
    ]},
  ];
  const foodBags: Record<string, any[]> = {};
  for (const d of bagDefs) {
    foodBags[d.key] = [];
    for (const b of d.bags) {
      let bag = await prisma.foodBag.findFirst({ where: { farmId: farm.id, itemId: items[d.key].id, bagNumber: b.num } });
      if (!bag) {
        bag = await prisma.foodBag.create({
          data: {
            farmId: farm.id, itemId: items[d.key].id, warehouseId: mainWarehouse.id, bagNumber: b.num,
            weightKg: b.weight, status: b.status as any,
            openedAt: b.openedAt ?? null, emptyAt: b.emptyAt ?? null,
          },
        });
      }
      foodBags[d.key].push(bag);
    }
  }

  // ─── VERRACOS ────────────────────────────────────────────────────────────────
  const boarDefs = [
    { earTag: "B-001", breed: "Landrace", birthDate: new Date("2022-06-15"), weight: 280, penIdx: 0 },
    { earTag: "B-002", breed: "Duroc",    birthDate: new Date("2023-01-10"), weight: 265, penIdx: 1 },
  ];
  const boars: any[] = [];
  for (const d of boarDefs) {
    let b = await prisma.animal.findUnique({ where: { farmId_earTag: { farmId: farm.id, earTag: d.earTag } } });
    if (!b) {
      b = await prisma.animal.create({
        data: { farmId: farm.id, penId: repPens[d.penIdx].id, earTag: d.earTag, type: "BOAR", breed: d.breed, birthDate: d.birthDate, weight: d.weight },
      });
    }
    boars.push(b);
  }

  // ─── MADRES ───────────────────────────────────────────────────────────────────
  // M-001: 4 ciclos (3 WEANED + 1 OPEN activo)
  // M-002: GESTATING — parto esperado hoy 2026-06-05
  // M-003: LACTATING día 10 (parió 2026-05-26)
  // M-004: LACTATING día 25 — ventana óptima de destete (parió 2026-05-11)
  // M-005: ciclo WEANED reciente, batch en NURSERY
  // M-006: último ciclo FAILED (aborto), ahora OPEN
  // M-007: primera gestante (sin ciclos registrados aún)
  // M-008: muerta — 1 ciclo histórico
  type MotherDef = {
    earTag: string; breed: string; birthDate: Date; weight: number;
    penId: string | null; status?: string;
  };
  const motherDefs: MotherDef[] = [
    { earTag: "M-001", breed: "Yorkshire", birthDate: new Date("2021-03-10"), weight: 220, penId: repPens[2].id },
    { earTag: "M-002", breed: "Landrace",  birthDate: new Date("2022-01-15"), weight: 210, penId: repPens[3].id },
    { earTag: "M-003", breed: "Yorkshire", birthDate: new Date("2021-08-20"), weight: 200, penId: matPens[0].id },
    { earTag: "M-004", breed: "Duroc",     birthDate: new Date("2020-11-05"), weight: 215, penId: matPens[1].id },
    { earTag: "M-005", breed: "Landrace",  birthDate: new Date("2022-05-12"), weight: 205, penId: repPens[4].id },
    { earTag: "M-006", breed: "Yorkshire", birthDate: new Date("2021-06-30"), weight: 195, penId: repPens[5].id },
    { earTag: "M-007", breed: "Duroc",     birthDate: new Date("2024-02-18"), weight: 165, penId: repPens[6].id },
    { earTag: "M-008", breed: "Yorkshire", birthDate: new Date("2020-04-01"), weight: 180, penId: null, status: "DEAD" },
  ];
  const mothers: any[] = [];
  for (const d of motherDefs) {
    let m = await prisma.animal.findUnique({ where: { farmId_earTag: { farmId: farm.id, earTag: d.earTag } } });
    if (!m) {
      m = await prisma.animal.create({
        data: {
          farmId: farm.id, penId: d.penId, earTag: d.earTag,
          type: "MOTHER", breed: d.breed, birthDate: d.birthDate,
          weight: d.weight, status: (d.status as any) ?? "ALIVE",
        },
      });
    }
    mothers.push(m);
  }
  const [m001, m002, m003, m004, m005, m006, m007, m008] = mothers;

  // ─── CICLOS REPRODUCTIVOS ────────────────────────────────────────────────────
  const upsertCycle = async (motherAnimalId: string, cycleNumber: number, data: any) => {
    let c = await prisma.reproductiveCycle.findFirst({ where: { motherAnimalId, cycleNumber } });
    if (!c) c = await prisma.reproductiveCycle.create({ data: { farmId: farm.id, motherAnimalId, cycleNumber, ...data } });
    return c;
  };

  // M-001 — ciclos 1,2,3 WEANED + ciclo 4 OPEN (en celo detectado)
  const c001_1 = await upsertCycle(m001.id, 1, {
    status: "WEANED", serviceDate: new Date("2024-01-15"), serviceType: "NATURAL", boarAnimalId: boars[0].id,
    expectedFarrowDate: new Date("2024-05-08"), actualFarrowDate: new Date("2024-05-10"),
    bornAlive: 11, bornDead: 1, avgBirthWeightKg: 1.4,
    weaningDate: new Date("2024-06-03"), weanedCount: 10,
  });
  const c001_2 = await upsertCycle(m001.id, 2, {
    status: "WEANED", serviceDate: new Date("2024-08-01"), serviceType: "AI",
    expectedFarrowDate: new Date("2024-11-23"), actualFarrowDate: new Date("2024-11-25"),
    bornAlive: 12, bornDead: 0, avgBirthWeightKg: 1.5,
    weaningDate: new Date("2024-12-20"), weanedCount: 12,
  });
  const c001_3 = await upsertCycle(m001.id, 3, {
    status: "WEANED", serviceDate: new Date("2025-03-10"), serviceType: "NATURAL", boarAnimalId: boars[1].id,
    expectedFarrowDate: new Date("2025-07-02"), actualFarrowDate: new Date("2025-07-01"),
    bornAlive: 10, bornDead: 2, avgBirthWeightKg: 1.3,
    weaningDate: new Date("2025-07-28"), weanedCount: 9,
  });
  await upsertCycle(m001.id, 4, { status: "OPEN" });

  // M-002 — GESTATING, parto esperado hoy
  const c002_1 = await upsertCycle(m002.id, 1, {
    status: "GESTATING", serviceDate: new Date("2026-02-11"), serviceType: "AI",
    expectedFarrowDate: new Date("2026-06-05"),
    notes: "Ubre desarrollada, parto inminente",
  });

  // M-003 — 1 ciclo WEANED + ciclo 2 LACTATING día 10
  await upsertCycle(m003.id, 1, {
    status: "WEANED", serviceDate: new Date("2024-06-01"), serviceType: "NATURAL", boarAnimalId: boars[0].id,
    expectedFarrowDate: new Date("2024-09-23"), actualFarrowDate: new Date("2024-09-24"),
    bornAlive: 10, bornDead: 1, avgBirthWeightKg: 1.4,
    weaningDate: new Date("2024-10-19"), weanedCount: 9,
  });
  const c003_2 = await upsertCycle(m003.id, 2, {
    status: "LACTATING", serviceDate: new Date("2026-01-31"), serviceType: "NATURAL", boarAnimalId: boars[0].id,
    expectedFarrowDate: new Date("2026-05-25"), actualFarrowDate: new Date("2026-05-26"),
    bornAlive: 11, bornDead: 0, avgBirthWeightKg: 1.45,
  });

  // M-004 — 1 ciclo WEANED + ciclo 2 LACTATING día 25 (ventana óptima)
  await upsertCycle(m004.id, 1, {
    status: "WEANED", serviceDate: new Date("2023-05-01"), serviceType: "NATURAL", boarAnimalId: boars[0].id,
    expectedFarrowDate: new Date("2023-08-23"), actualFarrowDate: new Date("2023-08-24"),
    bornAlive: 9, bornDead: 0, avgBirthWeightKg: 1.5,
    weaningDate: new Date("2023-09-18"), weanedCount: 9,
  });
  const c004_2 = await upsertCycle(m004.id, 2, {
    status: "LACTATING", serviceDate: new Date("2026-01-17"), serviceType: "AI",
    expectedFarrowDate: new Date("2026-05-11"), actualFarrowDate: new Date("2026-05-11"),
    bornAlive: 10, bornDead: 1, avgBirthWeightKg: 1.4,
    notes: "Mastitis leve detectada día 19",
  });

  // M-005 — ciclo WEANED, destete 2026-05-26 (batch activo en nursery)
  const c005_1 = await upsertCycle(m005.id, 1, {
    status: "WEANED", serviceDate: new Date("2026-01-02"), serviceType: "NATURAL", boarAnimalId: boars[1].id,
    expectedFarrowDate: new Date("2026-05-06"), actualFarrowDate: new Date("2026-05-05"),
    bornAlive: 12, bornDead: 1, avgBirthWeightKg: 1.35,
    weaningDate: new Date("2026-05-26"), weanedCount: 11,
  });

  // M-006 — ciclo 1 WEANED + ciclo 2 FAILED (aborto) + ciclo 3 OPEN
  await upsertCycle(m006.id, 1, {
    status: "WEANED", serviceDate: new Date("2024-03-01"), serviceType: "NATURAL", boarAnimalId: boars[0].id,
    expectedFarrowDate: new Date("2024-06-23"), actualFarrowDate: new Date("2024-06-24"),
    bornAlive: 8, bornDead: 0, avgBirthWeightKg: 1.5,
    weaningDate: new Date("2024-07-19"), weanedCount: 8,
  });
  const c006_2 = await upsertCycle(m006.id, 2, {
    status: "FAILED", serviceDate: new Date("2025-10-15"), serviceType: "AI",
    expectedFarrowDate: new Date("2026-02-06"),
    notes: "Aborto espontáneo a los 80 días de gestación",
  });
  await upsertCycle(m006.id, 3, { status: "OPEN" });

  // M-007 — sin ciclos (cerda joven recién incorporada)

  // M-008 — muerta, 1 ciclo histórico
  await upsertCycle(m008.id, 1, {
    status: "WEANED", serviceDate: new Date("2023-01-10"), serviceType: "NATURAL", boarAnimalId: boars[0].id,
    expectedFarrowDate: new Date("2023-05-04"), actualFarrowDate: new Date("2023-05-05"),
    bornAlive: 9, bornDead: 2, avgBirthWeightKg: 1.3,
    weaningDate: new Date("2023-05-30"), weanedCount: 8,
  });

  // ─── LOTES DE LECHONES ────────────────────────────────────────────────────────
  const upsertBatch = async (code: string, data: any) => {
    let b = await prisma.animalBatch.findUnique({ where: { farmId_code: { farmId: farm.id, code } } });
    if (!b) b = await prisma.animalBatch.create({ data: { farmId: farm.id, code, ...data } });
    return b;
  };

  // LOTE-2026-001: destete de M-005, activo en NURSERY (10 días)
  const batchNursery = await upsertBatch("LOTE-2026-001", {
    environmentId: envs["NURSERY"].id, penId: nurPens[0].id,
    origin: "WEANING", status: "ACTIVE",
    initialQuantity: 11, currentQuantity: 11,
    avgEntryWeightKg: 6.5, avgCurrentWeightKg: 8.2,
    weightTier: "MEDIUM",
    entryDate: new Date("2026-05-26"),
    motherAnimalId: m005.id, cycleId: c005_1.id,
  });

  // LOTE-2026-002: externo en CUARENTENA (llegó 2026-05-28)
  const batchQuarantine = await upsertBatch("LOTE-2026-002", {
    environmentId: envs["QUARANTINE"].id, penId: quaPens[0].id,
    origin: "EXTERNAL", status: "ACTIVE",
    initialQuantity: 8, currentQuantity: 8,
    avgEntryWeightKg: 22.0, avgCurrentWeightKg: 22.0,
    entryDate: new Date("2026-05-28"),
    notes: "Comprado en Cochabamba — cuarentena 15 días",
  });

  // LOTE-2026-003: activo en REARING (~55 días, viene de destete M-001 ciclo 3)
  const batchRearing = await upsertBatch("LOTE-2025-020", {
    environmentId: envs["REARING"].id, penId: reaPens[0].id,
    origin: "WEANING", status: "ACTIVE",
    initialQuantity: 9, currentQuantity: 8,
    avgEntryWeightKg: 19.0, avgCurrentWeightKg: 36.5,
    entryDate: new Date("2026-04-10"),
    motherAnimalId: m001.id, cycleId: c001_3.id,
    notes: "1 animal muerto semana 2 de recría",
  });

  // LOTE-2025-015: activo en FINISHING (~140 días, a punto de venta)
  const batchFinishing = await upsertBatch("LOTE-2025-015", {
    environmentId: envs["FINISHING"].id, penId: finPens[0].id,
    origin: "WEANING", status: "ACTIVE",
    initialQuantity: 12, currentQuantity: 12,
    avgEntryWeightKg: 48.0, avgCurrentWeightKg: 108.0,
    entryDate: new Date("2026-01-10"),
  });

  // LOTE-2025-008: SOLD (vendido 2026-03-01)
  await upsertBatch("LOTE-2025-008", {
    environmentId: envs["FINISHING"].id,
    origin: "WEANING", status: "SOLD",
    initialQuantity: 10, currentQuantity: 10,
    avgEntryWeightKg: 50.0, avgCurrentWeightKg: 115.0,
    entryDate: new Date("2025-09-20"),
    notes: "Vendido 2026-03-01 — Frigorífico Central La Paz",
  });

  // LOTE-2025-010: TRANSFERRED (de NURSERY a REARING — es el sourceBatch de batchRearing)
  const batchTransferred = await upsertBatch("LOTE-2025-010", {
    environmentId: envs["NURSERY"].id,
    origin: "WEANING", status: "TRANSFERRED",
    initialQuantity: 9, currentQuantity: 9,
    avgEntryWeightKg: 6.8, avgCurrentWeightKg: 19.5,
    entryDate: new Date("2025-08-20"),
    motherAnimalId: m001.id, cycleId: c001_3.id,
  });

  // LOTE-2025-005: CLOSED (cerrado por mortandad alta)
  await upsertBatch("LOTE-2025-005", {
    environmentId: envs["REARING"].id,
    origin: "EXTERNAL", status: "CLOSED",
    initialQuantity: 6, currentQuantity: 2,
    avgEntryWeightKg: 15.0, avgCurrentWeightKg: 28.0,
    entryDate: new Date("2025-06-01"),
    notes: "Cerrado — brote de diarrea, alta mortandad",
  });

  // ─── PESOS DE MADRES ──────────────────────────────────────────────────────────
  type WeightDef = { animalId: string; cycleId: string | null; weights: { w: number; d: Date }[] };
  const weightDefs: WeightDef[] = [
    { animalId: m003.id, cycleId: c003_2.id, weights: [
      { w: 198.0, d: new Date("2026-05-26") },
      { w: 195.5, d: new Date("2026-06-01") },
    ]},
    { animalId: m004.id, cycleId: c004_2.id, weights: [
      { w: 214.0, d: new Date("2026-05-11") },
      { w: 207.0, d: new Date("2026-05-20") },
      { w: 201.0, d: new Date("2026-06-01") },
    ]},
    { animalId: m001.id, cycleId: null, weights: [
      { w: 218.0, d: new Date("2026-05-10") },
      { w: 220.0, d: new Date("2026-06-01") },
    ]},
    { animalId: m002.id, cycleId: c002_1.id, weights: [
      { w: 208.0, d: new Date("2026-03-01") },
      { w: 215.0, d: new Date("2026-05-01") },
      { w: 218.0, d: new Date("2026-06-01") },
    ]},
  ];
  for (const def of weightDefs) {
    for (const r of def.weights) {
      const exists = await prisma.weightRecord.findFirst({ where: { animalId: def.animalId, recordedAt: r.d } });
      if (!exists) {
        await prisma.weightRecord.create({
          data: { farmId: farm.id, animalId: def.animalId, cycleId: def.cycleId, userId: users["CARETAKER"].id, weight: r.w, recordedAt: r.d },
        });
      }
    }
  }

  // ─── PESOS DE LOTES ───────────────────────────────────────────────────────────
  type BWDef = { batchId: string; records: { avg: number; qty: number; d: Date }[] };
  const batchWeightDefs: BWDef[] = [
    { batchId: batchNursery.id, records: [
      { avg: 6.5, qty: 11, d: new Date("2026-05-26") },
      { avg: 7.2, qty: 11, d: new Date("2026-06-02") },
      { avg: 8.2, qty: 11, d: new Date("2026-06-05") },
    ]},
    { batchId: batchRearing.id, records: [
      { avg: 19.0, qty: 9,  d: new Date("2026-04-10") },
      { avg: 26.5, qty: 9,  d: new Date("2026-04-25") },
      { avg: 36.5, qty: 8,  d: new Date("2026-05-15") },
    ]},
    { batchId: batchFinishing.id, records: [
      { avg: 48.0,  qty: 12, d: new Date("2026-01-10") },
      { avg: 65.0,  qty: 12, d: new Date("2026-02-10") },
      { avg: 82.0,  qty: 12, d: new Date("2026-03-10") },
      { avg: 96.0,  qty: 12, d: new Date("2026-04-10") },
      { avg: 108.0, qty: 12, d: new Date("2026-05-10") },
    ]},
    { batchId: batchQuarantine.id, records: [
      { avg: 22.0, qty: 8, d: new Date("2026-05-28") },
    ]},
  ];
  for (const def of batchWeightDefs) {
    for (const r of def.records) {
      const exists = await prisma.batchWeightRecord.findFirst({ where: { batchId: def.batchId, recordedAt: r.d } });
      if (!exists) {
        await prisma.batchWeightRecord.create({
          data: { farmId: farm.id, batchId: def.batchId, userId: users["CARETAKER"].id, avgWeightKg: r.avg, quantity: r.qty, recordedAt: r.d },
        });
      }
    }
  }

  // ─── OBSERVACIONES ────────────────────────────────────────────────────────────
  type ObsDef = { animalId: string; cycleId: string | null; penId: string | null; type: string; notes: string; d: Date; userId: string };
  const obsDefs: ObsDef[] = [
    { animalId: m002.id, cycleId: c002_1.id, penId: repPens[3].id, type: "GENERAL",  notes: "Ubre desarrollada, comportamiento inquieto — parto inminente",              d: new Date("2026-06-04"), userId: users["VETERINARIAN"].id },
    { animalId: m003.id, cycleId: c003_2.id, penId: matPens[0].id, type: "GENERAL",  notes: "Cerda en buen estado, 11 lechones activos amamantando",                    d: new Date("2026-05-28"), userId: users["CARETAKER"].id    },
    { animalId: m003.id, cycleId: c003_2.id, penId: matPens[0].id, type: "FEEDING",  notes: "Consumo de alimento normal, 2.5 kg/día",                                   d: new Date("2026-06-01"), userId: users["CARETAKER"].id    },
    { animalId: m004.id, cycleId: c004_2.id, penId: matPens[1].id, type: "DISEASE",  notes: "Mastitis leve en cuarto anterior derecho — iniciado tratamiento AMX-500",  d: new Date("2026-05-30"), userId: users["VETERINARIAN"].id },
    { animalId: m004.id, cycleId: c004_2.id, penId: matPens[1].id, type: "GENERAL",  notes: "Mastitis en remisión, cerda tolerando tratamiento",                         d: new Date("2026-06-02"), userId: users["VETERINARIAN"].id },
    { animalId: m001.id, cycleId: null,       penId: repPens[2].id, type: "BEHAVIOR", notes: "Celo detectado — programar monta o IA",                                    d: new Date("2026-06-03"), userId: users["CARETAKER"].id    },
    { animalId: m006.id, cycleId: c006_2.id, penId: repPens[5].id, type: "DISEASE",  notes: "Aborto espontáneo confirmado a ~80 días. Se retira del ciclo",              d: new Date("2026-02-06"), userId: users["VETERINARIAN"].id },
    { animalId: m006.id, cycleId: null,       penId: repPens[5].id, type: "GENERAL",  notes: "Recuperación post-aborto favorable, se abre nuevo ciclo",                  d: new Date("2026-02-20"), userId: users["VETERINARIAN"].id },
    { animalId: m008.id, cycleId: null,       penId: null,          type: "DEATH",    notes: "Muerte por insuficiencia cardíaca — necropsia realizada",                  d: new Date("2024-03-15"), userId: users["VETERINARIAN"].id },
  ];
  for (const d of obsDefs) {
    const exists = await prisma.observation.findFirst({ where: { animalId: d.animalId, recordedAt: d.d, type: d.type as any } });
    if (!exists) {
      await prisma.observation.create({
        data: { farmId: farm.id, animalId: d.animalId, cycleId: d.cycleId, penId: d.penId, userId: d.userId, type: d.type as any, notes: d.notes, recordedAt: d.d },
      });
    }
  }

  // ─── MOVIMIENTOS DE INVENTARIO ────────────────────────────────────────────────
  type MovDef = {
    itemKey: string;
    animalId: string | null;
    cycleId: string | null;
    batchId?: string | null;
    type: string;
    qty: number;
    unitCostBob?: number;
    diagnosis: string | null;
    d: Date;
  };
  const movDefs: MovDef[] = [
    { itemKey: "AMX-500", animalId: m004.id,  cycleId: c004_2.id, type: "ANIMAL_TREATMENT", qty: 2,   unitCostBob: 3.5, diagnosis: "Mastitis leve",               d: new Date("2026-05-30") },
    { itemKey: "AMX-500", animalId: m004.id,  cycleId: c004_2.id, type: "ANIMAL_TREATMENT", qty: 2,   unitCostBob: 3.5, diagnosis: "Mastitis — 2do día",           d: new Date("2026-05-31") },
    { itemKey: "VIT-A",   animalId: m003.id,  cycleId: c003_2.id, type: "ANIMAL_TREATMENT", qty: 5,   unitCostBob: 0.8, diagnosis: "Suplemento vitamínico post-parto", d: new Date("2026-05-26") },
    { itemKey: "IVE-1",   animalId: m006.id,  cycleId: c006_2.id, type: "ANIMAL_TREATMENT", qty: 10,  unitCostBob: 1.2, diagnosis: "Desparasitación post-aborto",  d: new Date("2026-02-10") },
    { itemKey: "VAC-FMD", animalId: null,     cycleId: null,       batchId: batchFinishing.id, type: "BATCH_TREATMENT", qty: 12, unitCostBob: 8.0, diagnosis: "Vacunación aftosa — LOTE-2025-015", d: new Date("2026-05-05") },
    { itemKey: "AMX-500", animalId: null,     cycleId: null,       type: "ENTRY",             qty: 100, unitCostBob: 3.5, diagnosis: null, d: new Date("2026-05-01") },
    { itemKey: "VAC-FMD", animalId: null,     cycleId: null,       type: "ENTRY",             qty: 200, unitCostBob: 8.0, diagnosis: null, d: new Date("2026-04-15") },
    { itemKey: "IVE-1",   animalId: null,     cycleId: null,       type: "ENTRY",             qty: 150, unitCostBob: 1.2, diagnosis: null, d: new Date("2026-04-01") },
    { itemKey: "ALI-MAT", animalId: null,     cycleId: null,       type: "ENTRY",             qty: 500, unitCostBob: 3.8, diagnosis: "Compra alimento maternidad",   d: new Date("2026-04-01") },
    { itemKey: "ALI-LEC", animalId: null,     cycleId: null,       type: "ENTRY",             qty: 400, unitCostBob: 4.5, diagnosis: "Compra alimento lechones",     d: new Date("2026-04-01") },
    { itemKey: "ALI-CRE", animalId: null,     cycleId: null,       type: "ENTRY",             qty: 1000, unitCostBob: 4.0, diagnosis: "Compra alimento recría",    d: new Date("2026-03-01") },
    { itemKey: "ALI-ENG", animalId: null,     cycleId: null,       type: "ENTRY",             qty: 1500, unitCostBob: 4.2, diagnosis: "Compra alimento engorde",    d: new Date("2026-01-05") },
    { itemKey: "JER-5",   animalId: null,     cycleId: null,       type: "DISCARD",           qty: 15,  diagnosis: "Jeringas vencidas",           d: new Date("2026-05-10") },
  ];
  for (const d of movDefs) {
    const exists = await prisma.inventoryMovement.findFirst({
      where: {
        farmId: farm.id,
        itemId: items[d.itemKey].id,
        recordedAt: d.d,
        type: d.type as any,
        ...(d.batchId ? { batchId: d.batchId } : {}),
        ...(d.animalId ? { animalId: d.animalId } : { animalId: null }),
      },
    });
    if (!exists) {
      await prisma.inventoryMovement.create({
        data: {
          farmId: farm.id,
          itemId: items[d.itemKey].id,
          animalId: d.animalId,
          cycleId: d.cycleId,
          batchId: d.batchId ?? null,
          userId: users["VETERINARIAN"].id,
          type: d.type as any,
          quantity: d.qty,
          unitCostBob: d.unitCostBob ?? null,
          diagnosis: d.diagnosis,
          recordedAt: d.d,
        },
      });
    } else if (d.unitCostBob != null && exists.unitCostBob == null) {
      await prisma.inventoryMovement.update({
        where: { id: exists.id },
        data: { unitCostBob: d.unitCostBob, batchId: d.batchId ?? exists.batchId },
      });
    }
  }

  // ─── CONSUMO DE ALIMENTO ──────────────────────────────────────────────────────
  const matBag  = foodBags["ALI-MAT"]?.[0];
  const lecBag  = foodBags["ALI-LEC"]?.[0];
  const creBag  = foodBags["ALI-CRE"]?.[0];
  const engBag  = foodBags["ALI-ENG"]?.[0];

  type FoodDef = { bagId: string; penId: string | null; batchId?: string | null; cycleId: string | null; qty: number; d: Date };
  const foodDefs: FoodDef[] = [
    // Maternidad — M-003
    ...(matBag ? [
      { bagId: matBag.id, penId: matPens[0].id, cycleId: c003_2.id, qty: 2.5, d: new Date("2026-05-27") },
      { bagId: matBag.id, penId: matPens[0].id, cycleId: c003_2.id, qty: 2.5, d: new Date("2026-05-29") },
      { bagId: matBag.id, penId: matPens[0].id, cycleId: c003_2.id, qty: 2.5, d: new Date("2026-06-01") },
      { bagId: matBag.id, penId: matPens[0].id, cycleId: c003_2.id, qty: 2.5, d: new Date("2026-06-03") },
      // Maternidad — M-004
      { bagId: matBag.id, penId: matPens[1].id, cycleId: c004_2.id, qty: 3.0, d: new Date("2026-05-27") },
      { bagId: matBag.id, penId: matPens[1].id, cycleId: c004_2.id, qty: 3.0, d: new Date("2026-05-29") },
      { bagId: matBag.id, penId: matPens[1].id, cycleId: c004_2.id, qty: 3.0, d: new Date("2026-06-01") },
      { bagId: matBag.id, penId: matPens[1].id, cycleId: c004_2.id, qty: 3.0, d: new Date("2026-06-03") },
    ] : []),
    // Lechones en destete
    ...(lecBag ? [
      { bagId: lecBag.id, penId: nurPens[0].id, cycleId: null, qty: 3.5, d: new Date("2026-05-28") },
      { bagId: lecBag.id, penId: nurPens[0].id, cycleId: null, qty: 4.0, d: new Date("2026-05-31") },
      { bagId: lecBag.id, penId: nurPens[0].id, cycleId: null, qty: 4.5, d: new Date("2026-06-03") },
    ] : []),
    // Recría
    ...(creBag ? [
      { bagId: creBag.id, penId: reaPens[0].id, batchId: batchRearing.id, cycleId: null, qty: 12.0, d: new Date("2026-05-28") },
      { bagId: creBag.id, penId: reaPens[0].id, batchId: batchRearing.id, cycleId: null, qty: 12.0, d: new Date("2026-06-01") },
      { bagId: creBag.id, penId: reaPens[0].id, batchId: batchRearing.id, cycleId: null, qty: 12.0, d: new Date("2026-06-04") },
    ] : []),
    // Engorde
    ...(engBag ? [
      { bagId: engBag.id, penId: finPens[0].id, batchId: batchFinishing.id, cycleId: null, qty: 30.0, d: new Date("2026-05-28") },
      { bagId: engBag.id, penId: finPens[0].id, batchId: batchFinishing.id, cycleId: null, qty: 30.0, d: new Date("2026-06-01") },
      { bagId: engBag.id, penId: finPens[0].id, batchId: batchFinishing.id, cycleId: null, qty: 30.0, d: new Date("2026-06-04") },
      { bagId: engBag.id, penId: finPens[0].id, batchId: batchFinishing.id, cycleId: null, qty: 28.0, d: new Date("2026-04-10") },
      { bagId: engBag.id, penId: finPens[0].id, batchId: batchFinishing.id, cycleId: null, qty: 28.0, d: new Date("2026-03-10") },
      { bagId: engBag.id, penId: finPens[0].id, batchId: batchFinishing.id, cycleId: null, qty: 26.0, d: new Date("2026-02-10") },
    ] : []),
  ];
  for (const d of foodDefs) {
    const exists = await prisma.foodConsumption.findFirst({ where: { farmId: farm.id, bagId: d.bagId, penId: d.penId, recordedAt: d.d } });
    if (!exists) {
      await prisma.foodConsumption.create({
        data: {
          farmId: farm.id,
          bagId: d.bagId,
          penId: d.penId,
          batchId: d.batchId ?? null,
          cycleId: d.cycleId,
          userId: users["CARETAKER"].id,
          quantityKg: d.qty,
          recordedAt: d.d,
        },
      });
    } else if (d.batchId && !exists.batchId) {
      await prisma.foodConsumption.update({
        where: { id: exists.id },
        data: { batchId: d.batchId },
      });
    }
  }

  // ─── ALERTAS ──────────────────────────────────────────────────────────────────
  type AlertDef = { type: string; severity: string; animalId: string | null; penId: string | null; message: string; isRead: boolean };
  const alertDefs: AlertDef[] = [
    { type: "DISEASE",    severity: "HIGH",   animalId: m004.id,  penId: matPens[1].id, message: "M-004: Mastitis activa — requiere tratamiento diario",              isRead: false },
    { type: "DISEASE",    severity: "MEDIUM", animalId: m002.id,  penId: repPens[3].id, message: "M-002: Parto inminente — mover a maternidad",                       isRead: false },
    { type: "MORTALITY",  severity: "MEDIUM", animalId: null,     penId: reaPens[0].id,  message: "Lote LOTE-2025-020: 1 animal muerto en recría",                    isRead: true  },
    { type: "STOCK_LOW",  severity: "MEDIUM", animalId: null,     penId: null,           message: "Stock bajo: Amoxicilina 500mg (200 dosis — mínimo 50)",             isRead: false },
    { type: "DISEASE",    severity: "LOW",    animalId: m006.id,  penId: repPens[5].id, message: "M-006: Recuperación post-aborto — monitorear ciclo nuevo",          isRead: true  },
    { type: "MORTALITY",  severity: "HIGH",   animalId: null,     penId: reaPens[1].id,  message: "Lote LOTE-2025-005: Brote de diarrea — alta mortandad",            isRead: true  },
  ];
  for (const d of alertDefs) {
    const exists = await prisma.alert.findFirst({ where: { farmId: farm.id, message: d.message } });
    if (!exists) {
      await prisma.alert.create({
        data: { farmId: farm.id, type: d.type as any, severity: d.severity as any, animalId: d.animalId, penId: d.penId, message: d.message, isRead: d.isRead },
      });
    }
  }

  // ─── PLANES SaaS + SUSCRIPCIÓN ────────────────────────────────────────────────
  const planDefs = [
    {
      code: "BASIC",
      name: "Básico",
      description: "Producción y monitoreo para una granja pequeña.",
      priceBob: 350,
      trialDays: 14,
      maxUsers: 5,
      maxAnimals: 200,
      maxBarns: 4,
      features: ["production", "monitor", "observations"],
      sortOrder: 1,
    },
    {
      code: "PRO",
      name: "Profesional",
      description: "Suma ventas, almacén y finanzas completas.",
      priceBob: 890,
      trialDays: 14,
      maxUsers: 20,
      maxAnimals: 1500,
      maxBarns: 20,
      features: ["production", "monitor", "observations", "sales", "finance", "reports", "tasks"],
      sortOrder: 2,
    },
    {
      code: "ENTERPRISE",
      name: "Corporativo",
      description: "Sin límites, soporte dedicado y multigranja.",
      priceBob: 2400,
      trialDays: 30,
      maxUsers: null,
      maxAnimals: null,
      maxBarns: null,
      features: ["production", "monitor", "observations", "sales", "finance", "reports", "tasks", "multi_farm"],
      sortOrder: 3,
    },
  ];
  for (const d of planDefs) {
    await prisma.plan.upsert({
      where: { code: d.code },
      create: { ...d, features: d.features as any },
      update: { ...d, features: d.features as any },
    });
  }

  const proPlan = await prisma.plan.findUniqueOrThrow({ where: { code: "PRO" } });
  const periodStart = new Date();
  const periodEnd = new Date(periodStart);
  periodEnd.setMonth(periodEnd.getMonth() + 1);
  await prisma.subscription.upsert({
    where: { farmId: farm.id },
    create: {
      farmId: farm.id,
      planId: proPlan.id,
      status: "ACTIVE" as any,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      priceBob: proPlan.priceBob,
    },
    update: {},
  });

  // ─── CAJA, PROVEEDORES Y GASTOS ───────────────────────────────────────────────
  let cashAccount = await prisma.cashAccount.findFirst({ where: { farmId: farm.id, isDefault: true } });
  if (!cashAccount) {
    cashAccount = await prisma.cashAccount.create({
      data: {
        farmId: farm.id,
        name: "Caja chica",
        type: "CASH" as any,
        openingBalanceBob: 15000,
        balanceBob: 15000,
        isDefault: true,
      },
    });
    await prisma.cashAccount.create({
      data: {
        farmId: farm.id,
        name: "BNB cuenta corriente",
        type: "BANK" as any,
        bankName: "Banco Nacional de Bolivia",
        openingBalanceBob: 120000,
        balanceBob: 120000,
      },
    });
  }

  const supplierDefs = [
    { name: "Alimentos del Oriente SRL", supplierType: "FEED", nit: "1023456789", defaultTerms: "CREDIT", creditDays: 30, city: "Santa Cruz" },
    { name: "Veterinaria San Jorge", supplierType: "MEDICINE", nit: "2087654321", defaultTerms: "CASH", creditDays: 0, city: "Santa Cruz" },
    { name: "Transportes Camba", supplierType: "TRANSPORT", nit: "3011223344", defaultTerms: "CASH", creditDays: 0, city: "Montero" },
  ];
  for (const d of supplierDefs) {
    const exists = await prisma.supplier.findFirst({ where: { farmId: farm.id, name: d.name } });
    if (!exists) {
      await prisma.supplier.create({
        data: {
          farmId: farm.id,
          name: d.name,
          nit: d.nit,
          supplierType: d.supplierType as any,
          defaultTerms: d.defaultTerms as any,
          creditDays: d.creditDays,
          city: d.city,
        },
      });
    }
  }

  const expenseDefs = [
    { type: "PAYROLL", concept: "Sueldos del personal de campo", amountBob: 9600, daysAgo: 5 },
    { type: "UTILITIES", concept: "Energía eléctrica y agua", amountBob: 1850, daysAgo: 8 },
    { type: "MAINTENANCE", concept: "Reparación de bebederos galpón 2", amountBob: 640, daysAgo: 12 },
  ];
  for (const d of expenseDefs) {
    const exists = await prisma.expense.findFirst({ where: { farmId: farm.id, concept: d.concept } });
    if (exists) continue;
    const incurredAt = new Date();
    incurredAt.setDate(incurredAt.getDate() - d.daysAgo);
    const expense = await prisma.expense.create({
      data: {
        farmId: farm.id,
        cashAccountId: cashAccount.id,
        type: d.type as any,
        concept: d.concept,
        amountBob: d.amountBob,
        incurredAt,
        terms: "CASH" as any,
        isPaid: true,
        paidAt: incurredAt,
        paymentMethod: "CASH" as any,
      },
    });
    const account = await prisma.cashAccount.findUniqueOrThrow({ where: { id: cashAccount.id } });
    const balanceAfterBob = Number((Number(account.balanceBob) - d.amountBob).toFixed(2));
    await prisma.cashMovement.create({
      data: {
        farmId: farm.id,
        cashAccountId: account.id,
        direction: "OUT" as any,
        source: "EXPENSE" as any,
        amountBob: d.amountBob,
        balanceAfterBob,
        concept: d.concept,
        occurredAt: incurredAt,
        expenseId: expense.id,
        paymentMethod: "CASH" as any,
      },
    });
    await prisma.cashAccount.update({ where: { id: account.id }, data: { balanceBob: balanceAfterBob } });
  }

  // Los animales y lotes del seed se crean con penId directo; sincronizar pen.status como lo hace la API
  const occupiedWhere = {
    OR: [
      { animals: { some: { status: "ALIVE" as const } } },
      { animalBatches: { some: { status: "ACTIVE" as const } } },
    ],
  };
  await prisma.pen.updateMany({ where: { status: { not: "maintenance" }, ...occupiedWhere }, data: { status: "occupied" } });
  await prisma.pen.updateMany({ where: { status: "occupied", NOT: occupiedWhere }, data: { status: "empty" } });

  console.log("Seed completado.");
  console.log("  super@greeet.local        / admin12345");
  console.log("  admin@farm.local          / farmAdmin12345");
  console.log("  caretaker@farm.local      / user12345");
  console.log("  vet@farm.local            / user12345");
  console.log("  security@farm.local       / user12345");
  console.log("  warehouse@farm.local      / user12345");
  console.log("");
  console.log("  Madres: M-001..M-008");
  console.log("  Ciclos: OPEN / GESTATING (parto hoy) / LACTATING x2 (d10, d25) / WEANED / FAILED");
  console.log("  Lotes:  NURSERY / QUARANTINE / REARING / FINISHING / TRANSFERRED / SOLD / CLOSED");
  console.log("  Planes: BASIC / PRO / ENTERPRISE — granja demo suscrita a PRO");
  console.log("  Caja:   Caja chica + BNB cuenta corriente, con gastos de ejemplo");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => { console.error(e); process.exit(1); });
