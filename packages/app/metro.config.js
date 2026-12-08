const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

// pnpm hoisted: nativewind lives at workspace root, not always under packages/app/node_modules
const { withNativeWind } = require(
  require.resolve('nativewind/metro', { paths: [projectRoot, workspaceRoot] }),
);

const config = getDefaultConfig(projectRoot);

// Expo's loadUserConfig forces useWatchman to null (effectively disabled) whenever it sees
// the literal value `true`, which makes Metro fall back to its slow Node-based FallbackWatcher.
// On this Windows + pnpm monorepo that walker times out (240s) over the whole workspace tree.
// Using `1` (truthy, not `=== true`) dodges that override so the installed Watchman daemon is
// actually used for crawling/watching.
config.resolver.useWatchman = 1;

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

config.resolver.blockList = [
  // Exclude Next.js build output — its ephemeral directories cause ENOENT crashes
  // in Metro's FallbackWatcher when directories vanish mid-scan.
  new RegExp(`${workspaceRoot.replace(/\\/g, '\\\\')}\\\\packages\\\\web\\\\.next\\\\.*`),
];

// The web package pins other versions of react / three / r3f that pnpm hoists to the
// workspace root, while the app's own copies live in packages/app/node_modules. Packages at
// the root (react-native, r3f's deps…) would otherwise resolve the root copy and the bundle
// would carry two Reacts ("Invalid hook call") or two threes. Force every import of these
// singletons to resolve as if it came from the app.
const SINGLETONS = ['react', 'react-dom', 'three', '@react-three/fiber'];
const appOrigin = path.join(projectRoot, 'package.json');
const isSingleton = (name) =>
  SINGLETONS.some((s) => name === s || name.startsWith(`${s}/`));

const upstreamResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = upstreamResolve ?? context.resolveRequest;
  if (isSingleton(moduleName)) {
    return resolve({ ...context, originModulePath: appOrigin }, moduleName, platform);
  }
  return resolve(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: './src/global.css' });
