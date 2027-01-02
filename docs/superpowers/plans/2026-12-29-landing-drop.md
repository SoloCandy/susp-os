# Landing Drop Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#125. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every landing visual plays one fixed 100% test landing and says the same thing about it, and the 15 review findings are fixed.

**Architecture:** one pure function, `landingViewOf`, works out the test landing for both ends. The pill, its car, the LANDING chart, the
header, the Catch row and the flags all read it. The chart becomes a component, `LandingChart`, that shares a small clock with the
pill's car, so ▶ on either plays both. The pill's amber line and its chip are deleted.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice `index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-29-landing-drop-design.md`, with the clickable `2026-12-29-landing-drop-mockup.html` beside it.
Read both. The mockup is the reference for layout and drawing; where it and the spec differ, the spec wins.

## Global Constraints

- The test landing is **100%** of the RIDE REF. axle's ride height (SHARED: the average) in every BUMP MODE. An end that prints under
  100% always bottoms out; one that prints 100% or more never does.
- **%** is always a drop. A length is always suspension movement; the one exception is LANDING's Drop control. Speed is only how fast an
  end hits its stops, in the app's speed unit. No "% of travel" anywhere.
- Words: `Test landing 100%`, `catches 39%`, `BOTTOMS OUT`, `Bump stops`. Never "takes", "standard landing" or `INTO STOPS`.
- No damper changes. LANDING's solve, EQUAL CATCH, the 10–600% range, `landingPct`'s default 75, its id 124 and saved form stay as they are.
- Bottoming out on the test landing raises no flag and no pill warning. Amber on a figure means a Missed `damp.landing` only.
- Docs change in the same commit as the behaviour, with no line numbers or drifting counts. `node tests/tests-docs.js` passes in every commit.
- `git fetch origin main` before each commit. Stage by path. Commit subjects start with the area and end with the session's attribution line.
- **Suites:** `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no output.
- **Smoke:** `for k in 1 2 3; do SMOKE_SHARD=$k/3 node tests/browser/smoke.mjs > /tmp/smoke$k.log 2>&1 & done; wait; tail -n 3 /tmp/smoke?.log`;
  pass is no failure in any log.

## Review Focus

1. **Ride heights cleared while a clip or ghost is up:** the chart, card and car go back to asking for them, with no error. Tasks 4 and 5.
2. **A very stiff car (a catch of several hundred or thousand %):** the figure prints as it is, the bar is full, nothing overflows at 375 px. Task 3.
3. **SHARED or REAR ride reference with uneven ride heights:** both ends use the same base, and the verdict still follows the 100% rule. Task 1.
4. **cm and km/h:** every length and speed on the card, chart, flags and header follows the unit settings. Tasks 2 and 5.
5. **The pill switched off, or VISUALS closed, when ▶ is pressed:** whichever is on the page plays alone, and stops cleanly if it is removed mid-clip. Task 5.

## Files

- `index.html`: all behaviour. New: `landingViewOf`, `landingSays`, `speedText`, `landingClock`, `LandingChart`. Deleted: `pillLandingOf`,
  `pillDropPatch`, `pillChipText`, `PILL_CHIP`, `PILL_CHIP_Z`, `landingTicksOf`, `LANDING_TICK_STEPS`, `visLandingBody`.
- Tests: `tests/tests.js` (physics, header words), `tests/tests-flags.js`, `tests/tests-damp-pill.js`, `tests/browser/smoke.mjs`.
- Docs: VISUALS, HINTS, TUTORIALS, SLIDERS, PHYSICS, PERSISTENCE, CODE_MAP, KNOWN_ISSUES, HISTORY.
- `../beamng-helper/solver.js`: regenerated in Task 7.

## The 15 findings

| Finding | Task | | Finding | Task |
|---|---|---|---|---|
| 1 pill and chart print different DROPs | 1, 3, 5 | | 9 two front blues | 5, 6 |
| 2 soft cars' clips end early | 4 | | 10 SAG's inches at two decimals | 6 |
| 3 ROCK graph's fixed 0.7 s | 4 | | 11 spoken rock-back reads 0.0% | 4 |
| 4 "peaks on the line by design" | 5 | | 12 DROP card's margin text | 3 |
| 5 the chip's first drag jumps | 3 (chip deleted) | | 13 readouts with no F or R | 6 |
| 6 hint claims ride heights | 4 | | 14 guide's LANDING card | 5 |
| 7 reduced motion goes stale | 4 | | 15 no time axis | 5 |
| 8 only drags play a clip | 4 | | | |

---

### Task 1: The test landing, worked out once

**Files:** Modify `index.html` (the landing block between `landingCatchDrop` and `bumpBaseOf`; `landingStopsOf` moves here from beside
`flagsOf`). Test: `tests/tests.js`, `tests/tests-flags.js`. Docs: `PHYSICS.md`, `CODE_MAP.md`.

**Interfaces, produced:**
- `TEST_LANDING_PCT=100`
- `landingDropOf(physics,ch) -> metres|null`: the test landing in every mode. Drops the old `tune` and `dampingMode` parameters.
- `landingStopsOf(tune,ch,gameMode,drop) -> {F:boolean,R:boolean}`: `landingPast` of `landingCaughtOf`, for any drop and in any mode. False without ride heights or a drop.
- `landingTraceOf(hz,rebZ,bumpZ,peak,durSec,nPts=300) -> {pts,tPeak,hit}`: `hit` is `null` when `peak<=1`. Past 1 the climb stops at 1:
  `tPeak` is the moment of contact, `hit={v}` its speed in travels per second, and the rest is `computeOscillation` from 1, as if let go
  at the stops. The climb's shape and entry speed stay those of the full `peak`.
- `landingViewOf(tune,physics,ch,gameMode) -> null | {drop,least,ends:[F,R],asked}`. Null without ride heights. Each end is
  `landingAxesOf`'s fields plus `{pct,over,missed,mps,peakM}`:
  - `over`: past its stops on the test landing (`landingStopsOf`). `missed`: past them on LANDING's own drop; always false in other modes.
  - `pct`: whole % of the RIDE REF. base that the end catches at its printed bump. An end that isn't `over` prints at least 100; under
    LANDING, one that isn't `missed` prints at least the drop's %. An `over` end prints at most 99, whatever the drop rounds to.
  - `peak`: on the test landing, held to 1 when not `over`. `peakM`: `min(1,peak)*travel`. `mps`: contact speed in m/s, 0 when not `over`.
  - `least`: the lower `pct`. `asked`: `{pct,missed:'F'|'R'|'both'|null}` under LANDING, else null.

- [ ] **Step 1: Failing tests in `tests/tests.js`,** beside the "landing axes" and "landing view" ones, which they replace where they pin the old rule:

```js
// over cars: Hz 0.5, 1, 1.75, 3, 5; bump ratio 2, 29, 60, 100; rideRef front, rear, shared; ride heights .14/.15 and .10/.18; the three games
for (const mode of ['ratio', 'independent', 'landing']) {
  const v = A.landingViewOf(tune, physics, ch, game);
  assert('test landing is 100% of the base', v.drop, A.landingRef(physics.rideRef, 0, 0, ch).rh, 1e-12);
  for (const e of v.ends) {
    assertEq('under 100% bottoms out, 100% or more never does', e.over, e.pct < 100);
    assertEq('contact speed only when it bottoms', e.mps > 0, e.over);
    assertEq('missed is LANDING only', e.missed && mode !== 'landing', false);
  }
  assertEq('least', v.least, Math.min(...v.ends.map(e => e.pct)));
}
// more bump: step one car's bump ζ up from 1 to 115 at soft and street Hz
//   while over: contact time strictly later and mps strictly lower than the step before
//   once clear: peakM never higher than the step before, and never over again
// the figures the owner was shown: ride height .14, ζ in %, drop .14
assert('1.0 Hz, ζ 29.5: contact', tPeak, 0.093, 0.001); assert('and speed, mph', mps * 2.23694, 2.13, 0.02);
assert('1.75 Hz, ζ 21: gap in inches', (travel - peakM) / 0.0254, 0.4, 0.06);
// landingTraceOf past 1: every x <= 1, last climbing point is 1, hit.v matches (x(t)-x(t-1e-6))/1e-6 of the closed form
```

- [ ] **Step 2:** `node tests/tests.js`; expect failures naming `landingViewOf`.
- [ ] **Step 3:** Implement the interfaces. Find the contact time by bisection on `landingStrokeOf`'s `shape` below its `tPeak`. Update
  the callers of the two changed signatures: `flagsOf` passes `physics.landingDrop` inside its LANDING branch, `visAns` passes it only
  under LANDING, and `visLandingBody` calls `landingDropOf(physics,ch)` until Task 5 deletes it.
- [ ] **Step 4:** In `tests-flags.js`, move the slices to the new signature. "Nothing is into the stops outside LANDING" becomes: no
  `susp.bumpStops` or `damp.landing` flag outside LANDING, though `landingViewOf(...).ends` has an end `over`.
- [ ] **Step 5:** Suites pass. Rewrite the comments over `landingDropOf` and `landingStopsOf`; PHYSICS and CODE_MAP say what each returns now.
- [ ] **Step 6:** Commit: `Landing: one test landing for every view, and how hard it hits the stops`.

---

### Task 2: The words: header, flags and Catch row

**Files:** Modify `index.html` (`visBottomAnswer`, `visAns`, `flagsOf`, the DAMPERS table's Catch row, the Drop slider, the `vis-bottom`
glossary entry and the "Will It Bottom Out?" guide card). Test: `tests/tests.js`, `tests/tests-flags.js`. Docs: `VISUALS.md`, `HINTS.md`,
`TUTORIALS.md`, `KNOWN_ISSUES.md`.

**Interfaces:**
- Consumes: `landingViewOf`.
- Produces: `speedText(mps,kmh) -> '2.1 mph' | '3.4 km/h'`, one decimal, beside `lenText`. `fmtSpeed=v=>speedText(v,mSpeed)` in App, beside `fmtLen`.
- Produces: `landingSays(view) -> {verdict,drop}`, beside `visBottomAnswer`. `verdict` is `Both ends bottom out`, `Front bottoms out`,
  `Rear bottoms out` or `Both ends catch it`. `drop` is null outside LANDING, else `Your 75% drop: ` plus `caught`, `the front misses it`,
  `the rear misses it` or `neither end catches it`.
- Produces: `visBottomAnswer({rh,gF,gR,view=null})`.

- [ ] **Step 1: Failing tests.** In `tests.js`, replacing the `stops` cases:

```js
V.visBottomAnswer({ rh: false })                                   // 'NEEDS RIDE HEIGHT'
V.visBottomAnswer({ rh: true, gF: 1.7, gR: 1.7, view: v(39) })      // 'F MED RISK · CATCHES 39%'
V.visBottomAnswer({ rh: true, gF: 2.6, gR: 3.1, view: v(82) })      // 'LOW RISK · CATCHES 82%'
V.visBottomAnswer({ rh: true, gF: 2.6, gR: .98, view: v(39) })      // 'R BOTTOMS · CATCHES 39%'
V.visBottomAnswer({ rh: true, gF: 2.6, gR: 2.6, view: v(194, { pct: 220, missed: 'F' }) })    // 'F MISSES 220% DROP'
V.visBottomAnswer({ rh: true, gF: 2.6, gR: 2.6, view: v(150, { pct: 220, missed: 'both' }) }) // 'MISSES 220% DROP'
V.speedText(0.9388, false) // '2.1 mph'
V.speedText(0.9388, true)  // '3.4 km/h'
// all `warn: false`; every landingSays string above, once
```

  An axle at or below 1 g keeps first place, ahead of a missed drop, as today.
  In `tests-flags.js`: the header names a missed drop exactly when `damp.landing` or `susp.bumpStops` is raised; across `ORDINARY` × `LAND`
  neither flag's `detail` matches `/ (in|cm)\b|% of its travel/`.

- [ ] **Step 2:** Run both; expect failures.
- [ ] **Step 3:** Implement. Exact copy:
  - `susp.bumpStops`: title `Landing drop reaches the bump stops`; detail `On the 75% drop the front hits its bump stops at 1.2 mph.`, and
    for two ends `…the front hits its bump stops at 1.2 mph and the rear at 0.6 mph.` The speed is that of LANDING's drop, not the test landing.
    `flagsOf`'s `metric` gains `speed`.
  - `damp.landing`: detail `Short of the 75% landing.`, then its reasons with the bracketed lengths removed. Its `catches about` figures are the view's `pct`.
  - Catch row: both figures are the view's `pct`, and its tooltip loses all three lengths. Its warning rule and force figures stay.
  - Drop slider: `readout` starts with the height, `4.1 in · ζ 39%`; its TYPICAL label reads `TYPICAL LANDING · STREET`.
- [ ] **Step 4:** Suites pass, docs updated (VISUALS' answer table; KNOWN_ISSUES' note that quotes `LANDING INTO STOPS`).
- [ ] **Step 5:** Commit: `Landing: the header gives the catch, and % is always a drop`.

---

### Task 3: B carries the figure, and the amber line goes

**Files:** Modify `index.html` (the damper pill block, `DamperPill`, the `.pill-grip`/`.pill-chip` CSS, `PILL_UI_DEF`, the `pill.drop` spot,
the "Audit with LANDING" guide step). Test: `tests/tests-damp-pill.js`, `tests/browser/smoke.mjs`. Docs: `VISUALS.md`, `HINTS.md`,
`TUTORIALS.md`, `SLIDERS.md`, `PERSISTENCE.md`, `CODE_MAP.md`.

**Interfaces:**
- Consumes: `landingViewOf`, `landingSays`.
- Produces: `pillTag(view) -> null | 'catches 39%' | 'drop 75%'` (`drop` under LANDING), `pillBarFull(view) -> 200|400|600`, the smallest that
  holds the higher `pct`, and `PILL_UI_DEF={on:false,rock:true}`.
- Produces, for Task 4: `const view=landingViewOf(tune,physics,ch,fe.gameMode)` inside `DamperPill`.

- [ ] **Step 1: Failing tests** in `tests-damp-pill.js`. Delete "The landing line" group and the chip test. Add:

```js
t('B says what bump catches, or the drop under LANDING', …)   // the two strings, null without ride heights, the weaker end's figure under an own BUMP BALANCE
t('the scale of the card only steps', …)                      // 39/64 → 200, 201 → 400, 450 → 600, 3000 → 600
t('a stored drop layer is ignored', () => eq(JSON.stringify(M.repairPillUI({ on: true, rock: false, drop: false })), '{"on":true,"rock":false}'));
t('dragging B under LANDING moves only the drop', …)          // Object.keys(pillPatch('bump', dot, c)).join() === 'landingPct'
```

- [ ] **Step 2:** Run; expect failures. **Step 3:** Implement:
  - Delete the line, its hatch, chip, grip, `drop` drags and keys, and the functions listed under Files. B's own drag already writes
    `landingPct` under LANDING (`pillPatch`); leave it alone.
  - The tag sits right of B on a dark box with B's teal edge, `data-pill-tag-b`. It moves to B's left when B is right of the middle, or when
    R is within 28 px of its height on that side. It takes no pointer events. B's `aria-valuetext` ends with it.
  - The card: `data-pill-card="landing"`, a plain heading `Test landing 100%` with ▶ (`data-pill-play="drop"`, label `Play the landing`), a bar
    per end on `pillBarFull`, a white line at 100, the build's `band('landingPct')` shaded behind and keyed `▒ typical`, `catches N%` per
    bar, then `landingSays`' lines. Without ride heights it keeps today's button. It spans the grid's full width, under ROCK. Bars are
    teal, amber only for `amber(ax)`.
  - Picking a bump mode in WHAT STAYS PUT reports what it moved, as a balance pick does (`tell`). Leaving a bump above rebound for RATIO reads
    `RATIO stops at rebound: bump 5.4 / 6.1 → 1.4 / 1.5`; a switch that moves nothing says nothing.
  - The Hint over the pad loses its amber-line sentence. Guide step: spot `pill.pad`, `pill.keeps`; `absent:null`; body
    `B shows the biggest landing your bump catches, as a % of ride height. To work back, pick LANDING in Bump's first dropdown: it opens on that figure. Drag B to the biggest landing this car meets. A drop far above what your bump caught is a spring problem.`
- [ ] **Step 4:** In `smoke.mjs`, the `landing` case becomes "B carries the drop": the tag reads `catches`, picking LANDING turns it to
  `drop` with bump unchanged, dragging B up raises `landingPct`, and nothing matches `[data-pill-land],[data-pill-drop],[data-pill-grip]`.
  Remove the off-the-pill, `layersoff` drop and tutorial-note checks. Check that leaving a 220% LANDING on a 1.0 Hz car for RATIO
  gives the `RATIO stops at rebound` report. Add a 6 Hz car at 375 px: no overflow, and the tag inside the section.
- [ ] **Step 5:** Suites and Smoke pass, docs updated. PERSISTENCE: `{on, rock}`, an old `drop` is dropped.
- [ ] **Step 6:** Commit: `Damper pill: B carries the landing, and the amber line goes`.

---

### Task 4: The car plays it honestly

**Files:** Modify `index.html` (`pillCarClip`, `PILL_CAR`, `PillCar`, `DamperPill`). Test: `tests/tests-damp-pill.js`, `tests/browser/smoke.mjs`.
Docs: `VISUALS.md`, `HINTS.md`.

**Interfaces:**
- Consumes: `landingViewOf`, `landingWindowOf`, `dynWindowOf`.
- Produces: `pillCarClip('drop',ctx) -> {dur,rate,fall,at,still}`; each pose gains `stopF` and `stopR` booleans. `fall` is the seconds before touchdown.

- [ ] **Step 1: Failing tests.** Change the bump-lean test so it covers every car, soft ones included: wherever `rockBackOf` is at least
  0.05%, the still's lean is within 0.5 of it, and the lean played also reaches it within 0.5. Change the drop test to the test landing
  (`landingDropOf`), and add:

```js
ok(frames(clip).some(p => p.stopF) === view.ends[0].over && frames(clip).some(p => p.stopR) === view.ends[1].over, 'STOPS shows exactly when that end is over');
// the clip lasts until the later end's peak plus 1.5 periods of the slower axle (landingWindowOf), eased only over its last 15%
// raise the playing-time limit in the "nothing jumps" test from 5 s to 8 s; keep its 3 px a frame
```

- [ ] **Step 2:** Run; expect the soft cars to fail. **Step 3:** Implement:
  - Bump clip: seconds = `max(0.9, lag+0.6, backT/0.7)`, at most 5, with `backT` found over `lag+BUMP_SPAN` and ignored when the lean is
    under 0.05%. Playing rate for both clips: `min(0.7, max(slow, dur/most))`.
  - Drop clip: the drop from `landingDropOf`, the peaks and contact from `landingViewOf`/`landingTraceOf`. On contact that end of the body
    bounces up by `2·e^(−14t)·|sin(110t)|` px, `t` from contact, and `stopF`/`stopR` stay true to the end. Up only (the mockup shakes both
    ways), so a wheel never passes its arch. The still is the deepest moment of the end nearest its stops.
  - `PillCar` draws the mockup's `STOPS` tag and three ticks over a wheel while its flag is true (`data-pill-stops="F"|"R"`), in white.
  - Reduced motion: the still is redrawn whenever Hz, ζ, ride heights, wheelbase or tyres change, not only the stance.
  - Letting go of B plays `drop`, or `bump` without ride heights. R plays `bump`. Arrow keys, typed figures and every balance pick play the
    same clip for their stroke: 250 ms after the change, or 500 ms after the last of a run of keys. A new change or a drag cancels a waiting clip.
  - ROCK's graph: `dynWindowOf` over the two axles with the rear's delay, for the window only; the 10% line stays.
  - The car's label uses `printed.rock`, and ends with the landing: `On the 100% test landing: front bottoms out.`
  - Car hint: `Let go of B and the car takes the test landing; let go of R and it takes a bump. Slow motion, not exaggerated. It stands at your ride heights, wheelbase and tyre sizes: the gap over each tyre is the travel before the bump stops. The body is a sketch.`
    Without ride heights the third sentence is `Its height is a placeholder until you enter ride heights in CHASSIS.`
- [ ] **Step 4:** Smoke: B's ArrowUp plays; `carstill` redraws after a rebound edit; `data-pill-stops` appears on a 1.0 Hz car and not
  on a 2.5 Hz one; clearing Ride Height F mid-clip leaves the car at rest with no console error. Allow the longer clip in the 5 s wait (8 s).
- [ ] **Step 5:** Suites and Smoke pass, docs updated.
- [ ] **Step 6:** Commit: `Damper pill car: whole clips, the stops shown, and every change plays`.

---

### Task 5: The LANDING chart

**Files:** Modify `index.html` (new `landingClock` and `LandingChart` beside `PillCar`; delete `visLandingBody`, `landingTicksOf`; App;
`DamperPill`; the guide's LANDING card; glossary `landing`). Test: `tests/tests.js`, `tests/browser/smoke.mjs`. Docs: `VISUALS.md`,
`HINTS.md`, `TUTORIALS.md`, `CODE_MAP.md`.

**Interfaces:**
- Consumes: `landingViewOf`, `landingTraceOf`, `landingSays`, `fmtLen`, `fmtSpeed`, `pillCarClip`'s `fall`, `dur`, `rate`.
- Produces: `makeLandingClock() -> {play({fall,dur,rate,still}), stop(), on(fn) -> off}` and the one `landingClock`. It calls
  `fn(t)` each frame with seconds since touchdown (negative while falling), and `fn(null)` once when it ends or stops. With reduced motion it
  calls `fn(still)` once and holds; a second `play` stops it. `PillCar`'s drop clip runs from it; its bump clip stops it.
- Produces: `landingEndSays(end,fmtLen,fmtSpeed)`: `hits its stops at 2.1 mph`, `just reaches its stops` (a gap under 0.05 in), or `0.9 in to spare`.
- Produces: `LandingChart({view,ghost,fmtLen,fmtSpeed,mark})`; App state `landGhost` with `setLandGhost`, passed to `DamperPill` as `onGhost`.

- [ ] **Step 1: Failing tests** in `tests.js`: the three `landingEndSays` strings, one in cm and km/h; and the clock with a fake
  `requestAnimationFrame`: two listeners get the same `t`, `stop()` sends one `null`, and removing a listener mid-run doesn't stop the other.
- [ ] **Step 2:** Run; expect failures. **Step 3:** Implement the chart from the mockup's `draw()` chart section:
  - Two plots, front over rear, sharing one time axis fixed at −0.06 to 0.6 s, labelled `Hit`, `0.2 s`, `0.4`. Height runs from `1.25·T` down
    to `−0.62·1.25·T`, `T` the larger travel. Only `Ride height` and `Bump stops, 4.9 in up` are named. Colours `VIS_COL_F`, `VIS_COL_R`.
  - Over each plot `Front catches 39%` and `landingEndSays`; under both, `landingSays`' lines. An end a Missed `damp.landing` names is amber.
  - An `over` end: the burst on the stops, radius `4+3·mph` px, with `BOTTOMS OUT` beside it (`data-landing-stop="F"|"R"`).
  - The wheel on its spring at the left, and a marker on each line, follow `landingClock` by ref, not state. The header holds `Test landing 100%` and ▶.
  - Text is at least 10 px as drawn at 375 px wide. Each plot has `role="img"` and a label giving its two printed figures.
  - Hint: `Each end takes the same hit from below: a drop as high as the ride height. More bump reaches the bump stops later and slower, then leaves a gap. LANDING's own drop is judged in words underneath.`
  - The guide's LANDING card says the same in every mode, and drops "the one your bump damping catches".
- [ ] **Step 4: The ghost.** Dragging B, or changing bump by key, typed figure or balance pick, calls `onGhost(view before the change)` once per
  drag or run of keys. The chart draws its two lines and peak rings dotted, `data-landing-ghost`. It clears when the clock sends `null`,
  after 6 s if no clip plays, and at once on a chassis change, an undo, a BUMP MODE switch or blank ride heights.
- [ ] **Step 5:** Smoke: ▶ on the chart moves both the car and the chart's marker, and each works with the other off the page; B
  dragged up shows one ghost, gone when the clip ends; a soft car shows `data-landing-stop="F"` and the header's `CATCHES` figure matches B's
  tag, the card and the chart; folding the group mid-clip and clearing a ride height with a ghost up log no error; no overflow at 375 px.
- [ ] **Step 6:** Suites and Smoke pass, docs updated: VISUALS' LANDING section is rewritten.
- [ ] **Step 7:** Commit: `LANDING chart: one hit per end, on a clock it shares with the pill's car`.

---

### Task 6: The charts beside it

**Files:** Modify `index.html` (`visSagBody`, the DYNAMICS body). Test: `tests/browser/smoke.mjs`. Docs: `VISUALS.md`, `HINTS.md`.

- [ ] **Step 1: Failing smoke check:** in DYNAMICS and SAG vs LOAD every per-axle readout starts with `F` or `R`; neither chart contains
  `#38bdf8`; in inches SAG prints lengths matching `/\d+\.\d in/`, never two decimals.
- [ ] **Step 2:** Implement: `VIS_COL_F`/`VIS_COL_R` for DYNAMICS' two axles; `F settle`, `F neutral`, `F bottoms`, `F outside` and the same
  for R, their "no" forms included; SAG's ride and sag through `fmtLen`. `#38bdf8` stays where it isn't an axle.
- [ ] **Step 3:** Smoke and `tests-docs.js` pass; VISUALS no longer records the lighter blue. Commit: `VISUALS: one front blue, and F and R on every readout`.

---

### Task 7: Prove it, and bring the helper along

- [ ] **Step 1:** `grep -rniE "amber line|landing line|INTO (BUMP )?STOPS|peaks on the line|landing chip|DROP card" index.html docs/*.md README.md`.
  Nothing is left outside HISTORY and unrelated amber lines. HISTORY gains one entry covering the change and the 15 fixes; KNOWN_ISSUES
  gains the drawing assumption (the stops absorb the speed left) and why RATIO doesn't warn about a landing you wanted.
- [ ] **Step 2:** For every build's factory preset in all three games, under RATIO, INDEPENDENT and LANDING, solve the same tune at `main` and at this branch: every damper prints the same. Report the count compared.
- [ ] **Step 3:** Look at the app in a browser at 375 px and at desktop width, for each cell of the spec's "What you see" table: no ride heights,
  RATIO, INDEPENDENT, MANUAL, LANDING caught, LANDING missed. Drag B up from 12% on a Street car: the line pulls away from the stops.
- [ ] **Step 4:** `../parity.sh --sync`, then the full `../parity.sh`. Commit the regenerated `solver.js` on a branch in `../beamng-helper`.
  susp-os merges first; both PR descriptions say so.
- [ ] **Step 5:** Suites and Smoke once more. Re-report the 15 findings with an outcome each. Commit: `Landing: docs, history and the checks`.

Pushing and opening PRs wait for the owner's word.
