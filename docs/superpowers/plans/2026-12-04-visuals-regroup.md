# VISUALS regroup (rebuild step 1) Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#55. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganise the VISUALS column into question groups with answer lines, moving today's charts in unchanged, and migrate users' saved hide ids and pins.

**Architecture:** Pure helpers (id migration, answer lines, shared chart inputs) go to module scope in `index.html`, where the test suites can slice and run them. `App`'s `visualsBody` is then re-cut into six group blocks that call those helpers. No physics, tune or share-code change.

**Tech Stack:** One `index.html` (inline React + Babel, no build). Node test suites in `tests/*.js` that slice `index.html` source with `new Function`.

**Spec:** `docs/superpowers/specs/2026-12-04-visuals-rebuild-design.md` (approved). Research: `docs/superpowers/research/2026-12-04-visuals-value-sources.md`.

## Global Constraints

- Groups, in order: DNA MATCH, `WHICH WAY WILL IT LEAN?`, `WHERE IS THE GRIP GOING?`, `HOW DOES IT RIDE AND SETTLE?`, `WILL IT BOTTOM OUT?`, `IS THE TYRE FLAT ON THE ROAD?`. No brake group in this step.
- Look: JetBrains Mono, capitals for questions and answer lines; answer lines at most about four words plus a figure.
- Colour grammar unchanged (`VIS_COL_F`/`VIS_COL_R`, NAT `#94a3b8`, target `#4ade80`, `C_WARN`, the `── colour meanings ──` constants). No text under 10 px; no text quietened with `opacity`.
- BEG still hides VISUALS. VISUALS is display only: no tune, solve, codec, garage or share-code change.
- Old hide ids and pin keys are retired, never reused. New hide ids live under `visuals.q.*`; DNA keeps `visuals.dna`.
- Docs change in the same commit as the code (CLAUDE.md table). No line numbers in docs.
- Before the PR: `git fetch origin main` and check the branch is not behind.

## Review Focus

1. **Old pins stored before this change** (`suspos_visuals_ui_v1` with `pins:['visRide']`): lean and ride both come back pinned, and every later load gives the same result (no re-migration of the new `visRide`). Test in Task 1.
2. **A layouts file exported before this change and imported after:** its hidden VISUALS parts land at the new ids. Test in Task 4.
3. **A layout that hid a whole old group** (`visuals.ride`): the four parts are hidden but the lean and ride group headers still show. Test in Task 4.
4. **CG source not RIDE HEIGHT:** the bottom group shows `NEEDS RIDE HEIGHT` and a direction line, and nothing throws on null landing peaks. Tests in Tasks 2 and 3; browser in Task 7.
5. **BeamNG (`physMode`):** no tyre group, ARB track in N/m under lean, no answer line reads alignment. Browser in Task 7.

---

### Task 0: Branch

- [ ] **Step 1:** `git fetch origin main`, check `main` is not behind, then `git checkout -b visuals-regroup`.
- [ ] **Step 2:** Commit the spec, research and this plan: `git add docs/superpowers && git commit -m "VISUALS rebuild: research, design and step-1 plan"` (with the session's Co-Authored-By line).

### Task 1: Id and pin migration helpers

**Files:**
- Modify: `index.html`, directly after `const HIDE_BY_ID=…` (inside the `// ── Section visibility` slice `tests-sections.js` already evaluates)
- Test: `tests/tests-sections.js`

**Interfaces:**
- Produces:
  - `VIS_KEYS = ['visDna','visLean','visGrip','visRide','visBottom','visTyre']`
  - `VIS_HIDE_MIGRATE: {[oldId:string]: string[]}`, the spec's "Hidden ids" table exactly
  - `VIS_PIN_MIGRATE = {visDna:['visDna'], visRide:['visLean','visRide'], visDynamics:['visRide','visBottom'], visSag:['visBottom'], visAlign:['visTyre'], visLoad:['visGrip'], visGrip:['visGrip']}`
  - `migrateVisHidden(ids: string[]) → string[]`: each old id is replaced by its mapped ids in place, others pass through, first occurrence kept
  - `repairVisUI(v) → {v:2, dock:boolean, pins:string[]}`: when `v?.v!==2`, pins go through `VIS_PIN_MIGRATE` first; then filter to `VIS_KEYS` and dedupe

- [ ] **Step 1: Write the failing tests** (add `VIS_KEYS, VIS_HIDE_MIGRATE, migrateVisHidden, repairVisUI` to the `M` return list)

```js
t('every old VISUALS hide id maps to new visuals.q.* ids (or visuals.dna) only', () => {
  for (const [k, v] of Object.entries(VIS_HIDE_MIGRATE)) {
    ok(!k.startsWith('visuals.q.'), k);
    ok(v.length && v.every(n => n === 'visuals.dna' || n.startsWith('visuals.q.')), k);
  }
});
t('migrateVisHidden: a hidden group becomes its parts; others pass through', () => {
  eq(migrateVisHidden(['arb', 'visuals.ride', 'visuals.ride.hz']),
     ['arb', 'visuals.q.lean.split', 'visuals.q.lean.arb', 'visuals.q.ride.hz', 'visuals.q.ride.damp']);
  eq(migrateVisHidden(['visuals.dynamics']), ['visuals.q.ride.dynamics', 'visuals.q.bottom.landing']);
  eq(migrateVisHidden(['visuals.q.ride.hz', 'visuals.dna']), ['visuals.q.ride.hz', 'visuals.dna']);
});
t('repairVisUI: v1 pins migrate once; v2 pins are kept as stored', () => {
  const a = repairVisUI({ dock: true, pins: ['visRide', 'visDynamics', 'junk'] });
  eq(a, { v: 2, dock: true, pins: ['visLean', 'visRide', 'visBottom'] });
  eq(repairVisUI(a), a);
  eq(repairVisUI({ v: 2, dock: false, pins: ['visRide'] }).pins, ['visRide']);
  eq(repairVisUI(null), { v: 2, dock: false, pins: [] });
});
```

- [ ] **Step 2:** `node tests/tests-sections.js`. Expect FAIL: `VIS_HIDE_MIGRATE is not defined`.
- [ ] **Step 3:** Implement the four exports above. `App` still has its own `VIS_KEYS` and repair until Task 4; leave both alone.
- [ ] **Step 4:** `node tests/tests-sections.js`. Expect all PASS.
- [ ] **Step 5: Commit:** `VISUALS: id and pin migration helpers for the question regroup`.

### Task 2: Answer-line helpers

**Files:**
- Modify: `index.html`, a new banner `// ── VISUALS: answer lines ──` placed directly before `// ── VISUALS: ride · roll · damping tracks ──`
- Test: `tests/tests.js`, a new block after the `massText` check; evaluate `slice('// ── VISUALS: answer lines ──', '// ── VISUALS: ride · roll · damping tracks ──')` together with `slice('const PHASE_NEUTRAL=', 'const PhaseHeadline=')` and `slice('// ── colour meanings ──', 'const KG_TO_LB=')`

**Interfaces:** every helper returns `{text: string, warn: boolean}`.
- `visLeanAnswer(v: number, pro: boolean)`: `balWord(v, pro?PHASE_NEUTRAL:PTS_NEUTRAL, pro?PHASE_STRONG:PTS_STRONG)`; NEUTRAL alone, else word + signed figure (`+1.2%` in PRO, `−4 PTS` in INT, `−` as U+2212). warn is always false.
- `visGripAnswer(phase: 'mid'|'entry'|'exit', gu)`, where `gu` is `gripUseOf`'s return. Spare is `1 − min(front.use, rear.use)`; under 0.02 it is `{PH} · EVEN`, otherwise `{PH} · FRONT FIRST · R n% SPARE` (or `REAR FIRST · F n% SPARE`). `PH` is MID/ENTRY/EXIT. warn when either axle `lifts`.
- `visRideAnswer(fSettle: number|null, rSettle: number|null, durSec: number, crossed: boolean)`: the slower axle, `SETTLES 0.71 S`, or `SETTLES >4.00 S` when either is null. With crossed, append ` · BUMP > REB` and warn.
- `sagRatioOf(hz: number, rideHeightM: number) → number`: `(9810/(2πhz)²) / (rideHeightM·1000)`.
- `sagRiskOf(ratio) → [label, colour]`: exactly SAG's `riskOf` (BOTTOMED ≥1 `C_ERR`, HIGH ≥0.8 `C_WARN`, MED ≥0.5 `C_CAUTION`, LOW `C_GOOD`).
- `visBottomAnswer({cg: boolean, ratioF, ratioR, peakF: number|null, peakR: number|null})`. Severity order: `F BOTTOMS`, `LANDING INTO STOPS` (a null peak, or `Math.round(peak*100)>100`), `R HIGH RISK`, `F MED RISK`, `LOW RISK`. The worse axle names itself, front on a tie. `!cg` gives `NEEDS RIDE HEIGHT`. warn for BOTTOMS, LANDING and HIGH.
- `visTyreAnswer(dynF, dynR, tgtF, tgtR, atLimit: boolean)`: `ON TARGET` when both `|dyn−tgt| ≤ 0.25`, else the worse axle as `F 0.6° OFF`. warn is `atLimit`.
- `visDnaAnswer(rows)`: `ALL MATCH`, or `n CHANGED` with warn.

- [ ] **Step 1: Write the failing tests** with these cases (using `assertEq` on `text` and `warn`):

| Call | text | warn |
|---|---|---|
| `visLeanAnswer(0.4, true)` | `NEUTRAL` | false |
| `visLeanAnswer(1.24, true)` | `LOOSE +1.2%` | false |
| `visLeanAnswer(-6, true)` | `STRONG PUSH −6.0%` | false |
| `visLeanAnswer(-4.4, false)` | `PUSH −4 PTS` | false |
| `visGripAnswer('entry', {limit:'rear', front:{use:0.88,lifts:false}, rear:{use:1,lifts:false}})` | `ENTRY · REAR FIRST · F 12% SPARE` | false |
| `visGripAnswer('mid', {limit:'front', front:{use:1,lifts:true}, rear:{use:0.99,lifts:false}})` | `MID · EVEN` | true |
| `visRideAnswer(0.62, 0.714, 1.5, false)` | `SETTLES 0.71 S` | false |
| `visRideAnswer(null, 0.5, 4, true)` | `SETTLES >4.00 S · BUMP > REB` | true |
| `visBottomAnswer({cg:false})` | `NEEDS RIDE HEIGHT` | false |
| `visBottomAnswer({cg:true, ratioF:0.3, ratioR:1.02, peakF:0.5, peakR:0.5})` | `R BOTTOMS` | true |
| `visBottomAnswer({cg:true, ratioF:0.3, ratioR:0.3, peakF:null, peakR:0.5})` | `LANDING INTO STOPS` | true |
| `visBottomAnswer({cg:true, ratioF:0.6, ratioR:0.6, peakF:0.9, peakR:0.9})` | `F MED RISK` | false |
| `visBottomAnswer({cg:true, ratioF:0.2, ratioR:0.3, peakF:0.9, peakR:1.004})` | `LOW RISK` | false |
| `visTyreAnswer(-2.1, -1.5, -2.0, -1.8, false)` | `R 0.3° OFF` | false |
| `visTyreAnswer(-2.0, -1.6, -2.0, -1.8, true)` | `ON TARGET` | true |
| `visDnaAnswer([{drift:false},{drift:true},{drift:true}])` | `2 CHANGED` | true |

Also add: `sagRatioOf(2, 0.12)` ≈ `0.5176` (±0.001), and `sagRiskOf` at 0.5 → `MED`, at 0.8 → `HIGH`, at 1.0 → `BOTTOMED`.

- [ ] **Step 2:** `node tests/tests.js`. Expect FAIL at slice: marker not found.
- [ ] **Step 3:** Implement the helpers in the new banner.
- [ ] **Step 4:** `node tests/tests.js`. Expect all PASS.
- [ ] **Step 5: Commit:** `VISUALS: answer-line helpers`.

### Task 3: Shared chart inputs, no visible change

**Files:**
- Modify: `index.html`. Add `landingDropOf` and `landingAxesOf` directly after `const landingSeedPct=…`; give `VisSuspTracks` a `parts` prop; make the SAG block use `sagRatioOf`/`sagRiskOf`; make the DYNAMICS LANDING branch use the two new functions.
- Test: `tests/tests.js` (add both names to `A`'s return list)

**Interfaces:**
- `landingDropOf(physics, tune, ch, dampingMode) → number` (metres): the two branches the LANDING view has today, inside LANDING and outside it.
- `landingAxesOf(tune, physics, ch, drop) → [{k:'F'|'R', hz, reb, bmp, rh, peak:number|null}]`: today's `ax` array without `col`, using the same `??` fallbacks (70, 39, 0.13, 0.12).
- `VisSuspTracks` gets `parts: Array<'hz'|'arb'|'damp'>`, default `['hz','arb','damp']`, and renders only the listed tracks.

- [ ] **Step 1: Write the failing test:** for each game mode's default tune, `landingAxesOf(tune, physics, ch, landingDropOf(physics, tune, ch, 'ratio'))[i].peak` equals `landingPeakOf(drop, tune.bumpZetaF/R, tune.fHz/rHz, ch.rideHeightF/R)`, with the expected value computed directly from `landingSeedPct`/`landingRef` in the test.
- [ ] **Step 2:** `node tests/tests.js`. Expect FAIL: `landingDropOf is not a function`.
- [ ] **Step 3:** Implement the functions. Switch the LANDING branch and the SAG block to them. Change no rendered output.
- [ ] **Step 4:** `node tests/tests.js && node tests/tests-docs.js`. Expect PASS. Reload the preview: DYNAMICS → LANDING and SAG read the same figures as before on one Forza tune.
- [ ] **Step 5: Commit:** `VISUALS: share the landing and sag inputs the answer lines need`.

### Task 4: The regroup

**Files:**
- Modify `index.html`:
  - `HIDE_ITEMS`: retire the 16 old `visuals.*` rows (every one but `visuals.dna`), and add the spec's new ids. Labels are the questions in capitals for groups, and chart names for parts. Tiers: grip rows `['pro']`. Games: tyre rows `GAMES_FORZA`.
  - `repairLayout`: `hidden` goes through `migrateVisHidden` before the `hideIdKnown` filter.
  - `App`:
    - delete the local `VIS_KEYS`; `usePersist('suspos_visuals_ui_v1', {v:2,dock:false,pins:[]}, repairVisUI)`.
    - `open` initialiser: drop `visRide:true, visDynamics, visSag, visAlign, visLoad, visGrip`; add `visLean:true, visGrip:false, visRide:false, visBottom:false, visTyre:false`.
    - `VIS_HIDE_ID`: `{visDna:'visuals.dna', visLean:'visuals.q.lean', visGrip:'visuals.q.grip', visRide:'visuals.q.ride', visBottom:'visuals.q.bottom', visTyre:'visuals.q.tyre'}`.
    - `visAvail`: lean, ride and bottom always; grip PRO; tyre `!physMode`; DNA `dnaLink`.
    - `VIS_FOR_SEC`: the spec's "Opening by section" table.
    - `dynView` options become RIDE / ROLL.
  - `visualsBody`: the six groups in spec order, built as follows:
    - Each header is a new module-scope `VisQHeader({title, answer, open, onToggle, pin})`. It renders the question at 10 px with letterSpacing 2. `answer.text` sits right-aligned and turns `C_WARN` when `answer.warn`. The ▲/▼ and pin follow. On a narrow column the answer wraps under the title as one piece, the way the CAMBER vs ROLL header already does.
    - The lean group is `VisRollSplit` plus `VisSuspTracks parts={['arb']}`.
    - The ride group is `VisSuspTracks parts={['hz','damp']}` plus DYNAMICS RIDE/ROLL. The ride answer comes from an `App`-level `useMemo` of `measureSettle(tune.fHz, zF, bF, tune.rHz, zR, bR, tune.settleF, tune.settleR)`, with the DYNAMICS fallbacks and no ROLL scaling.
    - The bottom group is SAG plus LANDING as its own chart (the LANDING branch moved out of DYNAMICS, minus its view toggle). Without RIDE HEIGHT → CG it shows `CHECKING TRAVEL NEEDS RIDE HEIGHTS: SET CHASSIS → CG HEIGHT SOURCE TO RIDE HEIGHT.` in place of both charts.
    - The grip group is LOAD TRANSFER then GRIP USE. The phase toggle moves to the top of the group; GRIP USE's meters are wrapped in `VisPart id="visuals.q.grip.use"`.
    - The tyre group is ALIGNMENT's two parts.
    - Each `Hide`/`VisPart` id comes from the spec list.
    - Every answer reads the variable the existing UI shows: lean `hbVal` with `uiMode==='pro'`; grip `gripUseOf(ch, tune, gripPhase, brakeBias, diff)`; tyre `align.recCamberF + tune.rollDeg × camberGain` (rear × `rearGainMult`) against `autoAlign.target`, warn when any `align.limit` value is set; DNA `dnaLink.rows`.
- Modify `tests/tests.js`: the cycle-residual slice end marker `'<Hide id="visuals.sag">'` becomes the first id that now follows the DYNAMICS block.
- Modify `tests/tests-sections.js`: `'visuals.ride'` becomes `'visuals.q.ride'` in the heldFields and spotCss tests, and the pins test's `'visuals.ride'` becomes `'visuals.q.ride'`.
- Docs:
  - `docs/VISUALS.md`: restructure by question. Each group section has its answer-line table, then its charts' existing reference sections moved under it. The container's section table and the groups table are replaced.
  - `docs/CODE_MAP.md`: `VIS_KEYS`, the new helpers, `VisQHeader`, hide ids.
  - `docs/PERSISTENCE.md`: `suspos_visuals_ui_v1` gains `v`, and both migrations are described.
  - `docs/HISTORY.md`: a "Changed" entry.
- Test: `tests/tests-sections.js`

- [ ] **Step 1: Write the failing tests** (tests-sections):

```js
t('every VISUALS hide id a migration produces is a known HIDE_ITEMS id', () => {
  for (const v of Object.values(VIS_HIDE_MIGRATE)) for (const n of v) ok(HIDE_BY_ID[n], n);
});
t('no retired VISUALS id is still a HIDE_ITEMS id', () => {
  for (const k of Object.keys(VIS_HIDE_MIGRATE)) ok(!HIDE_BY_ID[k], k);
});
t('a layout (stored or imported) holding every old VISUALS id comes back with exactly the mapped set', () => {
  const old = Object.keys(VIS_HIDE_MIGRATE);
  const want = [...new Set(old.flatMap(k => VIS_HIDE_MIGRATE[k]))].sort();
  eq(repairLayouts({ layouts: [{ id: 'a', name: 'A', hidden: old }] }).layouts[0].hidden.slice().sort(), want);
  const im = importLayouts({ layouts: [] }, { kind: 'suspos-layouts', layouts: [{ name: 'X', hidden: old }] });
  eq(im.store.layouts[0].hidden.slice().sort(), want);
});
t('a hidden old group hides its parts, not the new group headers', () => {
  const h = repairLayouts({ layouts: [{ id: 'a', name: 'A', hidden: ['visuals.ride'] }] }).layouts[0].hidden;
  ok(!h.includes('visuals.q.lean') && !h.includes('visuals.q.ride'), 'no group id');
  ok(h.includes('visuals.q.lean.split') && h.includes('visuals.q.ride.damp'), 'parts');
});
```

Add `importLayouts` to `M`'s return list (it sits inside the `// ── Section visibility` slice, after `repairLayouts`).

- [ ] **Step 2:** `node tests/tests-sections.js`. Expect FAIL on the HIDE_BY_ID checks.
- [ ] **Step 3:** Make the `index.html` changes listed above, then the test-marker and docs changes.
- [ ] **Step 4:** Run every suite: `for t in tests/*.js; do node "$t" || echo "FAIL $t"; done`. Expect no FAIL. `tests-docs.js`'s open-keys check must pass against the new initialiser.
- [ ] **Step 5:** Browser on the preview (`susp-os`, port 3001):
  - open each sidebar section and check the spec table's groups open;
  - fold each group and check the answer line reads the same figure as the balance bar, DYNAMICS, SAG, GRIP USE and ALIGNMENT on the same tune;
  - the console shows no errors.
- [ ] **Step 6: Commit:** `VISUALS: regroup by tuning question, with answer lines and id migration`.

### Task 5: Presentation fixes

**Files:**
- Modify: `index.html`. In `VisTrack`, band rects stop using `opacity={0.28}`: draw them at full opacity, each colour darkened toward `#1e293b` by a single module constant, `VIS_BAND_MIX = 0.55`. Add a small helper, `mixHex(a, b, t) → '#rrggbb'`, next to `CAT_RAMP`. In `VisRollSplit`'s footer, `nat …` / `tgt …` print as `F nn · R nn` from the same display-space fraction as the divide.
- Modify: `docs/VISUALS.md` (the band and footer descriptions).
- Test: `tests/tests.js`: `mixHex('#000000', '#ffffff', 0.5) === '#808080'` (round half up), and `mixHex(x, y, 0) === x`.

- [ ] **Step 1:** Write the two `mixHex` assertions.
- [ ] **Step 2:** `node tests/tests.js`. Expect FAIL.
- [ ] **Step 3:** Implement and apply.
- [ ] **Step 4:** All suites pass. In the browser, the RIDE Hz SOFT/ROAD/FIRM/RACE bands are distinguishable at 375 px and docked, and the ROLL SPLIT footer shows `nat F nn · R nn`.
- [ ] **Step 5: Commit:** `VISUALS: readable zone bands; NAT and target in the divide's F/R form`.

### Task 6: Guide, glossary and tips

**Files:**
- Modify `index.html`:
  - `TUTORIALS`:
    - "ARB Bias & Visuals": spot `visuals.q.lean`, and the body names WHICH WAY WILL IT LEAN?
    - "VISUALS": spot `visuals.q.lean`, `visuals.q.ride`, `visuals.q.bottom`, and the body lists the questions and says each header answers its question.
    - "Load Transfer": spot `visuals.q.grip`, body under WHERE IS THE GRIP GOING?
  - `GLOSSARY` and `GLOSSARY_SUM`:
    - five new entries, `vis-lean`, `vis-grip`, `vis-ride`, `vis-bottom` and `vis-tyre`, each stating what its answer line reads and the thresholds from Task 2;
    - `ride-roll-damping` retitled and reworded for the lean group, with its ride-track paragraphs moved into `vis-ride`;
    - `load-transfer`, `grip-use`, `sag-vs-load` and `dynamics-chart` reworded wherever they name the old groups.
  - The correction tip text `VISUALS → ALIGNMENT` becomes `VISUALS → IS THE TYRE FLAT ON THE ROAD?`.
  - Each `VisQHeader` gets a `Hint` with its `vis-*` term.
  - The RIDE Hz track's ghost rings now sit in a different group from the balance they describe: its hint and `vis-ride` say the rings mark where the derived axle would carry natural balance or the target (WHICH WAY WILL IT LEAN?).
- Modify `docs/TUTORIALS.md` and `docs/HINTS.md`. Grep all of `docs/` for `RIDE · ROLL · DAMPING`, `LOAD TRANSFER`, `GRIP USE`, `SAG vs LOAD`, `DYNAMICS` and `VISUALS → ALIGNMENT`, and fix every reference that names a group rather than a chart (CLAUDE.md's grep-the-phrase rule).
- Test: `node tests/tests-docs.js` (glossary ids resolve, tutorial quotes match).

- [ ] **Step 1:** Make the changes.
- [ ] **Step 2:** `node tests/tests-docs.js && node tests/tests-sections.js`. Expect PASS.
- [ ] **Step 3:** In the browser, run the guide's three VISUALS steps in INT and PRO. Each one lights the right group.
- [ ] **Step 4: Commit:** `VISUALS: guide, glossary and tips for the question groups`.

### Task 7: Verify and open the PR

- [ ] **Step 1:** Run all suites. Expect no FAIL.
- [ ] **Step 2:** Run the browser matrix, checking that every group renders, its answer line matches its charts, and the console is clean:
  - INT and PRO;
  - Horizon and BeamNG;
  - docked (≥1200 px), swapped (900 px) and phone (375 px);
  - CG source RIDE HEIGHT and not;
  - a DNA linked.
- [ ] **Step 3:** Seed old storage in the preview: `suspos_visuals_ui_v1 = {"dock":true,"pins":["visRide"]}`, and a layout hiding `visuals.dynamics`. Reload. Lean and ride should be pinned, and DYNAMICS and LANDING hidden. Reload again: unchanged.
- [ ] **Step 4:** `git fetch origin main`, check the branch is not behind, push, and open the PR.
