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

module.exports = withNativeWind(config, { input: './src/global.css' });
