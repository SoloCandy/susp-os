# Damper Pill Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#120, SoloCandy/susp-os#121, SoloCandy/susp-os#122, SoloCandy/susp-os#123. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** an experimental pill at the top of DAMPERS that sets rebound and bump with two dots, off by default.

**Architecture:** a block of small pure functions turns the app's own solve into dots and turns a dragged dot back into
`fe` fields. A module-scope `DamperPill` component draws them; `App` passes it the solve and its existing setters.
Nothing in the solver, codec or presets changes.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice `index.html`,
Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-28-damper-pill-design.md`, with its two pictures and the mockup's `.dc.html`. Read them all.

## Global Constraints

- Three PRs, in order: A (Tasks 1–4), B (Tasks 5–6), C (Tasks 7–8). Branches `damper-pill`, `damper-pill-layers`,
  `damper-pill-car`, each from `origin/main` after the last one merges. `git fetch origin main` before each commit. Stage
  by path. No push, PR or merge without the owner's go-ahead.
- Turning the toggle on or off changes no `ch`, `fe` or `dr` value and adds no undo step.
- No change to `computeTune`, `feelToPhysics`, `DEF_FE`, `CODEC_FIELDS`, presets, or any existing function's signature.
- Colours, shapes and copy come from the mockup source. Physics never does: call the app's functions.
- INT and PRO only (`uiMode!=='beginner'`).
- `dampingBias` and `bumpDampingBias` are stored negated: displayed `b` = −stored.
- The pill raises no warnings. It reads `flags`.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in them.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no output.
  Browser: `SMOKE_SHARD=k/8 node tests/browser/smoke.mjs` for k = 1 to 8.

## Review Focus

1. **A tune far outside the pill** (rebound 130%, bias −45) opened with the toggle on: dots wait at the edge, readouts are
   true, and no value is written. Tasks 1 and 3.
2. **CO-SOLVE on Ride Ref. REAR or SHARED:** the final rear Hz isn't `physics.rearHz`. Dots drawn from the wrong one sit
   away from the clicks. Task 1.
3. **A drag that lands on a line** must undo in one press. `App` closes the undo step on `pointerup` in the capture phase,
   before the dot's own handler runs. Task 3.
4. **The toggle is on while a guide runs or a control is pinned:** the guide still finds its controls and MY CONTROLS still
   works. Task 2.
5. **No ride heights, with LANDING and EQUAL CATCH stored:** both lie dormant. No line, no NaN, no crash. Tasks 1 and 5.

---

## PR A: the pill

### Task 1: The pill's arithmetic

**Files:** `index.html` (new banner `// ── Damper pill (experimental) ──`, after `dampSuggestion` and the seeds it uses,
before the first component), create `tests/tests-damp-pill.js`, `docs/CODE_MAP.md`.

**Interfaces, consumed:** `splitDampZetas(mode, rideRef, mF, fHz, mR, rHz, anchor, storedBias) → {zF,zR}`, `catchZetas`,
`catchFloorOf`, `landingRef`, `landingBumpZeta`, `landingCatchDrop`, `refZeta(ref, zF, zR)`, `dampBiasFor(mode, ratio,
{ch,physics,tune}, anchor, steps) → stored bias`, `cornerMasses(ch) → {front,rear}`, `ownBumpBalMode`, `manualOf`,
`bumpBaseOf`, `settleTimeFromZeta`, `settleRefHz`, `impliedZeta`, `solveDampRaw`, `manDampAt`.

**Interfaces, produced** (pure, module scope). `ctx` is `{ch, fe, physics, tune}`; `stroke` is `'reb'` or `'bump'`; a pair is
`{zF, zR}` in % ζ.

- `PILL_B=30`, `PILL_Z=[10,90]`, `PILL_SNAP=1.1`.
- `pillDotOf(ref, pair) → {b, z}`: `b = 50·log2(zR/zF)`, `z = refZeta(ref, zF, zR)`. Not clamped.
- `pillPairOf(ref, {b, z}) → pair`, its inverse: STANDARD's split at displayed bias `b`, unfloored.
- `pillAskOf(ctx) → {reb, bump}`: the pairs the tune asks for, before click fitting and rounding. The same branches as
  `computeTune`'s two splits, on `physics.frontHz` and `tune.rHzTarget`. A MANUAL stroke is the tune's own `zetaF/zetaR` or
  `bumpZetaF/bumpZetaR`.
- `pillCentreOf(mode, ctx, anchor) → b` of `mode` at bias 0. `'catch'` returns the current bump dot's `b`.
- `pillMidOf(ctx) → b`: the middle of the pill. `pillCentreOf` of rebound's `dampBalMode` at its own anchor; 0 on MANUAL rebound.
- `pillPatch(stroke, dot, ctx) → fe patch` that puts the stroke at `dot`, keeping its mode. Writes only the spec's "Dragging"
  table. Bump on SAME or EQUAL CATCH ignores `dot.b`.
- `pillHold(stroke, mode, ctx) → fe patch`: `dampBalMode` or `bumpBalMode` set to `mode`, its bias 0, the dot's `z` kept.
- `pillSnapOf(dot, ctx, anchor) → 'standard'|'sync'|'neutral'|null`: the nearest line within `PILL_SNAP`.

The approach was prototyped against ee7b1d6's own solver: the dots matched the printed clicks to half a step on 3,476 random Horizon tunes
(CO-SOLVE and every bump mode included), and the tolerances below are what 12,000 random drags needed, bar MANUAL's.

- [ ] **Step 1: Write the failing tests** in `tests/tests-damp-pill.js`, set up as `tests-bias.js` is (its `slice` helper and
  marker list, plus the new banner's block). Helper `solve(ch, fe) → ctx` through `solveTune` and `resolveFeEffective`.

  ```js
  t('dot and pair are inverses', () => { for (const ref of ['front','rear','shared']) for (const b of [-30,-7,0,12,30]) for (const z of [12,55,88]) {
    const d = M.pillDotOf(ref, M.pillPairOf(ref, {b, z})); near(d.b, b, 1e-9, 'b'); near(d.z, z, 1e-9, 'z'); } });
  t('ask matches the printed tune', () => { // cases(): modes × bump modes × Ride Refs × games, CO-SOLVE included
    for (const c of cases()) { const a = M.pillAskOf(c); if (c.tune.dampingClamped) continue;
      near(M.solveDampRaw(c.tune.fHz, M.cornerMasses(c.ch).front, a.reb.zF), c.tune.rebF, 0.0501, c.name); } }); // half a 0.1 step; same for the rear and bump
                                       // EQUAL CATCH's bump may print up to 0.1 firmer (catchUp): allow 0.11
  t('TIME and FORCE sit where the formulas say', () => { const c = solve(CH, {rideRef: 'front', reboundZeta: 50});
    const m = M.cornerMasses(c.ch), f = c.physics.frontHz, r = c.tune.rHzTarget;
    near(M.pillCentreOf('sync', c, 50), 50 * Math.log2(f / r), 1e-6, 'TIME');
    near(M.pillCentreOf('neutral', c, 50), 50 * Math.log2(m.front * f / (m.rear * r)), 1e-6, 'FORCE'); });
  t('a patch puts the dot where it was dropped', () => { // every mode the spec's table lists × 3 Ride Refs, 300 random dots each
    const got = M.pillDotOf(ref, M.pillAskOf(solve(ch, {...fe, ...M.pillPatch('reb', want, ctx)})).reb);
    near(got.b, want.b, 0.06, 'b'); near(got.z, want.z, TOL, 'z'); });   // TOL 0.06; SETTLE TIME 0.3; MANUAL half a click step
  t('a held dot is in the middle', () => { for (const mode of ['standard','sync','hybrid','neutral']) { const c = solve(CH, {...FE, ...M.pillHold('reb', mode, ctx)});
    near(M.pillDotOf(c.physics.rideRef, M.pillAskOf(c).reb).b, M.pillMidOf(c), 0.01, mode); } });
  t('distance from the middle is the displayed bias', () => { const c = solve(CH, {dampBalMode: 'sync', dampingBias: -8});
    near(M.pillDotOf(c.physics.rideRef, M.pillAskOf(c).reb).b - M.pillMidOf(c), 8, 0.01, 'offset'); });
  t('holding FORCE evens the force', () => near(M.damperMetrics(held.tune, ch).force, 0.5, 0.01, 'share'));
  t('holding a line keeps the height', () => near(M.pillDotOf(ref, M.pillAskOf(held).reb).z, before.z, 0.15, 'z'));
  t('bump on SAME moves up and down only', () => ok(!('bumpDampingBias' in M.pillPatch('bump', {b: 20, z: 30}, same)), 'no bias'));
  t('snap reach', () => { ok(M.pillSnapOf({b: 1.0, z: 50}, c, 50) === 'standard', 'in'); ok(M.pillSnapOf({b: 1.2, z: 50}, far, 50) === null, 'out'); });
  t('no ride heights, LANDING and CATCH stored', () => ok(Object.values(M.pillAskOf(dormant).bump).every(Number.isFinite), 'finite'));
  ```

- [ ] **Step 2: Run** `node tests/tests-damp-pill.js`. Expected: it throws at the slice, because the banner doesn't exist.
- [ ] **Step 3: Implement the functions.** Choices the tests leave open:
  - Values are rounded in the patch: ζ, ratio, drop % and bias to 0.1, settle to 0.001 s, clicks to 0.1, N/m/s to
    `PHYS_SNAP.damp`. Clamp to the sliders' ranges in the spec first.
  - Bias comes from `dampBiasFor(mode, zR/zF, ctx, anchor, 40)`. Then set `anchor ← anchor × want z ÷ got z` and repeat until
    within 1e-4, at most 10 times. Only HYBRID on SHARED needs more than one pass.
  - Bump with its own balance: solve the anchor as above, then turn it into the mode's value (ratio of `bumpBaseOf`, `bumpZeta`, or
    the drop from `landingCatchDrop` at `landingRef`'s Hz and ride height). On SAME, scale the current anchor by want z ÷ current z.
  - LANDING on SAME, or on EQUAL CATCH, needs a second pass if the stored drop was at a limit: re-solve, then scale the drop by
    `landingCatchDrop(want) ÷ landingCatchDrop(got)`.
  - The patch test skips dots no setting can reach, and one test each pins what they do instead: a bias past ±50 stops there; a drop past
    10–600% stops there; EQUAL CATCH with an axle on Forza's 1-click floor stays finite and in range.
- [ ] **Step 4: Run it again.** Expected: every line `✓`.
- [ ] **Step 5: Document** the block in CODE_MAP's "Pure physics entry points" and list the new suite where the others are.
- [ ] **Step 6: Check the BeamNG helper.** Run `../parity.sh` if `../beamng-helper` is checked out. Expected: no
  `solver.js` difference. If the banner fell inside a sliced range, move the block, don't sync. If the helper isn't
  there, say so in the PR.
- [ ] **Step 7: Run all suites, then commit** `DAMPERS pill: dots, lines and patches (no UI yet)`.

### Task 2: The toggle, and the table's move

**Files:** `index.html` (`App`'s `usePersist` block, the `dampers:` section, `visualsBody`), `tests/tests-damp-pill.js`,
`tests/browser/smoke.mjs`, `docs/PERSISTENCE.md`, `docs/HINTS.md`, `docs/VISUALS.md`, `docs/CODE_MAP.md`.

**Interfaces, produced:**

- `PILL_UI_DEF={on:false,rock:true,drop:true}`; `repairPillUI(v)`: any key that isn't a boolean takes its default.
- `const[pillUI,setPillUI]=usePersist('suspos_damp_pill_v1',PILL_UI_DEF,repairPillUI)`.
- `pillOn = pillUI.on && uiMode!=='beginner' && !guideOn && !editing`.
- `DamperPill`, for now an empty `<div data-damp-pill>`.
- `[data-pill-toggle]`, a `<button role="switch" aria-checked>`.
- `damperTable(keys=null)`, in `App`: today's table JSX, drawing only the rows whose `k` is in `keys` (all when null).

- [ ] **Step 1: Write the failing tests.** Node: `repairPillUI({on:'yes'})` gives `on:false` and keeps `rock`, `drop` true. Smoke, in
  INT and PRO for every game: the toggle is the first control in `zone-damping`'s body; clicking it shows
  `[data-damp-pill]` and hides Rebound Mode; the output's text is identical before and after; ↩ stays disabled on a fresh page;
  a reload keeps it on; Beginner has no toggle. With it on and VISUALS open, HOW DOES IT RIDE AND SETTLE? has the rows Settle,
  Force, Roll ζ and Catch, with the values the sidebar table showed; `zone-damping` has no table. With it off, the reverse.
- [ ] **Step 2: Run them.** Expected: fail, no `repairPillUI`, no toggle.
- [ ] **Step 3: Build it.** Put the toggle first inside `Sec`'s children. Wrap everything below it, `dampers.table`
  included, in one fragment `standard`:
  - `pillOn` false: draw `standard`.
  - `pillOn` true: draw `<DamperPill/>`, and also `<div style={{display:'none'}}>{standard}</div>` when
    `secProps('dampers').pinned` is over 0.
  - Label `EXPERIMENTAL: PILL`; ⓘ text from the spec, word for word.
  - `pillOn` true: `damperTable(['settle','force','bsettle','bforce','roll','catch'])` right under the tracks' card in `visRide`, unless the
    layout hides `visuals.q.ride.damp`, in a wrapper with `data-flag-spot="dampers.table"`. `goToSpot('dampers.table')` opens
    `visuals.q.ride.damp`'s place instead of the sidebar, then calls `showSpot('dampers.table')`.
- [ ] **Step 4: Smoke for Review Focus 4.** Toggle on, pin Bump Ratio: it shows in MY CONTROLS and typing in it moves the bump
  output. Start the INT guide: Rebound Mode is on the page. Open the edit view: the same.
- [ ] **Step 5: Run the new tests, all suites, all smoke shards.** Expected: pass.
- [ ] **Step 6: Document** the key and its shape (PERSISTENCE), the ⓘ (HINTS), the table's second home (VISUALS), and `DamperPill` with the "standard controls come
  back" rule (CODE_MAP).
- [ ] **Step 7: Commit** `DAMPERS: an experimental toggle for the pill; its table moves to VISUALS`.

### Task 3: The pill itself

**Files:** `index.html` (`DamperPill`), `tests/browser/smoke.mjs`, `docs/CODE_MAP.md`, `docs/SLIDERS.md`.

**Interfaces, consumed:** Task 1's functions; `setFe` and `setFeRaw`; `typicalBand('reboundZeta'|'bumpZeta'|'dampBias')`; `manOutAx`;
`lim.damping`.
**Interfaces, produced:** `<DamperPill ctx ui setUi setFe setFeRaw …/>`; elements `[data-pill-dot="reb|bump"]`,
`[data-pill-line="standard|sync|hybrid|neutral"]`, `[data-pill-read="rebF|rebR|bumpF|bumpR"]`. `pillX(b, mid, w)` and `pillY(z, h)`, the
one mapping every layer uses.

- [ ] **Step 1: Write the failing smoke case** `pro · horizon · damper pill`, desktop, and again at 375 px wide:
  - ζ, TIME and FORCE lines are on the pill; HYBRID isn't.
  - Drag R up 40 px: both printed rebounds rise, the bias is unchanged, and one ↩ restores the exact `fe`.
  - Drag R to within 2 px of TIME and let go: `dampBalMode` is `sync`, `dampingBias` is 0, and **one** ↩ restores both.
  - Click FORCE: the two printed rebounds are equal to 0.1, R sits at the pill's centre to 1 px, and the TYPICAL boxes haven't moved.
  - Drag R sideways: until release, the lines don't move.
  - Focus R, press ArrowRight: the bias goes up 1.
  - Type 7 in the front rebound box: the front prints 7.0 and the rear doesn't change.
  - Load `{reboundZeta:130, dampingBias:45}`: both dots are inside the pill's box, readouts match the output card, and `fe` is untouched.
  - No `NaN` in the section, no page error, and at 375 px nothing in the section is wider than it.
- [ ] **Step 2: Run it.** Expected: fail, no dots.
- [ ] **Step 3: Draw it** from the mockup: the outline, TIED DOWN and SOFT, FRONT and REAR columns, lines and labels, TYPICAL boxes,
  no-go hatching, dots and their joining line. The middle is one number, `view`, eased from the old `pillMidOf` to the new over
  220 ms and used only for drawing. A drag uses the `pillMidOf` it started with; everything else uses the current one. Size with a `ResizeObserver` on the root by the spec's "Sizes" rules.
- [ ] **Step 4: Dragging.** Pointer events with `setPointerCapture`; `touch-action:none` on the dots only. Work from where the drag
  started, not from the last event, so a clamped drag doesn't drift. Moves go through `setFe` (one burst, one undo step).
  **On release, a snap goes through `setFeRaw`**: the step is already closed and already holds the "before". Snap only if the dot
  moved sideways by 0.5 or more, so a drag that ends where it began changes nothing.
- [ ] **Step 5: Readouts.** `manOutAx` for the number and its unit, ζ from `damperMetrics(tune,ch)`. Commit on Enter or blur; Escape
  cancels; an unedited box writes nothing. Turn the typed value into ζ with `impliedZeta`, change that axle of the asked pair, and call
  `pillPatch`. Keep the front pair's boxes 72 px apart, and the rear's.
- [ ] **Step 6: Keyboard and names.** `role="slider"`, `aria-valuetext`, arrows 1, Shift+arrows 5, no snapping.
- [ ] **Step 7: Run the smoke case.** Expected: pass.
- [ ] **Step 8: Look at it** at 1440, 1000 and 375 px against the mockup: defaults; every preset; BeamNG; Motorsport; TIME off the pill (rear
  Hz 1.6× front); all three Ride Refs. Send the owner a screenshot at 1440 and one at 375.
- [ ] **Step 9: Document** in CODE_MAP (component) and SLIDERS (a short "Damper pill (experimental)" section: which field each move
  writes, no new ranges). **Commit** `DAMPERS pill: two dots, the balance lines and the readouts`.

### Task 4: Status, what stays put, and ★ LOAD

**Files:** `index.html`, `tests/tests-damp-pill.js`, `tests/browser/smoke.mjs`, `docs/HINTS.md`, `docs/CODE_MAP.md`.

**Interfaces, consumed:** `seedSwitch`, `bumpSwitch`, `flagCtx`, `commit(label, fn)`, `PRESET_SAVES`, `BUILD_PRESET_MAP`,
`sectionDefaults('dampers')`.
**Interfaces, produced:** `pillPresetPatch(build) → fe patch`: the keys of `sectionDefaults('dampers')`, with that build's preset values.
`pillSays(ctx) → string`, the plain description.

- [ ] **Step 1: Write the failing tests.** Node: `pillPresetPatch('rally')` has `reboundZeta:58, bumpRatio:38, dampingBias:-3.52` and no
  key outside `sectionDefaults('dampers')`; every key of `BUILD_PRESET_MAP` gives a patch. Smoke: each Keeps option leaves every printed
  damper where it was; `★ LOAD` changes no spring, bar, alignment or diff figure and is one ↩; a tune with a `damp.crossed` flag shows
  that flag's title in the status line, and clicking it opens FLAGS.
- [ ] **Step 2: Run them.** Expected: fail.
- [ ] **Step 3: Build** the spec's "Around the pill". Keeps calls `seedSwitch('damp.zeta'|'damp.settle'|'damp.man')`, `bumpSwitch('ratio'|'independent'|'landing')`
  or `seedSwitch('bump.man')`. Balance calls `pillHold`; SAME AS REBOUND writes `bumpBalMode:'same'` alone.
- [ ] **Step 4: Point the flags at it.** With the pill on, GO TO CONTROL for a hidden `dampers.*` id must land somewhere visible. Put
  `data-flag-spot` on the pill's parts: `reboundZeta`, `settle`, `bias`, `rebManF/R` and `balMode` on R and its dropdowns; `bumpRatio`, `bumpZeta`,
  `landing`, `bumpBias`, `bumpManF/R` and `bumpBalMode` on B and its dropdowns. `showSpot` already skips unmounted and `display:none` ones.
- [ ] **Step 5: Run everything.** Expected: pass. **Step 6: Document, commit** `DAMPERS pill: status line, what stays put, ★ LOAD`.
- [ ] **Step 7: Stop.** Show the owner, and ask before pushing. PR A ends here.

---

## PR B: the layers

### Task 5: Landing

**Files:** `index.html`, `tests/tests-damp-pill.js`, `tests/browser/smoke.mjs`, `docs/CODE_MAP.md`.

**Interfaces, produced:** `pillLandingOf(ctx) → {pts:[{b,z}], bend:b, drop}|null`: for each `b` from `mid − 30` to `mid + 30` in
steps of 1, the softest bump `z` whose pair catches `physics.landingDrop` at both ends, from `landingBumpZeta` per axle on `tune.fHz` and `tune.rHz`. `null`
without ride heights.

- [ ] **Step 1: Write the failing tests.** At every point, `landingCatchDrop` of each axle's ζ is at least the drop to 0.1%, and one point of ζ
  softer fails on one of them (skip points on the 1% floor or 115% ceiling). At `bend` the two catches are equal to 0.5%. No ride heights gives
  `null`. Smoke: dragging `[data-pill-drop]` up raises `landingPct` and changes no damper unless Bump is on LANDING, where B stays on the line.
- [ ] **Step 2: Run, expect failure. Step 3: Build** the line, hatching and chip. The line block and the chip share one drag, at least
  44 px tall, under the dots in z-order so B can always be picked up. The chip prints `fmtLen(drop)`. `pillUI.drop` switches the layer.
- [ ] **Step 4: Run all, document, commit** `DAMPERS pill: the landing line`.

### Task 6: Rock

**Files:** `index.html`, `tests/tests-damp-pill.js`, `docs/VISUALS.md`, `docs/KNOWN_ISSUES.md`, `docs/CODE_MAP.md`.

**Interfaces, consumed:** `computeOscillation(hz, reb, bump, seconds, nPts, delay)`, `bumpDelayOf(wheelbase, mph)`, `bumpMphOf(physics, targetSpeed)`,
`rockBackOf(front, rear, delay)`.
**Interfaces, produced:** `pillRockField(ctx) → {cells, limit}`: `cells[row][col]` for 22 rows of rebound `z` from 11.25 to 90 and 21 columns of `b` from
`mid − 30` to `mid + 30`, rock-back in % of the bump with the current bump rule applied; `null` where an axle passes 100%. `limit` is the 10% contour as `[{b,z}]` runs.

- [ ] **Step 1: Write the failing tests.** Every cell is within 0.4 of `rockBackOf`, for front Hz 0.9, 2.2 and 5.0 with rear ÷ front 0.92 and 1.15.
  One field takes under 40 ms in Node (about 4 expected). Along `limit`, the field reads 10 ± 0.5.
- [ ] **Step 2: Run, expect failure. Step 3: Implement.** Each cell is the largest `front.x − rear.x` over `delay + 3 ÷ min(Hz)` seconds, 150
  steps. Memoise on Hz, bump rule, delay and `mid`, not on R's position: dragging R doesn't change the field. During the
  slide, draw the new middle's field throughout.
- [ ] **Step 4: Draw it** under the lines, clipped to the pill, with the mockup's purple and strengths. Label the contour `10%`. No text, flag or
  colour elsewhere reacts to it. `pillUI.rock` switches the layer.
- [ ] **Step 5: Time a drag** in the browser with 4× CPU throttling. Expected: no frame over 50 ms from the pill's own work. If there is, freeze
  the field during a drag and redraw on release.
- [ ] **Step 6: Document.** KNOWN_ISSUES, under the rejected rock-back grade: the experimental pill shades where a car rocks and marks 10%; it
  still has no target, verdict or flag, for the reason given there. VISUALS: what the shading is and its speed.
- [ ] **Step 7: Run all, commit** `DAMPERS pill: rock shading`, then stop and show the owner.

---

## PR C: the car

### Task 7: The car and the two cards

**Files:** `index.html`, `tests/browser/smoke.mjs`, `docs/VISUALS.md`, `docs/HINTS.md`.

**Interfaces, consumed:** `computeOscillation`, `landingTraceOf`, `rockBackOf`, `landingCaughtOf`, `pillUI`.

- [ ] **Step 1: Write the failing smoke checks.** ROCK's figure equals DYNAMICS BUMP's ROCK-BACK for the same tune. Letting go of R starts a clip that
  ends within 5 s. With `reducedMotion: 'reduce'`, nothing in the car changes between two frames. Without ride heights, DROP reads
  `Enter ride heights in CHASSIS`. Folding the section mid-clip leaves no page error.
- [ ] **Step 2: Run, expect failure. Step 3: Build** the car and cards from the mockup. Drive the clip with `requestAnimationFrame` on refs, not React
  state, and cancel it on unmount and on the next drag. Card text wraps. The DROP value doesn't. A wheel is amber only when
  `flagCtx.byId['damp.landing']` is Missed for that axle.
- [ ] **Step 4: Run all, look at 1440 and 375 px, document, commit** `DAMPERS pill: the car, ROCK and DROP`.

### Task 8: What moved

**Files:** `index.html`, `tests/browser/smoke.mjs`, `docs/CODE_MAP.md`, `docs/HISTORY.md`.

- [ ] **Step 1: Write the failing smoke check.** Keep DAMPING, add 300 lb in CHASSIS: the note shows both rebounds before and after, and they match the
  output card then and now. Move a dot: the note goes. On CLICKS the same edit shows no change.
- [ ] **Step 2: Run, expect failure. Step 3: Build it.** Keep the four printed dampers from the last time a damper field in `fe` changed, in a ref, for this
  session only. Show the note when any printed one now differs. An undo resets the ref to what is printed.
- [ ] **Step 4: Run all suites and all eight shards. Document**, with a HISTORY line for the experiment. **Commit** `DAMPERS pill: show what a car change
  moved`, then stop and show the owner.
