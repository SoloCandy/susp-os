# MANUAL springs and dampers Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#115. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stiffness, Rebound Mode and Bump Mode each gain MANUAL, which holds the numbers typed into the
game.

**Architecture:** `feelToPhysics` turns typed values into Hz and ζ, so everything downstream reads them as
it does today, and `computeTune` prints the typed values instead of solving its own. Switching in and out,
Beginner's conversion and the share code's fallback values are pure functions beside `switchSeed`. The
sidebar, layouts, flags and LOAD CODE matching then use those.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice
`index.html`, Playwright smoke test, the generated `solver.js` in `../beamng-helper`.

**Spec:** `docs/superpowers/specs/2026-12-27-manual-springs-dampers-design.md`

## Global Constraints

- Branch `manual-springs-dampers`, cut from `origin/main` once the DECODE import-fixes PR has merged, or
  from `decode-import-fixes` if it hasn't. Normal checkout, not a worktree. `git fetch origin main` before
  each commit.
- With MANUAL off, every printed value, build and share code is identical before and after.
- `rideStiffMode:'man'` (id 63, index 2), `dampCharMode:'man'` (id 51, index 2), `dampingMode:'man'`
  (id 11, index 3). `rideManF/R` = ids 131/132, `rebManF/R` = 133/134, `bumpManF/R` = 135/136. Recheck
  that 131 is still free. Ids are permanent. `CODEC_VERSION` does not change.
- Units: springs in lb/in at the wheel in every game; dampers in clicks, or N/m/s at the wheel in BeamNG.
- INT and PRO only. MANUAL is never suggested by a mode suggestion or build nudge.
- MAN bars, DECODE and existing exported names and signatures do not change.
- New solver code goes above `const arbRowMeta=`, inside the region the helper slices.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in them.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is
  no output. `parity.sh` reports the helper out of date from Task 1 until Task 6.
- Commit messages end `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Decisions the spec left open

Tried in a scratch copy of the solver, on several thousand random tunes each.

1. **MANUAL springs entered from ARB Balance CO-SOLVE set it to MECH.** CO-SOLVE can't run, and reading it
   as WEIGHT moved the bars by more than one step in 1,250 of 3,000 switches; MECH did in 291. A *stored*
   CO-SOLVE (a code, a build) is still read as WEIGHT, as the spec says.
2. **Rebound MANUAL can move bump by a step.** BUMP RATIO is now a percentage of the printed rebound, not
   the unrounded one. The switch nudges the bump value to hold it where it can. In the trial, which
   nudged only Bump Ratio, bump moved in about 1 in 7 switches, mostly by one step. Springs and rebound never move.
3. **Leaving MANUAL rebound or bump may change its Balance Mode to STANDARD,** when the stored one can't
   hold the split. With that fallback every tune inside the new mode's range was held.
4. **Share codes for older versions:** under MANUAL springs the code sends Ride Balance MULTIPLIER in place
   of FLAT RIDE, MECH or SHARED, and ARB Balance WEIGHT in place of CO-SOLVE, since an older version would
   re-solve the springs with them. This version prints the same tune either way.

## Review Focus

1. **A layout holds MANUAL dampers and a loaded code changes the game:** 5 clicks must become 5,000 N/m/s,
   not 5. Task 2.
2. **MANUAL with a value missing** (an edited backup, a held blank): the mode falls back to its default and
   nothing is NaN. Tasks 1 and 2.
3. **A typed 0, or springs far outside 0.5–6 Hz:** finite numbers, and the page still draws. Tasks 1, 4.
4. **PRO on MANUAL → Beginner, then a reload:** the same tune, with no stale `rearHzMult`. Tasks 3 and 4.
5. **MANUAL springs with a stored BOTTOM G's target, then a ride height edit:** the springs stay. Task 4.

---

### Task 1: The solver runs MANUAL values

**Files:**
- Modify: `index.html` (`feelToPhysics`, `computeTune`, `hasBalTargetSolve`, `DEF_FE`; helpers beside
  `manArbIn`)
- Create: `tests/tests-manual.js`, `tests/fixtures/make-manual-golden.js`, `tests/fixtures/manual-golden.json`
- Docs: `docs/PHYSICS.md`, `docs/CODE_MAP.md`

**Interfaces:**
- Consumes: `cornerMasses`, `impliedZeta`, `floorDampPair`, `limitsOf`, `isPhysical`, `PHYS_SNAP`,
  `DAMPING_CALIBRATION`.
- Produces:
  - `manualOf(fe) → {spring, reb, bump}`, each `[front, rear]` or `null`. Non-null only when the mode is
    `'man'` **and** both values are finite. This is the only test for "is MANUAL on" in the app.
    Springs are floored at 1 lb/in; dampers are held to 1..`limitsOf(gameMode).damping`, or floored at
    1 N/m/s in a physical mode.
  - `refZeta(ref, zF, zR) → number`: rear, front, or their geometric mean under SHARED.
  - `physics.springMan`, `physics.rebMan`, `physics.bumpMan`: `[f, r]` or `null`.
  - `DEF_FE`: the six fields, all `null`.

**What the solver does:**

| MANUAL | Rule |
|---|---|
| Springs | Hz = `sqrt(rate / corner mass) / 2π`, not clamped. `rearHzMode` runs as `'independent'`, `rearHzClamped` is false, CO-SOLVE is read as WEIGHT through the existing `arbBalModeEarly` line, and `hasBalTargetSolve` ignores CO-SOLVE and Ride Balance MECH. `springF/R` are the typed values, unsnapped. |
| Rebound | ζ per axle from `impliedZeta`; `baseZeta = refZeta(rideRef, …)`. `rebF/R` are the typed values and skip `dampScale`. |
| Bump | The same. Skips `catchUp`. |
| Rebound, with BUMP RATIO and Bump Balance SAME | each axle = its own typed rebound × ratio, rounded to 0.1 click or 100 N/m/s, floored at one step (1 click or 100 N/m/s), no pair scaling |
| Rebound, with INDEPENDENT or LANDING and SAME | the anchor as now, split so rear ÷ front ζ equals rebound's, passed through `floorDampPair` |
| Rebound, with Bump Balance's own mode | as now; BUMP RATIO's anchor is `refZeta` × ratio |

`computeTune` re-derives ζ after CO-SOLVE and the BeamNG spring snap, so MANUAL ζ must be recomputed there
from the final Hz, in step with `feelToPhysics`.

- [ ] **Step 1: Record the golden** before touching `index.html`. Model `make-manual-golden.js` on
  `make-auto-golden.js` (it reads `index.html` at a git ref). 600 rows from a seeded generator: every
  game, Ride Ref., Ride Balance, ARB Mode and Balance, rebound, bump and both damper balance modes, with
  and without ride heights and motion ratios. Each row is `{ch, fe, key}`, `key` from `printedTuneKey`.
- [ ] **Step 2: Write the failing tests** in `tests/tests-manual.js`. Copy the slicing header and `t` from
  `tests/tests-share.js`. `run(ch, fe)` is `solveTune(ch, resolveFeEffective(…), …)`; `printed(ch, fe)`
  splits `printedTuneKey` into numbers.

```js
t('with MANUAL off every tune prints as before', () => {
  for (const r of golden) eq(M.printedTuneKey(r.ch, run(r.ch, { ...M.DEF_FE, ...r.fe }).tune, r.fe.gameMode, su(r.fe.gameMode)), r.key);
});
t('typed values print back', () => { /* below */ });
t('weight, bias and tyre edits leave typed values alone', () => {
  const a = run(CH, ALL_MAN), b = run({ ...CH, weight: 4000, frontBias: 60 }, ALL_MAN);
  for (const k of ['springF', 'springR', 'rebF', 'rebR', 'bumpF', 'bumpR']) eq(b.tune[k], a.tune[k]);
  assert(b.tune.fHz !== a.tune.fHz && b.tune.zetaF !== a.tune.zetaF);
});
t('stored CO-SOLVE, MECH and Ride Ref. move no typed spring', () => {
  for (const o of [{ arbBalMode: 'coSolve' }, { rearHzMode: 'mech' }, { rideRef: 'rear' }, { rideRef: 'shared' }]) {
    const { tune } = run(CH, { ...ALL_MAN, ...o }); eq([tune.springF, tune.springR], [400, 300]);
  }
});
t('ARB Balance MECH still reaches its target around typed springs', () => {
  const fe = { ...M.DEF_FE, rideStiffMode: 'man', rideManF: 400, rideManR: 300, arbBalMode: 'mech' };
  assert(!run(CH, fe).tune.mechBalClamped);
});
t('each axle is held to the range on its own', () => {
  const { tune } = run(CH, { ...ALL_MAN, rebManF: 25, rebManR: 4 }); eq([tune.rebF, tune.rebR], [20, 4]);
});
t('BUMP RATIO is a percentage of each axle\'s own rebound', () => {
  const { tune } = run(CH, { ...ALL_MAN, dampingMode: 'ratio', bumpRatio: 50, rebManF: 8, rebManR: 4 });
  eq([tune.bumpF, tune.bumpR], [4, 2]);
});
t('a mode without both values is not MANUAL', () => {
  const fe = { ...M.DEF_FE, rideStiffMode: 'man', rideManF: 400, rideManR: null };
  eq(M.manualOf(fe).spring, null); eq(printed(CH, fe), printed(CH, M.DEF_FE));
});
t('extremes stay finite', () => { /* below */ });
```

  `ALL_MAN` is Horizon, 400/300 lb/in, rebound 6/4, bump 3.6/2.4.
  *Print back:* 3,000 seeded tunes across the three games, three Ride Refs, every bump and balance mode,
  with motion ratios 0.7/0.85 on 40% of BeamNG cars; each group alone, springs + rebound, and all three.
  Typed menu values must equal the printed ones exactly.
  *Extremes:* springs 1, 40, 3,000 and 20,000 lb/in (rear double) × dampers 0, 1, 20 and 60,000 × every
  game, Ride Ref. and bump mode × Bump Balance SAME, TIME SYNC, EQUAL CATCH. Every numeric field of `tune`
  is finite.
- [ ] **Step 3: Run it.** `node tests/tests-manual.js`. Expected: the golden test passes, the rest fail.
- [ ] **Step 4: Implement** from the table.
- [ ] **Step 5: Run it again.** Expected: 0 failed. Then all suites: no output.
- [ ] **Step 6: Document and commit.** PHYSICS: a "MANUAL" section holding the table's rules. CODE_MAP:
  `manualOf`, `refZeta`, the new suite and fixture. `MANUAL springs and dampers: the solver runs typed values`.

---

### Task 2: Storage, share codes and crossing games

**Files:**
- Modify: `index.html` (`CODEC_FIELDS` and its enums, `encodeTune`, `sanitizeTune`, `PERSISTED_MODES`,
  `repairFe`, `SHARE_PARTS`, `mergeTune`, `matchIncoming`, `matchCode`'s `keep`, `holdWrite`,
  `switchGameMode`)
- Test: `tests/tests-manual.js`, `tests/tests-share.js`
- Docs: `docs/CODEC.md`, `docs/PERSISTENCE.md`

**Interfaces:**
- Consumes: `manualOf`, `refZeta`.
- Produces:
  - `crossDampUnits(fe, fromMode) → fe`, beside `crossArbUnits` and called wherever that is. `fe.gameMode`
    already names the new game. Clicks ↔ N/m/s by `DAMPING_CALIBRATION` (1 click = 1,000), rounded to
    100 N/m/s or 0.1 click, then held to the new game's range. Between Forza games it only clamps. Converts
    every finite pair, whether or not its mode is on.
  - `manualEquivalents(ch, fe, build) → patch`: the HZ, CHARACTER and BUMP RATIO values nearest to a MANUAL
    tune, for the groups that are MANUAL. Modes are not in the patch, except as decision 4 says.

**`manualEquivalents` writes** (from the solved tune, each rounded to 0.001):

| Group | Fields |
|---|---|
| Springs | `rideStiffness` = reference-axle Hz (SHARED: the mean), 0.5–6; `rearHzMult` = rear ÷ front, 0.5–3; `rearHzMan` = the derived axle's Hz, 0.5–6; decision 4's two modes |
| Rebound | `reboundZeta` = `refZeta`, 1–200; `dampingBias` giving the split under the stored `dampBalMode`, ±50 |
| Bump | `bumpRatio` = 100 × bump ÷ rebound `refZeta`, 1–100; `bumpZeta`, 1–115; `bumpDampingBias` likewise when `bumpBalMode` isn't `'same'` |

The bias is `−50 × log2(rear ζ ÷ front ζ)` under STANDARD, and a bisection on `splitDampZetas` otherwise.
`matchDampBias` does this for matching but rounds to whole steps, so split out an unrounded
`dampBiasFor(mode, ratio, solved, anchor)` above `arbRowMeta`, and have `matchDampBias` round its result.

- [ ] **Step 1: Write the failing tests.** In `tests-manual.js`:

```js
t('a MANUAL code round-trips', () => { /* 500 seeded tunes: the six fields, three modes and printed key survive encode → decode → sanitize */ });
t('an older version reads a close tune', () => {
  const old = asOldReader(M.encodeTune(CH, { ...ALL_MAN, rearHzMode: 'flatRide' }, M.DEF_DR, 'pro'));
  eq([old.fe.rideStiffMode, old.fe.dampCharMode, old.fe.dampingMode, old.fe.rearHzMode], ['hz', 'zeta', 'ratio', 'multiplier']);
  const { tune } = run(old.ch, old.fe);
  near(tune.springF, 400, 1); near(tune.springR, 300, 1); near(tune.rebF, 6, 0.1); near(tune.rebR, 4, 0.1);
});
t('Forza → BeamNG → Forza returns the same clicks', () => {
  const b = M.crossDampUnits({ ...ALL_MAN, gameMode: 'beamng' }, 'horizon');
  eq([b.rebManF, b.rebManR, b.bumpManF, b.bumpManR], [6000, 4000, 3600, 2400]);
  eq(M.crossDampUnits({ ...b, gameMode: 'horizon' }, 'beamng').rebManF, 6);
});
t('Motorsport to Horizon holds clicks to 20', () => {
  eq(M.crossDampUnits({ ...ALL_MAN, rebManF: 35, gameMode: 'horizon' }, 'motorsport').rebManF, 20);
});
t('DAMPERS taken into another game are converted', () => { /* matchIncoming, reader BeamNG, sel damp only: rebManF 6000 */ });
t('SPRINGS taken without DAMPERS convert the reader\'s own', () => { /* mergeTune, parts {ch, ride}, code BeamNG: rebManF 6000 */ });
t('a MANUAL mode with a missing or bad value loads as its default', () => { /* sanitizeTune and repairFe, each mode, value null, NaN and "x" */ });
```

  `asOldReader` decodes the code, deletes the six fields, sets any `'man'` mode to `DEF_FE`'s, sanitizes.
  In `tests-share.js`: codes for `DEF` and for its existing fixtures are byte-identical to before.
- [ ] **Step 2: Run them.** Expected: the new tests fail, `crossDampUnits is not defined`.
- [ ] **Step 3: Implement.**
  - `encodeTune` merges `manualEquivalents` only when `manualOf` has a group on, so other codes don't change.
  - `sanitizeTune`: each value finite or `null`; springs ≥ 1, dampers 1..max for the code's own game
    (≥ 1 in a physical mode). A MANUAL mode without both values becomes `DEF_FE`'s. `repairFe` does the same.
  - `SHARE_PARTS`: springs' two in `ride`, dampers' four in `damp`.
  - Held values: where `holdWrite('fe')` and `matchCode`'s `keep` put back the reader's own damper values
    and the load changes `gameMode`, pass them through `crossDampUnits` first. Put that in one pure
    `heldFeValues(cur, next, keys) → patch` that both call, and test it: cur Horizon 6 clicks, next BeamNG,
    `rebManF` held → 6000.
- [ ] **Step 4: Run them.** Expected: 0 failed. Then all suites: no output.
- [ ] **Step 5: Document and commit.** CODEC: the ids, the enum values, what an older version reads and
  decision 4. PERSISTENCE: the fields and the missing-value rule. `MANUAL springs and dampers: storage, share codes and game changes`.

---

### Task 3: Switching in and out, and Beginner

**Files:**
- Modify: `index.html` (beside `switchSeed`; `BEG_LOCK`'s block, `begLockChanges`, `switchTier`, the tier
  effect)
- Test: `tests/tests-manual.js`, `tests/tests-beginner.js`

**Interfaces:**
- Consumes: `manualEquivalents`, `dampBiasFor`, `printSeeded`, `printedTuneKey`, `bottomGOf`. `ctx` is
  `switchSeed`'s `{ch, fe, buildType, phaseIn, su, physics, tune}`.
- Produces:
  - `switchSeed` accepts `'ride.man' | 'damp.man' | 'bump.man'`, and, when that group is MANUAL now,
    `'ride.hz' | 'ride.bottomG' | 'damp.zeta' | 'damp.settle' | 'bump.ratio' | 'bump.independent' |
    'bump.landing'`. Returns an `fe` patch, as today.
  - `begLockFe(ch, fe, build) → fe`: `manualEquivalents`, then HZ and BUMP RATIO for the groups that were
    MANUAL, then `BEG_LOCK`, with `rearHzMult ?? 1.0` as now.

**Into MANUAL.** Springs: the solved rates rounded to the UNITS spring unit's decimals if the printed tune
holds, else exact; from CO-SOLVE, also `arbBalMode:'mech'`. Rebound and bump: the printed values. For
rebound, if bump moved, search `bumpRatio`, `bumpZeta` or `landingPct` outward in 0.05 steps to ±4 and take
the first value that holds the printed tune; otherwise keep the stored one.

**Out of MANUAL.** Start from `manualEquivalents`, set the mode, and try these in order, keeping the first
whose printed tune is unchanged, at the fewest decimals (2 to 6) that hold it. If none holds, use the last.

| Group | Tries |
|---|---|
| Springs → HZ, BOTTOM G's (`rideBottomG` from `bottomGOf`) | the stored `rearHzMode`; then INDEPENDENT, or MULTIPLIER under SHARED |
| Rebound → CHARACTER, SETTLE TIME | the stored `dampBalMode` with its bias; then STANDARD with its bias |
| Bump → any | the stored `bumpBalMode` unchanged; then with its bias; then STANDARD with its bias |

- [ ] **Step 1: Write the failing tests,** each on 1,000 seeded tunes over the three games and Ride Refs:

```js
t('into MANUAL: springs, rebound and bump each print what was on screen', …);  // that group's own values, exactly
t('into MANUAL bump: nothing moves', …);                                       // whole printed key
t('into MANUAL springs from CO-SOLVE lands on MECH', …);
t('out of MANUAL springs holds the tune when both Hz are 0.5–6', …);           // SHARED: and rear ÷ front 0.5–3
t('out of MANUAL rebound and bump holds the tune when the split is within 2:1', …); // bump MANUAL too; ζ ≤ 200, bump anchor ≤ 115
t('out of MANUAL past those limits lands within the new mode\'s range', …);
t('Beginner: a MANUAL tune lands on HZ, MULTIPLIER, CHARACTER and BUMP RATIO', () => {
  const fe = M.begLockFe(CH, { ...ALL_MAN, rearHzMult: 2.6 }, 'street'), { tune } = run(CH, fe);
  eq([fe.rideStiffMode, fe.rearHzMode, fe.dampCharMode, fe.dampingMode, fe.dampingBias], ['hz', 'multiplier', 'zeta', 'ratio', 0]);
  near(tune.springF, 400, 1); near(tune.springR, 300, 1); near(tune.rebF, 6, 0.1);
});
t('Beginner\'s note names Stiffness, Rebound Mode and Bump Mode', () => { /* begLockChanges(ALL_MAN); none of the first and last for DEF_FE */ });
```

  Also: rebound into MANUAL moves bump by more than one step in under 5% of tunes. If it can't meet that,
  report the measured figure; don't loosen the test silently.
- [ ] **Step 2: Run them.** Expected: the new tests fail.
- [ ] **Step 3: Implement.** `switchTier` and the tier effect both call `begLockFe`. The effect also runs when
  a MANUAL mode turns on in Beginner, so a build, code, backup or ↩ that brings one is converted at once.
  `BEG_LOCK` itself keeps its keys.
- [ ] **Step 4: Run them.** Expected: 0 failed. Then all suites: no output.
- [ ] **Step 5: Commit.** `MANUAL springs and dampers: switching in and out, and Beginner's conversion`.

---

### Task 4: The controls, and everywhere modes are listed

**Files:**
- Modify: `index.html`, `tests/browser/smoke.mjs`, `tests/tests-sections.js`, `tests/tests-flags.js`,
  `tests/tests-garage.js`
- Docs: `docs/SLIDERS.md`, `docs/HINTS.md`, `docs/TUTORIALS.md`, `docs/HISTORY.md`, `docs/CODE_MAP.md`

**Interfaces:**
- Consumes: `manualOf`, `switchSeed`'s new targets, `crossDampUnits`.
- Produces: `manSpringAt(ch, gameMode, su, ax, menu) → lb/in` and `manDampAt(ch, gameMode, kind, ax, menu)`
  (`kind` `'Reb' | 'Bump'`), the exact inverses of `springOutAx` and `dampOut`; Hide ids `ride.manF/R`,
  `dampers.rebManF/R`, `dampers.bumpManF/R`.

**Sidebar:**
- MANUAL is the last button in Stiffness, Rebound Mode and Bump Mode, drawn at INT and PRO, and calls
  `seedSwitch`. The other buttons in a MANUAL group call it too. Lit state comes from `manualOf`.
- Each MANUAL shows two `Field noSlider` boxes, Front and Rear, laid out like the MAN bars. Springs: UNITS
  unit and decimals, or N/m in steps of 500. Dampers: 1..max in 0.1, or N/m/s in steps of 100, from 0.
  BeamNG has no ceiling.
- Stiffness always shows; BOTTOM G's stays greyed without ride heights.
- MANUAL springs hide the stiffness slider, Ride Balance and its sliders, and disable CO-SOLVE with the
  title "MANUAL springs are set by hand". The Hz and spring strips stay. MANUAL rebound hides Damping
  Balance Mode and Bias; MANUAL bump hides Bump Balance and Bias. ζ and settle stay in the table.

**Elsewhere:**

| Place | Change |
|---|---|
| Layouts | Six value entries, `live` only in their mode. The hidden controls' `live` is false in MANUAL. `ride.stiffMode`'s `live` goes. The mode entries' `fields` include their pair, so holding a mode holds its numbers. `HOLD_DEPS` ties each value to its mode. The six keys join their sections' RESET lists. |
| `HIDE_OPTS`, `BUILD_MODE_PICK`, `MODE_GUIDE` | `man`, labelled MANUAL. Each guide entry gets every field its siblings have. Its `line` is "Type the game's own numbers. They stay put when the car changes." |
| FLAGS | New `damp.manRange` ('missed'): a stored value is outside the game's range, naming the axle and the value used. Existing damper flags point to the MANUAL boxes and say "raise/lower Front Rebound" and so on, instead of naming a hidden slider. |
| Summaries | The garage summary, the compare line and the `dampView`/RIDE headers print the values (`400 / 300 lb/in`, `6.0 / 4.0 rebound`), never the leftover Hz or ζ. |
| Hints, glossary | The three controls' hints and entries: what MANUAL is for, and that it does not follow the car. |

Then run `grep -n "rideStiffMode\|dampCharMode\|dampingMode" index.html` and check that every reader handles
`'man'`; a two-way test such as `==='settle'?…:…` is the usual miss.

- [ ] **Step 1: Write the failing Node tests.** `manSpringAt` and `manDampAt` invert the output in every
  UNITS spring unit, with motion ratios and JBEAM scale and offset set. Holding `dampers.reboundMode`
  returns `dampCharMode`, `rebManF`, `rebManR`. MANUAL is in no `BUILD_MODE` or suggestion table.
  `damp.manRange` fires for 25 clicks in Horizon and not for 20. The garage summary of `ALL_MAN` contains
  `400 / 300` and no `Hz`.
- [ ] **Step 2: Write the failing browser cases,** a `manual: true` option run like `decode`'s:
  - INT and PRO × three games, plus PRO Horizon at 375 px. Seed a non-default tune; click MANUAL in all
    three controls; `#zone-output`'s springs and rebound are unchanged. Type 400/300 (BeamNG 70000/52500),
    6/4 and 3.6/2.4 (×1,000); the output prints them. Change weight; they stay. At 375 px nothing overflows.
  - PRO: MANUAL → Beginner → reload prints the same output; ↩ back in PRO restores the MANUAL values.
  - PRO: stored BOTTOM G's target, then MANUAL; edit the front ride height; the springs stay.
  - PRO: MANUAL springs at 9 Hz and at 0.3 Hz draw with no console error, with the balance panel open.
- [ ] **Step 3: Run both.** Expected: only the new tests and cases fail. The smoke run takes minutes: run it
  in the background.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run both again,** then all suites. Expected: 0 failed. Look at INT and PRO, desktop and
  375 px, in Horizon and BeamNG, and save screenshots for the owner.
- [ ] **Step 6: Document and commit.** SLIDERS: six rows, with `<!--@range fe.…-->` where the clamp has fixed
  bounds. HINTS: every new line. TUTORIALS: INT's row in "What each tier adds". HISTORY: one entry with the
  four decisions. CODE_MAP: the new helpers and Hide ids. `node tests/tests-docs.js`.
  `MANUAL springs and dampers: the controls, layouts, flags and guide`.

---

### Task 5: LOAD CODE matching

**Files:**
- Modify: `index.html` (`matchRideStiff`, `matchRebound`, `matchBumpMode`, `MATCH_SELECTORS`, `matchKeyOf`,
  `matchCode`, `matchValueText`)
- Test: `tests/tests-match.js`
- Docs: `docs/HINTS.md`, `docs/CODEC.md`

**Interfaces:**
- Consumes: `manualOf`, `solveDampRaw`, the targets from `targetsOf`.
- Produces: option key `man` on `ride.stiffMode`, `dampers.reboundMode`, `dampers.bumpMode`; selector field
  `hiddenBy: fe => boolean`.

- **Options.** Springs: the rates giving `T.fHz` and `T.fHz × T.hzRatio` on the reader's corner masses.
  Dampers: the values giving both axles' target ζ on the solved Hz. Each is rounded to the game's step at
  the menu, held to its range, and carries `why: MATCH_CAUSE.damp` when a damper had to be held.
- **Scoring.** A `man` option, and an AS SENT that is MANUAL, is scored on both axles:
  `['fHz','hzRatio']`, `['rebZeta','rebRatio']`, `['bumpZeta','bumpRatio']`.
- **Hidden rows.** `matchCode` leaves a selector out when `hiddenBy` is true for the `fe` the picks above
  give: `ride.hzMode` under MANUAL springs, `dampers.balMode` and `dampers.bumpBalMode` under MANUAL rebound
  and bump, `arb.balMode` under MAN bars.
- **Text.** `400 / 300 lb/in`, `6.0 / 4.0`, or whole N/m and N/m/s.

- [ ] **Step 1: Write the failing tests:**

```js
t('a MANUAL code on the same car is ✓ throughout, AS SENT', …);          // every row's picked fit is 'ok'
t('on another car MANUAL is ✓ and AS SENT shows its real fit', …);       // ALL_MAN from CH onto 4200 lb, 60% front
t('a CHARACTER code offers MANUAL, and it is ✓', …);
t('a picked MANUAL hides the row below', …);                             // each of the four; back again when unpicked
t('a MANUAL past the game\'s clicks is ✗ and says why', …);              // cause 'damper at its limit'
t('MANUAL is not offered in Beginner or where its mode is held', …);
t('a full pass stays within MATCH_SOLVE_BUDGET with every mode MANUAL', …);
```

- [ ] **Step 2: Run it.** `node tests/tests-match.js`. Expected: the new tests fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it.** Expected: 0 failed. Then all suites, and the smoke test's LOAD CODE cases.
- [ ] **Step 5: Document and commit.** HINTS "LOAD CODE matching" and CODEC "Parts".
  `LOAD CODE: MANUAL springs and dampers as matching options`.

---

### Task 6: Helper sync and final checks

**Files:**
- Modify: `../beamng-helper/susposHelper/ui/modules/apps/SusposHelper/solver.js` (generated)
- Test: `../beamng-helper/tests/solver.test.js`

- [ ] **Step 1: Add a helper test:** a BeamNG code with MANUAL springs and dampers, solved by the helper's
  `solver.js`, prints the typed menu values. Run it; expected: fails.
- [ ] **Step 2: Sync.** On a helper branch `manual-springs-dampers`, run `../parity.sh --sync`. Expected:
  `PARITY OK`, and the new test passes.
- [ ] **Step 3: Check it all** on the final commit: every Node suite, the whole smoke test, `../parity.sh`
  without `--sync`. Report the counts.
- [ ] **Step 4: Commit the helper.** `Sync solver.js: MANUAL springs and dampers`.
- [ ] **Step 5: Ask before pushing either repo or opening PRs.** Both descriptions state the order: susp-os
  first, then re-run the helper's check (`gh run rerun <run-id> --failed`) and merge it. Merging susp-os
  publishes the site, so that is the owner's step.
