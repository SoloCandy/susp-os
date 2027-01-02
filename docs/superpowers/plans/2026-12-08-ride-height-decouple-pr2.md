# Static-ride-height travel model (PR 2) Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#62. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Read ride height as the travel left at rest — bottom-out `g = 1 + rh/sag₁g`, LANDING travel `rh·(1 − BUMP_STOP_ZONE)` — and convert every stored BOTTOM G's and LANDING target so no existing tune prints differently.

**Architecture:** One pair of closed forms (`bottomGOf` / `hzOfBottomG`) and a sag-free `landingTravel` replace every inline `rh·ω²/9810` in `index.html`. Old targets convert in exactly three places: `decodeTune` for codes (new ids 123/124; 64/84 retired; codec version 3), `repairFe` and `migrateEntry` for local records (a new `fe.schemaV`), and `garageLoadBuild` for build-only garage entries (converted against the chassis they land on). A golden fixture, made from PR 1's code before anything changes, proves the printed tunes are unchanged.

**Tech Stack:** Single-file `index.html` (inline React/JSX, no build), Node test suites in `tests/`, Playwright smoke test, BeamNG helper (`../beamng-helper`, generated `solver.js`).

**Spec:** `docs/superpowers/specs/2026-12-07-ride-height-decouple-design.md` — section "PR 2 — static-ride-height travel model", plus Anti-goals, Testing and "Left to the builder" items 2 and 3. PR 1 is SoloCandy/susp-os#61 (branch `ride-height-decouple`).

## Global Constraints

- Branch `travel-static-ride-height`, cut from `ride-height-decouple` (stacked on #61). Helper branch `sync/travel-static-ride-height`, cut from `sync/ride-height-decouple`.
- **No surprise tune changes:** every existing build, share code and garage entry prints the same `printedTuneKey` as under PR 1. The one accepted exception is EQUAL CATCH: only the RIDE REF. axle's bump is kept; the other axle re-solves.
- Static sag stays `sag₁g = g/ωn²`. Bottom-out `g_bottom = 1 + rh/sag₁g`. Inverse `hz = √(g_n·(g_bottom − 1)/rh)/2π`, `g_n = 9.81 m/s²` (`LANDING_G`). `landingTravel = rh·(1 − BUMP_STOP_ZONE)`, `BUMP_STOP_ZONE` stays 0.12.
- BOTTOM G's: new codec id **123** `rideBottomG`; id **64** retired. Old value converts as `g_new = g_old + 1`, exactly.
- LANDING drop: new codec id **124** `landingPct`; id **84** retired. Old value converts as `drop_new = drop_old·(T_new/T_old)²` on the RIDE REF. axle, at the Hz the solve reads. When `T_old ≤ 0`, convert to the drop that pins ζ at `LANDING_ZETA_MAX` (115). Clamp to `LANDING_PCT_MIN..MAX` (10..600); a clamp moves the bump and is listed in tests.
- Ids are permanent: 64 and 84 go to CODEC.md "Retired — never reuse" with the reason, and are never written again.
- Docs change in the same commit as the code (AGENTS.md table). Hints ≤ 260 characters. No line numbers in docs.
- After any physics, codec or marker change: `../parity.sh --sync`, then commit the helper's `solver.js`. Run `git fetch origin main` before each commit.
- Commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisions this plan makes (the spec's "Left to the builder")

1. **Where the id-84 conversion runs (item 2):** inside `decodeTune`, on the code's own decoded chassis, with a solve (`solveTune(ch, resolveFeEffective(ch, fe, build, null), gameMode, build, null)`, as the helper's `referenceKey` does). The spec says "on the code's own chassis". Because it lives in `decodeTune`, the helper's `solveCode` gets the same result with no helper code change. Springs never depend on `landingPct` (bump only), and the SHARED split is the same under both models (`rh·ω²` equal ⇔ `1 + rh·ω²/g` equal). So the Hz from today's solve is the Hz the old model solved on. Task 2 proves that with a test.
2. **`fe` gets its own record version** (`fe.schemaV`, `FE_SCHEMA = 2`; absent = 1). PR 1's write-back saves the migrated `ch` before `fe` is read, so keying `fe`'s conversion on `ch.schemaV` would skip it. `RH_SCHEMA` stays 2.
3. **Codec version 3.** An older cached page ignores unknown ids. Given a v3 code it would read LANDING at the default 75% and BOTTOM G's with no target: a silent tune change. With version 3 it refuses the code as "Outdated or invalid", as PR 1 does. `decodeTune` accepts 1, 2 and 3. In v1/v2, ids 64/84 hold old-model values, and an absent 84 means the old default 75%, which also converts.
4. **Build-only garage entries** (an `fe` with no `ch`) cannot convert on read, because they have no ride heights. They keep no `fe.schemaV` and convert in `garageLoadBuild` against the live chassis they land on. That is exact: the same printed tune PR 1 gave on that chassis.
5. **SAG vs LOAD's badge (item 3):** rated on bottom-out g under the static model (`bottomRiskOf(g)`): `BOTTOMED` g ≤ 1, `HIGH` g < 1.5, `MED` g < 2.0, `LOW` otherwise. The answer line takes the lower-g axle. Display only; the owner can retune the cut-offs in review.
6. **LANDING chart:** the static-sag line and the "− sag" in its TRAVEL caption go, since sag is spent before rest. `⚠ SAG IN BUMP STOPS`, the null-peak path, and `shortAxles`' "no travel" cause go too: travel is always > 0 with ride heights set.
7. Out of scope: spec item 4 (a hint naming the one missing axle) and PR 1's deferred minors.

## Review Focus

1. **A soft-sprung old LANDING code whose old travel was ≤ 0** (old `⚠ SAG IN BUMP STOPS`, ζ pinned at 115) must still print ζ 115 after conversion. → Task 3, `old code with no old travel converts to the drop that pins 115`.
2. **LOAD CODE with only the DAMPERS part of an old LANDING code onto a different chassis.** It converts on the code's own chassis, per the spec, so the receiver's bump can differ from what PR 1 printed. The test pins that this is the code's chassis, and KNOWN_ISSUES records it. → Task 3, `a dampers-only load converts on the code's own chassis`.
3. **Persisted state loaded after PR 1's `ch` write-back has already run.** The `fe` conversion must still happen, once. → Task 4, `repairFe converts an unversioned fe whatever the stored ch's version`.
4. **A build-only garage entry in LANDING or BOTTOM G's** loaded onto the current chassis prints what PR 1 printed. → Task 4, `a build-only entry converts against the chassis it loads onto`.
5. **The BOTTOM G's mirror and resolve round trip under the new formula** (switching RIDE REF., the target coming back into reach) must not move the springs. → Task 2, the existing `bottomGStep` tests with `gOf` moved to `1 + rh·ω²/g`.

---

### Task 1: Golden fixture from PR 1

**Files:**
- Create: `tests/fixtures/make-travel-golden.js`, `tests/fixtures/travel-golden.json`

**Interfaces:**
- Produces: `tests/fixtures/travel-golden.json`, an array of `{kind:'code'|'persisted'|'entry'|'build', note, code?, ch?, fe?, dr?, key, catchRef?}`. `key` is PR 1's `printedTuneKey` (Forza: `springUnit('lbin')`; BeamNG: `null`) after the load that kind stands for:
  - `code`: LOAD CODE with every part ticked into DEF state.
  - `persisted` / `entry`: the record as stored, solved.
  - `build`: the build's fe on the given ch.
  - `catchRef` is `'F'` or `'R'` for EQUAL CATCH rows (the axle whose bump must hold).

- [ ] **Step 1: Write the generator.** It loads `index.html` from `git show <ref>:index.html`, with `<ref>` as an argument defaulting to `HEAD`, using the same slice-and-eval loading as `tests/tests-share.js`. The grid:
  - games horizon / motorsport / beamng;
  - chassis: PR 1's `CHS` set from `tests/tests-ride.js`, each with ride heights 0.13/0.12, plus one soft car where `landingTravel ≤ 0` on the front at 1.2 Hz;
  - fe: `dampingMode:'landing'` × `landingPct` {10, 40, 75, 200, 600} × `rideRef` {front, rear, shared} × `bumpBalMode` {default, `'catch'`}; `rideStiffMode:'bottomG'` with `rideBottomG` {1.2, 2, 3} × `rideRef`; `rearHzMode:'shared'` + BOTTOM G's.

  For `code`, encode with PR 1's `encodeTune` (version 2), and also emit a version-1 copy of each LANDING row (rewrite the leading `2|` to `1|`, as in `tests/tests-share.js`). For `persisted` and `entry`, store the raw `ch`/`fe` objects without `fe.schemaV`. For `build`, store fe only, with the ch it is solved on.

- [ ] **Step 2: Run it against PR 1.**

Run: `node tests/fixtures/make-travel-golden.js 069775f > tests/fixtures/travel-golden.json && node -e "const a=require('./tests/fixtures/travel-golden.json');console.log(a.length, new Set(a.map(r=>r.kind)))"`
Expected: a few hundred rows, all four kinds.

- [ ] **Step 3: Commit.**

```bash
git add tests/fixtures/make-travel-golden.js tests/fixtures/travel-golden.json
git commit -m "Tests: golden printed tunes from PR 1, for the travel model change"
```

### Task 2: The static model — closed forms and every pure consumer

**Files:**
- Modify: `index.html`:
  - the LANDING block (`landingTravel`, `landingCatchDrop`, `landingBumpZeta`, `landingPeakOf`, `landingAxesOf`, and the `landingSeedPct` comment);
  - `bottomGStep`;
  - the SHARED branch comment in `feelToPhysics`;
  - `sagRatioOf` / `sagRiskOf` / `visBottomAnswer`;
  - `entrySummary`'s bottom-out g;
  - the `sanitizeTune` `rideBottomG` envelope.
- Modify: `docs/PHYSICS.md`: "Natural sag and bottoming risk", "BOTTOM G's stiffness mode", the LANDING sections.
- Test: `tests/tests.js`, `tests/tests-ride.js`, `tests/tests-sections.js`, `tests/tests-docs.js` if it pins a formula.

**Interfaces:**
- Produces, beside `landingTravel`:
  - `bottomGOf(hz:number, rhM:number) → number`, equal to `1 + rhM·(2π·hz)²/LANDING_G`;
  - `hzOfBottomG(g:number, rhM:number) → number`, equal to `√(LANDING_G·max(0, g − 1)/rhM)/2π`;
  - `landingTravel(hz, rh)`, now `hz>0 ? rh·(1 − BUMP_STOP_ZONE) : 0` (signature kept for the helper);
  - `bottomRiskOf(g) → [band, colour]`, replacing `sagRatioOf` + `sagRiskOf`;
  - `visBottomAnswer({rh, gF, gR, peakF, peakR})`, where `gF`/`gR` replace `ratioF`/`ratioR`.
- Consumes: PR 1's `hasRideHeights`.

- [ ] **Step 1: Write the failing tests** in `tests/tests.js`:
  - `bottomGOf and hzOfBottomG invert each other` (hz ∈ {0.8, 1.5, 2.5, 4}, rh ∈ {0.05, 0.13, 0.4}, round trip within 1e-12);
  - `bottomGOf is 1 + rh/sag` (`bottomGOf(hz, rh) === 1 + rh/(9.81/(2π·hz)²)` within 1e-12);
  - `landingTravel ignores sag` (`landingTravel(1.2, 0.13) ≈ 0.1144` and > 0 for every hz > 0);
  - `landingCatchDrop and landingPeakOf agree` (peak = 1 at the catch drop);
  - `springs do not depend on landingPct` (for every game and ride ref in `CHS`, solve at `landingPct` 20 and 400: `physics.frontHz`, `tune.rHzTarget`, `tune.fHz`, `tune.rHz` identical);
  - `SHARED split unchanged by the model` (front/rear Hz equal the PR 1 values from `travel-golden.json` SHARED rows).

  In `tests/tests-ride.js`, change `gOf` to `1 + rh·(2π·hz)²/9810` (rh in mm) and the resolve expectation to `hzOfBottomG`. The mirror and resolve tests must keep their assertions; that is Review Focus 5. In `tests/tests-sections.js`, `visBottomAnswer` takes `{rh, gF, gR, …}`, and `bottomRiskOf` bands at 1, 1.5 and 2.0 g.

- [ ] **Step 2: Run them to watch them fail.**

Run: `node tests/tests.js; node tests/tests-ride.js; node tests/tests-sections.js`
Expected: FAIL. `bottomGOf` and `hzOfBottomG` are not defined, and `landingTravel(1.2, 0.13)` returns the old value.

- [ ] **Step 3: Implement.** Replace every inline `rh·(2π·hz)²/9810` and its inverse in the pure code named under Files with `bottomGOf` / `hzOfBottomG`. The `sanitizeTune` envelope becomes `[bottomGOf(HZ_MIN, 0.0127), bottomGOf(HZ_MAX, 1.22)]`. `landingPeakOf` keeps its `c > 0` guard, which now fails only at hz ≤ 0. Update the comments that state the old formula (`landingSeedPct`'s closed form; SHARED: the ratio `√(rhAvg/rh)` still makes both axles' `bottomGOf` equal). Rewrite PHYSICS.md's formulas and the double-counting rationale (spec "Why") in the same commit.

- [ ] **Step 4: Run every suite.**

Run: `f=0; for t in tests/*.js; do node "$t" >/dev/null || { echo "FAILED: $t"; f=1; }; done; echo $f`
Expected: `0`. If a test pins an old-model number (an old LANDING % or a bottom g), rewrite it to the new closed form and note each one in the ledger.

- [ ] **Step 5: Commit.** Message: `Travel model: ride height is the travel left at rest (1 + rh/sag, 0.88·rh)`.

### Task 3: Codec v3 — ids 123/124, 64/84 retired and converted

**Files:**
- Modify: `index.html`: `CODEC_FIELDS`, `CODEC_VERSION`, `encodeTune`, `decodeTune`, `SHARE_PARTS` keys if they name ids, `CODEC_EXCLUDED`.
- Modify: `docs/CODEC.md` (Version section: v3; Retired: 64, 84 with reason; ids 123/124), `docs/KNOWN_ISSUES.md` (the dampers-only partial-load note).
- Test: `tests/tests-share.js`, `tests/tests-docs.js`.

**Interfaces:**
- Consumes: Task 2's `landingTravel`, `peakCompressionFactor`, `landingRef`; `solveTune`, `resolveFeEffective`.
- Produces:
  - `FE_SCHEMA = 2`; `DEF_FE.schemaV = FE_SCHEMA`.
  - `legacyLandingPct(ch, fe, dr) → number|null`. It returns the converted % for an fe in LANDING with `hasRideHeights(ch)`, and null otherwise. It solves on (ch, fe, dr), then:
    - `r = landingRef(physics.rideRef, physics.frontHz, tune.rHzTarget ?? tune.rHz, ch)`, the Hz `landingSeedPct` documents;
    - `T_new = landingTravel(r.hz, r.rh)` and `T_old = r.rh·(1 − BUMP_STOP_ZONE) − LANDING_G/ω²`;
    - if `T_old > 0`: `pct·(T_new/T_old)²`;
    - else: `100·(T_new·ω/peakCompressionFactor(LANDING_ZETA_MAX))²/(2·LANDING_G)/r.rh·(1 + 1e-6)`;
    - then `clampLandingPct`.
  - `migrateFeTargets(fe, ch, dr) → fe`. It returns fe as is when `fe.schemaV >= FE_SCHEMA`. Otherwise it returns `{...fe, schemaV: FE_SCHEMA}` with `rideBottomG + 1` when it is a number, and `landingPct` replaced by `legacyLandingPct` when that is non-null. Pure, and idempotent by `schemaV`.
  - Codec v3: ids 123 (`rideBottomG`) and 124 (`landingPct`) are written; 64 and 84 are never written. A v1/v2 code reads 64/84 (absent 84 = 75) into `fe` and runs `migrateFeTargets` after PR 1's ride-height migration. A v3 code ignores 64/84 and gets `fe.schemaV = FE_SCHEMA`.

- [ ] **Step 1: Write the failing tests** in `tests/tests-share.js`:
  - `every golden code prints as under PR 1`: for each `kind:'code'` row, decode → `sanitizeTune` → `mergeTune` into DEF with every part → solve → `printedTuneKey` equals `row.key`. For `catchRef` rows, compare springs, bars, rebound and the `catchRef` axle's bump only. Clamped conversions are listed in an explicit array that the test also asserts.
  - `CODEC_VERSION is 3; decode accepts 1, 2 and 3 only`.
  - `64/84 are never written; 123/124 are` (encode a BOTTOM G's + LANDING tune, scan its ids).
  - `old code: rideBottomG converts by +1 exactly`.
  - `old code with no old travel converts to the drop that pins 115` (the soft-car golden row prints bump ζ 115; Review Focus 1).
  - `old code without id 84 in LANDING converts the default 75`.
  - `a dampers-only load converts on the code's own chassis` (decode an old LANDING code; its `fe.landingPct` equals `legacyLandingPct` on the code's ch, not the receiver's; Review Focus 2).
  - `migrateFeTargets is idempotent`.
  - In `tests/tests-docs.js`, CODEC.md lists 64/84 as retired and 123/124 as live.

- [ ] **Step 2: Run them to watch them fail.**

Run: `node tests/tests-share.js`
Expected: FAIL. Golden keys differ in LANDING and BOTTOM G's rows, and `CODEC_VERSION` is 2.

- [ ] **Step 3: Implement** in the codec region: the CODEC_FIELDS entries (64/84 marked retired; decode reads them only for version < 3), the version check, `legacyLandingPct` and `migrateFeTargets` beside `migrateRideHeights`, and the CODEC.md and KNOWN_ISSUES text.

- [ ] **Step 4: Run every suite, then `../parity.sh --sync`.**
Expected: suites `0`. Parity OK except that the helper's `solver.js` is regenerated and uncommitted; Task 7 commits it.

- [ ] **Step 5: Commit.** Message: `Codec v3: BOTTOM G's and LANDING targets in the static model (ids 123/124; 64/84 retired)`.

### Task 4: Local records — persisted fe, garage entries, build loads

**Files:**
- Modify: `index.html`: `repairFe` (takes `(fe, raw)`, reads the stored chassis like `storedFe`), `migrateEntry`, `normalizeEntry` if it bypasses `migrateEntry`, `garageLoadBuild`.
- Modify: `docs/PERSISTENCE.md` (an `fe.schemaV` section beside the ride-height one).
- Test: `tests/tests-share.js`, `tests/tests-garage.js`, `tests/tests-history.js` if the usePersist harness needs a case.

**Interfaces:**
- Consumes: Task 3's `migrateFeTargets(fe, ch, dr)`, `FE_SCHEMA`; PR 1's `migrateStoredCh`, `repairCh`, `storedFe`.
- Produces:
  - `storedCh() → ch`, the stored `suspos_ch_v8` migrated by `migrateStoredCh`;
  - `repairFe(fe, raw)`, which runs `migrateFeTargets` on an unversioned raw fe with `storedCh()` and the stored dr;
  - `migrateEntry(e)`, which converts `e.fe` against the entry's migrated `e.ch` when it has one, and leaves a build-only entry's fe unversioned;
  - `garageLoadBuild`, which runs `migrateFeTargets(e.fe, liveCh, e.dr ?? liveDr)` before merging.

- [ ] **Step 1: Write the failing tests:**
  - `every golden persisted record prints as under PR 1` (repairCh + repairFe on the raw pair);
  - `every golden garage entry prints as under PR 1` (migrateEntry);
  - `a build-only entry converts against the chassis it loads onto` (golden `build` rows; Review Focus 4);
  - `repairFe converts an unversioned fe whatever the stored ch's version` (stored ch already at schemaV 2; Review Focus 3);
  - `a build-only entry keeps no schemaV on read, and gets it on load`;
  - `import (normalizeEntry) converts like a read`.

- [ ] **Step 2: Run them to watch them fail.**

Run: `node tests/tests-share.js; node tests/tests-garage.js`
Expected: FAIL. Golden keys differ in the persisted, entry and build rows.

- [ ] **Step 3: Implement** as in Interfaces, and update PERSISTENCE.md in the same commit.

- [ ] **Step 4: Run every suite.** Expected `0`.

- [ ] **Step 5: Commit.** Message: `Persistence: stored BOTTOM G's and LANDING targets convert once (fe.schemaV)`.

### Task 5: The screen — charts, readouts, sliders and copy

**Files:**
- Modify `index.html`:
  - the RIDE panel BOTTOM G's IIFE (`hzToBottomG` / `bottomGToHz` → `bottomGOf` / `hzOfBottomG`);
  - the SHARED SOLVED SPLIT readout;
  - the RIDE readouts (`spr.g`, the SHARED label);
  - `visSagBody`;
  - the LANDING chart (`visBottom` / `landingAxesOf` consumers);
  - the DAMPERS LANDING readout;
  - `shortAxles`;
  - hint strings and glossary entries `sag`, `bottoming`, `sag-vs-load`, `landing`, `bottom-g`.
- Modify: `docs/VISUALS.md`, `docs/HINTS.md`, `docs/SLIDERS.md`.
- Test: `tests/tests-sections.js`, `tests/tests-ride.js` source checks, `tests/browser/smoke.mjs`.

**Interfaces:**
- Consumes: Task 2's `bottomGOf`, `hzOfBottomG`, `landingTravel`, `bottomRiskOf`, `visBottomAnswer({rh, gF, gR, peakF, peakR})`.

- [ ] **Step 1: Write the failing tests:**
  - a source check that `index.html` outside the LANDING block has no inline `/9810` bottom-g formula (grep `Math.pow(2*Math.PI*` next to `/9810`);
  - `SAG IN BUMP STOPS` is gone;
  - `shortAxles` has no "static sag already uses its ride height" text;
  - `visSagBody` draws the vertical line from (1 g, 0) with slope sag₁g per g, and the outside line from (0 g, 0) with slope `φ·track/2` per g, bottoming at `rh/(φ·track/2)`. Test this through whatever pure helper the chart reads, extracting `sagLinesOf(tune, ch)` if needed.

- [ ] **Step 2: Run them to watch them fail.**

Run: `node tests/tests-sections.js; node tests/tests-ride.js`
Expected: FAIL on the source checks.

- [ ] **Step 3: Implement.** Make these changes:
  - SAG vs LOAD: compression from rest. The vertical line starts at 1 g, and the x axis keeps 0 g so the outside-wheel line, from 0, fits.
  - LANDING chart: drop the sag line and caption term, so the caption reads `TRAVEL = ride height − 12%`.
  - DAMPERS: drop `⚠ SAG IN BUMP STOPS`.
  - BOTTOM G's slider: range `bottomGOf(HZ_MIN/HZ_MAX, rh)`.
  - Hints and glossary: say "from rest". Keep each hint ≤ 260 characters, and update HINTS.md quotes to match exactly.

- [ ] **Step 4: Run every suite, the smoke test, and the browser check.**

Run: `f=0; for t in tests/*.js; do node "$t" >/dev/null || { echo "FAILED: $t"; f=1; }; done; echo $f; node tests/browser/smoke.mjs | tail -1`
Expected: `0` and `30 of 30 … 0 failed`. In the browser (preview `susp-os-py`, port 3010), INT and PRO × Horizon, Motorsport and BeamNG:
  - default car with ride heights 0.13/0.12: SAG vs LOAD front bottoms near 2.6 g (spec "Why");
  - the LANDING front travel reads about 4.5 in;
  - BOTTOM G's switch on and off moves no spring;
  - an old LANDING code pasted into LOAD CODE prints the same bump as on `ride-height-decouple`.

- [ ] **Step 5: Commit.** Message: `VISUALS and RIDE: bottom-out and travel from rest`.

### Task 6: Docs sweep

**Files:** `docs/HISTORY.md` (one "Changed" entry: the double count, the conversions, the EQUAL CATCH exception), `docs/KNOWN_ISSUES.md` (remove what is no longer true, such as sag-in-bump-stops; add the EQUAL CATCH conversion and the dampers-only partial load), `docs/TUTORIALS.md`, `README.md`, `docs/CODE_MAP.md` (new functions in "Pure physics entry points").

- [ ] **Step 1:** Run `grep -rn "rh/sag\|0.88·rh − \|− sag\|SAG IN BUMP\|ratio of sag\|9810" docs README.md | grep -v superpowers | grep -v HISTORY` and rewrite each live hit. HISTORY entries are history and stay as written.
- [ ] **Step 2:** Run `node tests/tests-docs.js`. Expected: all checks pass.
- [ ] **Step 3: Commit.** Message: `Docs: travel measured from rest`.

### Task 7: The BeamNG helper

**Files (in `../beamng-helper`, branch `sync/travel-static-ride-height`):** `susposHelper/ui/modules/apps/SusposHelper/solver.js` (regenerated), `tests/solver.test.js`, `PLAN.md`.

- [ ] **Step 1:** `cd .. && ./parity.sh --sync`, then `cd beamng-helper && npm test`. Expected: the grid passes, since `referenceKey` and `solveCode` share the new decode.
- [ ] **Step 2:** Add the test `old-id codes (64/84) print as under susp-os PR 1`. It reads `../susp-os/tests/fixtures/travel-golden.json`, takes the `kind:'code'` rows for BeamNG, and asserts `keyOf(solveCode(S, row.code).menu)` equals `row.key`'s eight menu values, with the same `catchRef` rule. `npm test` passes.
- [ ] **Step 3:** In PLAN.md, note that codes are version 3 and that BOTTOM G's and LANDING targets read in the static model.
- [ ] **Step 4:** `cd .. && ./parity.sh`. Expected: `PARITY OK`.
- [ ] **Step 5: Commit in the helper.** Message: `solver.js: re-sync with susp-os static-ride-height travel model`. The PR opens only on the owner's go-ahead, noting "merge after the susp-os PR".
