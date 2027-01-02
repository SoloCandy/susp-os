# DYNAMICS BUMP view (PR 2) Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#119. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a third DYNAMICS view, BUMP, that starts the rear when its wheel reaches the bump and shows how far the
car rocks back, against the same car with equal ride Hz.

**Architecture:** `computeOscillation` gains a trailing `delay`, so the rear is the same exact trace started late.
Three small pure functions sit beside it: the speed BUMP assumes, the delay, and rock-back over a fixed span.
`visDynBody` then gets a BUMP branch for the plot and the readouts; the card, axis and buttons are PR 1's.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice
`index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-27-dynamics-chart-design.md`, "PR 2: BUMP", and its mockup.

## Global Constraints

- Starts after PR 1 (`dynamics-chart`) is on `main`. Branch `dynamics-bump` from `origin/main`, normal checkout.
  `git fetch origin main` before each commit. Stage by path. No push, PR or merge without the owner's go-ahead.
- BUMP is in INT and PRO only (`uiMode!=='beginner'`).
- Speed: Target Speed while FLAT RIDE runs, else 70 mph, also at OFF (200). Printed in the user's speed unit.
- Rock-back is a % of the bump over a fixed span, never the drawn window. No grade, colour band or target.
- The lean line uses the axles' own scale. Positive is nose up.
- No sliders for speed or drop size. No share-code id, `DEF_FE` value, saved key or tune output changes.
- `computeOscillation`'s first five parameters and its result don't change; `landingTraceOf` calls it.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in them.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no
  output. Browser: `SMOKE_SHARD=k/8 node tests/browser/smoke.mjs` for k = 1 to 8, together.

## Review Focus

1. **BUMP open, then the tier changes to BEG:** the card shows RIDE, with one button lit. Task 2.
2. **CO-SOLVE or MANUAL springs with FLAT RIDE still stored:** FLAT RIDE isn't running, so BUMP says 70 mph, not
   the stored Target Speed. Task 1.
3. **A very long wheelbase** (a typed 200 m; the box has no ceiling): the rear starts after the window ends. Its
   line stays flat at the top, no delay line is drawn outside the frame, and nothing is NaN. Tasks 1 and 2.
4. **Undamped-looking tunes** (1/1% ζ): lean passes the bump's own height both ways. The plot shrinks to fit;
   nothing clips or overlaps the divider. Task 2.
5. **Front and rear Hz equal:** one lean line and no `EQUAL HZ` figure, not two identical ones. Task 2.

---

### Task 1: Delay, speed and rock-back

**Files:** `index.html` (beside `computeOscillation`…`dynWindowOf`), `tests/tests.js`, `docs/PHYSICS.md`,
`docs/CODE_MAP.md`.

**Interfaces, produced** (pure, module scope):

- `computeOscillation(hz, zetaReb100, zetaBump100, durationSec, nPts=300, delay=0)`: x stays 1 until `delay`
  seconds, then the same trace. `t` in the points stays time from the front's bump.
- `BUMP_MPH = 70`, `BUMP_SPAN = 8` (seconds).
- `bumpMphOf(physics, targetSpeed) → mph`: `targetSpeed` when `physics.rearHzMode==='flatRide'`,
  `physics.arbBalMode!=='coSolve'` and `targetSpeed<200`; else `BUMP_MPH`. `physics` already reports MANUAL
  springs as `'independent'`.
- `bumpDelayOf(wheelbase, mph) → seconds`: `wheelbase / (mph × MPH_TO_MS)`, wheelbase in metres.
- `rockBackOf(front, rear, delay) → % of the bump`, axles as `{hz, reb, bmp}`: the largest of
  front minus rear over `delay + BUMP_SPAN` seconds, not below 0. 2400 points.
- `dynWindowOf(axles)`: an axle may carry `delay`, added to its need. Absent means 0.

The front always moves first, so the first lean is nose up and rock-back is nose down.

`BUMP_SPAN` is 8 because 4 s read 59.5% for a true 60.9% at 0.5 / 0.6 Hz, 10/5; 8 s is within 0.01 of a 16 s run
there. At 20/11 on the default springs every span from 2 s agrees.

- [ ] **Step 1: Write the failing tests** in `tests/tests.js`, after the `window:` checks. Add the four new names to
  the list the slice returns, and `BUMP_MPH`.

  ```js
  const tau = A.bumpDelayOf(2.7, 70), flat = 1 / (1 / 1.75 - tau);
  assert('bump: rear starts late by wheelbase / speed (s)', tau, 0.0863, 0.0001);
  // delayed trace = the plain one shifted; 0.1 s is 30 of 300 points over 1 s
  const p0 = A.computeOscillation(2.1, 70, 39, 1), pd = A.computeOscillation(2.1, 70, 39, 1, 300, 0.1);
  assertEq('bump: the rear waits at 1', pd.slice(0, 31).every(p => p.x === 1), true);
  assert('bump: then follows the same trace', Math.max(...pd.slice(30).map((p, i) => Math.abs(p.x - p0[i].x))), 0, 1e-9);
  // the spec's rock-back table, 1.75 Hz front: [ζ, equal Hz, FLAT RIDE, ×1.5]
  for (const [r, b, eq, fr, x15] of [[70, 39, 2.560, 0.440, 1.902], [55, 31, 7.664, 2.007, 4.358], [40, 22, 17.105, 5.228, 13.196]])
    for (const [name, hz, want] of [['equal Hz', 1.75, eq], ['FLAT RIDE', flat, fr], ['×1.5', 2.625, x15]])
      assert(`rock-back: ${r}/${b}, ${name}`, A.rockBackOf(ax(1.75, r, b), ax(hz, r, b), tau), want, 0.01);
  assert('rock-back: 20/11 at ×1.2, whatever the window shows', A.rockBackOf(ax(1.75, 20, 11), ax(2.1, 20, 11), tau), 14.65, 0.01);
  assert('rock-back: soft springs need the long span', A.rockBackOf(ax(0.5, 10, 5), ax(0.6, 10, 5), tau), 60.86, 0.02);
  for (const hz of [1.75, 2.5]) for (const mph of [50, 70, 110]) {
    const d = A.bumpDelayOf(2.7, mph), f = ax(hz, 70, 39);
    assertEq(`rock-back: FLAT RIDE beats equal Hz at ${hz} Hz, ${mph} mph`,
      A.rockBackOf(f, ax(1 / (1 / hz - d), 70, 39), d) < A.rockBackOf(f, f, d), true);
  }
  assertEq('rock-back: a 200 m wheelbase is a number', Number.isFinite(A.rockBackOf(ax(1.75, 70, 39), ax(2.1, 130, 60), A.bumpDelayOf(200, 60))), true);
  // speed
  const sp = (rearHzMode, arbBalMode, v) => A.bumpMphOf({ rearHzMode, arbBalMode }, v);
  assertEq('bump speed: FLAT RIDE uses Target Speed', sp('flatRide', 'weight', 110), 110);
  assertEq('bump speed: OFF', sp('flatRide', 'weight', 200), 70);
  assertEq('bump speed: another Hz mode', sp('multiplier', 'weight', 110), 70);
  assertEq('bump speed: CO-SOLVE overrides a stored FLAT RIDE', sp('flatRide', 'coSolve', 110), 70);
  // window
  const late = (hz, r, b) => ({ ...ax(hz, r, b), delay: tau });
  assertEq('window: the delay leaves the default at 1 s', dur(ax(1.75, 70, 39), late(2.1, 70, 39)), 1);
  assertEq('window: the delay can widen a stiff one', dur(ax(3.2, 70, 39), late(3.52, 70, 39)), 0.75);
  ```

  Also solve a real tune with MANUAL springs and `rearHzMode:'flatRide'`, and assert
  `bumpMphOf(physics, 110)` is 70, so the claim that `physics` reports what ran is tested and not assumed.

- [ ] **Step 2: Run `node tests/tests.js`.** Expected: it fails because `bumpDelayOf` is not defined.
- [ ] **Step 3: Implement.** In `computeOscillation`, only the time fed to the strokes changes:
  `max(0, t − delay)`.
- [ ] **Step 4: Update the docs.** PHYSICS: a short "BUMP: rock-back" section beside the settle one, with the model,
  what it leaves out (below), the spec's table and why the span is fixed. CODE_MAP: the new names in the
  pure-physics list.
- [ ] **Step 5: Run all suites.** Expected: no output.
- [ ] **Step 6: Commit** `DYNAMICS: delay, speed and rock-back for a BUMP view`.

### Task 2: The view

**Files:** `index.html` (`visDynBody`, glossary `dynamics-chart`, the VISUALS guide's DYNAMICS step),
`tests/browser/smoke.mjs`, `docs/VISUALS.md`, `docs/HINTS.md`, `docs/TUTORIALS.md`, `docs/CODE_MAP.md`,
`docs/KNOWN_ISSUES.md`, `docs/IDEAS.md`.

**Interfaces, consumed:** everything Task 1 produces; PR 1's `data-dyn-card`, `data-dyn-readouts`, `data-dyn-tick`.
Produced: `data-dyn-lean` on the solid lean polyline, `data-dyn-equal` on the dashed one, `data-rock-back` on the
first readout line.

- [ ] **Step 1: Write the failing smoke checks**, in the existing DYNAMICS block.
  - INT and PRO: buttons RIDE, ROLL, BUMP. BEG: RIDE and ROLL only.
  - The height, button position and axis checks cover BUMP as well.
  - In BUMP: every polyline stays in y 0–168; `[data-dyn-lean]` exists; the readouts match
    `/ROCK-BACK (<0\.1|\d+\.\d)%/` and `/\d+ (MPH|KM\/H) · REAR \+\d+\.\d\d S/`; no `NaN` in the card.
  - `[data-dyn-equal]` and `EQUAL HZ` are both present or both absent.
  - One case opens BUMP in INT, switches the tier to BEG, and expects RIDE lit. Leave the view on RIDE.
- [ ] **Step 2: Run one INT shard.** Expected: it fails because there is no BUMP button.
- [ ] **Step 3: Choose the view.** `const canBump=uiMode!=='beginner'`, and
  `const view=dynView==='bump'&&!canBump?'ride':dynView`. Use `view` everywhere the body reads `dynView`, including
  the lit button. `tests.js` slices from `const roll=dynView==='roll';`: move that marker with the line. Button
  tooltip: `Both axles over one bump, the rear late by wheelbase ÷ speed.`
- [ ] **Step 4: Share the window.** When `canBump`, RIDE's rear entry in the `dynWindowOf` list carries the delay. BEG
  has no BUMP, so its window stays as it is.
- [ ] **Step 5: Draw BUMP.** RIDE's ζ and Hz, the rear with `delay`. The dashed car is the same front with a rear at
  `tune.fHz` and the rear's own ζ, hidden when the two Hz differ by less than 0.005.
  - `below` = the deepest F or R overshoot, at least 0.05. `up` and `down` = the highest and lowest lean of both
    lean lines, neither below 0.
  - One scale, filling PR 1's 168-unit plot: `S = (168 − 6 − 22 − 14) / (1 + below + up + down)`.
    Ride height at `y0 = 6 + S`; divider at `y0 + below·S + 11`; lean zero at `y0 + below·S + 22 + up·S`.
  - Axles in blue and orange as in RIDE. Lean `#e2e8f0`; equal Hz `#94a3b8`, dash `3 2`, opacity 0.75, drawn under it.
  - One dashed orange line at `delay`, only when it is inside the window. No ±10% strip, settle lines or rings.
  - `NOSE UP` 12 below the divider and `NOSE DOWN` 4 above the plot's bottom, right-aligned, muted, with the halo.
- [ ] **Step 6: Readouts**, two lines in the three-line block, `EQUAL HZ` and the second line muted:
  - `ROCK-BACK 0.3% · EQUAL HZ 2.6%`: one decimal, `<0.1%` under 0.05 as CYCLE 2 does.
  - `70 MPH · REAR +0.09 S`, or `113 KM/H` when `mSpeed`.
- [ ] **Step 7: Write the words.**
  - ⓘ in BUMP: `Both axles after a step up in the road; the rear starts when its wheel gets there. White = the car's
    lean, dashed = the same car with equal Hz. ROCK-BACK = the largest nose-down swing, as % of the bump.`
  - Glossary `dynamics-chart`, a new paragraph before LANDING's: `[INT] BUMP drives both axles up one step in the road.
    The rear starts late by wheelbase ÷ speed: Target Speed under FLAT RIDE, otherwise 70 mph. The white line is rear
    minus front, so up is nose up, on the axles' own scale; the dashed one is the same car with the rear at the front's
    Hz. ROCK-BACK is the largest nose-down swing after that first nose-up lean, as a % of the bump, over a fixed time.
    FLAT RIDE keeps it low by letting the rear catch the front up. More damping lowers it too, so it is not a target.
    The model leaves out the kick a sharp edge sends through the dampers, the tyre, and the body tying the two axles
    together.` Add `flat-ride` to its `see` list.
  - Guide step DYNAMICS, one sentence at the end: `BUMP sends the car over one bump, the rear wheels a moment after the
    front, and shows how far it rocks back.` The guide is INT and PRO only, so it needs no gate.
- [ ] **Step 8: Update the docs.** VISUALS' DYNAMICS section (the third view, its marks, speed, readouts, and the window
  rule). HINTS and TUTORIALS copies of the words, plus TUTORIALS' catalogue row and its "What each tier adds" INT row.
  CODE_MAP's `visDynBody` views. KNOWN_ISSUES: why rock-back has no grade or target, and why total pitch isn't shown
  (spec, "Not doing"). IDEAS: `## DYNAMICS BUMP: sliders for speed and drop size`, from the spec's "Later".
- [ ] **Step 9: Look at it** in a browser at 375 px and in the docked column at 1400 px, against the mockup:
  - defaults; Ride Stiffness 3.2 Hz; rebound 20%; rebound 130%; 1% ζ; equal Hz (multiplier ×1.00); Target Speed at 60 mph
    and OFF; CO-SOLVE; MANUAL springs; a 200 m wheelbase; km/h.
  - Check that nothing clips, labels don't cover a curve's peak, the readout never wraps, and the buttons don't move.
    Send the owner screenshots of the defaults and the bouncy tune.
- [ ] **Step 10: Run all suites and all eight smoke shards.** Expected: no output from the suites; every shard passes.
- [ ] **Step 11: Commit** `DYNAMICS: a BUMP view, with the rear arriving late`.

### Task 3: The helper, and parity

**Files:** `../beamng-helper/susposHelper/ui/modules/apps/SusposHelper/solver.js` (generated).

- [ ] **Step 1:** In the helper, check for uncommitted work, then branch `sync-dynamics-bump` from its `origin/main`.
  If there is uncommitted work, stop and ask the owner.
- [ ] **Step 2: Run `../parity.sh --sync`** from susp-os. Expected: `PARITY OK`, and a `solver.js` diff of Task 1's
  functions, their comments and the commit id only.
- [ ] **Step 3: Commit the helper** `Sync solver.js: DYNAMICS BUMP`.
- [ ] **Step 4: Report, and ask before pushing.** On the owner's go-ahead: run `/code-review`, then open both PRs. Both
  descriptions say susp-os merges first; the helper's check fails until then and is re-run after.
