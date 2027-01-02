# SUSP.OS — Agent Guidance

SUSP.OS is a suspension tuning calculator for Forza Horizon, Forza Motorsport and
BeamNG.drive: car stats and a handling target in, springs, dampers, anti-roll bars,
alignment, brakes and differential out. It is one static page, `index.html`, live at
solocandy.github.io/susp-os. This file is for any coding agent; `CLAUDE.md` imports it.

## Commands

```bash
node tests/tests-docs.js                     # docs vs code: run after any docs change
f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]   # every suite, as CI runs them
node tests/browser/smoke.mjs                 # page renders in every tier and game (needs Playwright)
```

No linter, type checker or build. The suites check the physics code and the docs against
each other, not tunes against the game, and need no install. The browser smoke test proves the
page renders without errors in every tier and game, not that it renders correctly; it needs
`npm install --no-save playwright && npx playwright install chromium` once. A UI change is still only verified by looking at it in a browser.
`docs/CODE_MAP.md`'s "Testing reality" has what each suite can and cannot prove.

## How work lands

- One feature branch per change, merged to `main` by pull request. CI (`.github/workflows/tests.yml`)
  runs every `tests/*.js` on each PR.
- **Merging to `main` publishes the live site**, so only the owner merges or approves a merge.
  `main` requires the `test` and `smoke` checks. Merge commits only.
- **Existing saves, backups and share codes must keep loading.** A format change ships with a
  migration and a test on old data.
- Commit subjects name the area first: `VISUALS guide: the cards, need-based skipping, and
  their catalogue`.
- **Before committing or opening a PR, `git fetch origin main` and check you're not
  behind.** PRs land mid-session.
- Design specs and implementation plans go in `docs/superpowers/` (`specs/`, `plans/`,
  `research/`), dated. Don't put plan files at the repo root: `.gitignore` covers
  only a few old ones by name.
- Speeds in mph when talking to the owner.

## After a major change, update the docs in the same commit

New feature, renamed or removed control, changed range or limit, new calibration
constant, new balance mode: the docs are part of the change, not a follow-up.
Most of the drift lives in `docs/`, not the README.

| Changed | Update |
|---|---|
| Slider range / mechanism / tier gating | `docs/SLIDERS.md`; a tier change also goes in TUTORIALS.md's "What each tier adds" |
| Hz / spring / damper solve math, calibration constants | `docs/PHYSICS.md` |
| Balance contributor formulas or signs | `docs/FORMULAS.md` |
| Camber / toe / caster | `docs/ALIGNMENT.md` |
| Share-code fields or ids | `docs/CODEC.md` — ids are permanent, retire, never reuse |
| localStorage keys, persisted shapes, backup format | `docs/PERSISTENCE.md` |
| Factory presets, `PRESET_DESC`, `BUILD_PRESET_MAP` | `docs/PRESETS.md` |
| `zone-*` ids, components, file structure, anything that *looks* dead but isn't | `docs/CODE_MAP.md` |
| Tutorial steps or their text, triggers, gating, `TutorialPanel`, what each tier adds | `docs/TUTORIALS.md` |
| ⓘ hint text, correction tips, other inline guidance | `docs/HINTS.md` |
| VISUALS groups, scales, bands, markers, colours | `docs/VISUALS.md` |
| A limitation found, or a design deliberately rejected | `docs/KNOWN_ISSUES.md` — only what is still true |
| A bug fixed, or a behaviour deliberately changed | `docs/HISTORY.md` |
| Forza click ceilings, the one-line tier summary, the docs list | `README.md` — keep it brief; detail goes in `docs/` |

`tests/tests-docs.js` reads `index.html` and `docs/` and fails when a stated fact no
longer matches the code. Run it after any docs change, and after touching the codec,
`sanitizeTune`, storage keys, the `open` state, or a slider range. It guards names, ids,
keys, enum indices and numeric bounds — **not prose**, which still needs a reader.

Adding a slider with a `sanitizeTune` clamp? Mark its SLIDERS.md row with
`<!--@range fe.yourField-->` so its range gets checked. Markdown renders the
marker as nothing.

## Habits worth keeping

- **Record *why* something non-obvious stays.** CODE_MAP's
  "intentionally-retained legacy" section exists so the next audit doesn't delete
  load-bearing code.
- **Don't put line numbers in docs, or any count that will drift.** Reference
  identifiers instead. This file once described `index.html` as a ~6,600-line file
  until it was nearly a thousand lines past that, which is the whole argument in
  one example.
- **When you correct a fact in one doc, grep the phrase across all of them.**
  Every multi-file error found so far was one claim living in two or three places
  where the fix reached only one. `tests-docs.js` catches the structured cases;
  this habit catches the rest.

## Downstream: the BeamNG helper reads this file

`../beamng-helper` (an in-game BeamNG mod, a sibling checkout) generates its `solver.js` by
slicing `index.html` by marker string and calls the codec and pure-physics functions directly.
Renaming those markers, renaming or re-signaturing an exported function, or changing a
share-code id it writes breaks it. The marker list, the export list and the ids are in that
project's `AGENTS.md` ("The SUSP.OS coupling"). After a change to the physics, the codec or
those markers, run `../parity.sh --sync` from here (or `npm run extract && npm test` in the
helper) and commit the regenerated `solver.js` there. Merge the PR here first, then the helper's:
its CI compares `solver.js` with this repo's `main`. If the helper can't follow yet, note
the gap in its `PLAN.md`. If `../beamng-helper` isn't checked out beside this repo (a cloud
agent, an outside contributor), say in the PR that the change touches the helper's coupling;
don't skip it silently. The helper's own CI checks it against `main` daily.

## Downstream: GEAR.OS shares the tyre parser

`../gear-os` (the gear ratio calculator) reads tyre sizes with a copy of `parseTyreRaw`. Its
`tests-parity.js` compares the two, through `parseTyre` as well; this repo's CI runs it on every
PR here (the `gear-os-parity` job in `tests.yml`), and gear-os runs it on its own PRs.
Changing what `parseTyreRaw` accepts or returns breaks that check: make the same change in
GEAR.OS's `parseTyre`, or record the divergence in its `docs/KNOWN_ISSUES.md`.

## Navigating `index.html`

One file, many thousands of lines, with all JS/JSX/styles inline and no build
step — deliberate, for zero-friction static hosting. Search for a symbol, constant or
string rather than reading large ranges: function names are unique and the banner
comments (`── section name ──`) exist to be searched for. Start from
`docs/CODE_MAP.md`'s "Region order" and "Pure physics entry points" rather than
searching blind.
