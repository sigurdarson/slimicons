// Tests the built package in dist/ (`npm test` builds first), loaded the way
// consumers load it: through the package's own `exports` map.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { createElement, createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as esm from 'slimicons';
import { ROOT, loadIcons } from '../scripts/lib/icons.js';

const require = createRequire(import.meta.url);
const cjs = require('slimicons');

const { icons, problems } = loadIcons();
const render = (Icon, props) => renderToStaticMarkup(createElement(Icon, props));
const paints = (markup) => [...markup.matchAll(/ (?:stroke|fill)="([^"]*)"/g)].map((match) => match[1]);

test('icons/ is valid and canonical', () => {
  assert.deepEqual(problems, []);
  const stale = icons.filter((icon) => icon.source !== icon.svg).map((icon) => icon.file);
  assert.deepEqual(stale, [], 'run `npm run optimize`');
});

test('every icon is exported from both builds, and nothing else', () => {
  const expected = icons.map((icon) => icon.componentName).sort();
  assert.deepEqual(Object.keys(esm).sort(), expected);
  assert.deepEqual(Object.keys(cjs).sort(), expected);
});

test('every icon is declared in the type definitions', () => {
  for (const file of ['dist/index.d.ts', 'dist/index.d.cts']) {
    const declared = [...fs.readFileSync(`${ROOT}/${file}`, 'utf8').matchAll(/^export declare const (\w+): Icon;$/gm)];
    assert.deepEqual(declared.map((match) => match[1]).sort(), icons.map((icon) => icon.componentName).sort(), file);
  }
});

test('every icon renders its source SVG, identically in ESM and CJS', () => {
  for (const icon of icons) {
    const markup = render(esm[icon.componentName]);
    assert.equal(markup, render(cjs[icon.componentName]), icon.name);

    // Same shapes and attributes as the source file, in the default color.
    const shapes = icon.nodes.map(([tag, attrs]) => {
      const pairs = Object.entries(attrs).map(([name, value]) => `${name}="${value === 'black' ? 'currentColor' : value}"`);
      return `<${[tag, ...pairs].join(' ')}></${tag}>`;
    });
    const expected = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">${shapes.join('')}</svg>`;
    assert.equal(markup, expected, icon.name);
    assert.equal(esm[icon.componentName].displayName, icon.componentName);
  }
});

test('`color` recolors every stroke and fill of every icon', () => {
  for (const icon of icons) {
    const used = new Set(paints(render(esm[icon.componentName], { color: 'red' })));
    used.delete('none'); // the root's fill="none"
    assert.deepEqual([...used], ['red'], icon.name);
  }
});

test('`size` and `color` are consumed, other props reach the <svg>', () => {
  const markup = render(esm.ArrowDown, { size: 48, color: 'red', className: 'custom', 'data-test-id': 'arrow', 'aria-hidden': true });
  assert.match(markup, /^<svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http:\/\/www.w3.org\/2000\/svg" class="custom" data-test-id="arrow" aria-hidden="true">/);
  assert.doesNotMatch(markup, / (size|color)=/);
});

test('explicit width/height override `size`, and refs are forwarded', () => {
  assert.match(render(esm.ArrowDown, { size: 48, width: '1em', height: '1em' }), /^<svg width="1em" height="1em"/);
  assert.doesNotThrow(() => render(esm.ArrowDown, { ref: createRef() }));
});
