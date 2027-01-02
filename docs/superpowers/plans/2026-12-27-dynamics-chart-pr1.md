# DYNAMICS chart fixes (PR 1) Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#118. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DYNAMICS draws and measures the exact response, on a readable time scale, in a taller card with its
view buttons at the bottom.

**Architecture:** One pure helper, `strokeOf`, gives a constant-ζ stroke's closed form. `computeOscillation` and a
new `traceSettle` both walk those strokes; `traceCross` and `dynWindowOf` complete the set. They replace
`measureSettle` and `curveSettle`, whose two-pass window fit existed only because settle was read off the
sampled points. `visDynBody` is then laid out again around them.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice
`index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-27-dynamics-chart-design.md`, "PR 1: chart fixes".

## Global Constraints

- Branch `dynamics-chart`, normal checkout. `git fetch origin main` before each commit. Stage by path. No push,
  PR or merge without the owner's go-ahead.
- No BUMP in this PR. No share-code id, `DEF_FE` value or tune output changes.
- `computeOscillation(hz, zetaReb100, zetaBump100, durationSec, nPts=300)` keeps its signature and its
  `[{t, x}]` result of `nPts + 1` points; `landingTraceOf` calls it.
- `settleTimeFromZeta` and the DAMPERS Settle row's own figure stay analytic.
- Windows: 0.5, 0.75, 1, 2, 4 s. An axle needs `max(1.5 / Hz, 1.1 × settle)`.
- Chart 280 × 180 in every view; readouts reserve three lines; buttons last.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in them.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no
  output. Browser: `SMOKE_SHARD=k/8 node tests/browser/smoke.mjs` for k = 1 to 8, together.

## Review Focus

1. **Rebound at or past 100%:** no NaN, no ring, `no neutral cross`, and a real settle time. Task 1.
2. **A tune still moving at 4 s** (0.5 Hz, 1/1): `>4.00s`, settle lines at the right edge, nothing hangs. Task 1.
3. **Rebound 97–99%:** the crossing falls after the window. The readout prints it; no ring is drawn outside
   the frame. Tasks 1 and 2.
4. **Bars doing all the roll work** (spring roll stiffness 0, so ROLL's ζ is 0): the curve swings to the bottom
   without clipping and settle reads `>4.00s`. Tasks 1 and 2.
5. **Dragging rebound ζ from 57 to 60%:** settle drops sharply, but the time scale doesn't change. Task 1.

---

### Task 1: The exact curve and its measurements

**Files:** `index.html`, `tests/tests.js`, `docs/PHYSICS.md`, `docs/VISUALS.md`, `docs/CODE_MAP.md`,
`docs/HINTS.md`, `docs/HISTORY.md`.

**Interfaces, produced** (all pure, module scope, where `computeOscillation`…`measureSettle` are now):

- `strokeOf(wn, z) → {len, keep, x(u)}`: release from rest at 1. `z` is a fraction. `len` is seconds to the next
  peak and `keep` its signed height; `Infinity` and `0` at or past critical.
- `computeOscillation(…)`: as in Global Constraints.
- `traceSettle(hz, reb100, bump100) → seconds | null`: last exit from ±`SETTLE_ENV`; null past `DYN_WINDOW_MAX`.
- `traceCross(hz, reb100) → seconds | null`: first ride-height crossing; null at or past critical.
- `DYN_WINDOWS = [[0.5,0.1],[0.75,0.25],[1,0.25],[2,0.5],[4,1]]` (seconds, tick step), `DYN_WINDOW_MAX = 4`.
- `dynWindowOf(axles: [{hz, reb, bmp}]) → {durSec, tick}`.

Removed: `measureSettle`, `curveSettle`.

- [ ] **Step 1: Write the failing tests** in `tests/tests.js`, beside the CYCLE 2 block. Add the five names above
  (not `strokeOf`) to the list the slice returns.

  Add a reference that shares nothing with the app: `rk4(hz, reb, bump, dur, n)`, classic RK4 on
  `x'' = −ωn²x − 2ζωn·v`, ζ = rebound while `v ≤ 0`, else bump, from `x = 1, v = 0`. Point the block's
  `firstReturn` at it, since it calls `computeOscillation` and would now compare one closed form with another.
  30000 steps over 4 s is enough and runs in seconds.

  ```js
  // over hz [0.5, 1, 1.75, 3.2, 6] × ζ [[70,39],[58,32],[60,34],[20,11],[1,1],[99,60],[100,56],[130,115],[40,95],[200,200]]
  assert('trace: worst difference from RK4', worstX, 0, 1e-5);
  assert('settle: worst difference from RK4 (s)', worstSettle, 0, 0.001); // and null exactly where RK4 is out of band at 4 s
  assert('crossing: worst difference from RK4 (s)', worstCross, 0, 0.001);
  // figures
  assert('settle 1.75 Hz 70/39', A.traceSettle(1.75, 70, 39), 0.2393, 0.0005);
  assert('settle 3.2 Hz 58/32.48 is not cut short', A.traceSettle(3.2, 58, 32.48), 0.2104, 0.0005);
  assertEq('settle: still moving at 4 s', A.traceSettle(0.5, 1, 1), null);
  assertEq('settle: undamped', A.traceSettle(1.75, 0, 0), null);
  assertEq('crossing: critical', A.traceCross(1.75, 100), null);
  // windows; ax = (hz, reb, bmp) => ({hz, reb, bmp})
  assertEq('window: default', A.dynWindowOf([ax(1.75, 70, 39), ax(2.1, 70, 39)]).durSec, 1);
  assertEq('window: stiff', A.dynWindowOf([ax(3.2, 70, 39), ax(3.52, 70, 39)]).durSec, 0.5);
  assertEq('window: bouncy', A.dynWindowOf([ax(1.75, 20, 11), ax(2.1, 20, 11)]).durSec, 2);
  assertEq('window: never settles', A.dynWindowOf([ax(0.5, 1, 1)]).durSec, 4);
  for (const hz of [1.75, 2.5, 3.2])
    assertEq(`window: same from 57 to 60% rebound at ${hz} Hz`,
      new Set([57, 58, 59, 60].map(r => A.dynWindowOf([ax(hz, r, r * 0.56)]).durSec)).size, 1);
  ```

  Change the source-text check that names `measureSettle(fHzV,…)` to require that both the drawn points and
  `traceSettle` in `visDynBody` get `fHzV,fReb,fBmp` and `rHzV,rReb,rBmp`.

- [ ] **Step 2: Run `node tests/tests.js`.** Expected: it fails because `traceSettle` is not defined.

- [ ] **Step 3: Implement the pure functions.** For a stroke, with `s = √(1−z²)`, `wd = wn·s`:
  - under: `e^(−z·wn·u)·(cos wd·u + (z/s)·sin wd·u)`, `len = π/wd`, `keep = −e^(−πz/s)`
  - critical (within 1e-6, as `landingStrokeOf`): `(1 + wn·u)·e^(−wn·u)`
  - over: `p, r = wn·(z ∓ √(z²−1))`, `(r·e^(−p·u) − p·e^(−r·u)) / (r − p)`

  Strokes alternate rebound, bump. `traceSettle` skips strokes while the next peak is still `≥ SETTLE_ENV`,
  stopping once past `DYN_WINDOW_MAX`, then bisects in the stroke it lands on; each stroke falls steadily, so
  there is one root. `traceCross` is `(π − acos z) / wd`.

- [ ] **Step 4: Move the callers.** Zetas and Hz passed stay exactly as they are now.
  - `visDynBody`: `durSec` from `dynWindowOf` over **four** axles, RIDE's pair and ROLL's pair, whichever view is
    open. Points from `computeOscillation`, settle from `traceSettle`, crossings from `traceCross` in place of
    the local `firstCrossing`. Draw a ring only when its time is `≤ durSec`. Leave the layout for Task 2.
  - `visAns` (ride answer) and the DAMPERS Settle tooltip: `traceSettle`, with `DYN_WINDOW_MAX` as the figure
    after `>`. `visRideAnswer` keeps its signature.

- [ ] **Step 5: Correct the words.** In `index.html`, and in the HINTS.md copy of the hint:
  - RIDE's hint ends `CYCLE 2 = height left after one cycle.`
  - Glossary `cycle-residual`: `The figure is exact for the model; the drawn trace's coarse time steps read that
    peak low, by more at higher Hz and ζ. The model is linear` becomes `The figure is exact for the model, and it is
    the height of the drawn trace's first return peak. The model is linear`.
  - Glossary `dynamics-chart`: `measured off the drawn curve` becomes `measured on the same curve`.
  - Comments on `cycleResidual`, the settle block, `landingTraceOf`'s header, `visDynBody` and the CYCLE 2
    readout: drop the Euler, 300-step and `measureSettle` claims. `landingTraceOf`'s first stroke stays its own closed
    form because it starts with speed, not from rest; say that instead.

- [ ] **Step 6: Update the docs.** PHYSICS (the settle-marker paragraph, MEAS, the ζ≈59.1% section, LANDING's
  picture), VISUALS (the ride answer row, DYNAMICS' trace, window and CYCLE 2 bullets, LANDING's trace),
  CODE_MAP's pure-physics list, and a HISTORY entry, `## Fixed — DYNAMICS settle read about half just under 59%
  rebound`, with the spec's measured figures. Then
  `git grep -nE "measureSettle|curveSettle|300-step|fixed-step Euler|reads (it|that peak) low" -- index.html docs tests ':!docs/HISTORY.md' ':!docs/superpowers'`
  must print nothing.

- [ ] **Step 7: Run all suites.** Expected: no output.

- [ ] **Step 8: Commit** `DYNAMICS: draw and measure the exact response`.

### Task 2: The taller card

**Files:** `index.html` (`visDynBody`), `tests/browser/smoke.mjs`, `docs/VISUALS.md`, `docs/HISTORY.md`.

**Interfaces, consumed:** Task 1's `dynWindowOf` (`tick` sets the axis) and `traceCross`. Produced for the test and
PR 2: `data-dyn-card` on the card, `data-dyn-readouts` on the readout block.

- [ ] **Step 1: Write the failing smoke check** in `tests/browser/smoke.mjs`, in the part that opens VISUALS, after its
  groups are open. For the `[data-dyn-card]` card:
  - the last child holds the RIDE and ROLL buttons;
  - the card's height and the buttons' top are the same, within 0.5 px, in RIDE and ROLL;
  - the svg's viewBox is `0 0 280 180`, and no polyline point has y outside 0–168;
  - the axis text includes `0` and a label ending in ` s`, the same labels in RIDE and ROLL.

  Leave the view on RIDE afterwards. Skip the check when the layout hides the card.

- [ ] **Step 2: Run one shard that opens VISUALS.** Expected: it fails with no `[data-dyn-card]`.

- [ ] **Step 3: Lay out the card.** Order: `VisSub`, svg, readouts, `OptionSeg`.
  - Frame `W = 280, H = 180`; the plot is y 0–168 and the axis labels sit in the last 12.
  - `below = max(0.14, the deepest drawn overshoot as a positive number)`; `yScale = (168 − 6 − 8) / (1 + below)`;
    `midY = 6 + yScale`. One scale for both axles.
  - Ticks at every `tick` seconds from 0 to `durSec`: hairline `#1e293b`, 10-unit `T_MUTED` label, first
    left-aligned, last right-aligned with ` s`. Round the label to 2 decimals and drop trailing zeros.
  - `±10%` at the right edge, end-aligned, just above the strip. Ticks, marks and labels under the curves; labels
    get a `#0a0f1a` halo (`paint-order: stroke`) so a bouncy curve can't make them unreadable.
  - Readouts: `min-height` of three lines at their set line height, so ROLL leaves the CYCLE 2 line's space empty.

- [ ] **Step 4: Update the docs.** VISUALS' DYNAMICS section: frame, axis, window shared by the views, height that
  fits the tune, label, button position, phone cost. Add the layout's reasons to the HISTORY entry.

- [ ] **Step 5: Look at it.** In a browser, at 375 px wide and in the docked column at 1400 px, in RIDE and ROLL:
  - defaults (1 s); Ride Stiffness 3.2 Hz (0.5 s); rebound 20% (2 s); rebound 98%, 100% and 130%; a tune with the
    softest springs and lowest ζ the sliders allow.
  - Compare with the spec's mockup. Check that nothing clips, tick labels don't touch, and the buttons don't move
    between views. Send the owner before and after screenshots.

- [ ] **Step 6: Run all suites and all eight smoke shards.** Expected: no output from the suites; every shard passes.

- [ ] **Step 7: Commit** `DYNAMICS: a taller card with a time axis, buttons at the bottom`.

### Task 3: The helper, and parity

**Files:** `../beamng-helper/susposHelper/ui/modules/apps/SusposHelper/solver.js` (generated).

The helper slices the region these functions are in, so its `solver.js` goes stale although no output changes.

- [ ] **Step 1: Check the helper checkout.** It was on `manual-springs-dampers` when this was written. If that branch
  is unmerged or has uncommitted work, stop and ask the owner where the sync should go. Otherwise branch
  `sync-dynamics-chart` from its `origin/main`.
- [ ] **Step 2: Run `../parity.sh --sync`** from susp-os. Expected: every line `ok`. The `solver.js` diff should touch
  only the functions from Task 1, their comments and the commit id, plus anything on susp-os `main` that the helper
  hadn't yet taken.
- [ ] **Step 3: Commit the helper** `Sync solver.js: DYNAMICS exact response`.
- [ ] **Step 4: Report, and ask before pushing.** On the owner's go-ahead: run `/code-review`, then open both PRs. Both
  descriptions say susp-os merges first; the helper's check fails until then and is re-run after.
