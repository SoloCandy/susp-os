# Retire Vehicle DNA Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#96. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove Vehicle DNA from SUSP.OS, turning its four archetypes into factory builds and every
saved DNA and pasted `DNA-` code into a build that loads through LOAD CODE's matching.

**Architecture:** One pure converter, `dnaAsBuild`, solves a DNA on the default chassis with the
existing `applyDNA` and returns a build made on that chassis; garage builds already load through
matching on any other car. Archetypes, saved DNAs (a guarded mount effect that copies the originals
first), backups and `DNA-` codes all go through it. Then the DNA UI and state are removed, and the
DNA core is trimmed to what the converter needs.

**Tech Stack:** single-file `index.html` (React, in-browser Babel), Node test suites slicing
`index.html` by marker, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-15-retire-vehicle-dna-design.md`

## Global Constraints

- Work on branch `retire-vehicle-dna`; merge commits only; never push, merge or open a PR unless the
  owner asks. `git fetch origin main` before every commit.
- Docs change in the same commit as the behaviour they describe (AGENTS.md table);
  `node tests/tests-docs.js` passes after every docs change.
- Reference chassis = `DEF_CH`; conversion with `DEF_FE`, `DEF_DR` (so `DEF_FE`'s game mode).
- Converted saved DNAs: same id, name, notes, tags, createdAt, updatedAt; `kind:'build'`,
  `carId:null`, `madeOn` = `DEF_CH`, tier `'pro'`; no `dna` field.
- Stored DNA data is never deleted: `suspos_dna_v1` is never written again; the garage's `'dna'`
  records are copied to `suspos_dna_retired_v1` before they are converted.
- DNA codec ids are retired, never reused; no tune-codec id changes.
- The BeamNG helper's sliced regions change only by removing DNA code; afterwards
  `../parity.sh --sync` and commit the regenerated `solver.js` in `../beamng-helper` on its own
  branch. **Never touch the owner's uncommitted `beamng-helper/PLAN.md`.** Merge susp-os first.
- New code (the converter, the factory builds, the effect) sits outside the helper's regions:
  `// ── colour meanings ──`..`const arbRowMeta=`, `const DEF_CH=`..`const BRAKE_BIAS_SCALE=`,
  `const GAME_MODE_ENC=`..`const CODEC_FIELDS=`, `const CODEC_FIELDS=`..`const useTwoTap=`.
- `heritage/` is never edited.
- Copy (exact strings):
  - FACTORY section heading for the archetypes: `FACTORY BUILDS`
  - Card lines (`FACTORY_BUILD_DESC`, by archetype name):
    - `MOMENTUM`: `Firm and flat · near-neutral · carries speed`
    - `RALLY / B-ROAD`: `Soft and supple · leans to grip · steady over bumps`
    - `GT3`: `Very firm · flat · leans to grip`
    - `TAIL-HAPPY RWD`: `Medium springs · leans to oversteer · rotates on the throttle`
  - LOAD CODE line, factory build: `Factory build: {name}, made on the default car. CHASSIS starts unticked so you keep yours; each mode below is matched to this car.`
  - LOAD CODE line, DNA code: `A DNA code: converted into a build made on the default car, and matched to yours. CHASSIS starts unticked so you keep yours.`

## Review Focus

1. **An old or partial saved DNA** (a v1 DNA, missing axes, out-of-range values, no `keep`).
   Expect `sanitizeDNA` to repair it and the conversion to produce a build, never to throw and lose
   the record. *Test: Task 1, `a partial or old DNA still converts`.*
2. **The conversion running twice** (a reload before the write, two tabs). Expect the second run to
   change nothing and `suspos_dna_retired_v1` never overwritten by a later, emptier list.
   *Test: Task 2, `saved DNAs convert once and the originals are kept`.*
3. **A backup holding DNAs, restored with BUILDS unticked.** Expect the converted DNAs counted and
   restored under BUILDS, so unticking BUILDS keeps them out, as the panel's counts say.
   *Test: Task 2, `a backup's DNAs restore as builds`.*
4. **A page stored with DNA state** (an applied link in `suspos_dna_v1`, a layout hiding `tbDna`).
   Expect it to render without errors, the tune unchanged, no DNA line. *Test: Task 5, smoke case
   `stored DNA state is ignored`.*
5. **A `DNA-` code pasted below PRO.** Expect it to convert and stage in LOAD CODE's matching in
   every tier, like any code. *Test: Task 4, smoke case `a DNA code loads through matching`.*

---

### Task 1: The converter

**Files:**
- Modify: `index.html` (GARAGE folders block, after `importAsRecords`)
- Test: `tests/tests-garage-folders.js` (new section `DNA becomes a build`; export the new names
  through `FOLDER_NAMES`; the slices already cover the DNA core)

**Interfaces:**
- Consumes: `applyDNA(ch,fe,dr,dna)` → `{fe,dr,…}`, `sanitizeDNA`, `DNA_ARCHETYPES`, `DEF_CH`/`DEF_FE`/`DEF_DR`.
- Produces:
  - `dnaAsBuild(dna)` → `{fe, dr, madeOn}` with `madeOn = {...DEF_CH}`.
  - `dnaRecordAsBuild(rec)` → a build record (Global Constraints' shape).
  - `parseBackup` converts `'dna'` records with `dnaRecordAsBuild`.
  - `normalizeRecord` drops `dna` from builds.

- [ ] **Step 1: Write the failing tests**
  - `an archetype becomes a build made on the default car`: for each of `DNA_ARCHETYPES`,
    `dnaAsBuild(a).madeOn` equals `DEF_CH`, and `.fe`/`.dr` deep-equal
    `applyDNA(DEF_CH,DEF_FE,DEF_DR,a).fe`/`.dr`. `buildLoadMode({...b,kind:'build'},{...DEF_CH,weight:4000})`
    is `'match'`; on `DEF_CH` it is `'direct'`.
  - `a saved DNA keeps its name, notes, tags and dates`: `dnaRecordAsBuild({id:7,kind:'dna',name:'Mine',
    dna:DNA_ARCHETYPES[2],tags:['x'],notes:'n',createdAt:1,updatedAt:2})` has those values,
    `kind:'build'`, `carId:null`, `tier:'pro'`, no `dna` key.
  - `a partial or old DNA still converts`: `dnaAsBuild({axes:{platformHz:9}})` and
    `dnaAsBuild({v:1,name:'old',axes:{}})` return objects with `fe`, `dr` and `madeOn`.
  - `a backup's DNAs read as builds`: `parseBackup({version:3,records:[dnaRec]})` gives one build;
    `parseBackup({version:2,entries:[{id:3,name:'d',dna:DNA_ARCHETYPES[0]}]})` too.
  - `a build forgets the DNA it came from`: `normalizeRecord({id:1,kind:'build',fe:{},dr:{},dna:{name:'x'}})` has no `dna`.
- [ ] **Step 2: Run** `node tests/tests-garage-folders.js` — expect the five to fail (`not defined` / `dna` present).
- [ ] **Step 3: Implement** `dnaAsBuild`, `dnaRecordAsBuild` in the GARAGE folders block; call
  `dnaRecordAsBuild` for `'dna'` records at the end of `parseBackup`'s result; drop `dna` in
  `normalizeRecord`'s build branch. `normalizeRecord` itself does **not** convert `'dna'` records
  (Task 2's effect must copy them first).
- [ ] **Step 4: Run** the file — all pass — then every suite (a test reading a build's `dna` may need
  its expectation changed; ledger each).
- [ ] **Step 5: Commit** `Retire DNA: a DNA converts into a build made on the default car`.

### Task 2: Saved DNAs convert once; BACKUP and RESTORE lose the DNA group

**Files:**
- Modify: `index.html` (GARAGE folders: `convertSavedDna`; `GARAGE_GROUPS`; App: a mount effect right
  after the v3 migration effect), `docs/PERSISTENCE.md` (rows for `suspos_dna_retired_v1`,
  `suspos_dna_v1` read-only; "Backup file format" groups), glossary `backup`
- Test: `tests/tests-garage-folders.js`; `tests/browser/smoke.mjs` (a seed `dna`)

**Interfaces:**
- Consumes: `dnaRecordAsBuild` (Task 1).
- Produces: `convertSavedDna(records)` → `{records, retired}` (retired = the `'dna'` records as they
  were; records with each replaced in place). `GARAGE_GROUPS` = CARS, BUILDS.

- [ ] **Step 1: Write the failing tests**
  - `saved DNAs convert once and the originals are kept`: `convertSavedDna([car, dnaRec, build])`
    keeps order and ids, replaces only `dnaRec`, returns `retired:[dnaRec]`; on its own output,
    `retired` is `[]` and records are unchanged.
  - `a backup's DNAs restore as builds`: `restoreInto(mine(), parseBackup({version:3,records:[dnaRec]}),
    {cars:true,builds:false}, null)` leaves your builds and adds nothing; with `builds:true` the DNA
    arrives as a build.
  - Update `backup groups by folder` and `BACKUP and RESTORE ticks…` for two groups (a `dna` record,
    if any, is in no group).
  - Smoke case `pro · horizon · desktop · saved DNAs become builds`: seed `suspos_garage_v3` with a
    car and a `'dna'` record named `My DNA`; after load, the garage's BUILDS holds a card named
    `My DNA`, `localStorage.suspos_dna_retired_v1` parses to a one-element list with
    `kind:'dna'`, and a reload leaves both as they were.
- [ ] **Step 2: Run** the file and smoke — expect them to fail.
- [ ] **Step 3: Implement** `convertSavedDna`; the effect: if `suspos_dna_retired_v1` is absent,
  read `suspos_garage_v3` from localStorage, `convertSavedDna`, write `suspos_dna_retired_v1` (the
  retired list, `[]` when none), then `setRecords` only if something converted. `GARAGE_GROUPS` loses
  DNA; `garageGroupOf` returns `null` for `'dna'`.
- [ ] **Step 4: Docs** PERSISTENCE (both keys, the conversion, backup groups), glossary `backup`;
  `node tests/tests-docs.js`.
- [ ] **Step 5: Run** every suite and smoke; **commit** `Retire DNA: saved DNAs become builds, originals kept`.

### Task 3: Factory builds

**Files:**
- Modify: `index.html` (GARAGE folders: `FACTORY_BUILD_DESC`, `factoryBuilds()`; the garage panel's
  FACTORY section; App's LOAD CODE line), `docs/PRESETS.md` (a "Factory builds" section),
  `docs/HINTS.md` (the new strings), glossary `factory-presets`
- Test: `tests/tests-garage-folders.js`; `tests/browser/smoke.mjs`

**Interfaces:**
- Consumes: `dnaAsBuild`, `DNA_ARCHETYPES`, App's `garageLoadBuildRec`.
- Produces: `factoryBuilds()` → four `{id:'factory:'+name, kind:'build', name, desc, carId:null,
  madeOn, fe, dr, tier:'pro'}` in `DNA_ARCHETYPES` order. App memoises it (`useMemo`, no deps). LOAD
  BUILD on a card calls `garageLoadBuildRec` with `from:'factory'` so LOAD CODE shows the factory line.

- [ ] **Step 1: Write the failing tests**
  - `the archetypes are the factory builds`: names equal `DNA_ARCHETYPES` names, each `desc` equals
    Global Constraints' line, each equals `dnaAsBuild` of its archetype.
  - Smoke case `pro · horizon · desktop · a factory build loads through matching` (seed a chassis
    with `weight:4400`): the garage shows `FACTORY BUILDS` with four cards; LOAD BUILD on `GT3` opens
    LOAD CODE with `[data-match-sel]` rows and the factory line; APPLY SELECTED leaves the chassis at 4400.
  - Same case at `beginner` (factory builds load in every tier).
- [ ] **Step 2: Run** — expect failures.
- [ ] **Step 3: Implement**: `factoryBuilds`; cards styled as the preset cards, under a
  `FACTORY BUILDS` heading below the presets; `garageLoadBuildRec(b, from='garage')` passes `from`
  into `setPending`; the LOAD CODE line renders for `from==='factory'` with the factory text.
- [ ] **Step 4: Docs** PRESETS, HINTS, glossary; `node tests/tests-docs.js`; every suite; smoke.
- [ ] **Step 5: Commit** `Retire DNA: the archetypes become factory builds`.

### Task 4: `DNA-` codes in LOAD CODE

**Files:**
- Modify: `index.html` (GARAGE folders: `dnaCodeAsPending(code)`; App's `stageCode`; the
  `decodeTune` DNA error text; LOAD CODE line), `docs/CODEC.md` (the DNA codec: read-only, ids
  retired; LOAD CODE converts), `docs/HINTS.md`
- Test: `tests/tests-garage-folders.js` (fixture codes), `tests/tests-dna.js` (codec tests read
  fixtures instead of `encodeDNA`), `tests/browser/smoke.mjs`

**Interfaces:**
- Consumes: `decodeDNA`, `dnaAsBuild`, `buildAsCode`.
- Produces: `dnaCodeAsPending(code)` → `{...buildAsCode({...dnaAsBuild(dna),tier:'pro'}), from:'dna',
  name}`, or throws `decodeDNA`'s codec error. `stageCode` tries it first when the trimmed code
  starts with `DNA-` (any case).

- [ ] **Step 1: Generate fixtures first** (before Task 5 removes `encodeDNA`): run `encodeDNA` on
  `DNA_ARCHETYPES[2]` and on a two-axis DNA in a scratch Node script and paste the two codes as
  constants in the tests.
- [ ] **Step 2: Write the failing tests**
  - `a DNA code stages as a factory-made build`: `dnaCodeAsPending(GT3_CODE)` has `from:'dna'`,
    `name:'GT3'`, `carries:7`, `tune.ch` equal to `DEF_CH`.
  - `a damaged DNA code keeps its own error`: a code cut in half throws with `codec:true` and the
    message `This DNA code is damaged or cut short — copy it again from the sender.`
  - Smoke case `int · horizon · desktop · a DNA code loads through matching`: paste `GT3_CODE` into
    LOAD CODE on a 4400 lb chassis → `[data-match-sel]` rows and the DNA line.
- [ ] **Step 3: Run** — expect failures.
- [ ] **Step 4: Implement**; staging also does `setImportSel(s=>({...s,ch:false}))` as the garage
  path does; reword `decodeTune`'s DNA error to `That is a DNA code — paste it into LOAD CODE, which converts it.`
- [ ] **Step 5: Docs** CODEC, HINTS; every suite; smoke. **Commit** `Retire DNA: LOAD CODE converts a DNA code`.

### Task 5: Remove the DNA layer

**Files:**
- Modify: `index.html`, `docs/HINTS.md`, `docs/TUTORIALS.md`, `docs/VISUALS.md`, `docs/CODE_MAP.md`,
  `docs/SLIDERS.md` (if it mentions DNA dots), `docs/KNOWN_ISSUES.md`, `docs/HISTORY.md`
- Test: `tests/tests-garage-folders.js` (`the DNA layer is gone`), `tests/browser/smoke.mjs`, and
  every suite that names a removed identifier

**Interfaces:**
- Consumes: nothing new. Produces: an App with no `dnaStore`.

- [ ] **Step 1: Write the failing tests**
  - `the DNA layer is gone`: `index.html` contains none of `showDnaModal`, `dnaStore`, `dnaDot`,
    `visDna`, `onImportDna`, `dnaSavedOpen`, `'tbDna'`, `id:'dna'`, `id:'dna-priority'`,
    `id:'dna-match'`, `IMPORT AS DNA`, `MY DNA`, `title:'Vehicle DNA'`, `title:'DNA MATCH'`.
  - Smoke case `pro · horizon · desktop · stored DNA state is ignored`: seed `suspos_dna_v1` with an
    applied link and a layout whose hidden list holds `tbDna`; the page renders with no errors, no
    element whose text starts `DNA`, and `suspos_fe_v8` unchanged.
- [ ] **Step 2: Run** — expect failures.
- [ ] **Step 3: Remove**: the DNA modal and its menu item; `tbDna` from the layout catalogue (stored
  hidden lists keep the id harmlessly — confirm the repair ignores unknown ids); MY DNA and every
  `'dna'` path in `EntryCard`, `garageDo`, `dnaSave`, REWRITE WITH EDITOR DNA; the sidebar DNA line
  and `dnaDot`; the VISUALS `visDna` card and its tutorial step; IMPORT AS DNA and the PRO half of
  Tune Check's destination line (the line becomes the non-DNA one: `IMPORT TUNE puts these numbers on this car; SAVE TO GARAGE keeps them as a build for later.`);
  the applied link (`dnaStore`, `dnaApplied` in the snapshot and `restoreSnap`, loads that clear or
  set it, `liveBuild`'s `dna`); the leave-PRO DNA confirm; the toolbar tutorial step `Vehicle DNA`;
  the glossary entries `dna`, `dna-priority`, `dna-match` and every `see:` pointing at them;
  `GARAGE_KINDS` and `KIND_META` lose `'dna'`.
- [ ] **Step 4: Docs** every file listed; `node tests/tests-docs.js`; every suite (trim or repoint
  tests that read removed code, ledgering each); smoke in every tier.
- [ ] **Step 5: Commit** `Retire DNA: the editor, MY DNA, the link and its read-outs go`.

### Task 6: Trim the DNA core to the converter; DNA.md

**Files:**
- Modify: `index.html` (`── Vehicle DNA ──` banner renamed `── DNA converter (retired DNA) ──` with a
  paragraph saying it exists only to convert archetypes, saved DNAs and `DNA-` codes), `docs/DNA.md`
  (a short retirement page), `docs/CODE_MAP.md` (intentionally-retained legacy: the converter),
  `docs/HISTORY.md`
- Test: `tests/tests-dna.js` (drop tests of removed functions; keep `sanitizeDNA`, resolver,
  portability, archetype invariants and codec-decode tests)

- [ ] **Step 1: Write the failing test** `only the converter is left` in `tests-dna.js`:
  `index.html` has no `const encodeDNA=` and no `const dnaReadBack=` (the two DNA functions only the
  removed UI used), and has the banner `── DNA converter (retired DNA) ──`.
- [ ] **Step 2: Run** — expect failure.
- [ ] **Step 3: Remove** every DNA function `applyDNA` and `decodeDNA` don't reach (find them by
  deleting and running `tests-dna.js` and `tests-garage-folders.js`); keep `DNA_AXES`, `sanitizeDNA`,
  `decodeDNA`, `dnaEvaluate`, `applyDNA` and their helpers.
- [ ] **Step 4: Docs**; every suite; smoke; `../parity.sh --sync`, then in `../beamng-helper` on a
  new branch `resync-retire-dna` commit only `solver.js` (`git add -- <solver.js path>`), never
  `PLAN.md`.
- [ ] **Step 5: Commit** `Retire DNA: the DNA core is a converter only`.

### Task 7: Land

- [ ] `git fetch origin main`; every suite, `tests-docs.js`, smoke, `../parity.sh` pass.
- [ ] Grep the docs and `index.html` for `DNA` and read every hit: each must be about the
  converter, the retirement, or history.
- [ ] Whole-branch review on the most capable model; one test-first fix pass.
- [ ] PRs only when the owner asks: susp-os first, then the helper (rule 1 merge order).
