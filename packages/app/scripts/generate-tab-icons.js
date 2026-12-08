// One-off generator: rasterizes Lucide SVGs into monochrome PNG tab icons
// (NativeTabs.Trigger.Icon only accepts an image `src`, not a React component).
// Re-run with `node scripts/generate-tab-icons.js` if the icon set changes.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const ICONS = {
  home: 'house',
  monitor: 'layout-grid',
  scan: 'scan-line',
  tasks: 'list-checks',
  more: 'menu',
};

const SIZE_1X = 28;
const OUT_DIR = path.join(__dirname, '..', 'assets', 'images', 'tabIcons');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const [outName, lucideName] of Object.entries(ICONS)) {
    const svgPath = require.resolve(`lucide-static/icons/${lucideName}.svg`);
    const svg = fs.readFileSync(svgPath, 'utf8');
    // Force pure black stroke so renderingMode="template" can tint it per-platform.
    const blackSvg = svg
      .replace(/stroke="[^"]*"/g, 'stroke="#000000"')
      .replace(/fill="none"/g, 'fill="none"');

    for (const [suffix, scale] of [['', 1], ['@2x', 2], ['@3x', 3]]) {
      const size = SIZE_1X * scale;
      const buffer = await sharp(Buffer.from(blackSvg), { density: 72 * scale })
        .resize(size, size)
        .png()
        .toBuffer();
      const outPath = path.join(OUT_DIR, `${outName}${suffix}.png`);
      fs.writeFileSync(outPath, buffer);
      console.log('wrote', outPath);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
