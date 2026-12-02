// Write a contact sheet to dist/preview.html so icons can be reviewed visually
// (open it in a browser, or screenshot it from an agent).
//
//   npm run preview                          every icon
//   npm run preview -- arrow-up git-branch   only the named icons, in that order

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, failOn, loadIcons } from './lib/icons.js';

const only = process.argv.slice(2).map((arg) => arg.replace(/\.svg$/, ''));
const { icons, problems } = loadIcons();

const unknown = only.filter((name) => !icons.some((icon) => icon.name === name));
failOn([...problems, ...unknown.map((name) => `icons/${name}.svg: no such icon`)]);

// Named icons keep the order they were asked for, so neighbours sit side by side.
const shown = only.length ? only.map((name) => icons.find((icon) => icon.name === name)) : icons;

const inline = (svg, size) =>
  svg
    .replace('width="24" height="24"', `width="${size}" height="${size}"`)
    .replaceAll('"black"', '"currentColor"');

const html = `<!doctype html>
<meta charset="utf-8">
<title>slimicons preview (${shown.length})</title>
<style>
  body { margin: 24px; font: 12px/1.4 ui-sans-serif, system-ui, sans-serif; color: #111; background: #fff; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
  figure { margin: 0; padding: 16px 8px 10px; border: 1px solid #e5e5e5; border-radius: 8px; text-align: center; }
  .row { display: flex; align-items: center; justify-content: center; gap: 16px; height: 96px; }
  /* 4× with the pixel grid visible, to check alignment and stroke weight */
  .zoom { background-color: #fafafa; background-image: linear-gradient(#e6e6e6 1px, transparent 1px), linear-gradient(90deg, #e6e6e6 1px, transparent 1px); background-size: 4px 4px; outline: 1px solid #ddd; line-height: 0; }
  figcaption { margin-top: 10px; color: #555; word-break: break-word; }
</style>
<main>
${shown
  .map(
    (icon) => `<figure>
<div class="row"><span>${inline(icon.svg, 24)}</span><span class="zoom">${inline(icon.svg, 96)}</span></div>
<figcaption>${icon.name}</figcaption>
</figure>`
  )
  .join('\n')}
</main>
`;

const out = path.join(ROOT, 'dist/preview.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`✔ ${shown.length} icons → ${path.relative(ROOT, out)}`);
