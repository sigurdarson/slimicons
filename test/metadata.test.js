import assert from 'node:assert/strict';
import test from 'node:test';
import { loadIcons } from '../scripts/lib/icons.js';
import { readMetadata, scaffoldMetadata, serializeMetadata, validateMetadata } from '../scripts/lib/metadata.js';

const entry = (tags = ['one'], aliases = []) => ({ tags, aliases });

test('icons.json describes every icon and is in canonical format', () => {
  const { metadata, source, problems } = readMetadata();
  const names = loadIcons().icons.map((icon) => icon.name);
  assert.deepEqual([...problems, ...validateMetadata(metadata, names)], []);
  assert.equal(serializeMetadata(metadata), source, 'run `npm run optimize`');
});

test('entries are written one per line, sorted by name', () => {
  assert.equal(
    serializeMetadata({ trash: entry(['bin', 'remove'], ['delete']), bell: entry(['alarm']) }),
    '{\n  "bell": { "tags": ["alarm"], "aliases": [] },\n  "trash": { "tags": ["bin", "remove"], "aliases": ["delete"] }\n}\n'
  );
});

test('a new icon gets an empty entry, which is then reported until it has tags', () => {
  const metadata = { bell: entry() };
  assert.deepEqual(scaffoldMetadata(metadata, ['bell', 'moon']), ['moon']);
  assert.deepEqual(metadata.moon, { tags: [], aliases: [] });
  assert.match(validateMetadata(metadata, ['bell', 'moon'])[0], /"moon" has no tags/);
});

test('entries out of step with icons/ are rejected', () => {
  assert.match(validateMetadata({}, ['bell'])[0], /no entry for "bell"/);
  assert.match(validateMetadata({ bell: entry(), gone: entry() }, ['bell'])[0], /"gone" has no icons\/gone\.svg/);
});

test('malformed entries are rejected with a reason', () => {
  const cases = [
    [{ bell: { tags: ['alarm'] } }, /must be \{ "tags"/],
    [{ bell: { ...entry(), description: 'A bell' } }, /must be \{ "tags"/],
    [{ bell: entry(['Alarm']) }, /must be lowercase words/],
    [{ bell: entry(['alarm', 'alarm']) }, /lists the tag "alarm" twice/],
    [{ bell: entry(['bell']) }, /does not need its own name as a tag/],
    [{ bell: entry(['ring'], ['ring']) }, /both a tag and an alias/],
    [{ bell: entry(['ring'], ['Notification Bell']) }, /must be lowercase kebab-case/],
  ];
  for (const [metadata, expected] of cases) {
    const problems = validateMetadata(metadata, ['bell']);
    assert.equal(problems.length, 1, JSON.stringify(problems));
    assert.match(problems[0], expected);
  }
});

test('an alias points at exactly one icon and never shadows a real one', () => {
  const names = ['close', 'trash', 'x'];
  const base = { close: entry(), trash: entry(), x: entry() };

  assert.match(
    validateMetadata({ ...base, close: entry(['cancel'], ['x']) }, names)[0],
    /alias "x" is the name of another icon/
  );
  assert.match(
    validateMetadata({ ...base, close: entry(['cancel'], ['remove']), trash: entry(['bin'], ['remove']) }, names)[0],
    /alias "remove" is claimed by both "close" and "trash"/
  );
});
