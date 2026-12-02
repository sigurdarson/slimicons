import assert from 'node:assert/strict';
import test from 'node:test';
import { normalize, toComponentName } from '../scripts/lib/icons.js';

const CANONICAL = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M3 12H21" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M4 4H8V8H4Z" fill="black"/>
</svg>
`;

const svg = (body, root = 'viewBox="0 0 24 24" fill="none"') =>
  `<svg ${root} xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

test('canonical input is left untouched', () => {
  const result = normalize(CANONICAL);
  assert.deepEqual(result.errors, []);
  assert.equal(result.svg, CANONICAL);
});

test('a Sketch export is flattened into the canonical format', () => {
  const result = normalize(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="24px" height="24px" viewBox="0 0 24 24" version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <title>example</title>
    <g id="example" stroke="none" fill="none" fill-rule="evenodd" stroke-width="1">
        <g id="Group" transform="translate(2, 2)" stroke="color(display-p3 0.000 0.000 0.000)" stroke-width="1.5">
            <line x1="0" y1="0" x2="20" y2="20" id="Line" stroke-linecap="round"></line>
            <path d="M0 0H4V4H0Z" id="Shape" fill="color(display-p3 0.000 0.000 0.000)" stroke="none"></path>
        </g>
    </g>
</svg>`);

  assert.deepEqual(result.errors, []);
  assert.equal(
    result.svg,
    `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<line x1="0" y1="0" x2="20" y2="20" transform="translate(2, 2)" stroke="black" stroke-width="1.5" stroke-linecap="round"/>
<path d="M0 0H4V4H0Z" transform="translate(2, 2)" fill="black" fill-rule="evenodd"/>
</svg>
`
  );
  assert.equal(normalize(result.svg).svg, result.svg, 'normalizing twice changes nothing');
});

test('a shape with no fill attribute and no fill="none" ancestor is filled, as browsers render it', () => {
  const result = normalize(svg('<path d="M0 0H4V4H0Z"/>', 'viewBox="0 0 24 24"'));
  assert.deepEqual(result.nodes, [['path', { d: 'M0 0H4V4H0Z', fill: 'black' }]]);
});

test('a <defs> that nothing draws is dropped, as in Sketch exports', () => {
  const result = normalize(
    svg(
      `<defs><path d="M0 0H4V4H0Z" id="path-1"></path></defs>
<g id="bell" stroke="none" fill="none" xlink:href="#path-1"><path d="M3 12H21" stroke="black" stroke-width="1.5"></path></g>`,
      'viewBox="0 0 24 24" xmlns:xlink="http://www.w3.org/1999/xlink"'
    )
  );
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.nodes, [['path', { d: 'M3 12H21', stroke: 'black', 'stroke-width': '1.5' }]]);
});

test('a <defs> the icon draws with is rejected', () => {
  const cases = [
    [svg('<defs><clipPath id="c"><path d="M0 0H4V4H0Z"/></clipPath></defs><path d="M3 12H21" stroke="black" clip-path="url(#c)"/>'), /uses a definition from <defs> \(#c\)/],
    [svg('<defs><path d="M3 12H21" id="p" stroke="black"/></defs><use href="#p"/>'), /uses a definition from <defs> \(#p\)/],
  ];
  for (const [source, expected] of cases) {
    const { errors } = normalize(source);
    assert.ok(errors.some((message) => expected.test(message)), `${source} → ${JSON.stringify(errors)}`);
  }
});

test('every spelling of black is accepted', () => {
  for (const color of ['black', '#000', '#000000', 'rgb(0, 0, 0)', 'currentColor', 'color(display-p3 0 0 0)']) {
    const result = normalize(svg(`<path d="M3 12H21" stroke="${color}"/>`));
    assert.deepEqual(result.errors, [], color);
    assert.equal(result.nodes[0][1].stroke, 'black', color);
  }
});

test('invalid icons are rejected with a reason', () => {
  const cases = [
    [svg('<path d="M3 12H21" stroke="#FF0000"/>'), /single-color/],
    [svg('<path d="M3 12H21" stroke="black"/>', 'viewBox="0 0 16 16"'), /viewBox must be "0 0 24 24"/],
    [svg('<mask id="m"><path d="M0 0"/></mask>'), /<mask> is not supported/],
    [svg('<path d="M3 12H21" stroke="black" style="mix-blend-mode:multiply"/>'), /attribute style=/],
    [svg('<g opacity="0.5"><path d="M3 12H21" stroke="black"/></g>'), /opacity on a <g>/],
    [svg('<path d="M3 12H21" stroke="none"/>'), /no visible shapes/],
    ['<div></div>', /root element must be <svg>/],
  ];
  for (const [source, expected] of cases) {
    const { errors } = normalize(source);
    assert.equal(errors.length, 1, `${source} → ${JSON.stringify(errors)}`);
    assert.match(errors[0], expected);
  }
});

test('file names map to component names', () => {
  assert.equal(toComponentName('x'), 'X');
  assert.equal(toComponentName('arrow-up-right'), 'ArrowUpRight');
  assert.equal(toComponentName('bar-chart-2'), 'BarChart2');
});
