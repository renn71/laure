const fs = require('fs');

const files = [
  'features/inventory/components/add-movement-dialog.tsx',
  'features/infrastructure/components/infrastructure-page.tsx',
  'features/animals/components/create-animal-dialog.tsx',
  'features/animals/components/edit-animal-dialog.tsx',
  'features/animals/components/move-to-pen-dialog.tsx',
  'features/infrastructure/components/pen-map.tsx',
  'features/inventory/components/create-item-dialog.tsx',
  'features/observations/components/create-observation-dialog.tsx',
  'features/users/components/create-user-dialog.tsx',
  'features/infrastructure/components/shared.tsx',
  'features/food/components/food-page.tsx',
  'features/inventory/components/inventory-page.tsx',
];

for (const file of files) {
  const raw = fs.readFileSync(file);
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf;
  const body = hasBom ? raw.subarray(3) : raw;
  const mojibake = body.toString('utf8');
  const fixed = Buffer.from(mojibake, 'latin1').toString('utf8');
  fs.writeFileSync(file, fixed, 'utf8');
  console.log(`${file}: bom=${hasBom}`);
}
