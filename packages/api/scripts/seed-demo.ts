/**
 * Historia de demostración: simula unos 14 meses de cada granja del seed base llamando a la API real
 * (dentro del mismo proceso, sin servidor). Así el stock, la caja, los lotes de almacén, los márgenes,
 * las alertas y las tareas cuadran igual que con uso real.
 *
 *   pnpm db:seed                          base + historia
 *   pnpm --filter @greeet/api seed:demo   solo la historia (después del seed base)
 *   ... seed:demo --reset                 borra las granjas de demostración y las vuelve a crear
 *
 * Cómo funciona: un reloj falso avanza por una cola de eventos ordenada por fecha (servicios, partos,
 * destetes, pesajes, compras, ventas…). Cada evento llama a la API con "ahora" igual a su fecha, así las
 * validaciones de fechas y los registros automáticos se comportan como en la granja. Es determinista:
 * con la misma fecha de hoy sale lo mismo.
 */

import { deflateSync } from "node:zlib";

// ── Reloj falso (antes de cargar la API) ─────────────────────────────────────
const RealDate = Date;
let clock = RealDate.now();
class FakeDate extends RealDate {
  constructor(...args: unknown[]) {
    if (args.length === 0) super(clock);
    else super(...(args as [string | number]));
  }
  static now() {
    return clock;
  }
}
(globalThis as { Date: DateConstructor }).Date = FakeDate as unknown as DateConstructor;

process.env.NODE_ENV ??= "development";
process.env.AUTOMATION_DISABLED = "1";
// El script hace miles de llamadas seguidas: sin límite por minuto.
process.env.RATE_LIMIT_PER_MINUTE = "100000000";

const { buildApp } = await import("../src/app.js");
const { signAccessToken } = await import("../src/core/jwt.js");
const { runFarmAutomation } = await import("../src/modules/alerts/services/flow-automation.service.js");
const { invalidateFarmFeatures } = await import("../src/core/farm-features.js");
const { FEATURES } = await import("../src/core/features.js");
const { prisma } = await import("@greeet/database");

const DAY = 86_400_000;
const REAL_TODAY = new RealDate();
/** Medianoche UTC de hoy; los eventos van a horas de Bolivia (UTC-4). */
const TODAY0 = RealDate.UTC(REAL_TODAY.getUTCFullYear(), REAL_TODAY.getUTCMonth(), REAL_TODAY.getUTCDate());
const SIM_DAYS = 420;
const START = TODAY0 - SIM_DAYS * DAY;
/** La simulación termina una hora antes de ahora: nada queda en el futuro. */
const END = RealDate.now() - 3_600_000;

// ── Azar reproducible ─────────────────────────────────────────────────────────
let seed = 20261208;
const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a: number, b: number) => a + rnd() * (b - a);
const int = (a: number, b: number) => Math.floor(between(a, b + 1));
const pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
const chance = (p: number) => rnd() < p;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Día `d` de la simulación a la hora `h` de Bolivia, con algunos minutos al azar. */
const at = (d: number, h = 9) => START + d * DAY + (h + 4) * 3_600_000 + int(0, 50) * 60_000;
const iso = (t = clock - 60_000) => new RealDate(t).toISOString();
const dayOf = (t: number) => Math.floor((t - START) / DAY);

// ── Cola de eventos ───────────────────────────────────────────────────────────
type Ev = { t: number; n: number; label: string; fn: () => Promise<void> };
const queue: Ev[] = [];
let evCounter = 0;
function schedule(t: number, label: string, fn: () => Promise<void>) {
  if (t > END) return;
  queue.push({ t, n: evCounter++, label, fn });
}
/** Pares (hora real, hora simulada) para corregir `createdAt` al final. */
const windows: { real: number; fake: number }[] = [];

const failures: string[] = [];
async function runQueue() {
  let lastDay = -1;
  let done = 0;
  while (queue.length) {
    let i = 0;
    for (let j = 1; j < queue.length; j++) if (queue[j].t < queue[i].t || (queue[j].t === queue[i].t && queue[j].n < queue[i].n)) i = j;
    const ev = queue.splice(i, 1)[0];
    clock = ev.t;
    const d = dayOf(ev.t);
    if (d !== lastDay) {
      windows.push({ real: RealDate.now(), fake: ev.t });
      lastDay = d;
      if (d % 30 === 0) console.log(`  día ${d}/${SIM_DAYS} · ${new RealDate(ev.t).toISOString().slice(0, 10)} · ${done} eventos`);
    }
    try {
      await ev.fn();
    } catch (e) {
      failures.push(`${new RealDate(ev.t).toISOString().slice(0, 10)} ${ev.label}: ${(e as Error).message.slice(0, 300)}`);
    }
    done++;
  }
  windows.push({ real: RealDate.now(), fake: clock });
  return done;
}

// ── Llamadas a la API ─────────────────────────────────────────────────────────
const app = await buildApp();
type U = { id: string; tokenVersion: number; activeFarmId: string | null; platformLevel: string | null };

function makeClient(farmId: string, users: Record<string, U>) {
  const call = async <T = any,>(who: string, method: string, path: string, payload?: unknown): Promise<T> => {
    const u = users[who] ?? users.admin;
    const token = signAccessToken({ sub: u.id, platformLevel: u.platformLevel, activeFarmId: farmId, tv: u.tokenVersion });
    const r = await app.inject({
      method: method as "GET",
      url: `/farms/${farmId}${path}`,
      headers: { authorization: `Bearer ${token}` },
      ...(payload !== undefined ? { payload: payload as object } : {}),
    });
    if (r.statusCode >= 400) throw new Error(`${method} ${path} → ${r.statusCode} ${r.body.slice(0, 250)}`);
    return (r.body ? r.json() : null) as T;
  };
  return call;
}

// ── Fotos de prueba ───────────────────────────────────────────────────────────
// PNG chicos generados acá (sin archivos): un degradé del color de cada tipo de foto.
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function makePng(r: number, g: number, b: number, w = 160, h = 120): string {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const k = 0.55 + 0.45 * ((x + y) / (w + h));
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = Math.round(r * k);
      raw[o + 1] = Math.round(g * k);
      raw[o + 2] = Math.round(b * k);
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  return png.toString("base64");
}
const PHOTOS = { skin: makePng(214, 120, 110), feces: makePng(176, 150, 70), wound: makePng(190, 70, 70), pen: makePng(120, 140, 150) };

const PIGLET_NOTES: Record<string, string[]> = {
  CRUSHING: ["Aplastado por la madre en la madrugada", "Aplastado, la madre se echó encima", "Aplastado al acostarse la madre"],
  LOW_WEIGHT: ["Nació débil, no alcanzaba la teta", "Muy chico, no ganó peso", "Rezagado, no mamaba"],
  DISEASE: ["Diarrea amarilla, deshidratado", "Diarrea y fiebre", "Tos y respiración agitada"],
  BIRTH: ["Malformación (paladar hendido)", "Nació con patas abiertas, no se paraba"],
  UNKNOWN: ["Se encontró muerto en la mañana"],
};

// ── Textos ────────────────────────────────────────────────────────────────────
const OBS_NOTES: Record<string, string[]> = {
  GENERAL: ["Animales tranquilos, buen estado general", "Bebederos revisados, funcionan bien", "Cama seca, corral limpio", "Se reforzó la cortina por el viento", "Temperatura alta a mediodía, se mojó el piso"],
  FEEDING: ["Consumo normal en comederos", "Sobró alimento en la mañana, revisar ración", "Comedero tapado, se destapó", "Buen consumo después del cambio de alimento"],
  BEHAVIOR: ["Mordedura de colas en dos animales, se separaron", "Peleas al mezclar camadas", "Madre inquieta, posible celo", "Animales amontonados, frío de madrugada"],
  DISEASE: ["Tos en 3 animales, se avisó a la veterinaria", "Diarrea leve en lechones", "Cojera en un animal", "Fiebre en un animal, se aisló"],
};
const VISITORS = [
  { visitorName: "Rolando Suárez", company: "Alimentos del Oriente SRL", vehiclePlate: "2871-KDP", purpose: "Entrega de alimento" },
  { visitorName: "Dr. Hugo Vaca", company: "SENASAG", vehiclePlate: null, purpose: "Inspección sanitaria" },
  { visitorName: "Marcelo Antelo", company: "Veterinaria San Jorge", vehiclePlate: "3390-LGT", purpose: "Entrega de medicamentos" },
  { visitorName: "Jorge Rivero", company: "Frigorífico Santa Cruz", vehiclePlate: "1902-PHR", purpose: "Revisión de cerdos para compra" },
  { visitorName: "Técnico de Genética Andina", company: "Genética Andina", vehiclePlate: "4410-BCX", purpose: "Entrega de dosis de semen" },
];

// ═════════════════════════════════════════════════════════════════════════════
// Simulación de una granja
// ═════════════════════════════════════════════════════════════════════════════

type FarmPlan = {
  name: string;
  /** Granja chica: sin destete ni recría, sin bolsas, solo venta simple. */
  simple: boolean;
  sows: number;
  boars: number;
  tagPrefix: string;
  extraBatches: { day: number; head: number; weight: number; cost: number; origin: string; dept: string }[];
};

async function simulateFarm(plan: FarmPlan) {
  const farm = await prisma.farm.findFirstOrThrow({ where: { name: plan.name } });
  const farmId = farm.id;
  const memberships = await prisma.farmMembership.findMany({ where: { farmId }, include: { user: true } });
  const users: Record<string, U> = {};
  const roleKey: Record<string, string> = { FARM_ADMIN: "admin", CARETAKER: "caretaker", VETERINARIAN: "vet", SECURITY: "security", WAREHOUSE: "warehouse" };
  for (const m of memberships) users[roleKey[m.role] ?? m.role] = m.user;
  for (const k of ["caretaker", "vet", "security", "warehouse"]) users[k] ??= users.admin;
  const api = makeClient(farmId, users);
  const soft = async <T = any,>(who: string, method: string, path: string, payload?: unknown): Promise<T | null> => {
    try {
      return await api<T>(who, method, path, payload);
    } catch (e) {
      failures.push(`${new RealDate(clock).toISOString().slice(0, 10)} (suave) ${(e as Error).message.slice(0, 300)}`);
      return null;
    }
  };

  const envs = Object.fromEntries((await prisma.environment.findMany({ where: { farmId } })).map((e) => [e.type, e.id]));
  const pens = await prisma.pen.findMany({ where: { farmId }, include: { barn: { include: { environment: true } } }, orderBy: [{ row: "asc" }, { col: "asc" }] });
  const pensOf = (type: string) => pens.filter((p) => p.barn.environment.type === type).map((p) => ({ id: p.id, code: p.code }));
  const free: Record<string, { id: string; code: string }[]> = Object.fromEntries(["REPRODUCTION", "MATERNITY", "NURSERY", "REARING", "FINISHING", "QUARANTINE"].map((t) => [t, pensOf(t)]));
  const takePen = (type: string) => free[type]?.shift() ?? null;
  const releasePen = (type: string, pen: { id: string; code: string } | null) => {
    if (pen) free[type].push(pen);
  };
  const warehouses = await prisma.warehouse.findMany({ where: { farmId } });
  const mainWh = warehouses.find((w) => w.isDefault)!;
  const medWh = warehouses.find((w) => !w.isDefault) ?? mainWh;
  const cash = await prisma.cashAccount.findMany({ where: { farmId } });
  const caja = cash.find((c) => c.isDefault)!;
  const bank = cash.find((c) => c.type === "BANK") ?? caja;

  clock = at(0, 8);
  windows.push({ real: RealDate.now(), fake: clock });

  // ── Interruptores ──────────────────────────────────────────────────────────
  if (plan.simple) {
    await api("admin", "PATCH", "/features", { offModules: ["accounting", "biosecurity"], off: FEATURES.filter((f) => !f.basic).map((f) => f.key) });
  }
  invalidateFarmFeatures(farmId);
  // El alimento descuenta stock al consumirse (con "solo bolsas" el stock del insumo nunca baja).
  // Las transferencias entre almacenes quedan en tránsito hasta que alguien las recibe en el destino.
  if (!plan.simple) await api("admin", "PATCH", "/inventory-settings", { foodStockMode: "DEDUCT_ON_CONSUMPTION", transferMode: "WITH_RECEIPT" });
  // Parámetros propios de la granja (lo ajustó con su nutricionista).
  if (!plan.simple) {
    const ps = await api("admin", "GET", "/production-settings");
    await api("admin", "PATCH", "/production-settings", {
      ...ps.settings,
      rationKgPerDay: { ...ps.settings.rationKgPerDay, GESTATION: 2.6, LACTATION: 6.5, FINISHING: 2.8 },
    });
  }

  // ── Catálogo ───────────────────────────────────────────────────────────────
  const supplier = async (name: string, supplierType: string, extra: object = {}) =>
    (await api("admin", "POST", "/suppliers", { name, supplierType, city: "Santa Cruz", ...extra })).id as string;
  const customer = async (name: string, customerType: string, extra: object = {}) =>
    (await api("admin", "POST", "/customers", { name, customerType, city: "Santa Cruz", department: "Santa Cruz", ...extra })).id as string;

  const sup = plan.simple
    ? { feed: await supplier("Forrajería El Carmen", "FEED"), med: await supplier("Agroveterinaria Warnes", "MEDICINE") }
    : {
        feed: await supplier("Alimentos del Oriente SRL", "FEED", { nit: "1023456789", defaultTerms: "CREDIT", creditDays: 30, phone: "33456789", contactName: "Rolando Suárez" }),
        med: await supplier("Veterinaria San Jorge", "MEDICINE", { nit: "2087654321", phone: "33221144" }),
        gen: await supplier("Genética Andina", "GENETICS", { nit: "3099887766" }),
        transport: await supplier("Transportes Camba", "TRANSPORT", { nit: "3011223344", city: "Montero" }),
        services: await supplier("CRE Cooperativa Rural de Electrificación", "SERVICES", { nit: "1028627025" }),
      };
  const cust = plan.simple
    ? { local: [await customer("Carnicería Doña Elena", "DIRECT"), await customer("Feria de Warnes", "TRADER")] }
    : {
        frig: [
          await customer("Frigorífico Santa Cruz", "FRIGORIFICO", { nit: "1015263028", senasagCode: "SC-MAT-0021", senasagRegistered: true, contactName: "Jorge Rivero", phone: "33567812" }),
          await customer("Matadero Municipal Montero", "FRIGORIFICO", { nit: "1022334455", senasagCode: "SC-MAT-0107", senasagRegistered: true, city: "Montero" }),
        ],
        local: [
          await customer("Comercial Porcino Guarayos", "TRADER", { nit: "6677889911", phone: "71234567" }),
          await customer("Carnicería El Chancho Feliz", "DIRECT", { phone: "76543210" }),
          await customer("Restaurante La Leñita", "DIRECT", { phone: "70011223" }),
        ],
      };

  // Insumos. Medicamentos al botiquín con número de lote y vencimiento.
  type Item = { id: string; name: string; unit: string; cost: number; bagKg?: number };
  const items: Record<string, Item> = {};
  const mkItem = async (key: string, body: Record<string, unknown>, cost: number, initial?: { qty: number; lot?: string; expDays?: number; wh?: string }, bagKg?: number) => {
    const created = await api("warehouse", "POST", "/inventory", {
      ...body,
      ...(initial
        ? { initialStock: [{ warehouseId: initial.wh ?? medWh.id, quantity: initial.qty, unitCostBob: cost, ...(initial.lot && !plan.simple ? { lotNumber: initial.lot, expiresAt: iso(clock + (initial.expDays ?? 400) * DAY) } : {}) }] }
        : {}),
    });
    items[key] = { id: created.id, name: body.name as string, unit: body.unit as string, cost, bagKg };
  };
  const feedDefs: [string, string, number, number, number][] = plan.simple
    ? [["ENG", "Alimento balanceado engorde", 3.9, 40, 0], ["MAD", "Alimento madres", 3.6, 40, 0]]
    : [
        ["PRE", "Alimento preinicio lechones", 7.8, 25, 0],
        ["INI", "Alimento inicio", 5.2, 40, 0],
        ["CRE", "Alimento crecimiento", 4.1, 500, 0],
        ["ENG", "Alimento engorde", 3.9, 500, 0],
        ["GES", "Alimento gestación", 3.5, 40, 0],
        ["LAC", "Alimento lactancia", 4.3, 40, 0],
      ];
  for (const [key, name, cost, bag] of feedDefs) {
    await mkItem(key, { name, category: "FOOD", unit: "kg", minStock: bag * 10 }, cost, undefined, bag);
  }
  const medDefs: [string, Record<string, unknown>, number, number, string, number][] = [
    ["AMOX", { name: "Amoxicilina 15% LA", category: "MEDICINE", unit: "ml", minStock: 200, withdrawalDays: 14 }, 0.9, 1000, "AMX-2611", 300],
    ["OXI", { name: "Oxitetraciclina 20% LA", category: "MEDICINE", unit: "ml", minStock: 150, withdrawalDays: 28 }, 0.7, 800, "OXT-2609", 240],
    ["IVER", { name: "Ivermectina 1%", category: "MEDICINE", unit: "ml", minStock: 100, withdrawalDays: 21 }, 1.1, 500, "IVM-2604", 420],
    ["HIER", { name: "Hierro dextrano 200 mg", category: "MEDICINE", unit: "ml", minStock: 200, withdrawalDays: 0 }, 0.5, 1500, "FE-2612", 500],
    ["CIRCO", { name: "Vacuna circovirus porcino", category: "MEDICINE", unit: "dosis", minStock: 100, withdrawalDays: 0 }, 9.5, 600, "CIR-2610", 360],
    ["MYCO", { name: "Vacuna Mycoplasma", category: "MEDICINE", unit: "dosis", minStock: 100, withdrawalDays: 0 }, 8.0, 600, "MYC-2610", 360],
    ["PARVO", { name: "Vacuna parvovirus + erisipela", category: "MEDICINE", unit: "dosis", minStock: 40, withdrawalDays: 0 }, 14.0, 150, "PVE-2605", 300],
    ["ECOLI", { name: "Vacuna E. coli + Clostridium (madres)", category: "MEDICINE", unit: "dosis", minStock: 30, withdrawalDays: 0 }, 16.0, 120, "ECL-2607", 300],
    ["OXITO", { name: "Oxitocina", category: "MEDICINE", unit: "ml", minStock: 30, withdrawalDays: 0 }, 1.6, 100, "OXY-2512", 120],
    ["MELOX", { name: "Meloxicam 2%", category: "MEDICINE", unit: "ml", minStock: 50, withdrawalDays: 5 }, 2.2, 200, "MLX-2608", 400],
  ];
  const simpleMeds = ["AMOX", "IVER", "HIER"];
  for (const [key, body, cost, qty, lot, exp] of medDefs) {
    if (plan.simple && !simpleMeds.includes(key)) continue;
    await mkItem(key, body, cost, { qty: plan.simple ? Math.round(qty / 5) : qty, lot, expDays: exp });
  }
  if (!plan.simple) {
    await mkItem("JER", { name: "Jeringa descartable 5 ml", category: "TOOL", unit: "unid", minStock: 100 }, 0.8, { qty: 800, wh: mainWh.id });
    await mkItem("AGU", { name: "Aguja 18G", category: "TOOL", unit: "unid", minStock: 100 }, 0.5, { qty: 600, wh: mainWh.id });
    await mkItem("DES", { name: "Desinfectante yodado", category: "OTHER", unit: "litro", minStock: 10 }, 38, { qty: 40, wh: mainWh.id });
    await mkItem("CAL", { name: "Cal viva", category: "OTHER", unit: "kg", minStock: 50 }, 1.5, { qty: 300, wh: mainWh.id });
    await mkItem("SEMEN", { name: "Dosis de semen Duroc", category: "OTHER", unit: "dosis", minStock: 10 }, 45, { qty: 40, wh: mainWh.id });
  }

  // Calendario sanitario.
  if (!plan.simple) {
    const protocols = [
      { name: "Vacuna E. coli y Clostridium antes del parto", targetType: "MOTHER", anchor: "DAYS_BEFORE_FARROW", offsetDays: 21, inventoryItemId: items.ECOLI.id },
      { name: "Parvovirus y erisipela post parto", targetType: "MOTHER", anchor: "DAYS_AFTER_FARROW", offsetDays: 14, inventoryItemId: items.PARVO.id },
      { name: "Vacuna circovirus lechones", targetType: "BATCH", anchor: "BATCH_AGE_DAYS", offsetDays: 21, inventoryItemId: items.CIRCO.id },
      { name: "Vacuna Mycoplasma", targetType: "BATCH", anchor: "BATCH_AGE_DAYS", offsetDays: 35, inventoryItemId: items.MYCO.id },
      { name: "Desparasitación de verracos", targetType: "BOAR", anchor: "EVERY_N_DAYS", offsetDays: 120, inventoryItemId: items.IVER.id },
    ];
    for (const p of protocols) await api("vet", "POST", "/health-protocols", p);
  }

  // ── Alimento por bolsas ────────────────────────────────────────────────────
  type Bag = { id: string; left: number };
  const bags: Record<string, Bag[]> = {};
  async function refreshBags(key: string) {
    const list = await api<any[]>("caretaker", "GET", `/food/bags?itemId=${items[key].id}`);
    bags[key] = list
      .filter((b) => b.status !== "EMPTY")
      .map((b) => ({ id: b.id, left: Number(b.remainingKg ?? b.weightKg) }))
      .sort((a, b) => a.left - b.left);
  }
  async function buyFeed(keys: string[], when: "auto" | "monthly") {
    const lines = keys.map((k) => {
      const it = items[k];
      const kg = it.bagKg! * (plan.simple ? 15 : it.bagKg! >= 500 ? 10 : 40);
      return { itemId: it.id, description: it.name, quantity: kg, unit: "kg", unitCostBob: r2(it.cost * between(0.97, 1.05)), bagWeightKg: it.bagKg };
    });
    const credit = !plan.simple;
    const p = await api("admin", "POST", "/purchases", {
      supplierId: sup.feed,
      category: "FEED",
      purchasedAt: iso(),
      documentNumber: `NE-${int(10000, 99999)}`,
      terms: credit ? "CREDIT" : "CASH",
      creditDays: credit ? 30 : 0,
      warehouseId: mainWh.id,
      cashAccountId: credit ? undefined : caja.id,
      lines,
      notes: when === "auto" ? "Reposición por falta de alimento" : undefined,
    });
    if (credit) {
      const total = Number(p.totalBob ?? p.total ?? lines.reduce((s, l) => s + l.quantity * l.unitCostBob, 0));
      schedule(clock + int(26, 33) * DAY, "pago de alimento", async () => {
        await ensureFunds(total);
        await api("admin", "POST", `/purchases/${p.id}/payments`, { amountBob: r2(total), paymentMethod: "TRANSFER", cashAccountId: bank.id, paymentReference: `TRF-${int(100000, 999999)}` });
      });
    }
    for (const k of keys) await refreshBags(k);
  }
  /** Registra `kg` de alimento repartido en las bolsas abiertas; compra si falta. */
  async function feed(key: string, kg: number, target: { batchId?: string; penId?: string }) {
    if (plan.simple || !items[key]) return;
    if (!bags[key]) await refreshBags(key);
    let rest = r1(kg);
    let guard = 0;
    while (rest > 0.05 && guard++ < 40) {
      if (bags[key].length === 0) await buyFeed([key], "auto");
      const bag = bags[key][0];
      const q = r1(Math.min(rest, bag.left));
      if (q <= 0) {
        bags[key].shift();
        continue;
      }
      try {
        await api("caretaker", "POST", `/food/bags/${bag.id}/consumptions`, { quantityKg: q, ...target, recordedAt: iso() });
      } catch (e) {
        // El saldo real de la bolsa manda.
        const m = /le quedan ([\d.]+) kg/.exec((e as Error).message);
        if (m) {
          bag.left = Number(m[1]);
          if (bag.left <= 0.05) bags[key].shift();
          continue;
        }
        if (String((e as Error).message).includes("BAG_EMPTY")) {
          bags[key].shift();
          continue;
        }
        throw e;
      }
      bag.left = r1(bag.left - q);
      rest = r1(rest - q);
      if (bag.left <= 0.05) bags[key].shift();
    }
  }

  // ── Caja ───────────────────────────────────────────────────────────────────
  async function ensureFunds(amount: number) {
    if (plan.simple) return;
    const acc = await prisma.cashAccount.findUniqueOrThrow({ where: { id: bank.id } });
    if (Number(acc.balanceBob) < amount + 20_000) {
      await api("admin", "POST", `/cash-accounts/${bank.id}/adjustments`, {
        direction: "IN",
        amountBob: Math.ceil((amount + 60_000) / 10_000) * 10_000,
        concept: "Aporte de socios",
        occurredAt: iso(),
        reference: `APORTE-${dayOf(clock)}`,
      });
    }
  }

  // ── Tratamientos ───────────────────────────────────────────────────────────
  /** Foto de un tratamiento (la función Fotos está apagada en la granja chica). */
  const treatmentPhoto = async (movement: { id?: string } | null, data: string) => {
    if (!plan.simple && movement?.id) await soft("vet", "POST", "/photos", { movementId: movement.id, data });
  };
  const treat = async (key: string, qty: number, target: { animalId?: string; batchId?: string }, diagnosis: string) =>
    !items[key] ? null : soft<{ id: string }>("vet", "POST", `/inventory/${items[key].id}/movements`, {
      type: target.batchId ? "BATCH_TREATMENT" : "ANIMAL_TREATMENT",
      quantity: qty,
      warehouseId: medWh.id,
      ...target,
      diagnosis,
      recordedAt: iso(),
    });

  // ── Reproductores ──────────────────────────────────────────────────────────
  const boars: { id: string; tag: string }[] = [];
  const boarBreeds = ["Duroc", "Pietrain", "Landrace"];
  for (let i = 0; i < plan.boars; i++) {
    const tag = `${plan.tagPrefix}V-${String(i + 1).padStart(2, "0")}`;
    const pen = takePen("REPRODUCTION");
    const b = await api("admin", "POST", "/animals", {
      earTag: tag, type: "BOAR", breed: boarBreeds[i % 3], line: "Genética Andina",
      birthDate: iso(clock - int(500, 900) * DAY), weight: int(240, 290), penId: pen?.id,
      origin: "PURCHASED", entryDate: iso(), purchaseCostBob: int(6500, 9000), originFarmName: "Genética Andina — Cotoca",
    });
    boars.push({ id: b.id, tag });
  }

  type Sow = { id: string; tag: string; pen: { id: string; code: string } | null; matPen: { id: string; code: string } | null; parity: number; alive: boolean; lactating?: { cycleId: string; alive: number; farrowAt: number } };
  const sows: Sow[] = [];
  const sowBreeds = ["Landrace x Yorkshire", "Yorkshire", "Landrace", "Camborough"];
  let tagN = 0;
  async function addSow(opts: { purchased: boolean; gilt: boolean }) {
    tagN++;
    const tag = `${plan.tagPrefix}M-${String(tagN).padStart(3, "0")}`;
    const pen = takePen(opts.gilt && !plan.simple ? "QUARANTINE" : "REPRODUCTION");
    const ageDays = opts.gilt ? int(200, 230) : int(420, 1300);
    const a = await api("admin", "POST", "/animals", {
      earTag: tag, type: "MOTHER", breed: pick(sowBreeds), birthDate: iso(clock - ageDays * DAY), weight: opts.gilt ? int(120, 140) : int(190, 235),
      penId: pen?.id, origin: "PURCHASED", entryDate: iso(), purchaseCostBob: opts.gilt ? int(2800, 3400) : int(3200, 4200),
      originFarmName: opts.gilt ? "Genética Andina — Cotoca" : "Granja Los Tajibos", entryGmaNumber: `GMA-${int(100000, 999999)}`,
    });
    const s: Sow = { id: a.id, tag, pen, matPen: null, parity: opts.gilt ? 0 : int(1, 4), alive: true };
    sows.push(s);
    if (opts.gilt && !plan.simple) {
      // Cuarentena y después a reproducción.
      schedule(clock + 25 * DAY, `salida de cuarentena ${tag}`, async () => {
        const rep = takePen("REPRODUCTION");
        await api("caretaker", "POST", `/animals/${s.id}/move`, { penId: rep?.id ?? null, notes: "Fin de cuarentena" });
        releasePen("QUARANTINE", s.pen);
        s.pen = rep;
      });
    }
    return s;
  }

  // ── Ciclo de una madre ─────────────────────────────────────────────────────
  function serviceAt(s: Sow, t: number) {
    schedule(t, `servicio ${s.tag}`, async () => {
      if (!s.alive) return;
      let cyc: any;
      try {
        cyc = await api("caretaker", "POST", `/animals/${s.id}/cycles`, {}).catch(async (e) => {
          if (!String(e.message).includes("ACTIVE_CYCLE_EXISTS")) throw e;
          return api("caretaker", "GET", `/animals/${s.id}/cycles/active`);
        });
      } catch (e) {
        serviceAt(s, clock + 3 * DAY);
        throw e;
      }
      const ai = !plan.simple && chance(0.7);
      const boar = pick(boars);
      const service = (extra: object) =>
        api("caretaker", "POST", `/animals/${s.id}/cycles/${cyc.id}/services`, {
          serviceDate: iso(), serviceType: ai ? "AI" : "NATURAL", boarAnimalId: ai ? null : boar.id,
          doseCode: ai ? `DUR-${int(1000, 9999)}` : null, technician: ai ? "Juan Gutiérrez" : null, ...extra,
        });
      try {
        await service({ penId: s.pen?.id ?? null });
      } catch (e) {
        serviceAt(s, clock + 3 * DAY);
        throw e;
      }
      if (ai) {
        schedule(clock + DAY, `segundo servicio ${s.tag}`, async () => {
          await service({});
        });
      }
      const failing = chance(plan.simple ? 0.08 : 0.12);
      schedule(clock + int(25, 30) * DAY, `diagnóstico ${s.tag}`, async () => {
        if (!s.alive) return;
        await api("vet", "POST", `/animals/${s.id}/cycles/${cyc.id}/pregnancy-check`, {
          checkDate: iso(), method: plan.simple ? "NO_RETURN" : "ULTRASOUND", confirmed: !failing,
          notes: failing ? "Vacía, repetir servicio" : null,
        });
        if (failing) {
          serviceAt(s, clock + int(18, 23) * DAY);
          return;
        }
        // Aborto ocasional.
        if (chance(0.03)) {
          schedule(clock + int(30, 50) * DAY, `aborto ${s.tag}`, async () => {
            await api("vet", "PATCH", `/animals/${s.id}/cycles/${cyc.id}`, { status: "FAILED", failureType: "ABORTION", failureDate: iso(), notes: "Aborto, se revisa con la veterinaria" });
            await api("vet", "POST", "/observations", { animalId: s.id, penId: s.pen?.id, type: "DISEASE", notes: "Aborto, se toma muestra para laboratorio", recordedAt: iso() });
            serviceAt(s, clock + int(20, 30) * DAY);
          });
          return;
        }
        const farrowAt = t + (114 + int(-2, 2)) * DAY + int(-3, 5) * 3_600_000;
        schedule(farrowAt - 5 * DAY, `a maternidad ${s.tag}`, async () => {
          if (!s.alive) return;
          s.matPen = plan.simple ? takePen("MATERNITY") : takePen("MATERNITY");
          if (s.matPen) await api("caretaker", "POST", `/animals/${s.id}/move`, { penId: s.matPen.id, notes: "Preparto" });
        });
        schedule(farrowAt, `parto ${s.tag}`, () => farrow(s, cyc.id));
      });
    });
  }

  async function farrow(s: Sow, cycleId: string) {
    if (!s.alive) return;
    const total = int(10, 16) + (s.parity >= 2 && s.parity <= 5 ? 1 : 0);
    const dead = int(0, 2);
    const mummies = chance(0.2) ? 1 : 0;
    const alive = Math.max(6, total - dead - mummies);
    await api("caretaker", "PATCH", `/animals/${s.id}/cycles/${cycleId}`, {
      actualFarrowDate: iso(), bornAlive: alive, bornDead: dead, bornMummified: mummies, avgBirthWeightKg: r2(between(1.2, 1.6)),
    });
    s.parity++;
    s.lactating = { cycleId, alive, farrowAt: clock };
    if (!plan.simple && chance(0.5)) await soft("caretaker", "POST", `/animals/${s.id}/weights`, { weight: int(205, 250), notes: "Peso al parto", recordedAt: iso() });
    if (chance(0.12)) await treat("OXITO", 2, { animalId: s.id }, "Parto lento");

    // Hierro al día 3.
    schedule(clock + 3 * DAY, `hierro ${s.tag}`, async () => {
      if (s.lactating?.cycleId === cycleId) await treat("HIER", s.lactating.alive * 1, { animalId: s.id }, "Hierro a la camada");
    });
    // Adopciones si la camada es grande y hay otra madre lactando.
    if (alive >= 14 && !plan.simple) {
      schedule(clock + DAY, `adopción ${s.tag}`, async () => {
        const nurse = sows.find((o) => o !== s && o.alive && o.lactating && o.lactating.alive <= 10 && clock - o.lactating.farrowAt < 4 * DAY);
        if (!nurse || s.lactating?.cycleId !== cycleId) return;
        const n = 2;
        await api("caretaker", "POST", `/animals/${s.id}/cycles/${cycleId}/foster`, { toAnimalId: nurse.id, count: n, notes: "Camada numerosa" });
        s.lactating.alive -= n;
        nurse.lactating!.alive += n;
      });
    }
    // Mortalidad en lactancia, una por una con su causa (los primeros días casi todo es aplastamiento).
    const deathEvents = int(0, 3);
    for (let k = 0; k < deathEvents; k++) {
      const day = int(1, 18);
      schedule(clock + day * DAY + int(0, 10) * 3_600_000, `muerte de lechón ${s.tag}`, async () => {
        if (s.lactating?.cycleId !== cycleId || s.lactating.alive <= 6) return;
        const cause = day <= 4 ? pick(["CRUSHING", "CRUSHING", "CRUSHING", "LOW_WEIGHT", "BIRTH"]) : pick(["CRUSHING", "LOW_WEIGHT", "DISEASE", "DISEASE", "UNKNOWN"]);
        const count = cause === "DISEASE" && chance(0.3) ? 2 : 1;
        await api("caretaker", "POST", `/animals/${s.id}/cycles/${cycleId}/piglet-deaths`, { count, cause, notes: pick(PIGLET_NOTES[cause]), recordedAt: iso() });
        s.lactating.alive -= count;
        if (cause === "DISEASE" && !plan.simple) await treat("AMOX", s.lactating.alive, { animalId: s.id }, "Diarrea en la camada");
      });
    }
    // Mastitis ocasional con tratamiento programado.
    if (!plan.simple && chance(0.08)) {
      schedule(clock + int(2, 6) * DAY, `mastitis ${s.tag}`, async () => {
        await api("vet", "POST", "/observations", { animalId: s.id, penId: s.matPen?.id, type: "DISEASE", notes: "Mastitis en dos tetas, fiebre 40,2 °C", recordedAt: iso(), photo: { data: PHOTOS.skin } });
        await soft("vet", "POST", "/treatment-plans", {
          itemId: items.OXI.id, animalId: s.id, diagnosis: "Mastitis", dose: 10, applications: 3, intervalDays: 2,
          startDate: iso(), prescribedBy: "Dra. María Flores", notes: "Intramuscular profunda",
        });
        await treat("MELOX", 5, { animalId: s.id }, "Mastitis: antiinflamatorio");
      });
    }
    // Alimento de lactancia, semanal.
    for (let w = 1; w <= 3; w++) {
      schedule(clock + w * 7 * DAY, `alimento lactancia ${s.tag}`, async () => {
        if (s.lactating?.cycleId === cycleId) await feed("LAC", between(38, 46), { penId: s.matPen?.id });
      });
    }
    schedule(clock + int(21, 26) * DAY, `destete ${s.tag}`, () => wean(s, cycleId));
  }

  let batchSeq = 0;
  const codeFor = (prefix: string) => {
    batchSeq++;
    const d = new RealDate(clock);
    return `${prefix}-${String(d.getUTCFullYear()).slice(2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(batchSeq).padStart(3, "0")}`;
  };

  async function wean(s: Sow, cycleId: string) {
    if (!s.alive || s.lactating?.cycleId !== cycleId) return;
    const head = s.lactating.alive;
    const w = r1(between(5.8, 7.6));
    const env = plan.simple ? "FINISHING" : "NURSERY";
    const pen = takePen(env);
    const b = await api("caretaker", "POST", "/batches/weaning", {
      code: codeFor("L"), environmentId: envs[env], penId: pen?.id, quantity: head, avgWeightKg: w,
      weightTier: w > 7 ? "HEAVY" : w > 6.3 ? "MEDIUM" : "LIGHT", weaningDate: iso(), cycleId, motherAnimalId: s.id,
    });
    s.lactating = undefined;
    releasePen("MATERNITY", s.matPen);
    s.matPen = null;
    if (!plan.simple && chance(0.4)) await soft("caretaker", "POST", `/animals/${s.id}/weights`, { weight: int(180, 215), notes: "Peso al destete", recordedAt: iso() });
    if (!plan.simple) {
      schedule(clock + 2 * 3_600_000, `limpieza paridera`, async () => {
        await soft("caretaker", "POST", "/biosecurity/logs", { type: "CLEANING_DISINFECTION", occurredAt: iso(), area: "Maternidad", method: "Lavado y yodo", quantity: "2 litros", responsible: "Juan Gutiérrez" });
      });
    }
    startBatch({ id: b.id, code: b.code, head, weight: w, stage: env, pen, ageDays: int(21, 26) });

    // Descarte de madres viejas o con camadas chicas; se repone con primerizas.
    if (s.parity >= 6 || (s.parity >= 3 && head < 8 && chance(0.5))) {
      const cull = async () => {
        const kg = int(200, 240);
        await api("admin", "POST", `/animals/${s.id}/sell`, {
          soldAt: iso(), amountBob: r2(kg * between(8.5, 10)), weightKg: kg, customerId: cust.local[0], paid: true,
          cashAccountId: caja.id, paymentMethod: "CASH", notes: s.parity >= 5 ? "Descarte por edad" : "Descarte por camadas chicas",
        });
        s.alive = false;
        releasePen("REPRODUCTION", s.pen);
        const gilt = await addSow({ purchased: true, gilt: true });
        serviceAt(gilt, clock + int(30, 40) * DAY);
      };
      // Si está en retiro por un tratamiento, se vende cuando termina.
      const tryCull = async () => {
        try {
          await cull();
        } catch (e) {
          const m = /retiro hasta el (\d{4}-\d{2}-\d{2})/.exec((e as Error).message);
          if (!m) throw e;
          schedule(new RealDate(`${m[1]}T14:00:00Z`).getTime() + DAY, `descarte ${s.tag}`, tryCull);
        }
      };
      schedule(clock + int(3, 10) * DAY, `descarte ${s.tag}`, tryCull);
      return;
    }
    if (s.pen) await api("caretaker", "POST", `/animals/${s.id}/move`, { penId: s.pen.id, notes: "Destete, vuelve a reproducción" });
    serviceAt(s, clock + int(4, 7) * DAY + int(-2, 3) * 3_600_000);
  }

  // ── Lotes ──────────────────────────────────────────────────────────────────
  type Batch = { id: string; code: string; head: number; weight: number; stage: string; pen: { id: string; code: string } | null; ageDays: number; ready?: boolean; external?: boolean };
  const batches: Batch[] = [];
  const GAIN: Record<string, number> = { NURSERY: 0.43, REARING: 0.72, FINISHING: 0.93, QUARANTINE: 0.6 };
  const INTAKE: Record<string, number> = { NURSERY: 0.75, REARING: 1.6, FINISHING: 2.5, QUARANTINE: 1.4 };
  const FEED_KEY: Record<string, string> = { NURSERY: "INI", REARING: "CRE", FINISHING: "ENG", QUARANTINE: "CRE" };

  function startBatch(b: Batch) {
    batches.push(b);
    weekly(b, clock + int(6, 8) * DAY);
    if (!plan.simple && b.stage === "NURSERY") {
      schedule(clock + int(34, 40) * DAY, `a recría ${b.code}`, () => moveBatch(b, "REARING"));
    }
    if (!plan.simple && b.stage === "QUARANTINE") {
      schedule(clock + 18 * DAY, `fin cuarentena ${b.code}`, () => moveBatch(b, "REARING"));
    }
  }

  async function moveBatch(b: Batch, to: string) {
    if (b.head <= 0) return;
    const pen = takePen(to);
    const base = b.code.split("-").slice(1).join("-");
    const nb = await api("caretaker", "POST", `/batches/${b.id}/transfer`, {
      environmentId: envs[to], penId: pen?.id, newCode: `${to === "REARING" ? "R" : "E"}${b.code[0] === "C" ? "C" : ""}-${base}`,
      notes: `Pasa a ${to === "REARING" ? "recría" : "engorde"}`,
    });
    const fresh = nb?.id ? nb : nb?.newBatch ?? nb?.batch;
    releasePen(b.stage, b.pen);
    if (!plan.simple && chance(0.7)) {
      await soft("caretaker", "POST", "/biosecurity/logs", { type: "CLEANING_DISINFECTION", occurredAt: iso(), area: `Corral ${b.pen?.code ?? b.code}`, method: "Lavado, desinfectante y cal", quantity: "3 litros", responsible: "Juan Gutiérrez" });
    }
    b.id = fresh.id;
    b.code = fresh.code;
    b.stage = to;
    b.pen = pen;
    if (to === "REARING") schedule(clock + int(42, 48) * DAY, `a engorde ${b.code}`, () => moveBatch(b, "FINISHING"));
  }

  function weekly(b: Batch, t: number) {
    schedule(t, `semana ${b.code}`, async () => {
      if (b.head <= 0) return;
      weekly(b, clock + 7 * DAY);
      b.ageDays += 7;
      const gain = GAIN[b.stage] * between(0.85, 1.12);
      b.weight = r1(b.weight + gain * 7);
      if (b.weight >= (plan.simple ? 95 : 102) && b.stage === "FINISHING") b.ready = true;
      // Pesaje (no todas las semanas en engorde).
      if (b.stage !== "FINISHING" || chance(0.5)) {
        await api("caretaker", "POST", `/batches/${b.id}/weights`, { avgWeightKg: b.weight, quantity: Math.min(b.head, int(5, 10)), recordedAt: iso() });
      }
      await feed(b.stage === "NURSERY" && b.ageDays < 38 ? "PRE" : FEED_KEY[b.stage], b.head * INTAKE[b.stage] * 7 * between(0.92, 1.08), { batchId: b.id, penId: b.pen?.id });
      // Bajas.
      const pDeath = b.stage === "NURSERY" ? 0.12 : 0.05;
      if (chance(pDeath) && b.head > 3) {
        const cause = pick(["DISEASE", "DISEASE", "ACCIDENT", "LOW_WEIGHT", "UNKNOWN"]);
        await api("caretaker", "POST", `/batches/${b.id}/events`, { type: "MORTALITY", count: 1, cause, notes: cause === "DISEASE" ? "Diarrea / neumonía" : undefined, recordedAt: iso() });
        b.head -= 1;
        // A veces queda también como observación con foto (le llega aviso a la veterinaria).
        if (!plan.simple && cause === "DISEASE" && chance(0.3)) {
          await soft("caretaker", "POST", "/observations", { penId: b.pen?.id, type: "DEATH", notes: `Muerto en ${b.code}: manchas en la piel y fiebre`, recordedAt: iso(), photo: { data: PHOTOS.wound } });
        }
        if (!plan.simple && chance(0.7)) await soft("caretaker", "POST", "/biosecurity/logs", { type: "CARCASS_DISPOSAL", occurredAt: iso(), area: "Fosa de cadáveres", method: "Fosa con cal", quantity: `1 animal (${Math.round(b.weight)} kg)`, responsible: "Juan Gutiérrez" });
      }
      // Tratamientos de grupo en las primeras etapas (lejos de la venta, por el retiro).
      if (b.stage === "NURSERY" && chance(0.18)) {
        const mv = await treat("AMOX", b.head * 1, { batchId: b.id }, "Diarrea post destete");
        if (chance(0.35)) await treatmentPhoto(mv, PHOTOS.feces);
      }
      if (b.stage === "REARING" && chance(0.08)) {
        // Neumonía: la veterinaria deja indicadas tres dosis (quedan como tareas y descuentan al cumplirlas).
        if (!plan.simple && chance(0.6)) {
          await soft("vet", "POST", "/treatment-plans", {
            itemId: items.OXI.id, batchId: b.id, diagnosis: "Neumonía", dose: b.head * 2, applications: 3, intervalDays: 2,
            startDate: iso(), prescribedBy: "Dra. María Flores", notes: "Intramuscular, controlar fiebre",
          });
        } else await treat("OXI", b.head * 2, { batchId: b.id }, "Neumonía");
      }
      // Rezagados: en el destete se separan los más chicos a otro corral.
      if (!plan.simple && b.stage === "NURSERY" && b.ageDays < 40 && b.head >= 10 && !b.code.endsWith("-S") && chance(0.12)) {
        const n = int(2, 3);
        const pen = takePen("NURSERY");
        const w = r1(b.weight * 0.75);
        const nb = await soft("caretaker", "POST", `/batches/${b.id}/split`, { quantity: n, newCode: `${b.code}-S`, environmentId: envs.NURSERY, penId: pen?.id, avgWeightKg: w, notes: "Rezagados, se separan para darles preinicio" });
        if (nb?.id) {
          b.head -= n;
          startBatch({ id: nb.id, code: nb.code, head: n, weight: w, stage: "NURSERY", pen, ageDays: b.ageDays });
        } else releasePen("NURSERY", pen);
      }
      if (chance(0.15)) {
        const type = pick(["GENERAL", "FEEDING", "BEHAVIOR", chance(0.3) ? "DISEASE" : "GENERAL"]);
        await soft(type === "DISEASE" ? "vet" : "caretaker", "POST", "/observations", { penId: b.pen?.id, type, notes: pick(OBS_NOTES[type]) + ` (${b.code})`, recordedAt: iso() });
      }

    });
  }

  // ── Ventas ─────────────────────────────────────────────────────────────────
  let gmaN = 1200;
  async function weeklySales() {
    const ready = batches.filter((b) => b.ready && b.head > 0);
    if (ready.length === 0) return;
    const price = r2(between(14.2, 16.4));
    if (plan.simple || chance(0.35)) {
      // Venta simple: un lote, a veces solo una parte.
      const b = ready[0];
      const n = chance(0.4) && b.head > 4 ? int(2, b.head - 1) : b.head;
      const paid = chance(0.75);
      const w = r1(b.weight * between(0.98, 1.02));
      const perHead = chance(0.2);
      const q = await api("admin", "POST", "/sales/quick", {
        batchId: b.id, headCount: n, avgWeightKg: w, pricingMode: perHead ? "PER_HEAD" : "LIVE_WEIGHT",
        price: perHead ? Math.round((price * w) / 10) * 10 : price,
        customerName: plan.simple ? pick(["Carnicería Doña Elena", "Feria de Warnes", "Vecino Don Teo"]) : pick(["Comercial Porcino Guarayos", "Carnicería El Chancho Feliz", "Restaurante La Leñita"]),
        soldAt: iso(), paid, paymentMethod: plan.simple ? "CASH" : "TRANSFER", cashAccountId: plan.simple ? caja.id : bank.id, ...(paid ? {} : { dueDate: iso(clock + 15 * DAY) }),
        notes: n < b.head ? "Venta parcial del lote" : undefined,
      });
      b.head -= n;
      // De vez en cuando se carga mal y se anula (las cabezas vuelven al lote y el cobro sale de caja).
      if (chance(0.06)) {
        const execId = q?.id ?? q?.execution?.id;
        schedule(clock + int(2, 6) * 3_600_000, "anulación de venta", async () => {
          const ok = await soft("admin", "POST", `/sales/quick/${execId}/void`, { reason: "Se cargó dos veces la misma venta" });
          if (ok) b.head += n;
        });
      }
      return;
    }
    // Pedido → despacho con GMA → liquidación del matadero → cobro.
    const lines: { batchId: string; plannedHeadCount: number }[] = [];
    let total = 0;
    for (const b of ready) {
      if (total >= 30) break;
      lines.push({ batchId: b.id, plannedHeadCount: b.head });
      total += b.head;
    }
    const avgW = r1(ready.filter((b) => lines.some((l) => l.batchId === b.id)).reduce((s, b) => s + b.weight * b.head, 0) / total);
    const customerId = pick(cust.frig!);
    const installments = chance(0.25);
    const order = await api("admin", "POST", "/sales-orders", {
      customerId, environmentId: envs.FINISHING, plannedHeadCount: total, allocationMode: "MANUAL_BATCHES", manualLines: lines,
      pricingMode: "LIVE_WEIGHT", pricePerKgBob: price, plannedAvgWeightKg: avgW, plannedDate: iso(clock + 2 * DAY),
      paymentTrigger: "ON_SLAUGHTERHOUSE_WEIGHT", paymentStructure: installments ? "INSTALLMENTS" : "SINGLE", ...(installments ? { installmentCount: 2 } : {}),
      marketReferencePriceBob: r2(price + between(-0.4, 0.6)), negotiationNotes: "Precio de referencia de la semana",
    });
    if (chance(0.05)) {
      // El comprador se echa atrás: el pedido se cancela y los cerdos siguen disponibles.
      await soft("admin", "POST", `/sales-orders/${order.id}/cancel`, {});
      return;
    }
    await api("admin", "POST", `/sales-orders/${order.id}/confirm`, {});
    const sold = ready.filter((b) => lines.some((l) => l.batchId === b.id));
    for (const b of sold) b.ready = false; // reservado
    schedule(clock + 2 * DAY, `despacho ${order.id}`, async () => {
      const head = sold.reduce((s, b) => s + b.head, 0);
      const w = r1(sold.reduce((s, b) => s + b.weight * b.head, 0) / head);
      const visitor = await soft("security", "POST", "/biosecurity/visitors", { ...VISITORS[3], documentId: "4598712 SC", disinfected: true, enteredAt: iso(clock - 2 * 3_600_000), lastPigContact: iso(clock - 4 * DAY) });
      const exec = await api("admin", "POST", `/sales-orders/${order.id}/dispatch`, {
        executedAt: iso(), headCount: head, avgWeightKg: w, shrinkPct: 3, transferFormRef: `FT-${int(1000, 9999)}`,
        lineHeadCounts: sold.map((b) => ({ batchId: b.id, headCount: b.head })),
        gmaGuide: {
          guideNumber: `GMA-SC-${++gmaN}`, issuedAt: iso(clock - 3 * 3_600_000), validUntilAt: iso(clock + 6 * DAY),
          applicantName: "Ana García", applicantCi: "4567890 SC", originFarmName: plan.name, originSenasagCode: "SC-POR-0412",
          originLocation: "Montero, Santa Cruz", originOwnerName: "Agropecuaria San Isidro SRL",
          destinationName: customerId === cust.frig![0] ? "Frigorífico Santa Cruz" : "Matadero Municipal Montero",
          destinationSenasagCode: customerId === cust.frig![0] ? "SC-MAT-0021" : "SC-MAT-0107", destinationLocation: "Santa Cruz",
          vehiclePlate: pick(["2871-KDP", "1902-PHR", "3044-ZTR"]), driverName: pick(["Ronald Melgar", "Víctor Paz"]), driverCi: `${int(3000000, 9000000)} SC`,
          count7to24: head, totalSwine: head, issuedByName: "Ventanilla SENASAG Montero",
        },
      });
      if (visitor) await soft("security", "POST", `/biosecurity/visitors/${visitor.id}/exit`, {});
      for (const b of sold) b.head = 0;
      const execId = exec.id ?? exec.execution?.id;
      schedule(clock + DAY, `liquidación ${order.id}`, async () => {
        const gross = r1(head * w * between(0.965, 0.985));
        await api("admin", "POST", `/sale-executions/${execId}/settlement`, {
          settledAt: iso(), slaughterhouseGrossWeightKg: gross, shrinkPct: 0, verifiedBy: "Ana García", settlementNotes: "Pesaje en balanza del matadero",
          ...(installments ? { installmentDueDates: [iso(clock + 15 * DAY), iso(clock + 45 * DAY)] } : {}),
        });
        await api("admin", "POST", `/sale-executions/${execId}/settlement/confirm`, {});
        const detail = await api("admin", "GET", `/sale-executions/${execId}`);
        const insts: any[] = detail.installments ?? [];
        // Un cliente de cada tanto se atrasa y queda debiendo.
        const late = chance(0.15);
        for (const inst of late ? [] : insts) {
          const due = new RealDate(inst.dueDate).getTime();
          const payAt = Math.max(clock + DAY, due + int(-3, 6) * DAY);
          schedule(payAt, `cobro ${order.id}`, async () => {
            await api("admin", "POST", `/sale-executions/${execId}/payments`, {
              amountBob: r2(Number(inst.amountBob)), paymentMethod: "TRANSFER", installmentId: inst.id, cashAccountId: bank.id,
              paymentReference: `DEP-${int(100000, 999999)}`, paidAt: iso(),
            });
          });
        }
        // Factura de venta para algunos.
        if (chance(0.6)) {
          const inv = await soft("admin", "POST", "/finance/sales-invoices", {
            invoiceNumber: String(int(1000, 9999)), authCode: `${int(10000000, 99999999)}`, issuedAt: iso(), buyerNit: customerId === cust.frig![0] ? "1015263028" : "1022334455",
            buyerName: customerId === cust.frig![0] ? "Frigorífico Santa Cruz SA" : "Matadero Municipal Montero", totalBob: r2(gross * price), customerId, saleExecutionId: execId,
          });
          if (inv?.id && chance(0.08)) await soft("admin", "POST", `/finance/sales-invoices/${inv.id}/void`, { reason: "NIT del comprador mal cargado, se emite otra" });
        }
      });
    });
  }

  // ── Arranque del plantel ───────────────────────────────────────────────────
  for (let i = 0; i < plan.sows; i++) {
    const s = await addSow({ purchased: true, gilt: false });
    // Servicios repartidos para que hoy haya madres en todas las etapas.
    serviceAt(s, at(30 + Math.floor((i * 145) / plan.sows) + int(0, 3), int(7, 10)));
  }
  // Una madre se muere a mitad de camino.
  schedule(at(int(200, 260), 6), "muerte de una madre", async () => {
    const s = sows.find((x) => x.alive && !x.lactating);
    if (!s) return;
    await api("vet", "POST", `/animals/${s.id}/status`, { status: "DEAD", cause: "DISEASE", notes: "Torsión gástrica, se encontró muerta en la mañana", exitDate: iso() });
    s.alive = false;
    releasePen("REPRODUCTION", s.pen);
    const gilt = await addSow({ purchased: true, gilt: true });
    serviceAt(gilt, clock + int(30, 40) * DAY);
  });

  // Lotes comprados (cuarentena, recría y engorde) para tener ventas desde el principio.
  for (const e of plan.extraBatches) {
    schedule(at(e.day, 10), `compra de lote ${e.head} cabezas`, async () => {
      const stage = plan.simple ? "FINISHING" : "QUARANTINE";
      const pen = takePen(stage);
      const b = await api("admin", "POST", "/batches", {
        code: codeFor("C"), environmentId: envs[stage], penId: pen?.id, origin: "EXTERNAL", initialQuantity: e.head, avgEntryWeightKg: e.weight,
        entryDate: iso(), purchaseCostBob: e.cost, quarantineDays: plan.simple ? undefined : 18, originFarmName: e.origin, originDepartment: e.dept,
        originSenasagCode: `SC-POR-${int(100, 999)}`, entryGmaNumber: `GMA-${int(100000, 999999)}`, notes: "Lechones comprados",
      });
      if (!plan.simple) {
        await soft("security", "POST", "/biosecurity/visitors", { visitorName: "Chofer de Granja Los Tajibos", company: e.origin, vehiclePlate: "5521-RTY", purpose: "Entrega de lechones", disinfected: true, enteredAt: iso(clock - 3_600_000) });
      }
      const s = { id: b.id, code: b.code, head: e.head, weight: e.weight, stage, pen, ageDays: 60, external: true };
      startBatch(s);
      if (!plan.simple) {
        // Del engorde en adelante sigue el ciclo normal.
      }
    });
  }

  // ── Rutina diaria, semanal y mensual ───────────────────────────────────────
  for (let d = 1; d <= SIM_DAYS; d++) {
    const weekday = new RealDate(START + d * DAY).getUTCDay();
    // Automatización (alertas y tareas) cada día a las 6:00.
    schedule(at(d, 6), "automatización", async () => {
      invalidateFarmFeatures(farmId);
      await runFarmAutomation(farmId);
    });
    // Tareas: casi todas se cumplen en uno o dos días; las de los últimos días quedan pendientes.
    if (d < SIM_DAYS - 2) schedule(at(d, 17), "tareas del día", () => completeTasks());
    // Alimento de madres en gestación (semanal).
    if (weekday === 1 && !plan.simple) {
      schedule(at(d, 8), "alimento gestación", async () => {
        const n = sows.filter((s) => s.alive && !s.lactating).length + boars.length;
        if (n) await feed("GES", n * 2.6 * 7 * between(0.95, 1.05), {});
      });
    }
    if (weekday === 2 || (weekday === 5 && !plan.simple)) schedule(at(d, 10), "ventas de la semana", () => weeklySales());
    // Baja de lo vencido (menos en las últimas semanas: así quedan avisos de vencimiento para ver).
    if (weekday === 4 && !plan.simple && d < SIM_DAYS - 20) schedule(at(d, 16), "baja de vencidos", () => discardExpired());
    if (!plan.simple) {
      if (weekday === 3 || weekday === 6) {
        schedule(at(d, 9), "visita", async () => {
          const v = d % 28 < 7 && weekday === 3 ? VISITORS[1] : weekday === 6 ? VISITORS[0] : pick([VISITORS[2], VISITORS[4], VISITORS[0]]);
          const rec = await soft("security", "POST", "/biosecurity/visitors", { ...v, documentId: `${int(3000000, 9000000)} SC`, disinfected: chance(0.9), enteredAt: iso(), lastPigContact: chance(0.3) ? iso(clock - int(3, 10) * DAY) : null });
          if (rec) schedule(clock + int(1, 3) * 3_600_000, "salida visita", async () => void (await soft("security", "POST", `/biosecurity/visitors/${rec.id}/exit`, {})));
        });
      }
      if (chance(0.25)) {
        schedule(at(d, int(8, 16)), "observación", async () => {
          const s = pick(sows.filter((x) => x.alive));
          if (!s) return;
          const type = pick(["GENERAL", "BEHAVIOR", "FEEDING"]);
          await soft("caretaker", "POST", "/observations", { animalId: s.id, penId: s.matPen?.id ?? s.pen?.id, type, notes: pick(OBS_NOTES[type]), recordedAt: iso() });
        });
      }
    }
    const date = new RealDate(START + d * DAY);
    if (date.getUTCDate() === 2) schedule(at(d, 11), "compras del mes", () => monthlyPurchases());
    if (date.getUTCDate() === 17 && !plan.simple) schedule(at(d, 11), "reposición de botiquín", () => restockMeds());
    if (date.getUTCDate() === 5) schedule(at(d, 15), "gastos del mes", () => monthlyExpenses());
    if (date.getUTCDate() === 15 && !plan.simple) schedule(at(d, 9), "control de plagas", async () => void (await soft("caretaker", "POST", "/biosecurity/logs", { type: "PEST_CONTROL", occurredAt: iso(), area: "Perímetro y almacén", method: "Cebos rodenticidas", quantity: "24 cebaderos", responsible: "Fumigadora Oriente" })));
    if (date.getUTCDate() === 20 && !plan.simple) schedule(at(d, 10), "manejo de residuos", async () => void (await soft("caretaker", "POST", "/biosecurity/logs", { type: "WASTE_MANAGEMENT", occurredAt: iso(), area: "Laguna de oxidación", method: "Retiro de lodos y compostaje", responsible: "Juan Gutiérrez" })));
  }
  // Una sospecha de enfermedad.
  if (!plan.simple) {
    schedule(at(SIM_DAYS - 9, 8), "sospecha de enfermedad", async () => {
      const log = await soft("caretaker", "POST", "/biosecurity/logs", { type: "DISEASE_SUSPICION", occurredAt: iso(), area: "Galpón Recría", description: "Fiebre y manchas rojas en 4 cerdos de recría. Se aislaron y se tomó muestra.", responsible: "Juan Gutiérrez" });
      if (log?.id) schedule(clock + 5 * 3_600_000, "aviso a SENASAG", async () => void (await soft("vet", "POST", `/biosecurity/logs/${log.id}/notified`, {})));
    });
    // Una sospecha vieja que se avisó a SENASAG y quedó descartada.
    schedule(at(120, 9), "sospecha descartada", async () => {
      const log = await soft("vet", "POST", "/biosecurity/logs", { type: "DISEASE_SUSPICION", occurredAt: iso(), area: "Galpón Engorde", description: "Tos en varios cerdos de un corral. Muestra al laboratorio: negativo a PPC.", responsible: "Dra. María Flores" });
      if (log?.id) schedule(clock + 3 * 3_600_000, "aviso a SENASAG", async () => void (await soft("vet", "POST", `/biosecurity/logs/${log.id}/notified`, {})));
    });
    // Un conteo físico del botiquín con diferencias.
    schedule(at(SIM_DAYS - 40, 16), "conteo de botiquín", async () => {
      const count = await api("warehouse", "POST", "/warehouses/counts", { warehouseId: medWh.id, category: "MEDICINE", notes: "Conteo mensual" });
      const lines = (count.lines ?? []).map((l: any) => ({ itemId: l.itemId, countedQuantity: Math.max(0, Math.round(Number(l.systemQuantity ?? l.expectedQuantity ?? 0) - (chance(0.3) ? int(1, 5) : 0))) }));
      await api("warehouse", "PATCH", `/warehouses/counts/${count.id}`, { lines });
      await api("warehouse", "POST", `/warehouses/counts/${count.id}/apply`, {});
    });
    // Transferencias de jeringas y agujas al botiquín.
    // Se reciben al día siguiente en el botiquín; la última queda en tránsito para recibirla desde el celular.
    const transferDays = [...Array.from({ length: Math.ceil((SIM_DAYS - 20) / 60) }, (_, i) => 20 + i * 60), SIM_DAYS - 1];
    for (const d of transferDays) {
      schedule(at(d, 14), "transferencia al botiquín", async () => {
        const t = await soft("warehouse", "POST", "/warehouses/transfers", { fromWarehouseId: mainWh.id, toWarehouseId: medWh.id, lines: [{ itemId: items.JER.id, quantity: 60 }, { itemId: items.AGU.id, quantity: 40 }], notes: "Reposición del botiquín", recordedAt: iso() });
        if (d < SIM_DAYS - 1 && t?.id) schedule(clock + int(18, 30) * 3_600_000, "recepción en botiquín", async () => void (await soft("warehouse", "POST", `/warehouses/transfers/${t.id}/receive`, {})));
      });
    }
    // Un pedido de compra que se cancela (el proveedor no tenía stock).
    schedule(at(int(150, 200), 11), "pedido cancelado", async () => {
      const order = await soft("admin", "POST", "/purchases", {
        supplierId: sup.gen, category: "GENETICS", purchasedAt: iso(), isOrder: true, terms: "CASH", warehouseId: mainWh.id,
        lines: [{ itemId: items.SEMEN.id, description: items.SEMEN.name, quantity: 40, unit: "dosis", unitCostBob: 46 }], notes: "Pedido de dosis Duroc",
      });
      if (order?.id) schedule(clock + 3 * DAY, "cancelación del pedido", async () => void (await soft("admin", "POST", `/purchases/${order.id}/cancel`, {})));
    });
    // Verraco nuevo comprado a mitad de año (con su cuarentena).
    schedule(at(int(230, 260), 10), "compra de verraco", async () => {
      const pen = takePen("QUARANTINE");
      const tag = `V-${String(boars.length + 1).padStart(2, "0")}`;
      const b = await api("admin", "POST", "/animals", {
        earTag: tag, type: "BOAR", breed: "Pietrain", line: "Pietrain terminal", birthDate: iso(clock - int(300, 380) * DAY), weight: int(180, 210), penId: pen?.id,
        origin: "PURCHASED", entryDate: iso(), purchaseCostBob: 9800, originFarmName: "Genética Andina — Cotoca", entryGmaNumber: `GMA-${int(100000, 999999)}`,
      });
      await soft("security", "POST", "/biosecurity/visitors", { visitorName: "Técnico de Genética Andina", company: "Genética Andina", vehiclePlate: "4410-BCX", purpose: "Entrega de verraco", disinfected: true, enteredAt: iso(clock - 3_600_000), lastPigContact: iso(clock - 5 * DAY) });
      schedule(clock + 30 * DAY, `fin cuarentena ${tag}`, async () => {
        const rep = takePen("REPRODUCTION");
        await api("caretaker", "POST", `/animals/${b.id}/move`, { penId: rep?.id ?? null, notes: "Fin de cuarentena" });
        releasePen("QUARANTINE", pen);
        boars.push({ id: b.id, tag });
      });
    });
    // Tareas manuales del encargado.
    const manual = [
      { title: "Revisar bombas de agua", type: "MAINTENANCE" },
      { title: "Cambiar cortinas del galpón de engorde", type: "MAINTENANCE" },
      { title: "Limpieza profunda de maternidad", type: "CLEANING" },
      { title: "Inventario de alimento", type: "OTHER" },
      { title: "Calibrar balanza", type: "MAINTENANCE" },
    ];
    for (let d = 10; d < SIM_DAYS; d += 21) {
      schedule(at(d, 8), "tarea manual", async () => {
        const m = pick(manual);
        await api("admin", "POST", "/tasks", { ...m, priority: pick(["NORMAL", "NORMAL", "HIGH", "LOW"]), dueDate: iso(clock + int(1, 5) * DAY), assignedToId: users.caretaker.id });
      });
    }
  }

  async function discardExpired() {
    const lots = await api<any[]>("warehouse", "GET", "/inventory-lots");
    for (const l of lots) {
      const qty = Number(l.quantity);
      if (l.closedAt || qty <= 0 || new RealDate(l.expiresAt).getTime() > clock) continue;
      await soft("warehouse", "POST", `/inventory/${l.itemId}/movements`, { type: "DISCARD", quantity: qty, warehouseId: l.warehouseId, lotId: l.id, notes: `Lote ${l.lotNumber} vencido`, recordedAt: iso() });
    }
  }

  async function completeTasks() {
    const pending = await api<any[]>("caretaker", "GET", "/tasks?status=PENDING");
    // Los últimos meses el encargado reparte las tareas automáticas (a cada uno le llega el aviso).
    if (dayOf(clock) > SIM_DAYS - 90 && users.caretaker.id !== users.admin.id) {
      for (const t of pending) {
        if (t.assignedToId) continue;
        const who = t.type === "VACCINATION" && chance(0.4) ? users.vet : users.caretaker;
        const updated = await soft("admin", "PATCH", `/tasks/${t.id}`, { assignedToId: who.id });
        if (updated) t.assignedToId = who.id;
      }
    }
    for (const t of pending) {
      const due = t.dueDate ? new RealDate(t.dueDate).getTime() : clock;
      if (due > clock || !chance(0.75)) continue;
      const body: Record<string, unknown> = { completionNotes: pick(["Hecho", "Listo", "Realizado sin novedad", "Hecho, todo bien"]) };
      const itemId = t.protocol?.inventoryItemId ?? t.healthProtocol?.inventoryItemId ?? t.inventoryItemId;
      if (t.type === "VACCINATION" && itemId) {
        const qty = t.batch?.currentQuantity ?? (t.batchId ? batches.find((b) => b.id === t.batchId)?.head : 1) ?? 1;
        if (qty > 0) body.treatment = { itemId, quantity: qty, warehouseId: medWh.id };
      }
      const ok = await soft("caretaker", "POST", `/tasks/${t.id}/complete`, body);
      if (!ok && body.treatment) await soft("caretaker", "POST", `/tasks/${t.id}/complete`, { completionNotes: "Hecho" });
    }
    // Las alertas viejas se van leyendo.
    const alerts = await soft<any[]>("admin", "GET", "/alerts");
    for (const a of alerts ?? []) {
      if (!a.isRead && clock - new RealDate(a.createdAt).getTime() > 3 * DAY && chance(0.5)) await soft("admin", "PATCH", `/alerts/${a.id}/read`, {});
    }
  }

  async function monthlyPurchases() {
    if (plan.simple) {
      await buyFeed(["ENG", "MAD"].filter((k) => items[k]), "monthly").catch(() => undefined);
      return;
    }
    await restockMeds();
    // Semen: pedido que se recibe a la semana.
    await orderSemen();
    // Alimento del mes a crédito: lo que no alcanza para unas tres semanas.
    const low: string[] = [];
    for (const k of ["GES", "LAC", "PRE", "INI", "CRE", "ENG"]) {
      await refreshBags(k);
      const left = bags[k].reduce((sum, b) => sum + b.left, 0);
      if (left < items[k].bagKg! * (items[k].bagKg! >= 500 ? 6 : 25)) low.push(k);
    }
    if (low.length) await buyFeed(low, "monthly");
  }

  async function restockMeds() {
    // Medicamentos al contado con lote y vencimiento: lo que está bajo en el botiquín.
    const stock = await prisma.warehouseStock.findMany({ where: { farmId, warehouseId: medWh.id } });
    const level = (k: string) => Number(stock.find((x) => x.itemId === items[k].id)?.quantity ?? 0);
    const medKeys = ["AMOX", "OXI", "IVER", "HIER", "CIRCO", "MYCO", "PARVO", "ECOLI", "OXITO", "MELOX"];
    const NEED: Record<string, number> = { HIER: 900, CIRCO: 500, MYCO: 500, AMOX: 700, OXI: 900, IVER: 200, PARVO: 120, ECOLI: 120, OXITO: 60, MELOX: 120 };
    const meds = medKeys.filter((k) => level(k) < NEED[k]);
    if (meds.length === 0) return;
    const lines = meds.map((k) => {
      const it = items[k];
      const q = Math.round(Math.max(NEED[k] * 2.2 - level(k), it.unit === "dosis" ? 50 : 100));
      return { itemId: it.id, description: it.name, quantity: q, unit: it.unit, unitCostBob: r2(it.cost * between(0.95, 1.08)), lotNumber: `${k.slice(0, 3)}-${int(1000, 9999)}`, expiresAt: iso(clock + int(180, 540) * DAY) };
    });
    await ensureFunds(5000);
    await api("admin", "POST", "/purchases", {
      supplierId: sup.med, category: "MEDICINE", purchasedAt: iso(), invoiceNumber: String(int(10000, 99999)), invoiceAuthCode: `${int(100000000, 999999999)}`,
      terms: "CASH", warehouseId: medWh.id, cashAccountId: bank.id, paymentMethod: "TRANSFER", lines,
    });
  }

  async function orderSemen() {
    if (chance(0.5)) {
      const order = await api("admin", "POST", "/purchases", {
        supplierId: sup.gen, category: "GENETICS", purchasedAt: iso(), isOrder: true, terms: "CASH", warehouseId: mainWh.id,
        lines: [{ itemId: items.SEMEN.id, description: items.SEMEN.name, quantity: 30, unit: "dosis", unitCostBob: 45 }], notes: "Pedido de dosis Duroc",
      });
      schedule(clock + int(5, 9) * DAY, "recepción de semen", async () => {
        await api("admin", "POST", `/purchases/${order.id}/receive`, { receivedAt: iso(), warehouseId: mainWh.id, cashAccountId: caja.id, paymentMethod: "CASH" });
      });
    }
  }

  async function monthlyExpenses() {
    if (plan.simple) {
      await soft("admin", "POST", "/expenses", { type: "UTILITIES", concept: "Luz y agua", amountBob: int(180, 260), incurredAt: iso(), terms: "CASH", cashAccountId: caja.id, paymentMethod: "CASH" });
      return;
    }
    await ensureFunds(16_000);
    const paid = (type: string, concept: string, amountBob: number, account = bank.id, extra: object = {}) =>
      api("admin", "POST", "/expenses", { type, concept, amountBob, incurredAt: iso(), terms: "CASH", cashAccountId: account, paymentMethod: account === bank.id ? "TRANSFER" : "CASH", ...extra });
    await paid("PAYROLL", "Sueldos del personal de campo (4)", 10_400);
    await paid("PAYROLL", "Honorario veterinaria", 3_000);
    await paid("UTILITIES", "Energía eléctrica CRE", int(1500, 2300), bank.id, { supplierId: sup.services, invoiceNumber: String(int(100000, 999999)), invoiceNit: "1028627025", invoiceName: "CRE R.L." });
    await paid("UTILITIES", "Agua y gas", int(300, 520), caja.id);
    if (chance(0.5)) await paid("MAINTENANCE", pick(["Reparación de bebederos", "Cambio de chupones", "Soldadura de jaulas", "Arreglo del tanque de agua"]), int(250, 1400), caja.id);
    if (chance(0.4)) await paid("TRANSPORT", "Flete de alimento", int(400, 900), caja.id, { supplierId: sup.transport });
    if (new RealDate(clock).getUTCMonth() % 3 === 0) await paid("TAXES", "IT e IVA trimestral", int(2500, 4200));
    // Un gasto a crédito que queda pendiente o se paga después.
    const vet = await api("admin", "POST", "/expenses", { type: "VETERINARY", concept: "Análisis de laboratorio", amountBob: int(600, 1200), incurredAt: iso(), terms: "CREDIT", dueDate: iso(clock + 30 * DAY), supplierId: sup.med });
    schedule(clock + int(25, 40) * DAY, "pago de laboratorio", async () => void (await soft("admin", "POST", `/expenses/${vet.id}/pay`, { cashAccountId: bank.id, paymentMethod: "TRANSFER", paidAt: iso() })));
    // Traspaso del banco a la caja chica.
    await api("admin", "POST", "/cash-transfers", { fromAccountId: bank.id, toAccountId: caja.id, amountBob: 2_500, concept: "Reposición de caja chica", occurredAt: iso() });
  }

  console.log(`\n${plan.name}: simulando ${SIM_DAYS} días…`);
  const n = await runQueue();
  console.log(`  ${n} eventos`);

  // Cierre contable de los meses viejos (deja abiertos los dos últimos).
  if (!plan.simple) {
    clock = END;
    const d = new RealDate(TODAY0);
    for (let back = 6; back >= 3; back--) {
      const m = new RealDate(RealDate.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1));
      await soft("admin", "POST", "/finance/periods/close", { year: m.getUTCFullYear(), month: m.getUTCMonth() + 1, notes: "Cierre mensual" });
    }
  }
  clock = END;
  invalidateFarmFeatures(farmId);
  await runFarmAutomation(farmId);
  return farmId;
}

// ═════════════════════════════════════════════════════════════════════════════

/** Las filas que la base fecha sola (`createdAt`) quedan con la hora simulada. */
async function fixCreatedAt(farmIds: string[]) {
  if (windows.length < 2) return;
  // Toda columna que la base llena con la hora actual (`@default(now())`): created_at, computed_at, etc.
  const cols = await prisma.$queryRawUnsafe<{ table_name: string; column_name: string; has_farm: boolean }[]>(`
    SELECT c.table_name, c.column_name, EXISTS (
      SELECT 1 FROM information_schema.columns f WHERE f.table_name = c.table_name AND f.table_schema = c.table_schema AND f.column_name = 'farm_id'
    ) AS has_farm
    FROM information_schema.columns c
    WHERE c.table_schema = 'public' AND c.column_default ILIKE 'CURRENT_TIMESTAMP%'`);
  await prisma.$executeRawUnsafe(`CREATE TEMP TABLE IF NOT EXISTS seed_windows (real_start timestamp(3), real_end timestamp(3), fake_start timestamp(3))`);
  await prisma.$executeRawUnsafe(`TRUNCATE seed_windows`);
  const ts = (ms: number) => `'${new RealDate(ms).toISOString().replace("T", " ").replace("Z", "")}'`;
  const rows: string[] = [];
  for (let i = 0; i < windows.length - 1; i++) {
    if (windows[i + 1].real <= windows[i].real) continue;
    rows.push(`(${ts(windows[i].real)}, ${ts(windows[i + 1].real)}, ${ts(windows[i].fake)})`);
  }
  for (let i = 0; i < rows.length; i += 500) await prisma.$executeRawUnsafe(`INSERT INTO seed_windows VALUES ${rows.slice(i, i + 500).join(",")}`);
  const first = ts(windows[0].real);
  const last = ts(windows[windows.length - 1].real);
  for (const c of cols) {
    if (["users", "plans", "farms", "subscriptions", "subscription_invoices", "idempotency_keys", "_prisma_migrations"].includes(c.table_name)) continue;
    const scope = c.has_farm ? ` AND t.farm_id IN (${farmIds.map((f) => `'${f}'`).join(",")})` : "";
    const col = `"${c.column_name}"`;
    await prisma.$executeRawUnsafe(`
      UPDATE "${c.table_name}" t SET ${col} = w.fake_start + (t.${col} - w.real_start) / 1000
      FROM seed_windows w
      WHERE t.${col} >= ${first} AND t.${col} <= ${last}
        AND t.${col} >= w.real_start AND t.${col} < w.real_end${scope}`);
  }
}

async function main() {
  const reset = process.argv.includes("--reset");
  const names = ["Granja San Isidro", "Granja Doña Rosa"];
  const farms = await prisma.farm.findMany({ where: { name: { in: names } }, include: { _count: { select: { animals: true } } } });
  if (farms.length < names.length) throw new Error("Faltan las granjas del seed base: corre primero `pnpm --filter @greeet/database seed`.");
  if (farms.some((f) => f._count.animals > 0)) {
    if (!reset) {
      console.log("Las granjas de demostración ya tienen historia. Usa --reset para borrarla y generarla de nuevo.");
      return;
    }
    console.log("Borrando la historia de las granjas de demostración…");
    for (const f of farms) await wipeFarm(f.id);
  }

  const ids: string[] = [];
  ids.push(
    await simulateFarm({
      name: "Granja San Isidro", simple: false, sows: 24, boars: 3, tagPrefix: "",
      extraBatches: [
        { day: 6, head: 40, weight: 24, cost: 40 * 520, origin: "Granja Los Tajibos", dept: "Santa Cruz" },
        { day: 70, head: 36, weight: 22, cost: 36 * 540, origin: "Granja Los Tajibos", dept: "Santa Cruz" },
        { day: 150, head: 30, weight: 25, cost: 30 * 560, origin: "Porcinos del Valle", dept: "Cochabamba" },
      ],
    }),
  );
  ids.push(
    await simulateFarm({
      name: "Granja Doña Rosa", simple: true, sows: 5, boars: 1, tagPrefix: "R",
      extraBatches: [{ day: 10, head: 12, weight: 25, cost: 12 * 500, origin: "Vecino Don Teo", dept: "Santa Cruz" }],
    }),
  );

  console.log("\nAjustando fechas de creación…");
  await fixCreatedAt(ids);

  if (failures.length) {
    console.log(`\n${failures.length} llamadas fallaron (la simulación siguió):`);
    const grouped = new Map<string, number>();
    for (const f of failures) {
      const key = f.replace(/^\S+ /, "").replace(/[a-z0-9]{25}/g, ":id").slice(0, 200);
      grouped.set(key, (grouped.get(key) ?? 0) + 1);
    }
    for (const [k, n] of [...grouped].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${n}× ${k}`);
  }
  console.log("\nHistoria lista. Entra con admin@farm.local / farmAdmin12345 o rosa@farm.local / farmAdmin12345.");
}

/** Borra todo lo de la granja menos la base (usuarios, instalaciones, almacenes, cajas, suscripción). */
async function wipeFarm(farmId: string) {
  const keep = new Set(["farms", "farm_memberships", "membership_roles", "roles", "environments", "barns", "pens", "warehouses", "warehouse_members", "cash_accounts", "subscriptions", "subscription_invoices"]);
  const tables = await prisma.$queryRawUnsafe<{ table_name: string }[]>(
    `SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'farm_id'`,
  );
  const targets = tables.map((t) => t.table_name).filter((t) => !keep.has(t));
  // Varias pasadas: las tablas hijas sin farm_id caen por cascada; el orden lo resuelven los reintentos.
  for (let pass = 0; pass < 8; pass++) {
    let pending = 0;
    for (const t of targets) {
      try {
        await prisma.$executeRawUnsafe(`DELETE FROM "${t}" WHERE farm_id = $1`, farmId);
      } catch {
        pending++;
      }
    }
    if (pending === 0) break;
  }
  await prisma.$executeRawUnsafe(`UPDATE cash_accounts SET balance_bob = opening_balance_bob WHERE farm_id = $1`, farmId);
  await prisma.$executeRawUnsafe(`UPDATE pens SET status = 'empty' WHERE farm_id = $1 AND status = 'occupied'`, farmId);
  await prisma.farm.update({ where: { id: farmId }, data: { featureSettings: undefined as never, productionSettings: undefined as never } });
  await prisma.$executeRawUnsafe(`UPDATE farms SET feature_settings = NULL WHERE id = $1`, farmId);
}

try {
  await main();
} finally {
  await app.close();
  await prisma.$disconnect();
}
