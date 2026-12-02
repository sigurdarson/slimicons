// Shared icon pipeline: read `icons/*.svg`, validate, and normalize to the
// canonical format. Used by optimize.js, build.js, preview.js and the tests.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { optimize } from 'svgo';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const ICONS_DIR = path.join(ROOT, 'icons');

export const SIZE = 24;
const ROOT_OPEN = `<svg width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" xmlns="http://www.w3.org/2000/svg">`;

const FILE_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*\.svg$/;

const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon']);

// Removed without complaint: editor metadata that carries no geometry.
const IGNORED_ELEMENTS = new Set(['title', 'desc', 'metadata']);

// Attribute order in the canonical output. Anything not listed is an error.
const ATTR_ORDER = [
  'x', 'y', 'width', 'height', 'rx', 'ry', 'cx', 'cy', 'r', 'x1', 'y1', 'x2', 'y2', 'points', 'd',
  'transform',
  'fill', 'fill-rule', 'fill-opacity',
  'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
];
const ALLOWED_ATTRS = new Set(ATTR_ORDER);

// Presentation attributes a shape inherits from the <svg> or <g> around it.
const INHERITED = ATTR_ORDER.filter((name) => name.startsWith('fill') || name.startsWith('stroke'));

// Dropped silently wherever they appear.
const isNoiseAttr = (name) =>
  name === 'id' || name === 'class' || name === 'version' || name === 'clip-rule' ||
  name.startsWith('xmlns') || name.startsWith('xml:') || name.startsWith('data-') ||
  name.includes(':');

const BLACK = new Set(['black', '#000', '#000000', 'rgb(0,0,0)', 'currentcolor']);
const P3_BLACK = /^color\(display-p3 0(\.0+)? 0(\.0+)? 0(\.0+)?\)$/;

function normalizePaint(value, attr, errors) {
  const v = value.trim().toLowerCase();
  if (v === 'none' || v === 'transparent') return 'none';
  if (BLACK.has(v.replace(/\s+/g, '')) || P3_BLACK.test(v.replace(/\s+/g, ' '))) return 'black';
  errors.push(`${attr}="${value}" is not allowed: icons are single-color, use black (it becomes the \`color\` prop)`);
  return 'black';
}

const elementsOf = (node) => node.children.filter((child) => child.type === 'element');

const definedIds = (node) =>
  elementsOf(node).flatMap((child) => [...(child.attributes.id ? [child.attributes.id] : []), ...definedIds(child)]);

// Ids that something renders with: <use href="#id"> or any attribute holding
// url(#id), such as fill, stroke, mask, clip-path and filter. An href on any
// other element (Sketch puts one on its outer <g>) draws nothing.
function referencedIds(node, found = new Set()) {
  for (const child of elementsOf(node)) {
    for (const [attr, value] of Object.entries(child.attributes)) {
      for (const match of value.matchAll(/url\(\s*['"]?#([^'")\s]+)/g)) found.add(match[1]);
      if (child.name === 'use' && (attr === 'href' || attr === 'xlink:href')) found.add(value.replace(/^#/, ''));
    }
    referencedIds(child, found);
  }
  return found;
}

function parse(svg) {
  let ast;
  optimize(svg, {
    plugins: [{ name: 'capture', fn: (root) => { ast = root; return null; } }],
  });
  return ast;
}

/**
 * Normalize one SVG (raw Figma/Sketch export or already canonical) into the
 * canonical format.
 *
 * @returns {{ svg: string, nodes: Array<[string, Record<string, string>]>, errors: string[] }}
 *   `nodes` are the flattened shapes; `errors` is empty when the icon is valid.
 */
export function normalize(source) {
  const errors = [];
  const nodes = [];

  let ast;
  try {
    ast = parse(source);
  } catch (error) {
    return { svg: '', nodes, errors: [`not valid SVG: ${error.message.split('\n')[0]}`] };
  }

  const root = ast.children.find((child) => child.type === 'element');
  if (!root || root.name !== 'svg') {
    return { svg: '', nodes, errors: ['root element must be <svg>'] };
  }

  const { viewBox, width, height } = root.attributes;
  const box = viewBox
    ? viewBox.trim().split(/[\s,]+/).map(Number).join(' ')
    : `0 0 ${parseFloat(width)} ${parseFloat(height)}`;
  if (box !== `0 0 ${SIZE} ${SIZE}`) {
    errors.push(`viewBox must be "0 0 ${SIZE} ${SIZE}" (found "${viewBox ?? `${width}x${height}`}"): export the ${SIZE}×${SIZE} frame, not the shape`);
  }

  const references = referencedIds(root);

  const inheritedFrom = (attributes, parent) => {
    const context = { ...parent };
    for (const name of INHERITED) {
      if (attributes[name] !== undefined) context[name] = attributes[name];
    }
    if (attributes.transform) {
      context.transform = [parent.transform, attributes.transform].filter(Boolean).join(' ');
    }
    return context;
  };

  const visit = (element, context) => {
    for (const child of element.children) {
      if (child.type !== 'element') continue;
      const { name, attributes } = child;

      if (IGNORED_ELEMENTS.has(name)) continue;

      // <defs> never renders by itself. Sketch emits one holding a path that
      // nothing draws; only definitions the icon actually uses are a problem.
      if (name === 'defs') {
        const used = definedIds(child).filter((id) => references.has(id));
        if (used.length) {
          errors.push(`uses a definition from <defs> (#${used.join(', #')}): masks, clips, gradients and <use> are not supported, simplify the layer in the design tool`);
        }
        continue;
      }

      if (name === 'g') {
        if (attributes.opacity !== undefined) {
          errors.push('opacity on a <g> is not supported: flatten the group in the design tool');
        }
        visit(child, inheritedFrom(attributes, context));
        continue;
      }

      if (!SHAPES.has(name)) {
        errors.push(`<${name}> is not supported (allowed: ${[...SHAPES].join(', ')}): remove or simplify that layer in the design tool (do not outline strokes)`);
        continue;
      }

      const merged = inheritedFrom(attributes, context);
      for (const [attr, value] of Object.entries(attributes)) {
        if (INHERITED.includes(attr) || attr === 'transform' || isNoiseAttr(attr)) continue;
        if (!ALLOWED_ATTRS.has(attr)) {
          errors.push(`attribute ${attr}="${value}" on <${name}> is not supported`);
          continue;
        }
        merged[attr] = value;
      }

      // Resolve paint. SVG defaults are fill=black and stroke=none; the
      // canonical root carries fill="none", so "none" fills are left implicit.
      const fill = normalizePaint(merged.fill ?? 'black', 'fill', errors);
      const stroke = normalizePaint(merged.stroke ?? 'none', 'stroke', errors);
      for (const attr of Object.keys(merged)) {
        if (attr.startsWith('fill') && fill === 'none') delete merged[attr];
        if (attr.startsWith('stroke') && stroke === 'none') delete merged[attr];
      }
      if (fill !== 'none') merged.fill = fill;
      if (stroke !== 'none') merged.stroke = stroke;
      if (merged['fill-rule'] === 'nonzero') delete merged['fill-rule'];

      if (fill === 'none' && stroke === 'none') continue; // invisible shape

      const ordered = {};
      for (const attr of ATTR_ORDER) {
        if (merged[attr] !== undefined) ordered[attr] = String(merged[attr]).trim().replace(/\s+/g, ' ');
      }
      nodes.push([name, ordered]);
    }
  };

  // The root's own presentation attributes are inherited like a group's.
  const rootContext = inheritedFrom(root.attributes, {});
  delete rootContext.transform;
  visit(root, rootContext);

  if (nodes.length === 0 && errors.length === 0) errors.push('icon has no visible shapes');

  return { svg: serialize(nodes), nodes, errors };
}

const escapeAttr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function serialize(nodes) {
  const lines = nodes.map(([tag, attrs]) => {
    const pairs = Object.entries(attrs).map(([name, value]) => `${name}="${escapeAttr(value)}"`);
    return `<${[tag, ...pairs].join(' ')}/>`;
  });
  return [ROOT_OPEN, ...lines, '</svg>', ''].join('\n');
}

/** `arrow-up-right` → `ArrowUpRight` */
export const toComponentName = (name) =>
  name.replace(/(^|-)([a-z0-9])/g, (_, __, char) => char.toUpperCase());

/**
 * Read and normalize every icon in `icons/`.
 *
 * @returns {{ icons: Array<{ name: string, componentName: string, file: string, source: string, svg: string, nodes: Array }>, problems: string[] }}
 *   `problems` lists every validation failure as `icons/<file>: <message>`.
 */
export function loadIcons(dir = ICONS_DIR) {
  const problems = [];
  const icons = [];
  const byComponent = new Map();
  const byContent = new Map();

  const files = fs.readdirSync(dir).filter((file) => !file.startsWith('.')).sort();

  for (const file of files) {
    const label = `icons/${file}`;
    if (!FILE_NAME.test(file)) {
      problems.push(`${label}: file name must be lowercase kebab-case ending in .svg and start with a letter (e.g. arrow-up-right.svg)`);
      continue;
    }

    const name = file.slice(0, -'.svg'.length);
    const componentName = toComponentName(name);
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    const { svg, nodes, errors } = normalize(source);
    problems.push(...errors.map((message) => `${label}: ${message}`));

    if (byComponent.has(componentName)) {
      problems.push(`${label}: component name ${componentName} collides with icons/${byComponent.get(componentName)}`);
    }
    byComponent.set(componentName, file);

    if (errors.length === 0) {
      if (byContent.has(svg)) {
        problems.push(`${label}: identical to icons/${byContent.get(svg)}: remove the duplicate (stray export?)`);
      }
      byContent.set(svg, file);
    }

    icons.push({ name, componentName, file, source, svg, nodes });
  }

  return { icons, problems };
}

/** Print problems and exit non-zero if there are any. */
export function failOn(problems) {
  if (problems.length === 0) return;
  console.error(`\n${problems.length} problem${problems.length === 1 ? '' : 's'} found:\n`);
  for (const problem of problems) console.error(`  ✖ ${problem}`);
  console.error('');
  process.exit(1);
}
