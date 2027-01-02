# TERRAIN Alignment Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#90. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add TERRAIN, a second AUTO alignment beside AUTO and MANUAL that prints camber from a Rest Camber target (no roll term), slight toe-in and high caster, for high-speed rough ground.

**Architecture:** Two new `dr` fields beside the untouched `alignManual`: `alignAuto` (`'corner'|'terrain'`) and `alignRestTarget`. `computeAlignment` gains a TERRAIN branch returning the same shape, so `alignOut`, the offsets, share codes and MANUAL translation work unchanged. The ALIGNMENT section's mode control becomes three buttons that map onto the two fields.

**Tech Stack:** single-file `index.html` (React via in-page Babel), Node test suites in `tests/*.js` (no deps), Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-12-terrain-alignment-design.md`

## Global Constraints

- Branch `terrain-alignment`, built on PR #89's `auto-align-unbanded`; #89 merges first, then rebase.
- `alignManual` and every reader of it stay unchanged.
- New codec ids: **129** `alignAuto` (enum: `corner` 0, `terrain` 1; default omitted), **130** `alignRestTarget` (raw number, absent = build default). No `CODEC_VERSION` bump. Ids are permanent.
- Constants (estimates, recorded in KNOWN_ISSUES): `TERRAIN_REST_BY_BUILD={street:-0.5,track:-0.8,race:-1.0,drift:-1.5,rally:-0.8,offroad:-0.3,drag:0.0}`; `TERRAIN_REAR_SHARE={offroad:0}` (else 0.5); `TERRAIN_TOE_F=0.1`, `TERRAIN_TOE_R=0.1`, `TERRAIN_CASTER=6.5`; `BUILD_TYPICAL.restCamber`: offroad `[-0.8,0]`, rally `[-1.2,-0.3]`, every other build its default ±0.3.
- Formulas: `camberF=round(rest+fwdReduction)`, `camberR=round(rest×rearShare)`, `toeF=round(0.1+(fHz−1.8)×0.010)`, `toeR=round(0.1+((1−frontBias/100)−0.5)×0.10)`, `caster=round(6.5+(fHz−1.8)×0.2+(frontBias−50)×0.02−(FWD?0.5:0))`; `round` = `alignRound`.
- BEG always computes CORNER. No factory preset uses TERRAIN. `tests/fixtures/build-golden.json` is not re-recorded and must stay passing.
- Rest Camber is unbounded like the Camber Target (0.1° rounding only); the slider spans what the Camber Target slider spans.
- Docs in the same commit as the change they describe (AGENTS.md table); `node tests/tests-docs.js` after every docs edit. After any change to `index.html` physics: `../parity.sh --sync` and commit the helper's `solver.js` on its own `terrain-alignment` branch.
- UI labels: `AUTO · TERRAIN · MANUAL`, slider `Rest Camber`, card header `TERRAIN · {BUILD}`.

## Review Focus

1. **MANUAL → TERRAIN while `alignAuto` is still `'corner'`:** must land on the MANUAL values, i.e. translate against TERRAIN's AUTO, not the AUTO currently computed. (Test in Task 3.)
2. **A Rest Camber typed past Forza's span (−8°):** printed −5.0 with LIMIT in Forza, −8.0 in BeamNG. (Test in Task 1.)
3. **A build pick with a set Rest Camber:** carries its nudge from the old build's default to the new one; an unset one follows the build. (Test in Task 2.)
4. **BEG with a stored `alignAuto:'terrain'`:** prints CORNER; going back to INT restores TERRAIN. (Test in Task 3.)
5. **An old save, backup or share code without the fields:** reads `'corner'`/`null` and prints bit-identically (golden suite) ; the ALIGNMENT section reset returns both to defaults. (Tests in Task 2.)

---

### Task 1: TERRAIN maths in `computeAlignment`

**Files:**
- Modify: `index.html` (beside `CAMBER_TARGET_BY_BUILD` / `camberTargetOf`; `computeAlignment`; `BUILD_TYPICAL`)
- Create: `tests/tests-terrain.js` (loads `index.html` with the same slices as `tests/fixtures/build-golden-cases.js`'s `load`, returning the names below)
- Modify docs: `docs/ALIGNMENT.md` (new "TERRAIN" section: intent, formulas, tables, why), `docs/SLIDERS.md` (`restCamber` row in the TYPICAL table), `docs/KNOWN_ISSUES.md` (TERRAIN constants are estimates), `docs/CODE_MAP.md` (computeAlignment's new parameters)

**Interfaces:**
- Produces: `TERRAIN_REST_BY_BUILD`, `TERRAIN_REAR_SHARE`, `TERRAIN_TOE_F`, `TERRAIN_TOE_R`, `TERRAIN_CASTER`; `restTargetDefOf(build) -> number`; `restTargetOf(dr) -> number` (stored or default); `restTargetCarry(v, fromBuild, toBuild) -> number|null` (mirrors `camberTargetCarry`); `computeAlignment(ch, tune, layout, buildType, camberTarget=null, auto='corner', restTarget=null)` returning the existing shape plus `auto` (`'corner'|'terrain'`). In TERRAIN `target` and `roll` are still the CORNER ones.

- [ ] **Step 1: Write the failing tests** in `tests/tests-terrain.js`:
  - `terrain camber is the rest target whatever the roll`: OFFROAD AWD default chassis, rollDeg 2 and 18 → `recCamberF === -0.3`, `recCamberR === 0`.
  - `rally rear follows the front at half`: RALLY AWD → `-0.8 / -0.4`.
  - `FWD front adds 0.3`: OFFROAD FWD → `recCamberF === 0`.
  - `a set rest target wins`: restTarget −1.2, RALLY RWD → `-1.2 / -0.6`.
  - `toe-in both axles at every bias`: frontBias 1..99 step 7, fHz 0.8..3 → `recToeF > 0 && recToeR > 0`.
  - `caster sits 6–7.2 on default chassis` for each build/layout; FWD 0.5 below RWD.
  - `soft heavy truck`: `{weight:7000,cgHeight:0.95,trackF:1.75,trackR:1.75,frontBias:55}`, AWD, `rideStiffness:0.8, arbMode:'man', arbManF:1, arbManR:1` solved for OFFROAD → TERRAIN `alignOut(...,'pro','horizon')` camber `-0.3 / 0`, no camber LIMIT; CORNER is `-5` with LIMIT.
  - `corner unchanged`: for a grid of builds/layouts, `computeAlignment(...)` with no new args deep-equals the call with `'corner'`.
  - `target and roll are the corner ones in TERRAIN` (equal to the CORNER call's).
  - Review Focus 2: rest −8, Forza → `alignOut` prints −5 with `limit.camberF`; BeamNG → −8, no LIMIT.
- [ ] **Step 2: Run** `node tests/tests-terrain.js` — expect failures (`TERRAIN_REST_BY_BUILD is not defined` / wrong values).
- [ ] **Step 3: Implement** the constants, the three helpers and the TERRAIN branch per Global Constraints. `why` lists TERRAIN's terms (`REST` or `TARGET` when set, `FWD`, `REAR ×share`, toe and caster terms). Add `restCamber` to `BUILD_TYPICAL` (`src:'E'`).
- [ ] **Step 4: Run** `node tests/tests-terrain.js` → all pass; every `tests/*.js` passes (the golden suite proves CORNER prints unchanged).
- [ ] **Step 5: Docs** (ALIGNMENT, SLIDERS TYPICAL row, KNOWN_ISSUES, CODE_MAP); `node tests/tests-docs.js` passes.
- [ ] **Step 6: Sync and commit** — `../parity.sh --sync` → PARITY OK; commit susp-os (`Alignment: TERRAIN maths in computeAlignment`), then the helper's `solver.js` on `beamng-helper` branch `terrain-alignment`.

### Task 2: Storage, sanitize, share codes and build pick

**Files:**
- Modify: `index.html` (`DEF_DR`; `sanitizeTune`'s dr block; `CODEC_FIELDS` ids 129/130 with `ALIGN_AUTO_ENC={corner:0,terrain:1}` / `ALIGN_AUTO_DEC=['corner','terrain']`; `SHARE_PARTS` `align` keys; the ALIGNMENT `fields` list in the section table; App's build pick and preset load where `camberTargetCarry` is applied)
- Test: `tests/tests-terrain.js`
- Modify docs: `docs/CODEC.md` (ids 129/130 rows, the `align` part keys, the older-app note), `docs/PERSISTENCE.md` (the two `dr` fields), `docs/SLIDERS.md` (Rest Camber row with `<!--@range dr.alignRestTarget-->` if tests-docs can read its rounding-only bound; else a plain row)

**Interfaces:**
- Consumes: `restTargetCarry`, `restTargetDefOf` (Task 1).
- Produces: `dr.alignAuto` (default `'corner'`), `dr.alignRestTarget` (default `null`), `ALIGN_AUTO_ENC`, `ALIGN_AUTO_DEC`.

- [ ] **Step 1: Write the failing tests:**
  - `codec round-trips terrain`: `decodeTune(encodeTune({...dr alignAuto:'terrain', alignRestTarget:-0.6}))` → both back.
  - `absent ids read corner and default`: a code from `DEF_DR` contains neither id 129 nor 130; decodes to `'corner'` / `null`.
  - `unknown enum index reads corner`: hand-built code with `129:7` → `'corner'`.
  - `sanitize`: `alignAuto:'banana'` → `'corner'`; `alignRestTarget:-0.66` → `-0.7`; `-12.34` → `-12.3`; a string → `null`.
  - `share part align carries both` (SHARE_PARTS keys include them).
  - Review Focus 3: `restTargetCarry(-0.6,'offroad','rally') === -1.1`; `restTargetCarry(null,…) === null`.
  - Review Focus 5: `sectionDefaults`-equivalent — DEF_DR's two fields are `'corner'` / `null` and the section `fields` list names both.
- [ ] **Step 2: Run** `node tests/tests-terrain.js` → new tests fail.
- [ ] **Step 3: Implement** the fields, sanitize rules, codec ids, share keys, section fields and the build-pick / preset carry.
- [ ] **Step 4: Run** every `tests/*.js` → pass (tests-docs checks the new ids against CODEC.md).
- [ ] **Step 5: Commit** (`Alignment: TERRAIN storage, share codes and build pick`); re-sync and commit the helper if `solver.js` changed (it slices `CODEC_FIELDS`).

### Task 3: The control, App wiring and what TERRAIN shows

**Files:**
- Modify: `index.html` — App (`autoAlign` passes `uiMode==='beginner'?'corner':dr.alignAuto` and `restTargetOf(dr)`; replace `setAlignManual` with `setAlignMode(mode)` built on a pure helper), the ALIGNMENT section (three-way `OptionSeg`, Rest Camber `FeelSlider` in TERRAIN in place of Camber Target, ref = build default, `typical={typicalBand('restCamber',{neg:true})}`), `HIDE_ITEMS` (`align.restTarget`, live while `!alignManual && alignAuto==='terrain'`), the card header (`TERRAIN · {BUILD}`), VISUALS (tyre answer in TERRAIN: information `TERRAIN · F x° at roll`; camber chart: a marker at 0° roll for the Rest Camber), the Alignment Mode hint, glossary (`align-mode` updated, new `align-terrain`)
- Test: `tests/tests-terrain.js`; `tests/browser/smoke.mjs` only if it enumerates the mode buttons
- Modify docs: `docs/HINTS.md` (every new or changed string), `docs/VISUALS.md`, `docs/TUTORIALS.md` ("What each tier adds"), `docs/CODE_MAP.md` (`alignModePatch`), `docs/HISTORY.md` (entry), `README.md` only if it names the alignment modes

**Interfaces:**
- Consumes: Task 1's `computeAlignment` signature and `restTargetOf`; Task 2's fields.
- Produces: `alignModePatch(p, mode, autoOf, tier, gm) -> dr` (pure, outside App): `mode` ∈ `'auto'|'terrain'|'manual'`; `autoOf(alignAuto) -> computeAlignment result` for the requested AUTO. To an AUTO: `{alignManual:false, alignAuto}`, plus, when leaving MANUAL, `alignOfsFrom(autoOf(alignAuto), alignManOf(p))`; between AUTOs offsets are kept. To MANUAL: today's `setAlignManual(true)` result from the current AUTO + intent; `alignAuto` kept.

- [ ] **Step 1: Write the failing tests** for `alignModePatch`:
  - Review Focus 1: from MANUAL (camber −1.0/−0.2, toe 0.1/0.1, caster 6.6) with `alignAuto:'corner'` → `'terrain'`: `alignOut(autoOf('terrain'), patched, 'pro','horizon')` prints the MANUAL values.
  - `between AUTOs offsets are kept` (same `alignOfs*` before and after).
  - `to MANUAL keeps alignAuto` and starts from AUTO + intent.
  - Review Focus 4: with `alignAuto:'terrain'`, the BEG computation (`'corner'`) differs from INT's and equals plain CORNER.
- [ ] **Step 2: Run** `node tests/tests-terrain.js` → fail (`alignModePatch is not defined`).
- [ ] **Step 3: Implement** `alignModePatch`, App wiring, the control, the slider swap, HIDE_ITEMS row, header, VISUALS answer and 0°-roll marker, hints and glossary.
- [ ] **Step 4: Run** every `tests/*.js` → pass; `node tests/tests-docs.js` → pass (HINTS quotes, HIDE_ITEMS, ≤ 260-char hints).
- [ ] **Step 5: Browser check** — `node tests/browser/smoke.mjs` → 37/37 (needs `cdn.jsdelivr.net`; if it can't resolve, say so and rely on CI). Look at INT and PRO in Horizon and BeamNG: three-way control, Rest Camber slider with its TYPICAL band, header, a soft truck's camber near −0.3 / 0.
- [ ] **Step 6: Commit** (`ALIGNMENT: AUTO · TERRAIN · MANUAL`); `../parity.sh` → PARITY OK (re-sync and commit the helper if `solver.js` changed).

### Task 4: Review and PRs

- [ ] **Step 1:** Rebase both `terrain-alignment` branches on `main` once #89 / helper #13 have merged; re-run every suite and `../parity.sh --sync`.
- [ ] **Step 2:** `/code-review` the susp-os branch; fix findings; re-run suites.
- [ ] **Step 3:** Push both branches and open PRs (susp-os first; the helper PR notes its CI needs the susp-os PR merged).
