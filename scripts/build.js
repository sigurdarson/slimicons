// Generate the published package in `dist/` from `icons/*.svg`.
//
//   dist/esm/index.js         ESM entry, one module per icon (tree-shakeable)
//   dist/esm/icons/<name>.js
//   dist/esm/create-icon.js   copy of src/create-icon.js
//   dist/index.cjs            CommonJS bundle
//   dist/index.d.ts, .d.cts   TypeScript declarations
//
// Nothing in dist/ is committed or edited by hand.

import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT, failOn, loadIcons } from './lib/icons.js';

const DIST = path.join(ROOT, 'dist');
const ESM = path.join(DIST, 'esm');

const { icons, problems } = loadIcons();
failOn(problems);

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(ESM, 'icons'), { recursive: true });

fs.copyFileSync(path.join(ROOT, 'src/create-icon.js'), path.join(ESM, 'create-icon.js'));

// stroke-width → strokeWidth, and black → currentColor (the default; swapped
// for the `color` prop at render time by create-icon.js).
const toReactAttrs = (attrs) =>
  Object.fromEntries(
    Object.entries(attrs).map(([name, value]) => [
      name.replace(/-([a-z])/g, (_, char) => char.toUpperCase()),
      (name === 'stroke' || name === 'fill') && value === 'black' ? 'currentColor' : value,
    ])
  );

for (const icon of icons) {
  const nodes = icon.nodes.map(([tag, attrs]) => [tag, toReactAttrs(attrs)]);
  fs.writeFileSync(
    path.join(ESM, 'icons', `${icon.name}.js`),
    `import createIcon from '../create-icon.js';\n\n` +
      `export default /*#__PURE__*/ createIcon('${icon.componentName}', ${JSON.stringify(nodes)});\n`
  );
}

fs.writeFileSync(
  path.join(ESM, 'index.js'),
  icons.map((icon) => `export { default as ${icon.componentName} } from './icons/${icon.name}.js';\n`).join('')
);

await build({
  entryPoints: [path.join(ESM, 'index.js')],
  outfile: path.join(DIST, 'index.cjs'),
  bundle: true,
  format: 'cjs',
  target: 'es2018',
  external: ['react'],
  logLevel: 'warning',
});

const types = `import type { ForwardRefExoticComponent, RefAttributes, SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** Width and height in pixels (or any CSS length). Defaults to 24. */
  size?: number | string;
  /** Stroke/fill color. Defaults to "currentColor", which follows the surrounding text color. */
  color?: string;
}

export type Icon = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

${icons.map((icon) => `export declare const ${icon.componentName}: Icon;`).join('\n')}
`;
fs.writeFileSync(path.join(DIST, 'index.d.ts'), types);
fs.writeFileSync(path.join(DIST, 'index.d.cts'), types);

console.log(`✔ built ${icons.length} icons → dist/`);
