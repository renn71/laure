import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { FastifyPluginAsync } from "fastify";

/**
 * Versiones de la app Android servidas por la propia API (sin Play Store, EAS ni hosting pago; igual que liria).
 * `pnpm --filter @greeet/app publish:apk` sube el APK con un token; la app pregunta por la última versión y la baja.
 *
 *   GET  /app-version          → { latestVersion, versionCode, apkUrl, size, notes, publishedAt }
 *   GET  /app-version/apk      → descarga del APK más nuevo
 *   POST /app-version/publish  → sube un APK (header x-publish-token = MOBILE_PUBLISH_TOKEN)
 */

const DIR = () => path.resolve(process.env.MOBILE_RELEASES_DIR ?? path.join(process.cwd(), "releases"));
const SEMVER = /^\d+\.\d+\.\d+$/;
const APK_TYPE = "application/vnd.android.package-archive";

type Release = { version: string; versionCode: number; file: string; size: number; sha256: string; notes: string | null; publishedAt: string };

function readRelease(): Release | null {
  try {
    const release = JSON.parse(fs.readFileSync(path.join(DIR(), "latest.json"), "utf8")) as Release;
    return fs.existsSync(path.join(DIR(), release.file)) ? release : null;
  } catch {
    return null;
  }
}

function tokenOk(given: unknown): boolean {
  const expected = process.env.MOBILE_PUBLISH_TOKEN ?? "";
  const g = typeof given === "string" ? given : "";
  return expected.length >= 16 && g.length === expected.length && crypto.timingSafeEqual(Buffer.from(g), Buffer.from(expected));
}

export const appReleasesModule: FastifyPluginAsync = async (fastify) => {
  // Solo dentro de este módulo: el cuerpo del APK llega crudo.
  fastify.addContentTypeParser(APK_TYPE, { parseAs: "buffer", bodyLimit: 150 * 1024 * 1024 }, (_req, body, done) => done(null, body));

  fastify.get("/app-version", async (request) => {
    const r = readRelease();
    return {
      latestVersion: r?.version ?? null,
      versionCode: r?.versionCode ?? null,
      apkUrl: r ? `${request.protocol}://${request.host}/app-version/apk` : null,
      size: r?.size ?? null,
      notes: r?.notes ?? null,
      publishedAt: r?.publishedAt ?? null,
    };
  });

  fastify.get("/app-version/apk", async (_request, reply) => {
    const r = readRelease();
    if (!r) return reply.code(404).send({ error: "Todavía no hay una versión publicada", code: "NO_RELEASE" });
    return reply
      .header("Content-Type", APK_TYPE)
      .header("Content-Disposition", `attachment; filename="dehesa-${r.version}.apk"`)
      .header("Content-Length", String(r.size))
      .header("Cache-Control", "no-cache")
      .send(fs.createReadStream(path.join(DIR(), r.file)));
  });

  fastify.post("/app-version/publish", { bodyLimit: 150 * 1024 * 1024 }, async (request, reply) => {
    if (!tokenOk(request.headers["x-publish-token"])) return reply.code(401).send({ error: "Token de publicación inválido", code: "BAD_TOKEN" });
    const q = request.query as Record<string, string | undefined>;
    const version = String(q.version ?? "");
    const versionCode = Number(q.versionCode);
    const notes = typeof q.notes === "string" ? q.notes.slice(0, 500) : null;
    const body = request.body;
    if (!SEMVER.test(version) || !Number.isInteger(versionCode) || versionCode < 1) {
      return reply.code(400).send({ error: "version (x.y.z) y versionCode son obligatorios", code: "BAD_VERSION" });
    }
    // Un APK es un zip: empieza con "PK".
    if (!Buffer.isBuffer(body) || body.length < 1024 || body[0] !== 0x50 || body[1] !== 0x4b) {
      return reply.code(400).send({ error: "El archivo no parece un APK", code: "NOT_APK" });
    }

    const dir = DIR();
    fs.mkdirSync(dir, { recursive: true });
    const previous = readRelease();
    const file = `laure-${version}-${versionCode}.apk`;
    fs.writeFileSync(path.join(dir, `${file}.tmp`), body);
    fs.renameSync(path.join(dir, `${file}.tmp`), path.join(dir, file));
    const release: Release = {
      version,
      versionCode,
      file,
      size: body.length,
      sha256: crypto.createHash("sha256").update(body).digest("hex"),
      notes,
      publishedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(dir, "latest.json"), JSON.stringify(release, null, 2));
    // Se guarda solo la anterior (por si hay que volver atrás).
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith(".apk") && f !== file && f !== previous?.file) fs.rmSync(path.join(dir, f), { force: true });
    }
    request.log.info({ version, versionCode, size: body.length }, "nueva versión de la app publicada");
    return reply.code(201).send(release);
  });
};
