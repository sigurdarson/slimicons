// Search metadata for the icons: `icons.json` maps every icon name to the
// words people search for (tags) and the other names it goes by (aliases).
// Used by optimize.js and the tests.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './icons.js';

export const METADATA_FILE = path.join(ROOT, 'icons.json');

const TAG = /^[a-z0-9]+([ -][a-z0-9]+)*$/;
const ALIAS = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const KEYS = ['tags', 'aliases'];

/** @returns {{ metadata: Record<string, { tags: string[], aliases: string[] }>, source: string, problems: string[] }} */
export function readMetadata(file = METADATA_FILE) {
  if (!fs.existsSync(file)) return { metadata: {}, source: '', problems: [] };
  const source = fs.readFileSync(file, 'utf8');
  try {
    return { metadata: JSON.parse(source), source, problems: [] };
  } catch (error) {
    return { metadata: {}, source, problems: [`icons.json: not valid JSON: ${error.message}`] };
  }
}

const list = (values) => `[${(values ?? []).map((value) => JSON.stringify(value)).join(', ')}]`;

/** One icon per line, sorted by name, so diffs and reviews stay readable. */
export function serializeMetadata(metadata) {
  const lines = Object.keys(metadata)
    .sort()
    .map((name) => `  ${JSON.stringify(name)}: { "tags": ${list(metadata[name].tags)}, "aliases": ${list(metadata[name].aliases)} }`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** Add an empty entry for every icon that has none. Returns the names added. */
export function scaffoldMetadata(metadata, iconNames) {
  const added = iconNames.filter((name) => !(name in metadata));
  for (const name of added) metadata[name] = { tags: [], aliases: [] };
  return added;
}

/**
 * @param {Record<string, any>} metadata
 * @param {string[]} iconNames  Names of the files in icons/, without `.svg`.
 * @returns {string[]} Every problem found, as `icons.json: <message>`.
 */
export function validateMetadata(metadata, iconNames) {
  const problems = [];
  const report = (message) => problems.push(`icons.json: ${message}`);
  const icons = new Set(iconNames);
  const aliasOwner = new Map();

  for (const name of iconNames) {
    if (!(name in metadata)) report(`no entry for "${name}": run \`npm run optimize\` to add one, then give it tags`);
  }

  for (const [name, entry] of Object.entries(metadata)) {
    if (!icons.has(name)) {
      report(`"${name}" has no icons/${name}.svg: rename or remove the entry`);
      continue;
    }

    const isEntry = entry !== null && typeof entry === 'object' && KEYS.every((key) => Array.isArray(entry[key]));
    if (!isEntry || Object.keys(entry).some((key) => !KEYS.includes(key))) {
      report(`"${name}" must be { "tags": [...], "aliases": [...] } and nothing else`);
      continue;
    }

    if (entry.tags.length === 0) report(`"${name}" has no tags: add a few words people would search for`);

    for (const [index, tag] of entry.tags.entries()) {
      if (typeof tag !== 'string' || !TAG.test(tag)) {
        report(`"${name}" tag ${JSON.stringify(tag)} must be lowercase words separated by single spaces or hyphens`);
      } else if (entry.tags.indexOf(tag) !== index) {
        report(`"${name}" lists the tag "${tag}" twice`);
      } else if (tag === name) {
        report(`"${name}" does not need its own name as a tag`);
      } else if (entry.aliases.includes(tag)) {
        report(`"${name}" has "${tag}" as both a tag and an alias: keep the alias`);
      }
    }

    for (const alias of entry.aliases) {
      if (typeof alias !== 'string' || !ALIAS.test(alias)) {
        report(`"${name}" alias ${JSON.stringify(alias)} must be lowercase kebab-case, like an icon name`);
      } else if (icons.has(alias)) {
        report(`"${name}" alias "${alias}" is the name of another icon: an alias must not shadow a real icon`);
      } else if (aliasOwner.has(alias)) {
        report(`alias "${alias}" is claimed by both "${aliasOwner.get(alias)}" and "${name}": an alias must point at one icon`);
      } else {
        aliasOwner.set(alias, name);
      }
    }
  }

  return problems;
}
