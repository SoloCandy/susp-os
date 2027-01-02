# AUTO ARB anchored to natural roll — Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#65. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace ARB Stiffness AUTO's 7 %/° curve with a roll target anchored to the chassis's natural roll, offset by a new slider, converting old codes and saved tunes so they print the same.

**Architecture:** `autoArbShare` becomes `1 − (1+o)·√(rsSp/rsNat)` clamped to 0–0.5; its three callers pass the chassis and `fe.arbAutoOffset`. Old AUTO survives only as `legacyAutoShare`, used by `legacyAutoOffset`, which `decodeTune` (codec v<4) and `migrateFeTargets` (fe schema <3) call to find the offset that reproduces the old tune. Balance Target growth (`autoReachBudget`) is untouched except that it now runs on a zero AUTO budget in physical modes.

**Tech Stack:** single-file `index.html` (React, no build), Node test suites in `tests/*.js` (slice `index.html` by marker, no deps), Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-08-auto-arb-natural-roll-design.md`

## Global Constraints

- `AUTO_ROLL_REF_HZ = 2.5`, `AUTO_FOLLOW = 0.5` (k), `AUTO_SHARE_MAX = 0.5`; share floor 0.
- `fe.arbAutoOffset`: percent, range −50…+50, slider step 1, default **0**; stored up to 6 decimals when seeded or converted.
- Codec field id **125**, group `fe`, key `arbAutoOffset`, raw number, in the `arb` share part. `CODEC_VERSION` 3 → **4**; `decodeTune` accepts 1, 2, 3, 4.
- `FE_SCHEMA` 2 → **3**.
- Every v1–v3 AUTO code and schema-<3 AUTO fe prints the same tune (`printedTuneKey`) after conversion, except where the converted offset clamps at ±50.
- New pure functions live between `const KG_TO_LB=` and `const arbRowMeta=` (sliced by the tests and the helper).
- Work on branch `auto-arb-natural-roll` in `susp-os`. Docs change in the same commit as the code they describe (AGENTS.md table). Run `node tests/tests-docs.js` after any docs change.
- Commit subjects name the area first, e.g. `ARB AUTO: …`. End each with the `Co-Authored-By` line the session uses.

## Review Focus

- **A schema-2 fe migrating to 3 must not re-run the v2 target conversion.** `repairFe` and `migrateEntry` pass `schemaV:undefined` today, which would add +1 to BOTTOM G's a second time. Test in Task 3.
- **Physical mode, MECH/CO-SOLVE, AUTO at zero share** must still reach the target (the `rsAbBudget>0` guard). Test in Task 2.
- **A grown budget of exactly 0** (springs already on target) must not divide by zero in the split (`rF` → NaN). Test in Task 2.
- **Only AUTO codes convert.** A v3 ROLL/SHARE/MAN code gets no `arbAutoOffset` and prints as before. Test in Task 3.
- **Partial load:** LOAD CODE with only `ride` ticked must not change the reader's `arbAutoOffset`. Test in Task 3.

---

### Task 0: Branch, spec, and the golden fixture of old AUTO

**Files:**
- Create: `tests/fixtures/make-auto-golden.js`, `tests/fixtures/auto-golden.json`
- Add: `docs/superpowers/specs/2026-12-08-auto-arb-natural-roll-design.md`, this plan

**Interfaces:**
- Produces: `auto-golden.json`, rows `{kind, note, game, code?, ch?, fe?, dr?, key}` in `make-travel-golden.js`'s shape (`kind`: `code` | `persisted` | `entry`), `key` = `printedTuneKey` at the pre-change HEAD.

- [ ] **Step 1:** `git checkout -b auto-arb-natural-roll` from an up-to-date `main` (`git fetch origin main` first).
- [ ] **Step 2:** Write `make-auto-golden.js`, copied from `make-travel-golden.js`'s loader (git ref argument, same slices). Grid, all with `arbMode:'auto'`: games horizon / motorsport / beamng × `arbBalMode` weight / neutral (CANCEL) / neutral EQUAL / chassis / mech / coSolve × `rideStiffness` 1.5 / 1.75 / 2.2 / 2.8 / 3.5 × `rearHzMode` multiplier 1.15 / mech × chassis `DEF_CH` and a tall narrow car (`cgHeight:0.62, trackF:1.42, trackR:1.40, frontBias:58`). MECH/CO-SOLVE rows at targets natural, natural+0.06 and natural−0.06 (`arbBalTargetMode` delta). Per combination a `code` row (old `encodeTune`, v3). `persisted` (fe with `schemaV:2`) and `entry` rows only for `DEF_CH` at 1.75 and 2.8 Hz, every game and balance mode: they share the conversion, so the full grid there only adds run time. Add two v2 `code` rows (LANDING + AUTO) so both migrations chain.
- [ ] **Step 3:** `node tests/fixtures/make-auto-golden.js HEAD > tests/fixtures/auto-golden.json`. Expected: a JSON array, every `key` non-empty.
- [ ] **Step 4:** Commit `Tests: golden printed tunes of the old ARB AUTO, for its redesign` with the fixture, the script, the spec and this plan.

### Task 1: The new AUTO share and its inverses (pure functions)

**Files:**
- Modify: `index.html` beside `autoArbShare` (after `rollMomentOf`)
- Test: `tests/tests.js` (add the new names to its `return{…}` export list)
- Docs: `docs/PHYSICS.md` (new section "ARB AUTO: natural roll", constants table rows)

**Interfaces:**
- Produces:
  - `AUTO_ROLL_REF_HZ`, `AUTO_FOLLOW`, `AUTO_SHARE_MAX`, `AUTO_OFFSET_MIN = -50`, `AUTO_OFFSET_MAX = 50`
  - `clampAutoOffset(v: number|undefined) → number` (−50…50, `undefined`/NaN → 0)
  - `autoNatRs(ch) → number` N·m/rad: `axleRollStiffness(AUTO_ROLL_REF_HZ, cornerMasses(ch).front, ch.trackF) + …rear`
  - `autoArbShare(ch, rsSp, offsetPct) → number` in [0, 0.5]: `1 − (1+o/100)·(rsSp/rsNat)^(1−AUTO_FOLLOW)`, clamped; `rsSp ≤ 0` → 0
  - `autoOffsetFor(ch, rsSp, B) → number` percent, unclamped: `100·(rsNat^(1−k)·rsSp^k/(rsSp+B) − 1)`; `rsSp+B ≤ 0` → 0
  - `legacyAutoShare(springRollDeg) → number`: today's formula, `clamp(5, 50, 7·deg)/100`, body unchanged
- The old one-argument `autoArbShare` is renamed `legacyAutoShare`; its three callers switch to `legacyAutoShare` in this task so the app still prints the old tunes (Task 2 moves them to the new function).

- [ ] **Step 1: failing tests** in `tests/tests.js`:
  - `autoNatRs: DEF_CH natural roll is 0.70°/g` — `rollMomentOf(DEF_CH)/autoNatRs(DEF_CH)·180/π` within 0.69–0.70.
  - `autoArbShare: zero at the natural, 30 % at 1.75 Hz` — `autoArbShare(DEF_CH, autoNatRs(DEF_CH), 0) === 0`; equal springs at 1.75 Hz (`axleRollStiffness` per axle) give 0.30 ± 0.005; at 2.5 Hz with −20 → 0.20 ± 0.005.
  - `autoArbShare: clamped to 0–0.5` — 3.5 Hz at 0 → 0; 1.0 Hz at −50 → 0.5.
  - `autoArbShare: stiffer springs, softer bars below 50 %` — for o ∈ {−50,−20,0,20} and Hz 1.2…3.5 step 0.05, wherever 0 < share < 0.5 at both neighbours, `B = rsSp·s/(1−s)` strictly falls as Hz rises.
  - `autoOffsetFor inverts autoArbShare` — for s ∈ {0.05, 0.2, 0.35, 0.5} and Hz ∈ {1.5, 2.2, 3}, `autoArbShare(ch, rsSp, autoOffsetFor(ch, rsSp, rsSp·s/(1−s)))` within 1e-9 of s.
  - `legacyAutoShare keeps the 7 %/° curve` — 0.5° → 0.05, 1° → 0.07, 10° → 0.5.
- [ ] **Step 2:** `node tests/tests.js` → the six new tests FAIL (names undefined).
- [ ] **Step 3:** Implement the interfaces above; rename the old function and update its callers (`feelToPhysics`'s `shareOf`, `resolveCoSolveSpringShare`'s `simUtil`, `computeTune`'s `autoShareTarget`) to `legacyAutoShare`.
- [ ] **Step 4:** `f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]` → all pass (behaviour unchanged).
- [ ] **Step 5:** PHYSICS.md section with the formulas, the 50 % cap reasoning and the table from the spec; `node tests/tests-docs.js` passes. Commit `ARB AUTO: natural-roll share and its inverse, beside the legacy curve`.

### Task 2: Wire new AUTO into the solvers

**Files:**
- Modify: `index.html` — `DEF_FE`, `feelToPhysics` (`shareOf`, `csOpts`, the returned physics object), `resolveCoSolveSpringShare`, `computeTune`, `sanitizeTune`
- Test: `tests/tests.js`, `tests/tests-beamng.js`, `tests/tests-share.js`
- Docs: `docs/PHYSICS.md` (Balance Target growth section), `docs/KNOWN_ISSUES.md` (default uncalibrated)

**Interfaces:**
- Consumes: Task 1's `autoArbShare`, `clampAutoOffset`.
- Produces:
  - `DEF_FE.arbAutoOffset = 0`; `sanitizeTune` → `cl(fe?.arbAutoOffset, -50, 50, 0)`
  - `physics.arbAutoOffset` (clamped) and `csOpts.arbAutoOffset`; both reach `resolveCoSolveSpringShare` via `opts`
  - `computeTune` returns `arbAutoBudget` (AUTO's budget before Balance Target growth; `null` outside AUTO) and `arbAutoHeld` (`true` when growth raised it)

- [ ] **Step 1: failing tests:**
  - `tests.js` `AUTO default car: 30 % bars at 1.75 Hz` — `solveTune(DEF_CH, resolveFeEffective(DEF_CH, {...DEF_FE, rideStiffness:1.75, rearHzMode:'multiplier', rearHzMult:1}), 'horizon')`: `arbAutoBudget/(rsSpF+rsSpR+arbAutoBudget)` = 0.30 ± 0.01.
  - `tests.js` `AUTO offset moves the bars` — same, offset −20 → budget larger than at 0; +20 → smaller.
  - `tests-beamng.js` `MECH on AUTO at zero share still reaches the target` — beamng, `arbBalMode:'mech'`, offset 0, `rideStiffness:3.0`, target natural+0.06: `arbAutoBudget === 0`, `arbAutoHeld === true`, bars > 0, `mechBalClamped === false`.
  - `tests-beamng.js` `AUTO grown budget of 0 stays finite` — beamng, MECH, target exactly the springs' own balance at 3.0 Hz: `arbF`, `arbR` are finite and ≥ 0.
  - `tests.js` `AUTO held flag` — horizon MECH, target natural+0.06, offset +50: `arbAutoHeld === true`, `arbBudget > arbAutoBudget`; WEIGHT: `arbAutoHeld === false`.
  - `tests-share.js` `sanitizeTune clamps arbAutoOffset` — 80 → 50, −80 → −50, missing → 0.
- [ ] **Step 2:** run the three files → new tests FAIL.
- [ ] **Step 3:** Swap the three `legacyAutoShare` calls for `autoArbShare(ch, rsSp, arbAutoOffset)`. In `computeTune`'s MECH/CO-SOLVE branch, under AUTO compute `_rsBalK` and call `autoReachBudget` **before** the `rsAbBudget > 0` test; keep the split solve (and the later `_rsBalK !== null` recompute) only for a budget > 0, leaving `_rsBalK` null otherwise. Record the budget before growth as `arbAutoBudget`.
- [ ] **Step 4:** run every suite. Expected: the new tests pass; failures only in tests that pin old AUTO outputs. For each, confirm the fixture is AUTO and update the pinned value to the new output, noting it in the commit body. `tests-dna.js`'s count of two `autoReachBudget(` calls must still hold.
- [ ] **Step 5:** docs, `tests-docs.js`, commit `ARB AUTO: solve on the natural-roll share; Balance Target growth on a zero budget`.

### Task 3: Convert old codes and saved tunes

**Files:**
- Modify: `index.html` — `CODEC_FIELDS` (id 125), `CODEC_VERSION`, `decodeTune`, `SHARE_PARTS` arb fields, `SECTION_VIS` arb fields, `FE_SCHEMA`, `migrateFeTargets`, `migrateEntry`, `repairFe`; new `legacyAutoOffset`
- Test: `tests/tests-share.js`, `tests/tests-garage.js` (export lists too)
- Docs: `docs/CODEC.md` (Version v3→v4, field row 125, arb part list), `docs/PERSISTENCE.md` (fe schema 3), `docs/KNOWN_ISSUES.md` (partial loads keep the sender's offset; ±50 clamp), `docs/CODE_MAP.md` (`legacyAutoShare`/`legacyAutoOffset` as intentionally-retained legacy)

**Interfaces:**
- Consumes: `legacyAutoShare`, `autoOffsetFor`, `clampAutoOffset`, `solveTune`, `resolveFeEffective`.
- Produces: `legacyAutoOffset(ch, fe, dr) → number|null` — `null` unless `fe.arbMode === 'auto'`; otherwise the offset (percent, clamped, rounded to 6 decimals) at which new AUTO's share equals `legacyAutoShare` at the springs the tune solves to. Fixed-point: start at 0; each pass solves with the current offset, takes `rsSp = rsSpF+rsSpR` and `s = legacyAutoShare(rollMomentOf(ch)/rsSp·180/π)`, sets `o = autoOffsetFor(ch, rsSp, rsSp·s/(1−s))`; stop when it moves < 1e-7 or after 12 passes.

- [ ] **Step 1: failing tests:**
  - `tests-share.js` `old AUTO prints as it did` — every `auto-golden.json` row, loaded as `make-travel-golden.js`'s rows are in the existing travel test (code → decode/sanitize/merge into DEF; persisted → `repairFe`; entry → `migrateEntry`), prints its `key`. Rows whose converted offset sits on ±50 are listed and allowed to move.
  - `tests-share.js` `v4 round-trips arbAutoOffset` — encode with −12.345678, decode → same; `CODEC_VERSION === 4`.
  - `tests-share.js` `only AUTO converts` — a v3 code with `arbMode:'share'` decodes with `arbAutoOffset === 0` and prints as its v3 self.
  - `tests-share.js` `a ride-only load keeps the reader's offset` — `mergeTune` with only `ride` ticked from an old AUTO code onto an fe with offset −30 → still −30.
  - `tests-garage.js` `schema-2 fe migrates once` — a schema-2 fe with `rideBottomG: 2.4` and AUTO: after `repairFe`/`migrateEntry`, `rideBottomG === 2.4` (not 3.4), `schemaV === 3`, offset set; migrating again changes nothing.
  - update `migrateFeTargets is idempotent`'s `FE_SCHEMA === 2` assertion to 3.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** Implement. `decodeTune`: accept versions 1–4; after the existing v<3 block, if `version < 4 && fe.arbMode === 'auto'`, sanitize and set `fe.arbAutoOffset = legacyAutoOffset(s.ch, s.fe, s.dr)`. `migrateFeTargets`: gate each step on `fe.schemaV ?? 0` (targets when < 2, AUTO when < 3) and write `schemaV: FE_SCHEMA`. `repairFe` and `migrateEntry` pass the stored `schemaV` through instead of `undefined`; `migrateEntry` copies `arbAutoOffset` with the two target keys. Add `arbAutoOffset` to `SHARE_PARTS`' `arb` and `SECTION_VIS`' `arb` fields.
- [ ] **Step 4:** all suites pass.
- [ ] **Step 5:** docs, `tests-docs.js`, commit `Codec v4: ARB AUTO offset (id 125); old AUTO codes and saved tunes convert on load`.

### Task 4: The AUTO offset control

**Files:**
- Modify: `index.html` — `HIDE_ITEMS` (`arb.auto`), the ARB section render (AUTO button, slider, readout), `switchSeed` (`case 'arb.auto'`), `arbView` labels, glossary `stiffness-mode` + new `auto-offset` term, Stiffness Mode hint text
- Test: `tests/tests.js` (seed loop), `tests/tests-sections.js` (runs as is), `tests/browser/smoke.mjs`
- Docs: `docs/SLIDERS.md` (row with `<!--@range fe.arbAutoOffset-->`), `docs/HINTS.md`, `docs/TUTORIALS.md` (if a step names AUTO's 7 %/°)

**Interfaces:**
- Consumes: `autoOffsetFor`, `autoNatRs`, `tune.arbAutoHeld`, `tune.arbAutoBudget`.
- Produces: `switchSeed('arb.auto', ctx) → {arbMode:'auto', arbAutoOffset}` via `hold(clampAutoOffset(autoOffsetFor(ch, rsSp, B)), 0, …)`.

- [ ] **Step 1: failing test:** in `tests.js`'s mode-switch seed loop add `'arb.auto': [-50, 50]` to `RANGE` and `'arb.auto'` to the `to` list (filtered by `arbMode` like the others). Expected switches that cannot hold under MECH (growth) go in the loop's existing allowance, each one checked.
- [ ] **Step 2:** `node tests/tests.js` → FAIL (`switchSeed` has no `arb.auto`).
- [ ] **Step 3:** Implement. AUTO button calls `seedSwitch('arb.auto', arbMode==='auto')`. Under AUTO render `<Hide id="arb.auto"><Field label="AUTO Offset" min={-50} max={50} step={1} unit="%" …/></Hide>` with a readout line `target {φtarget}°/g · natural {φnat}°`, plus `held by Balance Target` in `C_WARN` when `tune.arbAutoHeld`. `HIDE_ITEMS` row `{id:'arb.auto', sec:'arb', label:'AUTO Offset', fields:['fe',['arbAutoOffset']], live:st=>st.fe.arbMode==='auto'}`. `arbView`: `AUTO ±N%` and `AUTO stiffness ±N%` when the offset is not 0. Glossary/hint copy: AUTO targets the chassis's natural roll (equal 2.5 Hz springs, no bars), halfway between that and the springs' own roll; negative offset = less roll, more bar; stiffer springs get softer bars.
- [ ] **Step 4:** all suites pass; `node tests/browser/smoke.mjs` passes. Open the page in the preview (horizon and beamng, INT and PRO): the slider shows only under AUTO, moves the bars, the readout updates, MECH with a far target shows `held by Balance Target`. Screenshot for the PR.
- [ ] **Step 5:** docs, `tests-docs.js`, commit `ARB AUTO: offset slider, natural-roll readout and switch seed`.

### Task 5: Release notes and the helper

**Files:**
- Modify: `docs/HISTORY.md` (AUTO redefined; 7 %/° retired to conversion), `docs/PRESETS.md` (STREET's bars move with the new default), `README.md` if it describes AUTO
- Helper: `../beamng-helper/susposHelper/ui/modules/apps/SusposHelper/solver.js` (regenerated)

- [ ] **Step 1:** docs; `node tests/tests-docs.js` passes; commit `ARB AUTO: history, presets`.
- [ ] **Step 2:** from the manager folder, `./parity.sh --sync`. Expected: helper `solver.js` regenerated, verdict PASS. If it fails, fix in susp-os or record the gap in `beamng-helper/PLAN.md`.
- [ ] **Step 3:** ask the owner before committing the helper's regenerated `solver.js` (helper commits only when asked).
- [ ] **Step 4:** `git fetch origin main`, confirm not behind, run `/code-review`, open the PR with the template's checklist.
