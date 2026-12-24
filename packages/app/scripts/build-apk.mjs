/**
 * Genera el APK release en tu PC, sin EAS (gratis, como liria).
 *
 *   pnpm --filter @greeet/app build:apk          → apunta a producción (https://desa-api.lezzz.lol)
 *   pnpm --filter @greeet/app build:apk:local    → apunta a la API de packages/app/.env.local
 *   pnpm --filter @greeet/app publish:apk -- --notes "Qué cambió"
 *       → sube la versión (1.0.0 → 1.0.1), compila contra producción y publica el APK en la API:
 *         los celulares ven "Versión X disponible" en Inicio y se actualizan con un toque.
 *         Token: LAURE_PUBLISH_TOKEN o el archivo ~/.laure/publish-token (el mismo valor que
 *         MOBILE_PUBLISH_TOKEN en ~/apps/laure/.env del servidor).
 *
 * Por qué compila en otra carpeta: con pnpm las rutas de node_modules pasan los 260 caracteres que tolera
 * Windows y Gradle falla. Se copia la app a una ruta corta (LAURE_BUILD_DIR, por defecto C:\lbl) con un
 * node_modules plano de npm, @greeet/shared copiado adentro y un metro.config sin el monorepo.
 * El APK queda en packages/app/dist.
 */
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHARED_DIR = path.resolve(APP_DIR, '..', 'shared');
const BUILD_DIR = process.env.LAURE_BUILD_DIR || 'C:\\lbl';
const PROD_API = 'https://desa-api.lezzz.lol';
const target = process.argv.includes('--local') ? 'local' : 'prod';
const publish = process.argv.includes('--publish');
const notesIdx = process.argv.indexOf('--notes');
const notes = notesIdx > -1 ? (process.argv[notesIdx + 1] ?? '') : '';
if (publish && target !== 'prod') throw new Error('--publish solo con el build de producción');

function readPublishToken() {
  if (process.env.LAURE_PUBLISH_TOKEN) return process.env.LAURE_PUBLISH_TOKEN.trim();
  const file = path.join(os.homedir(), '.laure', 'publish-token');
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : '';
}

// 0. Publicar = versión nueva: 1.0.0 → 1.0.1 y versionCode + 1 (Android no instala encima de un código igual o menor).
const appJsonPath = path.join(APP_DIR, 'app.json');
if (publish) {
  if (!readPublishToken()) throw new Error('Falta el token: LAURE_PUBLISH_TOKEN o ~/.laure/publish-token');
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
  const [maj, min, patch] = appJson.expo.version.split('.').map(Number);
  appJson.expo.version = `${maj}.${min}.${patch + 1}`;
  appJson.expo.android.versionCode = (appJson.expo.android.versionCode ?? 1) + 1;
  fs.writeFileSync(appJsonPath, JSON.stringify(appJson, null, 2) + '\n');
  console.log(`▶ Versión nueva: ${appJson.expo.version} (código ${appJson.expo.android.versionCode})`);
}

function readEnvFile(file) {
  const p = path.join(APP_DIR, file);
  if (!fs.existsSync(p)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(p, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.trim() && !l.trim().startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
  );
}

const apiUrl = target === 'prod' ? PROD_API : readEnvFile('.env.local').EXPO_PUBLIC_API_URL;
if (!apiUrl) throw new Error('No hay EXPO_PUBLIC_API_URL en packages/app/.env.local');

const run = (cmd, cwd, env = {}) => execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
const hash = (...files) =>
  crypto
    .createHash('sha1')
    .update(files.map((f) => (fs.existsSync(f) ? fs.readFileSync(f) : '')).join('|'))
    .digest('hex');

console.log(`\n▶ APK ${target} → ${apiUrl}\n▶ Carpeta de build: ${BUILD_DIR}\n`);
fs.mkdirSync(BUILD_DIR, { recursive: true });

// 1. Copiar la app (sin node_modules, carpetas nativas ni .env locales) y @greeet/shared adentro.
const SKIP = new Set(['node_modules', 'android', 'ios', '.expo', 'dist', '.git', 'vendor']);
function copyDir(src, dest, top = true) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (top && SKIP.has(entry.name)) continue;
    if (entry.name === 'node_modules' || /^\.env/.test(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to, false);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}
copyDir(APP_DIR, BUILD_DIR);
// Avisos al celular (Firebase): el archivo no va al repo porque es público.
const googleServices = path.join(os.homedir(), '.laure', 'google-services.json');
if (!fs.existsSync(googleServices)) throw new Error(`Falta ${googleServices} (consola de Firebase, proyecto desa-granja-porcina)`);
fs.copyFileSync(googleServices, path.join(BUILD_DIR, 'google-services.json'));
fs.rmSync(path.join(BUILD_DIR, 'vendor'), { recursive: true, force: true });
copyDir(SHARED_DIR, path.join(BUILD_DIR, 'vendor', 'shared'));

// package.json de la copia: sin workspace:, @greeet/shared desde la carpeta copiada.
const pkgPath = path.join(BUILD_DIR, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
pkg.dependencies['@greeet/shared'] = 'file:./vendor/shared';
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

// metro.config sin el monorepo (el original mira ../.., que en C:\lbl sería todo el disco).
// cacheVersion con la URL: Metro la deja escrita en el código y, sin esto, reutiliza la del build anterior.
fs.writeFileSync(
  path.join(BUILD_DIR, 'metro.config.js'),
  `const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const config = getDefaultConfig(__dirname);
config.cacheVersion = ${JSON.stringify(apiUrl)};
module.exports = withNativeWind(config, { input: './src/global.css' });
`,
);
fs.writeFileSync(path.join(BUILD_DIR, 'expo-env.d.ts'), '/// <reference types="expo/types" />\n');

// 2. Dependencias: solo si cambió package.json.
const stampFile = path.join(BUILD_DIR, '.build-stamp.json');
const stamp = fs.existsSync(stampFile) ? JSON.parse(fs.readFileSync(stampFile, 'utf8')) : {};
const depsHash = hash(pkgPath, path.join(SHARED_DIR, 'package.json'));
if (stamp.deps !== depsHash || !fs.existsSync(path.join(BUILD_DIR, 'node_modules'))) {
  run('npm install --legacy-peer-deps --no-audit --no-fund', BUILD_DIR);
  stamp.deps = depsHash;
  stamp.native = null;
}

// 3. Proyecto nativo: regenerar si cambió la config o los plugins.
const nativeHash = hash(
  path.join(APP_DIR, 'app.json'),
  path.join(APP_DIR, 'plugins', 'with-release-signing.js'),
  path.join(APP_DIR, 'package.json'),
);
const env = { EXPO_PUBLIC_API_URL: apiUrl, NODE_ENV: 'production', CI: '1' };
if (stamp.native !== nativeHash || !fs.existsSync(path.join(BUILD_DIR, 'android'))) {
  run('npx expo prebuild --platform android --clean --no-install', BUILD_DIR, env);
  stamp.native = nativeHash;
}
fs.writeFileSync(stampFile, JSON.stringify(stamp));

// 4. El bundle JS queda en caché de Gradle aunque cambie la URL: se borra siempre.
const androidDir = path.join(BUILD_DIR, 'android');
for (const d of ['app/build/generated/assets', 'app/build/generated/res/createBundleReleaseJsAndAssets', 'app/build/intermediates/assets']) {
  fs.rmSync(path.join(androidDir, d), { recursive: true, force: true });
}

// 5. Compilar (solo arquitecturas de celulares reales).
run(`"${path.join(androidDir, 'gradlew.bat')}" assembleRelease -PreactNativeArchitectures=arm64-v8a,armeabi-v7a`, androidDir, env);

// Control: el código compilado tiene que apuntar a la API pedida.
const bundle = path.join(androidDir, 'app/build/generated/assets/react/release/index.android.bundle');
if (!fs.readFileSync(bundle).includes(apiUrl)) throw new Error(`El APK no apunta a ${apiUrl}: no se publica`);

const { version, android } = JSON.parse(fs.readFileSync(appJsonPath, 'utf8')).expo;
const outDir = path.join(APP_DIR, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `laure-${version}-${target}.apk`);
fs.copyFileSync(path.join(androidDir, 'app/build/outputs/apk/release/app-release.apk'), out);
console.log(`\n✔ APK listo: ${out}\n`);

// 6. Publicar en la API: los celulares ven "Versión X disponible" y la bajan de ahí.
if (publish) {
  const apk = fs.readFileSync(out);
  const params = new URLSearchParams({ version, versionCode: String(android.versionCode), ...(notes ? { notes } : {}) });
  console.log(`▶ Subiendo ${(apk.length / 1024 / 1024).toFixed(1)} MB a ${PROD_API}/app-version/publish ...`);
  const res = await fetch(`${PROD_API}/app-version/publish?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/vnd.android.package-archive', 'x-publish-token': readPublishToken() },
    body: apk,
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`No se pudo publicar (${res.status}): ${body.slice(0, 300)}`);
  console.log(`✔ Publicada la versión ${version}. Los celulares la ven en Inicio.\n`);
}
