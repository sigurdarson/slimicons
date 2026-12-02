# Working on slimicons

slimicons is an icon set published to npm as React components. The SVG files in `icons/` are the only source of truth: everything that ships is generated from them.

```
icons/*.svg            the icons, one file each, canonical format (see below)
src/create-icon.js     the one hand-written runtime file shared by every component
scripts/lib/icons.js   reads, validates and normalizes icons/ (used by everything else)
scripts/optimize.js    rewrites icons/*.svg into canonical format
scripts/build.js       generates dist/ (ESM, CJS, type definitions)
scripts/preview.js     writes dist/preview.html, a contact sheet for looking at icons
test/                  node:test suites
dist/                  build output, gitignored, never edit or commit
```

## Commands

| Command | What it does |
| --- | --- |
| `npm ci` | Install. Needed once per checkout. |
| `npm run optimize` | Clean up every file in `icons/` in place. Run after adding or replacing SVGs. |
| `npm run check` | The full gate, same as CI: icons valid and canonical, build, tests. Run before you say you are done. |
| `npm run build` | Generate `dist/` only. |
| `npm test` | Build, then run the tests. |
| `npm run preview` | Write `dist/preview.html` with every icon. Pass names to limit it: `npm run preview -- arrow-up x`. |

There is no lint or format step beyond these.

## Adding icons

1. Put the SVG in `icons/` named in lowercase kebab-case, e.g. `icons/arrow-up-right.svg`. The file name is the public API: it becomes the `ArrowUpRight` export. Raw exports from Figma or Sketch are fine as they are.
2. Run `npm run optimize`. It strips editor metadata, flattens groups and rewrites the file into the canonical format. If it reports a problem, the message says which file and why; most are fixed in the design tool, not by editing the SVG.
3. Look at the result. Path data tells you nothing about whether an icon is right, so render it: `npm run preview -- arrow-up-right`, then open or screenshot `dist/preview.html`. It shows each icon at 24px and at 4× on the pixel grid. Compare against a couple of existing icons for stroke weight and optical size.
4. Run `npm run check`.

Nothing else needs touching. There is no index, manifest or type file to update by hand; the tests fail if an icon is missing from any generated output.

Renaming or deleting a file in `icons/` renames or removes a public export, which breaks consumers. Only do it when asked, and say so plainly in the summary so it gets a major version.

## Icon format

`npm run optimize` produces this and `npm run check` enforces it:

```svg
<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
<path d="M5 12H19" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

- 24×24 viewBox, always. A different viewBox means the shape was exported instead of its frame; re-export rather than rescaling path data.
- Shapes only: `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`. Groups are flattened and unused `<defs>` (Sketch adds one to some exports) are dropped. Masks, clip paths, gradients, `<use>`, `<style>` and inline `style` are rejected.
- One color. `stroke` and `fill` are `black` or absent; black is what the `color` prop replaces at runtime. Any other color is rejected.
- Two files with identical content are rejected, as are two file names that produce the same component name.

House style, which the tooling does not check, so check it by eye:

- Strokes are 1.5 wide with round caps and joins.
- Dots are drawn two ways: zero-length lines with a thicker stroke (`more-horizontal.svg`) or small filled circles (`message-dots.svg`). Match whichever the neighbouring icons in the same family use.
- Everything else is a stroke. Do not convert strokes to outlines: an outlined stroke is a filled shape that no longer follows the stroke weight. `x.svg` is the one leftover drawn that way.
- Artwork keeps roughly 3 units of padding inside the 24 grid.

## Naming

Follow what is already there before inventing a pattern. `ls icons | grep <word>` first.

- The object comes first, modifiers after: `calendar-add`, `folder-download`, `panel-left-close`.
- Recurring modifiers: `-add`, `-remove`, `-not-allowed`, `-open`, `-close`, `-small`, `-circle`.
- A `square-` prefix means the same glyph inside a rounded square: `square-bar-chart`.
- A numeric suffix is an alternative drawing of the same idea: `bar-chart-2`, `camera-2`. A trailing `-1` or a double suffix like `bar-chart-2-1` means the design tool renamed an export because the name was taken. That is a naming conflict to resolve with the maintainer, not a name to commit.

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
