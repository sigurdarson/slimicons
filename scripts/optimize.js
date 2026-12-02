// Rewrite every `icons/*.svg` and `icons.json` into their canonical formats.
//
//   npm run optimize            clean up raw Figma/Sketch exports in place, and
//                               add an empty icons.json entry for each new icon
//   npm run optimize -- --check verify only; exit 1 if anything would change

import fs from 'node:fs';
import path from 'node:path';
import { ICONS_DIR, failOn, loadIcons } from './lib/icons.js';
import { METADATA_FILE, readMetadata, scaffoldMetadata, serializeMetadata, validateMetadata } from './lib/metadata.js';

const check = process.argv.includes('--check');
const { icons, problems } = loadIcons();

failOn(problems);

const names = icons.map((icon) => icon.name);
const stale = icons.filter((icon) => icon.source !== icon.svg);
const { metadata, source, problems: unreadable } = readMetadata();

failOn(unreadable);

if (check) {
  failOn([
    ...stale.map((icon) => `icons/${icon.file}: not in canonical format, run \`npm run optimize\``),
    ...validateMetadata(metadata, names),
    ...(serializeMetadata(metadata) === source ? [] : ['icons.json: not in canonical format, run `npm run optimize`']),
  ]);
  console.log(`✔ ${icons.length} icons are valid and canonical, each with tags in icons.json`);
} else {
  for (const icon of stale) {
    fs.writeFileSync(path.join(ICONS_DIR, icon.file), icon.svg);
    console.log(`  optimized icons/${icon.file}`);
  }

  const added = scaffoldMetadata(metadata, names);
  const canonical = serializeMetadata(metadata);
  if (canonical !== source) {
    fs.writeFileSync(METADATA_FILE, canonical);
    console.log(`  ${added.length ? `added ${added.join(', ')} to` : 'formatted'} icons.json`);
  }

  console.log(`✔ ${icons.length} icons valid, ${stale.length} rewritten`);

  // New entries start empty; say so now rather than leaving it for `check`.
  failOn(validateMetadata(metadata, names));
}
