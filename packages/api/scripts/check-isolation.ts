/**
 * Prueba de aislamiento entre granjas: entra como administrador de una granja e intenta leer, modificar, borrar
 * y referenciar datos de otra en TODAS las rutas `/farms/:farmId/...`. Cualquier respuesta 2xx es una fuga.
 *
 * Escribe en la base si encuentra una fuga: correr solo contra una copia de la base de prueba, con el nombre
 * terminado en `_sec` (se niega a correr en otra).
 *
 *   NODE_ENV=test DATABASE_URL=.../laure_sec npx tsx scripts/check-isolation.ts
 *
 * Para repartirla en varios procesos: SHARD=1/4, SHARD=2/4…
 */
import { prisma, Prisma } from "@greeet/database";

if (!/_sec(\?|$)/.test(process.env.DATABASE_URL ?? "")) throw new Error("Usa una copia de la base cuyo nombre termine en _sec");
process.env.RATE_LIMIT_PER_MINUTE = "100000000";

const { buildApp } = await import("../src/app.js");
const { signAccessToken } = await import("../src/core/jwt.js");

type Route = { method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; url: string };

async function adminOf(email: string) {
  const u = await prisma.user.findUniqueOrThrow({ where: { email }, include: { memberships: { where: { isActive: true } } } });
  const farmId = u.memberships[0].farmId;
  await prisma.user.update({ where: { id: u.id }, data: { activeFarmId: farmId } });
  return { farmId, userId: u.id, headers: { authorization: `Bearer ${signAccessToken({ sub: u.id, platformLevel: u.platformLevel, activeFarmId: farmId, tv: u.tokenVersion })}` } };
}

/** Un id de cada tabla con datos de esa granja. */
async function sampleIds(farmId: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const m of Prisma.dmmf.datamodel.models) {
    if (!m.fields.some((f) => f.name === "farmId") || !m.fields.some((f) => f.name === "id")) continue;
    const delegate = (prisma as unknown as Record<string, { findFirst(a: unknown): Promise<{ id: string } | null> }>)[m.name[0].toLowerCase() + m.name.slice(1)];
    const row = await delegate.findFirst({ where: { farmId }, select: { id: true } });
    if (row) out[m.name] = row.id;
  }
  return out;
}

const found: Route[] = [];
const app = await buildApp({
  onRoute: ({ method, url }) => {
    for (const m of [method].flat()) if (m !== "HEAD" && m !== "OPTIONS") found.push({ method: m as Route["method"], url });
  },
});
await app.ready();
const attacker = await adminOf("rosa@farm.local");
const victim = await adminOf("admin@farm.local");
const stolen = await sampleIds(victim.farmId);
const own = await sampleIds(attacker.farmId);
// Todos los módulos y funciones encendidos en la granja atacante: así la barrera no es "módulo apagado".
await prisma.farm.update({ where: { id: attacker.farmId }, data: { enabledModules: Prisma.DbNull, featureSettings: Prisma.DbNull } as never });

// `devices/:token` se filtra por usuario y siempre responde ok: no toca datos ajenos.
const all = found.filter((r) => r.url.startsWith("/farms/:farmId/") && r.url.split(":").length > 2 && !r.url.includes("/devices/"));
let calls = 0;
const leaks: string[] = [];
const errors = new Set<string>();

async function attempt(r: Route, ids: string[], label: string) {
  let i = 0;
  const url = r.url.replace(/:(\w+)/g, (_m, name: string) => (name === "farmId" ? attacker.farmId : ids[i++]));
  // Cuerpos inocuos: uno vacío y otro con campos comunes, para pasar la validación donde se pueda.
  const bodies = r.method === "GET" || r.method === "DELETE" ? [undefined] : [{}, { name: "x", notes: "x", title: "x", isActive: true, reason: "prueba de aislamiento" }];
  for (const payload of bodies) {
    calls++;
    const res = await app.inject({ method: r.method, url, headers: attacker.headers, ...(payload ? { payload } : {}) });
    if (res.statusCode >= 500) errors.add(`${r.method} ${r.url} → ${res.statusCode}`);
    const empty = /^(\[\]|null|\{\}|)$/.test(res.body.trim());
    if (res.statusCode < 300 && !empty) leaks.push(`${r.method} ${r.url} [${label}] → ${res.statusCode} ${res.body.slice(0, 160)}`);
  }
}

async function check(r: Route) {
  const n = (r.url.match(/:/g)?.length ?? 1) - 1;
  for (const [model, id] of Object.entries(stolen)) {
    await attempt(r, Array(n).fill(id), model);
    if (n > 1) for (const mine of Object.values(own).slice(0, 40)) await attempt(r, [mine, ...Array(n - 1).fill(id)], `propio + ${model}`);
  }
}
// De a varias rutas a la vez: son miles de combinaciones pequeñas.
const [shard, shards] = (process.env.SHARD ?? "1/1").split("/").map(Number);
const queue = all.filter((_, i) => i % shards === shard - 1);
await Promise.all(Array.from({ length: 8 }, async () => { for (let r = queue.pop(); r; r = queue.pop()) await check(r); }));

console.log(`${all.filter((_, i) => i % shards === shard - 1).length} de ${all.length} rutas con id, ${calls} intentos.`);
console.log(errors.size ? `Errores 500:\n  ${[...errors].join("\n  ")}` : "Sin errores 500.");
console.log(leaks.length ? `FUGAS (${leaks.length}):\n  ${[...new Set(leaks.map((l) => l.slice(0, 260)))].slice(0, 60).join("\n  ")}` : "Sin fugas entre granjas.");
await app.close();
await prisma.$disconnect();
process.exit(leaks.length ? 1 : 0);
