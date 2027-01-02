# Car-folder garage Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#95. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The garage holds cars (folders) and builds that carry the chassis they were made on, so a
build loads directly on its own car and through LOAD CODE's matching on any other; DECODE can save
into it.

**Architecture:** Every garage rule is a pure module-scope function under a new
`// ── GARAGE folders ──` banner, right after `parseBackup` and before the `// Auto-tags: DERIVED`
comment, so a Node suite can slice and drive it: the record shapes, the v2 → v3 migration, a
reducer for every garage action, the load decision, the codes. App keeps the records in
`suspos_garage_v3` and the current car in `suspos_car_v1`, and the panel, DECODE and SHARE call the
pure functions. A build on another chassis is staged into the existing LOAD CODE picker.

**Tech Stack:** single-file `index.html` (React 18 + in-browser Babel, no build), Node test suites
that slice `index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-15-car-folder-garage-design.md`

## Global Constraints

- Work on branch `car-folder-garage` (exists, holds the design). Never commit to `main`.
- `git fetch origin main` before every commit; merge `origin/main` in if behind.
- Docs change in the same commit as the behaviour they describe (AGENTS.md table).
- Run `node tests/tests-docs.js` after any docs change, and every suite before each commit:
  `f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]`.
- New code stays outside the BeamNG helper's sliced regions (`// ── colour meanings ──`..`const
  arbRowMeta=`, `const DEF_CH=`..`const BRAKE_BIAS_SCALE=`, `const GAME_MODE_ENC=`..`const
  CODEC_FIELDS=`, `const CODEC_FIELDS=`..`const useTwoTap=`). `mergeTune`, `encodeTune`,
  `decodeTune`, `sanitizeTune` and the codec ids do not change. Run `../parity.sh` before finishing.
- `suspos_garage_v2` is never written again (read-only migration source); `heritage/` never edited.
- Kinds: `'car'`, `'build'`, `'dna'`, `'empty'` — stored on the record as `kind`.
- Record shapes (spec §1), exactly:
  `car {id, kind:'car', name, ch, tier?, tags, notes, createdAt, updatedAt}`;
  `build {id, kind:'build', name, carId, madeOn?, fe, dr, dna?, tier?, tags, notes, createdAt, updatedAt}`
  (`carId` is a car's id or `null`); `dna {id, kind:'dna', name, dna, tags, notes, createdAt, updatedAt}`;
  `empty {id, kind:'empty', name, tags, notes, createdAt, updatedAt}`.
- Speeds in mph; copy in the house style (HINTS.md quotes every new string).

## The plan's calls (the spec was silent)

1. **Deleting a car keeps its builds**, moved to BUILDS with their `madeOn` (spec anti-goal: losing
   a saved thing). Two taps, as today.
2. **Loading a build on another car unticks CHASSIS** in LOAD CODE's ticks (`importSel.ch=false`),
   which persist for the session like any tick.
3. **TO GARAGE and DECODE's build names** stay `Imported {date}` / `Decoded {date}` by default.
4. **A car's card shows its chassis chips; a build row its build chips** (today's `autoTagsOf`, fed
   the part each record holds).
5. **The new suite is `tests/tests-garage-folders.js`**; `tests-garage.js` keeps the auto-tag tests.

## Review Focus

1. **Splitting a v2 car entry into a car and a build makes a new id that collides** with another
   entry's (ids are `Date.now()` stamps, so neighbours are close). Expect every id unique after
   migration and after a RESTORE merge. *Test: Task 1, `ids stay unique`.*
2. **Deleting the current car.** Expect `currentCarId` cleared and its builds kept, moved to BUILDS
   with their `madeOn`. *Test: Task 2, `deleting a car keeps its builds`.*
3. **A build saved on this car, then a MEASURE reading or one chassis value edited.** Expect LOAD to
   go through matching (the chassis part differs), and back to a direct load once the chassis
   matches `madeOn` again. *Test: Task 3, `load decision follows the chassis part`.*
4. **The migration effect running twice** (a reload before the write, two tabs). Expect the second
   run to change nothing and `suspos_garage_v2` left as it was. *Test: Task 1, `migration is
   idempotent`.*
5. **RESTORE replacing CARS while the current car is among the replaced.** Expect `currentCarId`
   cleared when its id is gone, and builds whose `carId` is gone moved to BUILDS, never orphaned.
   *Test: Task 6, `restore never orphans`.*

---

### Task 0: Branch

- [ ] **Step 1:** In `susp-os`, `git status` is clean and `git branch --show-current` prints
  `car-folder-garage`. `git fetch origin main`; merge `origin/main` if behind.

### Task 1: Records, migration, backup parsing

**Files:**
- Modify: `index.html` (new `// ── GARAGE folders ──` block after `parseBackup`; `parseBackup`)
- Create: `tests/tests-garage-folders.js`

**Interfaces:**
- Produces:
  - `normalizeRecord(raw) → record` — the one choke point for anything entering v3 (as
    `normalizeEntry` is for v2): fills `tags`/`notes`/dates, keeps `kind`, runs `migrateEntry`'s
    chassis/fe/dr conversion on `ch` (car) and on `madeOn`+`fe`+`dr` (build), drops a `madeOn` that
    is not an object.
  - `migrateGarageV2(entries: v2Entry[]) → record[]` — spec §7. Car entry → car (keeps the entry's
    id) + build (`carId` = car id, `madeOn` = its `ch`, same name/tier/tags/notes/dates, `dna` if
    present). Chassis → car. Build-only → build with `carId:null`, no `madeOn`. dna → dna record.
    Empty → empty record. Order kept; the build follows its car.
  - `uniqueIds(records) → record[]` — bumps any repeated id by +1 until free; never changes the
    first holder of an id.
  - `parseBackup(parsed) → record[] | null` — now returns v3 records: `{version:3, records}` →
    `normalizeRecord` each; `{version:2, entries}` → `migrateGarageV2`; `{garage, builds}` →
    `migrateGarageV2(unifyLegacy(…))`; then `uniqueIds`. Anything else → `null`.
  - `GARAGE_V3_KEY='suspos_garage_v3'`.

- [ ] **Step 1: Write the failing tests** in `tests/tests-garage-folders.js`. Build the module the
  way `tests/tests-match.js` does (its slices up to the codec, plus
  `slice('// ── GARAGE entry model', '// Auto-tags: DERIVED')`, returning the names above and
  `normalizeEntry`, `migrateEntry`, `kindOf`, `partDiffers`, `encodeTune`, `decodeTune`,
  `sanitizeTune`, `carriesOf`, `CARRY_BIT`, `DEF_CH`, `DEF_FE`, `DEF_DR`, each guarded by `typeof`
  so a missing one reports by name). Tests:
  - `car entry splits into a car and its build`: v2 `{id:1700000000000, name:'Supra', ch:{weight:3300},
    fe:{rideStiffness:2.4}, dr:{buildType:'track'}, tier:'pro', tags:['a'], notes:'n', createdAt:1,
    updatedAt:2}` → two records; car `{id:1700000000000, kind:'car', name:'Supra', tier:'pro',
    tags:['a'], notes:'n', createdAt:1, updatedAt:2}` with `ch.weight===3300`; build `{kind:'build',
    carId:1700000000000, name:'Supra'}` with `madeOn.weight===3300`, `fe.rideStiffness===2.4`,
    `dr.buildType==='track'`, same tier/tags/notes/dates, and an id ≠ the car's.
  - `chassis-only becomes an empty car`, `build-only becomes a generic build without madeOn`
    (`carId===null`, `!('madeOn' in b)`), `dna stays dna` (`kind:'dna'`, `dna` deep-equal),
    `empty stays a delete-only record` (`kind:'empty'`, name and notes kept).
  - `ids stay unique`: three v2 car entries with ids `n, n+1, n+2` → every record id distinct, and
    the cars keep `n, n+1, n+2`.
  - `migration is idempotent`: `migrateGarageV2(v2)` deep-equals a second call on the same input,
    and the input array is unchanged (`JSON.stringify` before and after).
  - `parseBackup reads v3, v2 and legacy files`: a `{version:3, records}` file round-trips through
    `JSON.parse(JSON.stringify(…))` to deep-equal records; a `{version:2, entries}` file equals
    `migrateGarageV2` of its entries; a `{garage:[{id:1,name:'g',ch:{}}], builds:[{id:2,name:'b',
    fe:{},dr:{}}]}` file gives one car and one generic build; `parseBackup([])` and
    `parseBackup({})` are `null`.
- [ ] **Step 2:** `node tests/tests-garage-folders.js` → FAIL, "not defined: normalizeRecord, …".
- [ ] **Step 3:** Implement the four functions and the constant in the new block. Update
  `parseBackup` as above (its callers are rewired in Task 6; until then RESTORE's kind counts read
  `kind` via `kindOf`, so make `kindOf` return `e.kind` when it is one of the four kinds, before its
  payload rules).
- [ ] **Step 4:** the suite passes; every suite passes (`tests-share.js` and `tests-garage.js`
  still read the v2 helpers).
- [ ] **Step 5:** Commit `Garage folders: v3 records, the v2 migration, and backup parsing`.

### Task 2: The store, the current car, and every garage action

**Files:**
- Modify: `index.html` (GARAGE folders block; App's garage state and actions)
- Modify: `tests/tests-garage-folders.js`
- Docs: `docs/PERSISTENCE.md` (the v3 key and record shapes replace "The garage entry" section's
  shape table; `suspos_car_v1`; v2 read-only; the migration), `docs/CODE_MAP.md` (banner, names)

**Interfaces:**
- Consumes: Task 1's names.
- Produces:
  - `garageReduce(records, action, now) → {records, currentCarId?}` — pure; `currentCarId` present
    only when the action changes it. Actions:
    - `{type:'saveBuild', name, fe, dr, ch, dna?, tier, carId}` → prepends a build with
      `madeOn:ch`, `carId` (null allowed).
    - `{type:'saveCar', name, ch, fe, dr, dna?, tier}` → prepends a car and its first build
      (`madeOn:ch`); returns `currentCarId` = the new car's id.
    - `{type:'updateCar', id, ch, tier}` → the car's `ch`, `tier`, `updatedAt`; builds untouched.
    - `{type:'rewriteBuild', id, fe, dr, ch, dna?, tier}` → that build's payload, `madeOn:ch`,
      `tier`, `dna` (removed when absent), `updatedAt`; `carId` kept.
    - `{type:'moveBuild', id, carId}` → `carId` (a car id or `null`).
    - `{type:'deleteCar', id, currentCarId}` → removes the car; its builds get `carId:null`; returns
      `currentCarId:null` when it was the current one.
    - `{type:'delete', id}` (a build, dna or empty record), `{type:'rename', id, name}` (blank →
      `'Untitled'`), `{type:'notes', id, notes}`, `{type:'addTag'|'removeTag', id, tag}` — as the v2
      actions do.
  - `carEdited(car, liveCh) → boolean` = `partDiffers({ch:car.ch}, {ch:liveCh}, 'ch')`.
  - App: `records` (`usePersist(GARAGE_V3_KEY, [], list => Array.isArray(list) ? list.map(normalizeRecord) : list)`),
    `currentCarId` (`usePersist('suspos_car_v1', null)`), `garageDo(action)` applying
    `garageReduce` and setting `currentCarId` when returned.

- [ ] **Step 1: Write the failing tests:**
  - `saveCar makes the current car with its first build`; `saveBuild files into the given car or
    BUILDS`; `updateCar leaves the builds' madeOn alone` (car `ch.weight` 3300 → 3500, its build's
    `madeOn.weight` still 3300); `rewriteBuild keeps its folder and restamps madeOn`.
  - `deleting a car keeps its builds`: deleting the current car with two builds → no car, both
    builds `carId:null` with `madeOn` kept, returned `currentCarId:null`; deleting a non-current car
    returns no `currentCarId` key.
  - `carEdited follows the chassis part`: equal ch → false; `weight` +1 → true.
  - `nothing else changes the current car`: every action type other than `saveCar`/`deleteCar` of
    the current car returns no `currentCarId` key.
- [ ] **Step 2:** run → FAIL "not defined: garageReduce".
- [ ] **Step 3:** Implement `garageReduce` and `carEdited`. In App: replace `entries` /
  `setEntries` and the v2 actions (`garageSave`, `garageImport`, `garageRewrite`, `garageDelete`,
  `garageRename`, `garageNotes`, `garageAddTag`, `garageRemoveTag`) with `records` and `garageDo`.
  The one-time migration: on mount, if `localStorage` has no `suspos_garage_v3`, set `records` to
  `uniqueIds(migrateGarageV2(stored v2 list after migrateEntry))`, after the existing v1→v2 effect
  (keep that chain intact). DNA's MY DNA drawer reads `kind==='dna'` records. Keep the panel
  rendering working on the new records in the simplest way (cars and builds as cards) — Task 3
  redraws it.
- [ ] **Step 4:** suites pass; `node tests/tests-docs.js` passes after the PERSISTENCE / CODE_MAP edits.
- [ ] **Step 5:** Commit `Garage folders: the v3 store, the current car, and the actions as one reducer`.

### Task 3: The panel and loading

**Files:**
- Modify: `index.html` (the GARAGE panel JSX, `EntryCard` split into `CarCard` and `BuildRow`,
  load functions), `tests/tests-garage-folders.js`, `tests/browser/smoke.mjs`
- Docs: glossary `garage` (in `index.html`), `docs/TUTORIALS.md` and the tutorial step text in
  `index.html` that says "SAVE CHASSIS (the car: …)", `docs/HINTS.md` (a "Garage folders" section
  quoting the panel's words), `docs/HISTORY.md` (Changed — the garage holds cars, December 2026)

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `buildLoadMode(build, liveCh) → 'direct'|'match'` — `'match'` iff `build.madeOn` is an object
    and `partDiffers({ch:liveCh}, {ch:build.madeOn}, 'ch')`.
  - `buildAsCode(build) → {tune:{ch,fe,dr}, carries, tier}` — `{ch:{...DEF_CH,...madeOn},
    fe:{...DEF_FE,...fe}, dr:{...DEF_DR,...dr}}`, `carries` `CARRY_ALL`, the build's tier; the shape
    `pending` takes (`from:'garage'` added by the caller).
  - App `garageLoadCar(car)` (commit `load car {name}`: `setCh({...DEF_CH,...car.ch})`, and sets
    `currentCarId`), `garageLoadBuildRec(build)` (`'direct'` → today's `garageLoadBuild` body;
    `'match'` → `setPending({...buildAsCode(build), from:'garage'})`, reset `matchPicks`, set
    `importSel.ch=false`, open SHARE on LOAD CODE).
- Panel (spec §3), top to bottom: name box; SAVE BUILD (`carId` = `currentCarId`) and SAVE CAR;
  filter ALL · CARS · BUILDS with counts; search (a car matches on its own text or any of its
  builds'); sort as today; FACTORY unchanged; CARS (current first, marked `CURRENT`; when
  `carEdited`, `EDITED` with UPDATE CAR; LOAD CAR; ▸/▾ opens its builds, open by default for the
  current car); BUILDS (generic). A build row: name, build auto-tags, LOAD, COPY CODE (Task 4 wires
  it), ↺, MOVE (a select of cars plus BUILDS), notes, tags, delete (`ConfirmBtn`). Empty records:
  delete-only cards under ALL. Car cards use the chassis auto-tags (`autoTagsOf({ch})`), build rows
  the build ones (`autoTagsOf({fe,dr,dna,tier})`).

- [ ] **Step 1: Write the failing tests:** `load decision follows the chassis part` (madeOn equal to
  live → `'direct'`; `weight` +1 → `'match'`; a MEASURE field such as `natBalMeasured` changed →
  `'match'`; no `madeOn` → `'direct'`); `buildAsCode stages what the build holds` (`tune.ch.weight`
  = madeOn's; `carries===7`; `mergeMatched(cur, tune, {...allTicked, ch:false}, {}, null)` deep-equals
  `mergeTune(cur, tune, {...allTicked, ch:false})` with `cur` in the build's game). Add a smoke case:
  seed `suspos_garage_v2` with one car entry and one build-only entry, open the garage, expect one
  CARS card holding one build and one BUILDS row; seed a v3 build whose `madeOn.weight` differs from
  the live chassis, click its LOAD, expect `[data-match-sel]` rows in SHARE.
- [ ] **Step 2:** run → FAIL "not defined: buildLoadMode"; smoke fails on the new case.
- [ ] **Step 3:** Implement the two functions, the panel and the load functions. Remove
  `SAVE CHASSIS` and the CHASSIS filter. Update the glossary `garage`, the tutorial step, HINTS.md,
  TUTORIALS.md, HISTORY.md.
- [ ] **Step 4:** suites, `tests-docs.js` and smoke pass. Look at the panel in the browser
  (`preview_start` `susp-os-py`) at BEG, INT and PRO, desktop and phone, with a migrated garage.
- [ ] **Step 5:** Commit `Garage folders: cars hold their builds; a build on another car loads through matching`.

### Task 4: Codes in and out

**Files:**
- Modify: `index.html` (build/car COPY CODE, LOAD CODE's TO GARAGE), `tests/tests-garage-folders.js`
- Docs: `docs/CODEC.md` (the garage COPY CODE paragraph under id 85: a build sends `madeOn` with the
  chassis bit; a car sends its chassis with its newest build), glossary `share-code` (TO GARAGE)

**Interfaces:**
- Produces:
  - `recordCode(rec, records, liveCh, liveDr) → string` — build: `encodeTune({...DEF_CH,...madeOn},
    {...DEF_FE,...fe}, {...DEF_DR, diffCenterOfs:null, ...dr}, tier, carries)` with `carries` =
    `CARRY_ALL` when `madeOn`, else `fe|dr` bits and the fe through `entryCodeFe` on the live chassis
    (today's build-only rule). Car: its chassis with its newest build (`updatedAt`) as above, or the
    chassis alone (`carries` = ch bit) when it has none.
  - `importAsRecords(merged:{ch,fe,dr}, sel, tier, name, now) → {records:record[], carId:null}` —
    `sel.ch` → a car (`merged.ch`) and a build in it (`madeOn = merged.ch`); otherwise one generic
    build with `madeOn = merged.ch`. Never changes the current car.

- [ ] **Step 1: Write the failing tests:** `a build's code carries the chassis it was made on`
  (decode → `meta.carries` reads as 7 via `carriesOf`, `ch.weight` = madeOn's); `a migrated build-only
  entry's code is an old code` (`carriesOf(decoded.meta.carries) & CARRY_BIT.ch` is 0); `a car's code
  takes its newest build`; `TO GARAGE with and without CHASSIS` (with: one car + one build in it;
  without: one generic build, `carId:null`, `madeOn` = merged.ch).
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Implement; wire COPY CODE on `CarCard` / `BuildRow` and LOAD CODE's TO GARAGE to
  them (its name stays `'Imported {date}'`). Update CODEC.md and the glossary.
- [ ] **Step 4:** suites and `tests-docs.js` pass.
- [ ] **Step 5:** Commit `Garage folders: a build's code carries its car; TO GARAGE files codes as cars or builds`.

### Task 5: DECODE → SAVE TO GARAGE

**Files:**
- Modify: `index.html` (`CheckerModal` step 2, its props, App's handler), `tests/tests-garage-folders.js`
- Docs: glossary `tune-check`, `docs/HINTS.md` (Tune Check's new words), `docs/HISTORY.md` entry from Task 3

**Interfaces:**
- Consumes: `garageReduce` (`saveBuild`, `saveCar`).
- Produces: `CheckerModal` prop `onSaveToGarage(feFn, drFn, dest:'car'|'new'|'builds', name)`. App's
  handler computes `fe = feFn ? feFn(fe) : fe`, `dr = drFn ? drFn(dr) : alignDrOut(autoAlign, dr)`
  exactly as IMPORT TUNE's commit would leave them, without committing, then `garageDo`
  `saveBuild` (`carId` = `currentCarId` for `'car'`, `null` for `'builds'`) or `saveCar` for
  `'new'`, all with `ch` = the live chassis and `tier` = `uiMode`.
- `decodeSaveAction(dest, currentCarId, {name, fe, dr, ch, tier}) → action` — pure, so the
  destination rule is tested: `'car'` with no current car → a `saveBuild` with `carId:null`.

- [ ] **Step 1: Write the failing tests:** `decodeSaveAction picks the folder` (car with a current
  car → its id; car without → null; builds → null; new → `type:'saveCar'`), and `SAVE TO GARAGE saves
  what IMPORT TUNE would` (in `tests-garage-folders.js`, text-level: the handler calls the same
  `feFn`/`drFn` IMPORT TUNE commits — assert the JSX passes `decodedFe` and `decodedDr` to both
  `onImportTune` and `onSaveToGarage`, by reading `importDecoded` and the new save function's source).
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Implement. Step 2 of DECODE gets, beside IMPORT TUNE: a name box (placeholder
  `Decoded {date}`), a destination select `THIS CAR` (reads `BUILDS` with no current car) / `NEW CAR`
  / `BUILDS`, and SAVE TO GARAGE, reading `SAVED ✓` for a moment after (as `IMPORTED ✓`). Every
  tier that shows DECODE. Docs.
- [ ] **Step 4:** suites and `tests-docs.js` pass; check in the browser that saving leaves the live
  tune unchanged (no undo step added) and the build appears in the chosen place.
- [ ] **Step 5:** Commit `Garage folders: DECODE saves into the garage`.

### Task 6: BACKUP and RESTORE

**Files:**
- Modify: `index.html` (BACKUP and RESTORE panes), `tests/tests-garage-folders.js`, `tests/tests-docs.js` if it pins the kinds
- Docs: `docs/PERSISTENCE.md` (backup format v3), glossary `backup`, HINTS.md's BACKUP/RESTORE text

**Interfaces:**
- Produces:
  - `backupOf(records, sel:{cars,builds,dna}) → {version:3, records}` — CARS = every car and the
    builds filed in it; BUILDS = generic builds; DNA = dna records; empty records never.
  - `restoreInto(records, incoming, sel, currentCarId) → {records, currentCarId}` — replaces the
    ticked kinds (by the same three groups) and keeps the rest; incoming ids bumped against kept ones
    (`uniqueIds`, kept records first); a build whose `carId` no longer exists gets `carId:null`;
    `currentCarId` becomes `null` if its car is gone.

- [ ] **Step 1: Write the failing tests:** `backup groups by folder` (CARS carries a car's builds,
  BUILDS only generic ones); `restore never orphans` (current car among the replaced → `currentCarId`
  null; restoring CARS only keeps your generic builds; a kept build filed in a replaced car →
  `carId:null`); `restore keeps ids unique`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Implement; rewire the panes: kinds CARS / BUILDS / DNA, the counts and the
  "your garage becomes…" line computed from the same groups as `restoreInto`. Docs.
- [ ] **Step 4:** suites and `tests-docs.js` pass; a v2 `suspos-data.json` restores in the browser.
- [ ] **Step 5:** Commit `Garage folders: BACKUP and RESTORE by cars, builds and DNA`.

### Task 7: Land

- [ ] **Step 1:** `git fetch origin main`; merge if behind; every suite, `tests-docs.js`, smoke and
  `../parity.sh` pass (`--sync` only if a sliced region changed, which it should not).
- [ ] **Step 2:** `docs/KNOWN_ISSUES.md`: add any limitation the build leaves true (or none), and
  grep the docs for "SAVE CHASSIS", "CHASSIS, BUILDS, CARS" and "LOAD BUILD" so no stale wording
  survives.
- [ ] **Step 3:** Whole-branch review; fix what it confirms, test-first.
- [ ] **Step 4:** Open the PR only when the owner asks. Its description lists the spec's "Calls made
  after approval" and this plan's rulings.
