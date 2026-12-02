---
name: adding-icons
description: Adds, replaces, renames or removes icons in the slimicons set. Checks names, normalizes the SVGs, reviews the rendered result, writes search tags and aliases in icons.json, and reports what changed. Use when SVG files are added to or changed in icons/, when asked to add, update or redraw icons, or when preparing a release that contains new or redrawn icons.
---

# Adding icons

An icon is two things that go in together: the SVG in `icons/` and its entry in `icons.json`. `icons.json` is the one place tags and aliases live, and it is what search and coding assistants use to find an icon, so an icon without an entry is not finished. `npm run check` refuses it, and this procedure is how to get it right the first time.

The rules themselves (SVG format, naming, tags and aliases, releasing) are in `AGENTS.md`. This file is the order to do things in and what to look for at each step.

## Checklist

```
- [ ] 1. List what is new, changed, renamed or removed
- [ ] 2. Check the names of new icons
- [ ] 3. npm run optimize
- [ ] 4. Render the icons and look at them
- [ ] 5. Write tags and aliases for every new icon; revisit them for redrawn ones
- [ ] 6. npm run optimize, then npm run check
- [ ] 7. Report
```

## 1. List what changed

If the SVGs were handed to you somewhere outside the repo, copy them into `icons/` first. Then:

```bash
git status --short icons icons.json           # uncommitted work, including brand-new files
git diff --name-status origin/main -- icons   # what the branch has already committed
```

Sort every file into new, changed, renamed or removed. A renamed or removed file changes the public API. Unless that was asked for explicitly, stop and confirm before going further.

SVGs normally come from the maintainer's Sketch file, where each icon is a 24×24 frame named with the icon's name. Raw exports are fine as they are; do not flatten or outline anything in the design tool first.

## 2. Check the names of new icons

For each new file, before anything else:

```bash
ls icons | grep <word>          # is there a family this belongs to?
grep -n '"<name>"' icons.json   # is this name already an alias of another icon?
```

- Follow the family's existing pattern (see Naming in `AGENTS.md`).
- A `-1` on a name that also exists without it (`bar-chart-1` beside `bar-chart`), or a double suffix such as `bar-chart-2-1`, means the design tool renamed the export because the name was taken. Do not commit it. Ask the maintainer which icon keeps the name. A deliberate numbered series (`bars-1`, `bars-2`) is fine.
- If the name is already an alias of another icon, do not take it. The alias is there because people who type that name expect the other icon: `settings` finds `gear`, so a new `settings.svg` would silently change what they get. Leave that file out, carry on with the rest, and put the question in your report with a name that fits the family (`sliders-horizontal`, say). Do not remove or move the alias to make the check pass.

## 3. Normalize

```bash
npm run optimize
```

Fix SVG problems first; each message names the file and the cause. Most are fixed by re-exporting, not by editing path data.

At this point `optimize` exits with an error like `"bell" has no tags`. That is expected: it has added an empty entry for each new icon and is telling you step 5 is still to do.

## 4. Render and look

Path data says nothing about whether an icon is right, and tags written from a file name are often wrong. Render the icons you are working on together with two or three neighbours from the same family. They appear in the order you list them:

```bash
npm run preview -- bell-off bell alert-circle
```

Open `dist/preview.html` with whatever browser tool is available and look at it. With no browser tool, headless Chrome can screenshot it to a file you can read:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
  --window-size=1400,900 --screenshot="$PWD/dist/preview.png" "file://$PWD/dist/preview.html"
```

For an icon built from another one, include the base glyph: `check` next to `check-circle`.

Check, against the neighbours:

- Stroke weight and corner style match.
- The icon sits inside the padding and looks the same size as its neighbours.
- It is drawn with strokes, not filled outlines.
- You can say in a few words what it depicts. If you cannot, the tags will be guesses: ask.

If something looks off, say so in the report. Do not edit path data to fix artwork unless asked.

`npm run check` rebuilds `dist/` and deletes the preview with it. Rerun `npm run preview` if you need it again.

## 5. Write tags and aliases

Open `icons.json` and fill in the entry for each new icon. The rules are under Tags and aliases in `AGENTS.md`; this is how to apply them.

**Tags.** Answer three questions from the rendered icon, most obvious answers first:

1. What does it depict? (`envelope`, `letter`)
2. What is it used for in an interface? (`inbox`, `contact`, `newsletter`)
3. What else would someone type to find it? (`message`, `send`)

Then read the entries of its family and reuse their vocabulary, so related icons are found by the same words:

```bash
grep -n '"calendar' icons.json
```

**Aliases.** Ask what this glyph is called in Lucide, Heroicons and Feather, and add those names when they differ from ours. Look the name up if you can; leave it out if you are not sure. Variants follow their siblings: `calendar-add` has `calendar-plus`, so `folder-add` has `folder-plus`.

Weak and strong, for a bell with a slash through it named `bell-off`:

```json
"bell-off": { "tags": ["bell", "off"], "aliases": [] }
"bell-off": { "tags": ["mute", "silent", "notifications off", "do not disturb", "unsubscribe", "alarm"], "aliases": ["bell-slash", "notifications-off"] }
```

**Redrawn icons.** Reread the existing entry against the new drawing. If the icon now depicts something else, the tags are wrong even though the check passes.

**Renamed or removed icons.** Rename or delete the entry in the same change. Consider keeping the old name as an alias of the renamed icon.

## 6. Verify

```bash
npm run optimize   # formats icons.json; must now exit cleanly
npm run check      # the same gate CI and publishing run
```

Both must pass before you report. If `check` rejects an alias as claimed twice or as shadowing a real icon, drop the alias; do not rename things to make room for it.

## 7. Report

Tell the maintainer, in this order:

- **New icons**, by name.
- **Redrawn icons**, by name, and whether any now depicts something different.
- **Renamed or removed icons**, flagged as breaking.
- **Naming questions** still open, and anything that looked off in step 4.
- **Which release this is**: new icons only is a minor version, redrawn artwork that keeps its meaning is a patch, and a rename, removal or change of meaning is a major.

Do not bump the version, tag or publish unless asked. When asked, follow Releasing in `AGENTS.md`, and write the release notes as a list of new and changed icon names, as earlier releases do.
