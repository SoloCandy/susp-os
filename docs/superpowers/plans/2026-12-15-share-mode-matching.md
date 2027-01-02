# Share Mode Matching Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#94. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** SHARE always sends the chassis, and LOAD CODE lets the reader take SPRINGS, ARB and
DAMPERS in any mode their tier, game and chassis allow, each set so the reader's car hits what the
tune did on the sender's.

**Architecture:**
- The code's tune is solved on the code's chassis, in the code's game, to read **targets**
  (`targetsOf`).
- One solver per selector proposes an fe patch for each option.
  - Most are `switchSeed`'s closed forms, refactored to take a target instead of the live solve.
  - The rest search with `bisectFor`.
- One scorer solves each candidate on the reader's chassis and game, and marks the fit.
- `matchCode` runs the selectors in dependency order. `mergeMatched` turns the reader's picks into
  the tune APPLY / TO GARAGE take.
- The LOAD CODE picker draws it.

**Tech Stack:**
- The single-file `index.html` (plain JS/JSX, no build).
- Node suites in `tests/*.js`, which slice `index.html`.
- `tests/browser/smoke.mjs` (Playwright).
- The helper's generated `solver.js` (`../parity.sh --sync`).

**Spec:** `docs/superpowers/specs/2026-12-13-share-mode-matching-design.md` (approved 2026-12-15).
Read it first; this plan carries its decisions, not its reasoning.

## Global Constraints

- **No codec change.** No new ids, no `CODEC_VERSION` bump. Id 85 (`carries`) already describes a
  code without a chassis.
- **`mergeTune` is not changed.** The helper calls it (`app.js` `solveCode`) and relies on SPRINGS
  bringing `gameMode`. The reader-keeps-their-game rule lives in the new `mergeMatched`.
- **Placement:** all new pure code goes under a new `// ── Share mode matching ──` banner,
  immediately before `const mergeDefaults=`.
  - That is after `const arbRowMeta=`, so it sits outside the helper's four `REGIONS`.
  - The `switchSeed` refactor (Task 2) is inside region 1. It changes `solver.js`, so
    `../parity.sh --sync` runs and the helper commit follows.
  - Merge order: susp-os first, then the helper. Say so in both PR descriptions.
- **Default pick is AS SENT.** With AS SENT on every selector, APPLY / TO GARAGE give exactly
  `mergeTune`'s result today, except for one change: `gameMode` is the reader's unless CHASSIS
  and SPRINGS are both ticked.
- **BEG:** no matching; today's picker.
- **Nothing new is stored.**
  - No matching state in localStorage, garage entries or codes.
  - Picks reset to AS SENT on every `stageCode`.
- **Fit marks:**
  - ✓ when |miss| ≤ tolerance.
  - ~ when |miss| ≤ max(3 × tolerance, `MATCH_NEAR[k]`).
  - ✗ otherwise.
  - `MATCH_NEAR` (the plan's choice of the "near" band, which the spec leaves to the builder):
    `{fHz:0.05, hzRatio:0.02, arbShare:2, balOffset:0.02, rebZeta:2, rebRatio:0.03, bumpZeta:2, bumpRatio:0.03}`.
    The units are `targetsOf`'s: Hz, a ratio, a percent, Mech Balance, a percent ζ.
- **Picker copy** lives in one `MATCH_COPY` object, so `tests-docs.js` can compare it with
  HINTS.md. Starting strings, from the spec:
  - `old`: "Old code — no chassis attached, so modes can't be matched to your car."
  - `held`: "held — not loaded"
  - `hidden`: "hidden in your layout"
  - `needs`: "needs PRO" / "needs INT"
  - `closest`: "closest you have: …"
  - `rh`: "needs ride heights"
- **Plan's calls** where the spec is silent. Flag each one in the PR so the owner can overrule it:
  1. **AS SENT unavailable (tier or ride heights):** the default pick becomes the selector's
     **closest** option, labelled as picked for you. Closest means the best fit (✓ before ~
     before ✗), then the smallest summed miss ÷ tolerance, then the reader's current mode.
  2. **Ride Ref:** every option except AS SENT keeps the reader's own `rideRef`. HZ then sets
     `rideStiffness` to the reference axle's target Hz:
     - FRONT: front Hz.
     - REAR: front Hz × ratio.
     - SHARED: their mean.
  3. **Ride Balance MECH / SHARED / FLAT RIDE** pick their own ratio:
     - The search sets `rideStiffness` so front Hz still hits its target, and the ratio is
       scored.
     - FLAT RIDE uses the sender's `targetSpeed` when the sender ran FLAT RIDE, else the
       reader's own.
  4. **The sender's PHASE inputs:**
     - When the code carries DRIVETRAIN: `{driveF}` from its `dr`
       (`driveFrontOf({layout, center: awdCenterOf(ch,dr,gameMode)})`), plus `brk` when its
       `brakeCentre==='entry'`.
     - Otherwise none, which puts the brakes at the ENTRY ideal (`phaseInOf`'s default, as DNA
       uses it).
  5. **Searched values** are rounded to their control's slider step before scoring. A value the
     reader can't type is not offered.
- **Docs change in the same commit as the behaviour they describe** (AGENTS.md table).
  `node tests/tests-docs.js` passes.
- **Branch** `share-mode-matching`, cut from `origin/main`.

## Review Focus

1. **A Horizon MAN-bar code read in BeamNG with ARB ticked and SPRINGS not.** Expect:
   - AS SENT to convert the bars (`crossArbUnits` from the code's game).
   - The reader's game to be unchanged.
   - No `arbUnitClash` line.
   - *Test: Task 7, `man bars cross games`.*
2. **Targets out of the reader's reach.** Example: a sender front Hz above what `HZ_MAX` allows on
   a much lighter reader, or a bar share the bars can't reach at the ceiling. Expect ✗ with a named
   cause, no NaN, and the option still listed. *Test: Task 1, `unreachable target`.*
3. **The owner's fixture read on a chassis without ride heights.** Expect:
   - AS SENT for Ride Stiffness, Bump Mode and Bump Balance greyed "needs ride heights".
   - The closest option picked.
   - APPLY not to carry BOTTOM G's / LANDING / EQUAL CATCH.
   - *Test: Task 7, `owner code no ride heights`.*
4. **A SPRINGS pick change after an ARB pick.** Expect ARB and DAMPERS re-scored against the new
   springs, the ARB pick kept, and its fit possibly changed. Never a stale fit from the old
   springs. *Test: Task 7, `pick change rescores dependents`.*
5. **An old link `#t=` with a v1–v4 code, and a v4 code with id 85 lacking the chassis bit.**
   Expect the old-code line, today's picker, and no throw from `matchCode`.
   *Test: Task 7, `old codes`.*

---

### Task 0: Branch

- [ ] **Step 1:** In `susp-os`, run `git status`.
  - If anything other than the root's gitignored scratch files and these two docs is uncommitted,
    stop and ask the owner. Never stash or commit their work.
- [ ] **Step 2:** `git fetch origin main && git switch -c share-mode-matching origin/main`
- [ ] **Step 3:** Commit the spec and this plan as `Share mode matching: design and plan`:
  - `docs/superpowers/specs/2026-12-13-share-mode-matching-design.md`
  - `docs/superpowers/plans/2026-12-15-share-mode-matching.md`

### Task 1: SHARE always writes the chassis

**Files:**
- Modify: `index.html`
  - The SHARE tab's INCLUDE list in the data modal: drop the CHASSIS row.
  - `shareSel` loses `ch`.
  - `shareCarries` always sets `CARRY_BIT.ch`.
  - The `share` hint.
  - Glossary `share-code`.
- Modify: `docs/CODEC.md`, `docs/HINTS.md`, `docs/HISTORY.md`
- Test: `tests/tests-share.js`, `tests/tests-docs.js`

**Interfaces:**
- Produces: every code written from SHARE has `carriesOf(meta.carries) & CARRY_BIT.ch`.
- Unchanged:
  - Garage COPY CODE.
  - A build-only entry still writes no chassis.

- [ ] **Step 1: Write the failing test.** Add `share always carries chassis` to `tests-share.js`.
  It reads the data modal's `shareCarries` expression from the source and checks two things:
  - The INCLUDE list has no `key:'ch'` row.
  - The carries expression starts from `CARRY_BIT.ch`.

  Use string checks on the slice, as the file's other UI guards do. Add a second test that
  `encodeTune(ch,fe,dr,tier,CARRY_BIT.ch|CARRY_BIT.fe)` decodes with
  `partCarried(c,'ch')===true` and `partCarried(c,'dr')===false`.
- [ ] **Step 2:** `node tests/tests-share.js`. Expect FAIL on `share always carries chassis`.
- [ ] **Step 3:** Make the UI change.
  - `sharePayload` always passes the live `ch`.
  - `shareNone` is now never true, since the chassis always goes. Remove the disabled states it
    drove.
- [ ] **Step 4:** Update the docs.
  - **CODEC.md**, Parts section: "SHARE always writes the chassis; FEEL and DRIVETRAIN are ticks".
  - **Glossary `share-code` and the `share` hint:** they no longer mention INCLUDE CHASSIS.
  - **HISTORY.md:** one entry.
- [ ] **Step 5:** `node tests/tests-share.js && node tests/tests-docs.js`. Expect PASS.
- [ ] **Step 6:** Commit `SHARE: always write the chassis; FEEL and DRIVETRAIN stay optional`.

### Task 2: Targets, tolerances, the scorer, and switchSeed's closed forms on a target

**Files:**
- Modify: `index.html`
  - `switchSeed` (region 1).
  - The new `// ── Share mode matching ──` block before `const mergeDefaults=`.
- Create: `tests/tests-match.js`. Its header comment follows `tests-share.js`'s.
  - Its slices are `tests-share.js`'s list plus `'// ── mode-switch seeds ──'` …
    `'const arbRowMeta='` and `'// ── Share mode matching ──'` … `'const mergeDefaults='`.
  - It exports what it needs in the `return{…}`.
- Modify: `../beamng-helper` `solver.js` (regenerated).

**Interfaces:**
- Produces, all pure:
  - `MATCH_KEYS`: `['fHz','hzRatio','arbShare','balOffset','rebZeta','rebRatio','bumpZeta','bumpRatio']`.
  - `targetsOf(ch,tune,fe)` returns those keys:
    - `fHz`: `tune.fHz`
    - `hzRatio`: `tune.rHz/tune.fHz`
    - `arbShare`: `tune.arbShare` (%)
    - `balOffset`: `tune.mechBalance − gripNeutralOf(ch, fe.gameMode, rollKOf(tune))`
    - `rebZeta`: `tune.zetaF`
    - `rebRatio`: `tune.zetaR/tune.zetaF`
    - `bumpZeta`: `tune.bumpZetaF`
    - `bumpRatio`: `tune.bumpZetaR/tune.bumpZetaF`

    This copies `measureDNA`'s outcome reading; it does not call it, so DNA can go later.
  - `matchTolerances(tune,gameMode)`: same keys.
    - `fHz`, `hzRatio`, `arbShare`, `balOffset` and `rebZeta` come from `dnaTolerances`' formulas,
      copied.
    - `rebRatio` and `bumpRatio`: the sum of the two axles' relative damper half-steps × the ratio.
    - `bumpZeta`: as `rebZeta` with `bumpF`.
  - `MATCH_NEAR`: see Global Constraints.
  - `fitOf(miss,tol,near)` returns `'ok'|'near'|'miss'`.
  - `matchSolve(ch,fe,dr,ph)` returns the tune: `solveTune(ch, resolveFeEffective(ch,fe,dr.buildType,ph), fe.gameMode, dr.buildType, ph).tune`.
  - `senderPhOf(ch,fe,dr,carriesDr)`: plan's call 4.
  - `scoreOption(ctx,patch,T,keys)` returns `{tune, fit, miss, cause}`.
    - `ctx` is `{ch,fe,dr,ph}`. The candidate solves on `{...ctx.fe,...patch}`.
    - `miss` is `{k: solved−T[k]}` over `keys`.
    - `fit` is the worst `fitOf` over `keys`.
    - `cause` is a short string, or null when ✓. It is built from the solved tune's own flags:
      - `rearHzClamped`: "rear Hz at its limit"
      - `shareClamped`: "bars at ceiling/floor"
      - `mechBalClamped`: "no setting reaches X"
      - `arbBiasClamped`: "bias at its end"
      - `rollClamped`, `neutralClamped`: their own words.
      - Otherwise "rounding".
  - `seedSpecOf(to,src)` returns `{v,minDp,mk,dir}`: the unrounded seed value, the minimum
    decimals, the patch maker, and the rounding direction for `to` in `switchSeed`'s cases. `src`
    is `{ch,fe,B,rsSp,tune,baseZeta,rideRef,frontHz,rearHz}`.
    - `switchSeed(to,ctx)` becomes `hold(...)` over `seedSpecOf` built from the live solve.
      Behaviour is identical.
    - Matching builds `src` from targets instead.

- [ ] **Step 1: Write failing tests** in `tests-match.js`:
  - **`switchSeed unchanged`:** on the `tests-share.js` default chassis and three fe variants
    (AUTO / SHARE / MAN), each `switchSeed` case result equals a frozen copy of today's result.
    Before editing, generate the copy by running the current `switchSeed` and pasting its output
    into the test as literals.
  - **`targets self`:** `targetsOf(ch,tune,fe)` equals a hand-computed object for the default
    tune, within 1e-9.
  - **`self score is ok`:** `scoreOption({ch,fe,dr},{},targetsOf(...),MATCH_KEYS).fit==='ok'`.
  - **`unreachable target`** (Review Focus 2):
    - Ask for `fHz = HZ_MAX + 1` on the default chassis via the scorer.
    - Expect `fit==='miss'`, all `miss` values finite, and `cause` non-null.
- [ ] **Step 2:** `node tests/tests-match.js`. Expect FAIL (symbols undefined).
- [ ] **Step 3:** Implement the interfaces above.
- [ ] **Step 4:** Run the checks.
  - `node tests/tests-match.js`
  - The full suite loop from AGENTS.md.

  Expect PASS.
- [ ] **Step 5:** `../parity.sh --sync`. Expect a verdict of PASS with `solver.js` regenerated.
- [ ] **Step 6:** Commit in susp-os: `Share matching: targets, tolerances, scorer; switchSeed seeds from a spec`.
  Then commit `solver.js` in the helper on a branch of the same name: `Re-sync solver.js: switchSeed refactor`.

### Task 3: ARB Balance solver (built first: most new solving, and the coupling)

**Files:**
- Modify: `index.html` (matching block)
- Test: `tests/tests-match.js`

**Interfaces:**
- Consumes: Task 2's `scoreOption`, `targetsOf`, `bisectFor`.
- Produces:
  - `matchArbBal(ctx,T)` returns `[{key,patch}]`. ctx is `{ch,fe,dr,ph,tier}`: the reader's,
    with the picks above already in `fe`.
  - Keys:
    - `weight.same`, `weight.opposite`
    - `chassis.same`, `chassis.opposite` (PRO)
    - `neutral.cancel`, `neutral.equal`
    - `mech.natural|range|grip|phase|abs` (PRO)
    - `coSolve.natural|range|grip|phase|abs` (PRO)
  - Every patch sets `arbBalMode` and its variant field (`arbSplitOpposite` / `arbNeutralEqual` /
    `arbBalTargetMode`), plus:
    - WEIGHT / CHASSIS / NEUTRAL: `arbBias`, found by `bisectFor` over −50…50 (n=14) on the solved
      `tune.mechBalance` = gripNeutral + `T.balOffset`, then rounded to the slider step. If the
      search returns null, the end nearer the target is used, and the scorer marks the miss.
    - MECH / CO-SOLVE: the target written directly, `arbBias:0`. Read each anchor on the reader's
      chassis at the candidate's own K, via `balTargetAnchorOf` / `gripNeutralOf`:
      - NATURAL: `arbBalTarget = (gripNeutral + T.balOffset) − naturalAnchor`
      - RANGE / GRIP / PHASE: `arbBalDelta = (gripNeutral + T.balOffset) − anchor`. PHASE is skipped
        when its anchor is null.
      - ABS: `arbBalAbs = gripNeutral + T.balOffset`

      K moves with the split, so do one solve, re-read K, and write again. Two passes; the
      scorer judges the result.
  - CO-SOLVE moves the springs. Its option is scored on `hzRatio` too, so a CO-SOLVE that wrecks
    the ratio says so.

- [ ] **Step 1: Write failing tests:**
  - **`arb bal self-match`:**
    - For the default chassis under each `arbBalMode` the tier allows, solve the sender, take
      `T`, and run `matchArbBal` on the same chassis.
    - The option equal to the sender's own mode scores `'ok'`.
    - Every option that `switchSeed` could also reach equals what switching to it gives.
      Compare `arbBalMode` plus its field within the slider step.
  - **`arb bal cross chassis`:**
    - Sender: a nose-heavy chassis (frontBias 60).
    - Reader: tail-heavy (frontBias 42).
    - Every option marked `'ok'` has |solved balOffset − T.balOffset| ≤ tol.
    - Every `'miss'` has a cause.
  - **`arb bal tiers`:** with `tier:'intermediate'`, no `chassis.*`, `mech.*` or `coSolve.*` keys.
- [ ] **Step 2:** `node tests/tests-match.js`. Expect FAIL.
- [ ] **Step 3:** Implement `matchArbBal`.
- [ ] **Step 4:** `node tests/tests-match.js`. Expect PASS. Print solves per call (wrap
  `solveTune` in the slice with a counter) and note the number in the commit message. Task 7
  sets the budget from it.
- [ ] **Step 5:** Commit `Share matching: ARB Balance options from the sender's balance offset`.

### Task 4: ARB Stiffness solver

**Files:** `index.html` (matching block); test `tests/tests-match.js`.

**Interfaces:**
- Produces `matchArbStiff(ctx,T)` returning `[{key,patch}]`.
  - Keys: `auto`, `roll`, `share`, `wheel`, `basic` (click games only), `man`.
  - Approach:
    - Solve the reader under the current picks to get `rsSp`.
    - Target budget `B = rsSp·T.arbShare/(100−T.arbShare)`.
    - Each key's patch is `seedSpecOf('arb.'+key,{…,B,rsSp})`'s `mk(v)`.
    - MAN sets `arbManF/R` from the target budget split at the current ARB Balance pick's
      `arbSplitRF`, in the reader's game units: clicks via `arbClickRsOf`, or roll stiffness.
  - Scored on `arbShare` and `balOffset`, so a bar pinned at its ceiling shows in both.

- [ ] **Step 1: Write failing tests:**
  - **`arb stiff self-match`:** each key equals `switchSeed('arb.'+key)` on the sender's own car,
    within one printed click.
  - **`share to budget`:** `T.arbShare=38`, and the reader's SHARE option has `arbShareMan≈38`.
  - **`ceiling miss`:** `T.arbShare=80` on a soft-sprung Forza reader. Expect `'miss'` with cause
    "bars at ceiling".
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expect PASS.
- [ ] **Step 5:** Commit `Share matching: ARB Stiffness options from the sender's bar share`.

### Task 5: SPRINGS solvers (Ride Stiffness, Ride Balance)

**Files:** `index.html` (matching block); test `tests/tests-match.js`.

**Interfaces:**
- Produces:
  - `matchRideStiff(ctx,T)` returns keys `hz` and `bottomG` (ride heights only).
    - `hz`: `rideStiffness` from plan's call 2.
    - `bottomG`: `bisectFor` on `rideBottomG` over the slider's range until the solved front Hz
      equals `T.fHz`. Seed it with `bottomGOf(T.fHz, rhF)`.
  - `matchRideBal(ctx,T)` returns keys `multiplier`, `independent`, `mech` (PRO), `shared` (ride
    heights only), `flatRide`.
    - MULTIPLIER / INDEPENDENT: `seedSpecOf('hz.'+key,{frontHz:T.fHz, rearHz:T.fHz·T.hzRatio, rideRef})`.
    - MECH / SHARED / FLAT RIDE: plan's call 3. MECH is scored with the ARB Balance pick in
      force, and its option lists its coupling in `cause` when it misses.
  - Both are scored on `fHz` and `hzRatio`.

- [ ] **Step 1: Write failing tests:**
  - **`ride self-match`:** equals `switchSeed('hz.multiplier'|'hz.independent')` on the sender's
    car.
  - **`ride ref kept`:** with the reader on REAR, `hz.rideStiffness ≈ T.fHz·T.hzRatio`.
  - **`bottomG needs rh`:** on a reader without ride heights, there is no `bottomG` or `shared` key.
  - **`flatRide scored`:** FLAT RIDE's patch sets only `rearHzMode` (and `targetSpeed` from the
    sender when the sender used it), and has a finite fit.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expect PASS.
- [ ] **Step 5:** Commit `Share matching: SPRINGS options from the sender's Hz and ratio`.

### Task 6: DAMPERS solvers (Rebound, Damping Balance, Bump Mode, Bump Balance)

**Files:** `index.html` (matching block); test `tests/tests-match.js`.

**Interfaces:**
- Produces:
  - `matchRebound(ctx,T)` returns keys `zeta`, `settle`, via `seedSpecOf('damp.'+key,{baseZeta:T.rebZeta,…})`.
    The Hz come from the reader's solve under the SPRINGS pick.
  - `matchDampBal(ctx,T)` returns keys `standard`, `sync`, `hybrid`, `neutral`.
    - STANDARD's `dampingBias` is in closed form: `50·log2(T.rebRatio ÷ r0)`, where `r0` is
      `splitDampZetas('standard',…,0)`'s zR/zF. This inverts STANDARD's 2^(bias/50) rule. Check
      the sign against `splitDampZetas` and keep the stored sign (+ = FRONT); see `dampSuggestion`.
    - The others use `bisectFor` on `splitDampZetas`' ratio. It is closed-form per call, so no
      solveTune is needed, as in `dampSuggestion`.
    - Every key targets `T.rebRatio`.
  - `matchBumpMode(ctx,T)` returns keys `ratio`, `independent`, `landing` (ride heights only).
    - `bumpRatio = 100·T.bumpZeta/rebZeta_reader`.
    - `bumpZeta = T.bumpZeta`.
    - LANDING: `bisectFor` on `landingPct`.
  - `matchBumpBal(ctx,T)` returns keys `same`, `standard`, `sync`, `hybrid`, `neutral`, `catch`
    (LANDING + ride heights only), all targeting `T.bumpRatio`. Use `ownBumpBalMode` for which
    keys exist.

- [ ] **Step 1: Write failing tests:**
  - **`damp self-match`:** ζ / SETTLE equal `switchSeed('damp.zeta'|'damp.settle')`.
  - **`standard inverse`:** STANDARD's bias reproduces `T.rebRatio` within tolerance on a 3-car
    grid.
  - **`catch needs landing and rh`:** no `catch` key without ride heights.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run. Expect PASS.
- [ ] **Step 5:** Commit `Share matching: DAMPERS options from the sender's ζ and splits`.

### Task 7: matchCode, mergeMatched, availability, budget

**Files:** `index.html` (matching block); test `tests/tests-match.js`, `tests/tests-share.js`.

**Interfaces:**
- Produces:
  - `MATCH_SELECTORS`, in dependency order. Each row is `{id, part, modeKey, fields, keys, solve}`,
    and `id` is the `HIDE_OPTS` control id:
    - `ride.stiffMode`: `part:'ride'`, `modeKey:'rideStiffMode'`, keys `['fHz']`
    - `ride.hzMode`: `'ride'`, `'rearHzMode'`, keys `['fHz','hzRatio']`
    - `arb.mode`: `'arb'`, `'arbMode'`, keys `['arbShare','balOffset']`
    - `arb.balMode`: `'arb'`, `'arbBalMode'`, keys `['balOffset']`
    - `dampers.reboundMode`: `'damp'`, `'dampCharMode'`, keys `['rebZeta']`
    - `dampers.balMode`: `'damp'`, `'dampBalMode'`, keys `['rebRatio']`
    - `dampers.bumpMode`: `'damp'`, `'dampingMode'`, keys `['bumpZeta']`
    - `dampers.bumpBalMode`: `'damp'`, `'bumpBalMode'`, keys `['bumpRatio']`

    `fields` lists the fe keys that selector's options write; AS SENT copies those from the
    sender.
  - `matchCode({sender, reader, sel, picks, tier, held, hidden, phReader, cache})` returns
    `{status, targets, selectors}`.
    - `status` is one of:
      - `'old'`: the chassis bit is missing.
      - `'noFeel'`: the FEEL bit is missing.
      - `'beginner'`.
      - `'matched'`.
    - The reference chassis is `sel.ch ? sender.ch : reader.ch`. The reader's game is used
      unless `sel.ch&&sel.ride`.
    - Each selector is `{id, part, held, options:[{key, asSent, available, reason, hidden, patch, label, fit, miss, cause}]}`.
    - `held`: true when `fe[modeKey]` is in `heldFields(held,tier).fe`. A held selector has no
      options.
    - `available:false` with `reason` comes from:
      - `HIDE_OPTS[id]` option tiers / games.
      - The ride-height rule.
      - BASIC in a physical game.
    - `hidden`: `hidden.includes(id+':'+value)`.
    - The AS SENT option is first.
    - `cache` is a Map keyed `id|JSON(picks of selectors above)|chassisSource`. A pick change
      re-scores only the selectors below it.
  - `defaultPicks(match)` returns `{selectorId: 'asSent' | closestKey}` (plan's call 1).
  - `mergeMatched(cur, pendingTune, sel, picks, match)` returns `{ch,fe,dr}`:
    - Start from `mergeTune(cur,pendingTune,sel)`.
    - Then `fe.gameMode = cur.fe.gameMode` unless `sel.ch&&sel.ride`.
    - Then, when ARB is ticked and the game was not taken, `crossArbUnits(out.fe, out.ch, pendingTune.fe.gameMode)`.
    - Then each ticked selector's non-AS-SENT pick's `patch`.

- [ ] **Step 1: Write failing tests:**
  - **`as sent equals today`:** for the owner's fixture (spec) and two `tests-share.js` codes, with
    every pick AS SENT and the reader in the sender's game, `mergeMatched` deep-equals `mergeTune`.
  - **`reader keeps game`:** a BeamNG code read in Horizon with SPRINGS ticked gives
    `fe.gameMode==='horizon'`. With CHASSIS and SPRINGS ticked, it gives `'beamng'`.
  - **`man bars cross games`** (Review Focus 1).
  - **`owner code no ride heights`** (Review Focus 3). Use the fixture string from the spec.
  - **`owner code self-match`:** on its own chassis (CHASSIS ticked), every AS SENT is `'ok'`.
  - **`cross grid`:** pair senders and readers across light/heavy (2,200 / 4,400 lb),
    nose/tail-heavy (60 / 42 % front) and Horizon/BeamNG. Every `'ok'` option is within
    tolerance on every key it is scored on. Every `'miss'` has a cause.
  - **`pick change rescores dependents`** (Review Focus 4): count `solveTune` calls. A DAMPERS
    pick change re-scores no SPRINGS or ARB selector.
  - **`old codes`** (Review Focus 5): a v4 code with `85:` lacking bit 1, and the v1–v4 fixtures
    `tests-share.js` already holds, give `status:'old'` without throwing.
  - **`held and hidden`:**
    - `held=['arb']` (the section key) gives `arb.*` selectors `held:true` with no options.
    - `hidden=['arb.balMode:mech']` marks MECH options `hidden:true`, and they are still listed.
  - **`int greys pro`:** the owner's code at INT with the sender on CO-SOLVE gives AS SENT
    `available:false`, reason `'needs PRO'`, and a non-AS-SENT `defaultPicks`.
  - **`measure untouched`:** reader MEASURE fields equal the reader's after `mergeMatched`
    unless `sel.ch`.
  - **`solve budget`:** a full `matchCode` pass on the owner's fixture makes ≤ `MATCH_SOLVE_BUDGET`
    `solveTune` calls. Set the constant in Step 4.
- [ ] **Step 2:** Run. Expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4: Measure the budget.**
  - Time one `solveTune` in headless Chromium at `Emulation.setCPUThrottlingRate {rate:4}` (CDP),
    as a mid-range phone stand-in. Use a throwaway Playwright script in the scratchpad, not in
    the repo.
  - Set `MATCH_SOLVE_BUDGET = floor(150 ms ÷ that time)`.
  - If the full pass exceeds it, make `matchCode` lazy per selector: unopened selectors return
    `options:null` until opened. Make the test assert the per-selector count instead.
  - Record the numbers in the commit message and the PR.
- [ ] **Step 5:** Run `tests-match.js`, `tests-share.js`, then the full loop. Expect PASS.
- [ ] **Step 6:** Commit `Share matching: matchCode, picks, and the merge that keeps the reader's game`.

### Task 8: The LOAD CODE picker

**Files:**
- Modify: `index.html`
  - App: `stageCode` resets picks.
  - New state `[matchPicks,setMatchPicks]`, plus a `useMemo` for `matchCode` keyed on
    `pending`, `importSel`, `matchPicks`, `ch`, `fe.gameMode`, `uiMode`, `heldHere`,
    `hiddenHere`, `phaseIn`.
  - The LOAD CODE block.
  - The data modal width.
- Modify: `docs/HINTS.md`, `docs/PERSISTENCE.md`, `docs/KNOWN_ISSUES.md`, `docs/CODEC.md`,
  `docs/CODE_MAP.md`, `docs/HISTORY.md`, glossary `share-code`, the `load` hint.
- Test: `tests/tests-docs.js`, `tests/browser/smoke.mjs`.

**Interfaces:**
- Consumes `matchCode`, `defaultPicks`, `mergeMatched`, `MATCH_COPY`.
- `merged` in the LOAD CODE block becomes `mergeMatched(cur,pending.tune,sel,matchPicks,match)`.
  APPLY and TO GARAGE keep using `merged`, one `commit`, and `dnaUnlink` as today.

- [ ] **Step 1: Write failing tests:**
  - `tests-docs.js` reads `MATCH_COPY` as data (as it reads `MODE_GUIDE`). Every string must
    appear in HINTS.md's new "LOAD CODE matching" section.
  - Extend `smoke.mjs`:
    - In PRO Horizon, open the data modal, paste the owner's fixture, and READ CODE.
    - Expect the ARB part to show the `arb.balMode` selector with an AS SENT row and at least
      three options.
    - Expect APPLY to produce no console error.
    - In BEG, expect no selector rows.
- [ ] **Step 2:** Run `node tests/tests-docs.js` and `node tests/browser/smoke.mjs`. Expect FAIL.
- [ ] **Step 3: Build the UI.**
  - **Parts:** SPRINGS / ARB / DAMPERS rows open into their selectors when `status==='matched'`
    and the part is ticked, laid out as the spec's mock.
    - Each part row shows the sender's targets on the right. For ARB: "% of roll from bars ·
      offset past grip-neutral".
    - Each option is a radio row: label, the value it sets (in the reader's units), and the fit
      mark (✓ `C_GOOD`, ~ `C_WARN`, ✗ `C_ERR` + the miss and cause).
    - Tags show for `hidden` and for unavailable options (greyed, `reason`, and
      `MATCH_COPY.closest` on AS SENT).
    - A held selector shows `MATCH_COPY.held` only.
  - **Old code:** `status==='old'` shows `MATCH_COPY.old` above the parts.
  - **Units warning:** remove the `arbUnitClash` warning; `mergeMatched` converts instead.
  - **Width:** the modal is 340 px on phones. When `dataMode==='load'&&!isPhone`, use
    `min(640px, calc(100vw - 20px))`.
  - **Phone:** each selector shows AS SENT, the closest option and the reader's current mode,
    plus SHOW ALL (session state per selector).
- [ ] **Step 4:** Update the docs.
  - **HINTS.md:** the fit marks, the old-code line, held, tier and layout tags, and SHOW ALL.
  - **CODEC.md:**
    - The reader keeps their game.
    - CHASSIS + SPRINGS takes the sender's.
    - A code without the chassis bit is "old code, no matching".
  - **KNOWN_ISSUES.md:** the `arbUnitClash` entry now says the picker converts. Keep only what is
    still true, and grep "ARB without SPRINGS" across `docs/`.
  - **PERSISTENCE.md:** where LOAD CODE's ticks are described, say nothing about the match is
    stored.
  - **CODE_MAP.md:** the new banner in Region order, and the `tests-match.js` row in Testing reality.
  - **HISTORY.md:** one entry.
- [ ] **Step 5:** Run the full suite loop, `node tests/browser/smoke.mjs`, and `../parity.sh`.
  Expect PASS from all three.
- [ ] **Step 6: Look at it.**
  - `preview_start` the page, load the owner's fixture in PRO Horizon and in INT BeamNG, on
    desktop and at `resize_window` mobile.
  - Screenshot each for the PR.
  - Check that a pick change visibly updates the ARB and DAMPERS fits.
- [ ] **Step 7:** Commit `LOAD CODE: match SPRINGS, ARB and DAMPERS modes to the reader's car`.

### Task 9: Land

- [ ] **Step 1:** `git fetch origin main`. If the branch is behind, merge `origin/main` into it
  (merge commits only). Re-run the suites and `../parity.sh`.
- [ ] **Step 2:** Run `/code-review` on the branch and fix what it confirms.
- [ ] **Step 3:** Open PRs, but only when the owner asks.
  - susp-os first, then the helper (`solver.js`).
  - Both descriptions state the merge order and list the five plan's calls.
