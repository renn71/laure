import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Fastify from "fastify";
import { appReleasesModule } from "./index.js";

const TOKEN = "token-de-prueba-123456";

async function app() {
  process.env.MOBILE_RELEASES_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "laure-rel-"));
  process.env.MOBILE_PUBLISH_TOKEN = TOKEN;
  const f = Fastify();
  await f.register(appReleasesModule);
  return f;
}
const apk = (size = 4096) => {
  const b = Buffer.alloc(size, 1);
  b[0] = 0x50;
  b[1] = 0x4b;
  return b;
};
const publish = (f: Awaited<ReturnType<typeof app>>, q: string, body: Buffer, token = TOKEN) =>
  f.inject({ method: "POST", url: `/app-version/publish?${q}`, headers: { "content-type": "application/vnd.android.package-archive", "x-publish-token": token }, payload: body });

test("sin versión publicada no hay APK", async () => {
  const f = await app();
  assert.equal((await f.inject("/app-version")).json().latestVersion, null);
  assert.equal((await f.inject("/app-version/apk")).statusCode, 404);
});

test("publicar exige el token y un APK válido", async () => {
  const f = await app();
  assert.equal((await publish(f, "version=1.0.1&versionCode=2", apk(), "otro-token-equivocado1")).statusCode, 401);
  assert.equal((await publish(f, "version=1.0&versionCode=2", apk())).statusCode, 400);
  assert.equal((await publish(f, "version=1.0.1&versionCode=2", Buffer.alloc(4096))).statusCode, 400);
});

test("publica, informa la versión y sirve el APK; guarda solo la anterior", async () => {
  const f = await app();
  for (const [v, c] of [["1.0.1", 2], ["1.0.2", 3], ["1.0.3", 4]] as const) {
    assert.equal((await publish(f, `version=${v}&versionCode=${c}&notes=Arreglos`, apk())).statusCode, 201);
  }
  const info = (await f.inject("/app-version")).json();
  assert.equal(info.latestVersion, "1.0.3");
  assert.equal(info.versionCode, 4);
  assert.equal(info.notes, "Arreglos");
  assert.match(info.apkUrl, /\/app-version\/apk$/);
  const dl = await f.inject("/app-version/apk");
  assert.equal(dl.statusCode, 200);
  assert.equal(dl.rawPayload.length, 4096);
  const apks = fs.readdirSync(process.env.MOBILE_RELEASES_DIR!).filter((x) => x.endsWith(".apk")).sort();
  assert.deepEqual(apks, ["laure-1.0.2-3.apk", "laure-1.0.3-4.apk"]);
});
