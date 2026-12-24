import bcrypt from "bcryptjs";
import { prisma } from "../src/index.js";

/**
 * Seed base: lo que no tiene historia (planes, usuarios, granjas, instalaciones, almacenes y cajas).
 * La historia de producción, ventas, compras y sanidad la arma `pnpm --filter @greeet/api seed:demo`
 * llamando a la API real, así el stock, la caja y los márgenes cuadran. `pnpm db:seed` corre los dos.
 *
 * Se puede correr varias veces: busca antes de crear.
 */

type FarmDef = {
  /** Nombres anteriores con los que puede existir (para no duplicarla en una base vieja). */
  names: string[];
  profile: Record<string, unknown>;
  /** Prefijo de los códigos de corral (son únicos en toda la base). */
  penPrefix: string;
  barns: { code: string; name: string; envType: string; rows: number; cols: number }[];
  warehouses: { name: string; code: string; description?: string; location?: string; isDefault?: boolean }[];
  cash: { name: string; type: string; bankName?: string; opening: number; isDefault?: boolean }[];
  users: { email: string; firstName: string; lastName: string; role: string; pass: string }[];
  plan: string;
};

const ENVS = [
  { code: "REP-01", name: "Reproducción", type: "REPRODUCTION" },
  { code: "MAT-01", name: "Maternidad", type: "MATERNITY" },
  { code: "QUA-01", name: "Cuarentena", type: "QUARANTINE" },
  { code: "NUR-01", name: "Destete", type: "NURSERY" },
  { code: "REA-01", name: "Recría", type: "REARING" },
  { code: "FIN-01", name: "Engorde", type: "FINISHING" },
  { code: "OTH-01", name: "Otros", type: "OTHER" },
];

async function main() {
  // Crea usuarios con contraseñas de ejemplo: nunca contra una base real.
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("El seed de demostración no se ejecuta con NODE_ENV=production (usa ALLOW_DEMO_SEED=true si es una base de pruebas).");
  }
  const adminPass = await bcrypt.hash("admin12345", 10);
  const farmPass = await bcrypt.hash("farmAdmin12345", 10);
  const userPass = await bcrypt.hash("user12345", 10);

  // ─── SUPERADMIN ─────────────────────────────────────────────────────────────
  if (!(await prisma.user.findUnique({ where: { email: "super@greeet.local" } }))) {
    await prisma.user.create({
      data: { email: "super@greeet.local", passwordHash: adminPass, firstName: "Super", lastName: "Admin", platformLevel: "superadmin" },
    });
  }

  // ─── PLANES ─────────────────────────────────────────────────────────────────
  const planDefs = [
    { code: "BASIC", name: "Básico", description: "Producción y monitoreo para una granja pequeña.", priceBob: 350, trialDays: 14, maxUsers: 5, maxAnimals: 200, maxBarns: 4, features: ["production", "monitor", "observations"], sortOrder: 1 },
    { code: "PRO", name: "Profesional", description: "Suma ventas, almacén y finanzas completas.", priceBob: 890, trialDays: 14, maxUsers: 20, maxAnimals: 1500, maxBarns: 20, features: ["production", "monitor", "observations", "sales", "finance", "reports", "tasks"], sortOrder: 2 },
    { code: "ENTERPRISE", name: "Corporativo", description: "Sin límites, soporte dedicado y multigranja.", priceBob: 2400, trialDays: 30, maxUsers: null, maxAnimals: null, maxBarns: null, features: ["production", "monitor", "observations", "sales", "finance", "reports", "tasks", "multi_farm"], sortOrder: 3 },
  ];
  for (const d of planDefs) {
    await prisma.plan.upsert({ where: { code: d.code }, create: { ...d, features: d.features as any }, update: { ...d, features: d.features as any } });
  }

  const farms: FarmDef[] = [
    {
      // Granja completa: todos los módulos, unas 30 madres y diez meses de historia.
      names: ["Granja San Isidro", "Demo Farm"],
      profile: {
        name: "Granja San Isidro", city: "Montero", department: "Santa Cruz", address: "Km 8 carretera a Okinawa",
        latitude: -17.3389, longitude: -63.2505, senasagCode: "SC-POR-0412", nit: "4567891012",
        ownerName: "Agropecuaria San Isidro SRL", vetName: "María Flores", vetAccreditation: "MV-SC-1187",
      },
      penPrefix: "",
      barns: [
        { code: "G-REP", name: "Galpón Reproducción", envType: "REPRODUCTION", rows: 3, cols: 12 },
        { code: "G-MAT", name: "Galpón Maternidad", envType: "MATERNITY", rows: 2, cols: 8 },
        { code: "G-NUR", name: "Galpón Destete", envType: "NURSERY", rows: 2, cols: 6 },
        { code: "G-REA", name: "Galpón Recría", envType: "REARING", rows: 2, cols: 6 },
        { code: "G-FIN", name: "Galpón Engorde", envType: "FINISHING", rows: 3, cols: 6 },
        { code: "G-QUA", name: "Galpón Cuarentena", envType: "QUARANTINE", rows: 1, cols: 4 },
      ],
      warehouses: [
        { name: "Almacén principal", code: "ALM-01", location: "Galpón central", isDefault: true },
        { name: "Botiquín sanitario", code: "ALM-02", description: "Medicinas y material veterinario" },
      ],
      cash: [
        { name: "Caja chica", type: "CASH", opening: 15000, isDefault: true },
        { name: "BNB cuenta corriente", type: "BANK", bankName: "Banco Nacional de Bolivia", opening: 180000 },
      ],
      users: [
        { email: "admin@farm.local", firstName: "Ana", lastName: "García", role: "FARM_ADMIN", pass: "farm" },
        { email: "caretaker@farm.local", firstName: "Juan", lastName: "Gutiérrez", role: "CARETAKER", pass: "user" },
        { email: "vet@farm.local", firstName: "María", lastName: "Flores", role: "VETERINARIAN", pass: "user" },
        { email: "security@farm.local", firstName: "Carlos", lastName: "Méndez", role: "SECURITY", pass: "user" },
        { email: "warehouse@farm.local", firstName: "Pedro", lastName: "Salazar", role: "WAREHOUSE", pass: "user" },
      ],
      plan: "PRO",
    },
    {
      // Granja chica con "Solo lo básico": para probar los interruptores y la venta simple.
      names: ["Granja Doña Rosa"],
      profile: { name: "Granja Doña Rosa", city: "Warnes", department: "Santa Cruz", ownerName: "Rosa Jiménez" },
      penPrefix: "DR-",
      barns: [
        { code: "DR-G1", name: "Chiquero madres", envType: "REPRODUCTION", rows: 1, cols: 6 },
        { code: "DR-G2", name: "Parideras", envType: "MATERNITY", rows: 1, cols: 3 },
        { code: "DR-G3", name: "Chanchos de engorde", envType: "FINISHING", rows: 1, cols: 4 },
      ],
      warehouses: [{ name: "Depósito", code: "DEP", isDefault: true }],
      cash: [{ name: "Caja", type: "CASH", opening: 3000, isDefault: true }],
      users: [{ email: "rosa@farm.local", firstName: "Rosa", lastName: "Jiménez", role: "FARM_ADMIN", pass: "farm" }],
      plan: "BASIC",
    },
    {
      // Granja recién creada, vacía: para ver "Primeros pasos".
      names: ["Granja Nueva Esperanza"],
      profile: { name: "Granja Nueva Esperanza", city: "Cotoca" },
      penPrefix: "NE-",
      barns: [],
      warehouses: [{ name: "Almacén", code: "ALM", isDefault: true }],
      cash: [{ name: "Caja", type: "CASH", opening: 0, isDefault: true }],
      users: [{ email: "nueva@farm.local", firstName: "Luis", lastName: "Rojas", role: "FARM_ADMIN", pass: "farm" }],
      plan: "BASIC",
    },
  ];

  const passes: Record<string, string> = { farm: farmPass, user: userPass };
  for (const def of farms) {
    let farm = await prisma.farm.findFirst({ where: { name: { in: def.names } } });
    if (!farm) farm = await prisma.farm.create({ data: { name: def.names[0], country: "BO" } });
    farm = await prisma.farm.update({ where: { id: farm.id }, data: def.profile as any });

    for (const u of def.users) {
      let user = await prisma.user.findUnique({ where: { email: u.email } });
      if (!user) {
        user = await prisma.user.create({ data: { email: u.email, passwordHash: passes[u.pass], firstName: u.firstName, lastName: u.lastName, activeFarmId: farm.id } });
      } else if (!user.activeFarmId) {
        await prisma.user.update({ where: { id: user.id }, data: { activeFarmId: farm.id } });
      }
      await prisma.farmMembership.upsert({
        where: { userId_farmId: { userId: user.id, farmId: farm.id } },
        create: { userId: user.id, farmId: farm.id, role: u.role as any },
        update: { role: u.role as any, isActive: true },
      });
    }

    const envs: Record<string, string> = {};
    for (const e of ENVS) {
      const found = await prisma.environment.findUnique({ where: { farmId_code: { farmId: farm.id, code: e.code } } });
      envs[e.type] = (found ?? (await prisma.environment.create({ data: { farmId: farm.id, code: e.code, name: e.name, type: e.type as any } }))).id;
    }

    for (const b of def.barns) {
      let barn = await prisma.barn.findUnique({ where: { farmId_code: { farmId: farm.id, code: b.code } } });
      if (!barn) barn = await prisma.barn.create({ data: { farmId: farm.id, environmentId: envs[b.envType], code: b.code, name: b.name, rows: b.rows, cols: b.cols } });
      else if (barn.rows < b.rows || barn.cols < b.cols) barn = await prisma.barn.update({ where: { id: barn.id }, data: { rows: b.rows, cols: b.cols } });
      const short = b.envType.slice(0, 3);
      for (let row = 1; row <= b.rows; row++) {
        for (let col = 1; col <= b.cols; col++) {
          const code = `${def.penPrefix}${short}-${row}-${col}`;
          if (!(await prisma.pen.findUnique({ where: { code } }))) {
            await prisma.pen.create({ data: { farmId: farm.id, barnId: barn.id, code, row, col } });
          }
        }
      }
    }

    for (const w of def.warehouses) {
      if (!(await prisma.warehouse.findFirst({ where: { farmId: farm.id, name: w.name } }))) {
        await prisma.warehouse.create({ data: { farmId: farm.id, ...w } });
      }
    }

    for (const c of def.cash) {
      if (!(await prisma.cashAccount.findFirst({ where: { farmId: farm.id, name: c.name } }))) {
        await prisma.cashAccount.create({
          data: { farmId: farm.id, name: c.name, type: c.type as any, bankName: c.bankName, openingBalanceBob: c.opening, balanceBob: c.opening, isDefault: !!c.isDefault },
        });
      }
    }

    // Cobro: un caso real por granja. San Isidro al día (con su factura pagada), Doña Rosa con una factura
    // por vencer (para ver Mi plan → "Ya pagué") y Nueva Esperanza en prueba gratis que termina en 4 días.
    const plan = await prisma.plan.findUniqueOrThrow({ where: { code: def.plan } });
    const DAY = 86_400_000;
    const now = Date.now();
    const has = (email: string) => def.users.some((u) => u.email === email);
    const kind = has("nueva@farm.local") ? "trial" : has("rosa@farm.local") ? "due" : "paid";
    const start = new Date(kind === "due" ? now - 27 * DAY : now - 10 * DAY);
    const end = kind === "trial" ? new Date(now + 4 * DAY) : new Date(start.getTime() + 30 * DAY);
    const existing = await prisma.subscription.findUnique({ where: { farmId: farm.id } });
    if (!existing) {
      const sub = await prisma.subscription.create({
        data: {
          farmId: farm.id,
          planId: plan.id,
          status: (kind === "trial" ? "TRIALING" : "ACTIVE") as any,
          trialEndsAt: kind === "trial" ? end : null,
          currentPeriodStart: start,
          currentPeriodEnd: end,
          priceBob: plan.priceBob,
        },
      });
      if (kind !== "trial") {
        const count = await prisma.subscriptionInvoice.count();
        await prisma.subscriptionInvoice.create({
          data: {
            subscriptionId: sub.id,
            number: `SUB-${new Date(now).getFullYear()}-${String(count + 1).padStart(5, "0")}`,
            status: (kind === "paid" ? "PAID" : "ISSUED") as any,
            periodStart: start,
            periodEnd: end,
            issuedAt: start,
            dueDate: kind === "paid" ? new Date(start.getTime() + 10 * DAY) : new Date(now + 2 * DAY),
            amountBob: plan.priceBob,
            paidAmountBob: kind === "paid" ? plan.priceBob : 0,
            paidAt: kind === "paid" ? new Date(start.getTime() + 3 * DAY) : null,
            paymentMethod: kind === "paid" ? ("TRANSFER" as any) : null,
            paymentReference: kind === "paid" ? "QR-104233" : null,
          },
        });
      }
    }
  }

  // Datos de pago de ejemplo que ve cada granja en Configuración → Mi plan (el superadmin los cambia en Plataforma → Cobro).
  await prisma.platformSetting.upsert({
    where: { key: "billing.paymentInfo" },
    create: {
      key: "billing.paymentInfo",
      value: { instructions: "Banco de ejemplo\nCuenta corriente 0000-000000\nTitular: Desa (demo)\nNIT 0000000", qrImage: null, contact: "+591 70000000" },
    },
    update: {},
  });

  console.log("Seed base completado. Usuarios:");
  console.log("  super@greeet.local    / admin12345     (plataforma)");
  console.log("  admin@farm.local      / farmAdmin12345 (Granja San Isidro, completa)");
  console.log("  caretaker@ vet@ security@ warehouse@farm.local / user12345");
  console.log("  rosa@farm.local       / farmAdmin12345 (Granja Doña Rosa, solo lo básico)");
  console.log("  nueva@farm.local      / farmAdmin12345 (Granja Nueva Esperanza, vacía)");
  console.log("Para la historia: pnpm --filter @greeet/api seed:demo");
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
