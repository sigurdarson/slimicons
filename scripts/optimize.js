// Rewrite every `icons/*.svg` into the canonical format.
//
//   npm run optimize            clean up raw Figma/Sketch exports in place
//   npm run optimize -- --check verify only; exit 1 if anything would change

import fs from 'node:fs';
import path from 'node:path';
import { ICONS_DIR, failOn, loadIcons } from './lib/icons.js';

const check = process.argv.includes('--check');
const { icons, problems } = loadIcons();

failOn(problems);

const stale = icons.filter((icon) => icon.source !== icon.svg);

if (check) {
  failOn(stale.map((icon) => `icons/${icon.file}: not in canonical format, run \`npm run optimize\``));
  console.log(`✔ ${icons.length} icons are valid and canonical`);
} else {
  for (const icon of stale) {
    fs.writeFileSync(path.join(ICONS_DIR, icon.file), icon.svg);
    console.log(`  optimized icons/${icon.file}`);
  }
  console.log(`✔ ${icons.length} icons valid, ${stale.length} rewritten`);
}
