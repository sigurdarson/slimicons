# Working on slimicons

slimicons is an icon set published to npm as React components. The SVG files in `icons/` are the only source of truth for the artwork, and everything that ships is generated from them. `icons.json` is the only source of truth for how each icon is found: its search tags and aliases. It is not in the npm package yet; it exists to feed the website's search and a manifest for coding assistants.

```
icons/*.svg            the icons, one file each, canonical format (see below)
icons.json             search tags and aliases for every icon (see below)
src/create-icon.js     the one hand-written runtime file shared by every component
scripts/lib/icons.js   reads, validates and normalizes icons/ (used by everything else)
scripts/lib/metadata.js  reads, validates and formats icons.json
scripts/optimize.js    rewrites icons/*.svg and icons.json into canonical format
scripts/build.js       generates dist/ (ESM, CJS, type definitions)
scripts/preview.js     writes dist/preview.html, a contact sheet for looking at icons
.claude/skills/        step-by-step procedures for agents (adding-icons)
test/                  node:test suites
dist/                  build output, gitignored, never edit or commit
```

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install. Needed once per checkout. |
| `npm run optimize` | Clean up every file in `icons/` in place and add an empty `icons.json` entry for each new icon. Run after adding or replacing SVGs. |
| `npm run check` | The full gate, same as CI: icons and `icons.json` valid and canonical, build, tests. Run before you say you are done. |
| `npm run build` | Generate `dist/` only. |
| `npm test` | Build, then run the tests. |
| `npm run preview` | Write `dist/preview.html` with every icon. Pass names to limit it: `npm run preview -- arrow-up x`. |

There is no lint or format step beyond these.

`npm ci` may warn that esbuild's install script was blocked. That is expected and the build works without it; do not approve install scripts to silence the warning.

## Adding icons

This is the short version. The full procedure, including how to write good tags and what to report afterwards, is the `adding-icons` skill in `.claude/skills/adding-icons/SKILL.md`. Follow it whenever SVGs are added, replaced, renamed or removed, including as part of a release. If your tooling does not load skills, read that file directly.

1. Put the SVG in `icons/` named in lowercase kebab-case, e.g. `icons/arrow-up-right.svg`. The file name is the public API: it becomes the `ArrowUpRight` export. Raw exports from Figma or Sketch are fine as they are.
2. Run `npm run optimize`. It strips editor metadata, flattens groups and rewrites the file into the canonical format. If it reports a problem, the message says which file and why; most are fixed in the design tool, not by editing the SVG.
3. Look at the result. Path data tells you nothing about whether an icon is right, so render it: `npm run preview -- arrow-up-right`, then open or screenshot `dist/preview.html`. It shows each icon at 24px and at 4× on the pixel grid. Compare against a couple of existing icons for stroke weight and optical size.
4. Fill in the entry `npm run optimize` added to `icons.json` (see Tags and aliases below). It exits with an error until every icon has tags; that error is the reminder, not a failure of the SVG.
5. Run `npm run check`.

Nothing else needs touching. There is no index, manifest or type file to update by hand; the tests fail if an icon is missing from any generated output.

Renaming or deleting a file in `icons/` renames or removes a public export, which breaks consumers. Only do it when asked, and say so plainly in the summary so it gets a major version. Rename or remove its `icons.json` entry in the same change.

## Icon format

`npm run optimize` produces this and `npm run check` enforces it:

```svg
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M5 12H19" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

- 24×24 viewBox, always. A different viewBox means the shape was exported instead of its frame; re-export rather than rescaling path data.
- Shapes only: `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`. Groups are removed and unused `<defs>` (Sketch adds one to some exports) are dropped. A group's `transform` is kept on each of its shapes, and path data is left exactly as exported, so two icons can be written differently and both be canonical. Masks, clip paths, gradients, `<use>`, `<style>` and inline `style` are rejected.
- One color. `stroke` and `fill` are `black` or absent; black is what the `color` prop replaces at runtime. Any other color is rejected.
- Two files with identical content are rejected, as are two file names that produce the same component name.

House style, which the tooling does not check, so check it by eye:

- Strokes are 1.5 wide with round caps and joins.
- Dots are drawn two ways: zero-length lines with a thicker stroke (`more-horizontal.svg`) or small filled circles (`message-dots.svg`). Match whichever the neighbouring icons in the same family use.
- Everything else is a stroke. Do not convert strokes to outlines: an outlined stroke is a filled shape that no longer follows the stroke weight. `x.svg` is the one leftover drawn that way.
- Artwork keeps roughly 3 units of padding inside the 24 grid.

## Tags and aliases

`icons.json` has one line per icon, sorted by name:

```json
"gear": { "tags": ["preferences", "options", "configuration", "config", "tools", "cogwheel"], "aliases": ["settings", "cog"] },
```

- **Tags** are what someone would type into a search box to find this icon: what it depicts, what it is used for, and synonyms. Lowercase, three to eight of them, most obvious first. Write them from the rendered icon, not from its name: `note` is a sticky note, `radio` is a broadcast signal, `camera-2` is a video camera.
- **Aliases** are other names for the same icon, written like an icon name. Their main job is to catch the name a person or a coding assistant already knows from Lucide, Feather or Heroicons: `settings` for `gear`, `trash-2` for `trash`, `file` for `document`, `image` for `photograph`. Only add an alias when the two icons mean the same thing.
- An alias resolves to exactly one icon. It cannot be claimed twice, and it cannot be the name of a real icon. That is why `close` has no `x` alias: `x` is the X logo. When a common name is taken or has no match in the set, leave it out; a wrong redirect is worse than none.
- A word is a tag or an alias for a given icon, not both. If it could stand in for the name, make it an alias.

`npm run optimize` keeps the file sorted and formatted; do not hand-format it.

## Naming

Follow what is already there before inventing a pattern. `ls icons | grep <word>` first.

- The object comes first, modifiers after: `calendar-add`, `folder-download`, `panel-left-close`.
- Recurring modifiers: `-add`, `-remove`, `-not-allowed`, `-open`, `-close`, `-small`, `-circle`.
- A `square-` prefix means the same glyph inside a rounded square: `square-bar-chart`.
- A numeric suffix numbers alternative drawings of the same idea: `camera` and `camera-2`, or a numbered series such as `bars-1`, `bars-2` and `volume-1`, `volume-2`.
- A suffix the design tool added because the name was taken is not a name: `-1` on a name that also exists without it (`bar-chart-1` beside `bar-chart`), or a double suffix like `bar-chart-2-1`. That is a naming conflict to resolve with the maintainer, not something to commit.

## Runtime and build

- `src/create-icon.js` is published unmodified in the ESM build, so keep its syntax at ES2018 or older and its only import `react`.
- Components take `size` (default 24) and `color` (default `currentColor`, so icons follow the surrounding text color) and pass everything else to the `<svg>`. Changing either default changes how every consumer's icons render; do not do it as a side effect of other work.
- `react` is a peer dependency and must stay one. Listing it under `dependencies` installs a second copy of React for consumers on a different major, and rendering then throws.
- Dev dependencies are deliberately few (`svgo` for parsing, `esbuild` for the CJS bundle, `react` and `react-dom` for tests). Ask before adding one.

## Releasing

Releases are cut by the maintainer. Do not bump `version`, tag, or publish unless asked.

When asked: new icons are a minor version, fixes to existing artwork or tooling are a patch, and a renamed or removed icon or a changed default is a major.

A release is a PR titled with the bare version (`2.1.0`, no `v`) that bumps `version` with `npm version <version> --no-git-tag-version`, with the release notes as its description. Merging it publishes: `.github/workflows/publish.yml` runs on every push to `main` and publishes to npm whenever the version in `package.json` is not on the registry yet. `npm run check` runs first through `prepack`, so a failing build does not ship. Because of this, a version bump on `main` is a release; never bump the version in a PR that is not meant to be one.

- Do not run `npm publish` by hand. The workflow authenticates with npm trusted publishing (no token exists anywhere) and npm attaches a provenance attestation tying the release to its commit. A local publish has neither.
- npm trusts the workflow by file name. Renaming or moving `publish.yml` breaks publishing until the trusted publisher in the package settings on npmjs.com is changed to match.
- The git tag and GitHub release, named with the same bare version, are still created by hand after the publish.

## Outside this repo

The slimicons.com website lives in a separate repository and currently keeps its own copy of the SVGs plus the search tags for each icon. Adding an icon here does not put it on the site, and the two sets have drifted. If a task involves the site, ask which copy is authoritative before syncing in either direction.
