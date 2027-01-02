# Bias sliders: one rule, same effect in every mode

Date: 2026-12-13. Status: built, merged in SoloCandy/susp-os#93.

## Why

A bias slider promises "the mode's own answer, moved a little toward understeer or oversteer". A
sweep of every bias slider on the default car (Horizon and BeamNG, every mode, −50 to +50)
found that most keep that promise. Some don't:

- **ARB Bias under NEUTRAL CANCEL breaks it.** With AUTO stiffness, the bar budget only grows to
  reach the cancel split when the bias is exactly 0 (`computeTune`, the `arbBias===0` branch).
  One step either way drops the budget back. With the Rear Multiplier at 1.4 or more, one step
  moves mech balance +0.04 to +0.26 **toward oversteer in both directions**. At ×1.6, −25
  ("toward UNDERSTEER") reads 0.594 against the centre's 0.480. No flag is raised.
- **The same slider position means different things in different modes.** ARB Bias moves the bar
  split 0.4 points per step under WEIGHT and CHASSIS, but 1.0 under CANCEL and EQUAL ROLL. What
  that does to balance then also depends on the bar budget: ±0.034 to ±0.20 at the ends.
  Damping Bias multiplies by 2^(bias/50) under SYNC, NEUTRAL and HYBRID, but adds a percentage
  under STANDARD. STANDARD's reach therefore depends on Ride Reference: ×0.49–1.49 with FRONT,
  ×0.66–1.97 with REAR, ×0.60–1.68 with SHARED. It is also ~30% weaker per step near the centre.
- **Some biases go dead with no warning.** SYNC damping holds each axle to 100% ζ (`rateToZeta`).
  Past that point the bias does nothing, and `dampingClamped` stays false. Under CANCEL,
  −25 to −50 are identical once the rear bar is on its 1-click floor. Neither case is flagged.

## The rule

Every bias slider must:

1. have a clear centre that its mode defines;
2. move **the quantity its label names**, by **the same amount per step in every mode**, at
   any stiffness and on any car;
3. raise a visible flag when it can't go further, rather than going silently dead.

The sliders fall into three groups by what they move. Each group gets one formula.

| Group | Sliders | Unit | Formula |
|---|---|---|---|
| 1. Balance | ARB Bias, BEG's Balance (which is ARB Bias), Balance Offset | mech balance | centre + bias × `ARB_BIAS_GAIN` |
| 2. Front/rear ratio | Damping Bias, Bump Bias | ratio of the other axle's ζ (or drop, EQUAL CATCH) | centre × 2^(bias/50) |
| 3. A game number | Brake Bias, diff EXIT / ENTRY, AWD front EXIT | the game's own unit | centre + shift (unchanged) |

## Goals

- ARB Bias gives the same change in mech balance per step in WEIGHT, CHASSIS, NEUTRAL CANCEL and
  NEUTRAL EQUAL ROLL, under every Stiffness Mode except MAN, in Horizon, Motorsport and BeamNG.
- No jump anywhere along any bias slider. In particular, bias ±1 lands within one step's worth of
  the centre under CANCEL at any Rear Multiplier.
- STANDARD damping follows the same 2^(bias/50) rule as the other three modes, for every Ride
  Reference.
- Every place a bias hits a limit raises a flag the UI already knows how to show.

## Non-goals

- Group 3 formulas. Brake and diff shifts stay as they are. They are already a straight shift in
  the number the player types into the game.
- Balance Offset's formula. It is already in mech-balance units and is the model ARB Bias moves to.
- EQUAL CATCH's drop-space bias. It already uses 2^(bias/50). Its wide spread in ζ is the landing
  model, not a formula problem.
- MECH and CO-SOLVE. They don't show ARB Bias.
- Recalibrating anything against in-game data.

## Anti-goals

- A bias that can push both bars to MAX. This is the bug the `arbBias===0` guard was written to
  stop; the fix must not bring it back.
- Any change to share-code ids or the codec shape.
- Different answers from the page and the BeamNG helper.

## Constraints

- **Old tunes: reinterpret (owner's decision).** Stored `arbBias`, `dampingBias` and
  `bumpDampingBias` keep their values and their share-code ids (8 for `arbBias`). Under the new
  formulas they produce a different car. There is no migration, no new id, and no legacy mode.
  HISTORY.md records the change, and CODEC.md notes that these fields' meaning changed on this
  date.
- `index.html` stays the single source. The helper's `solver.js` is regenerated
  (`../parity.sh --sync`) in the same change, and its tests are updated where they pin outputs.
- The docs listed under "Docs" below change in the same commit (AGENTS.md).

## Approaches considered

1. **Per-group formulas in each group's own unit (chosen).** Balance biases in mech balance, ratio
   biases as a power of two, game-number biases as a straight shift. Each is the natural unit of
   what the slider's label promises. ARB Bias reuses the split-for-a-target solve MECH already has.
2. **One S-curve (logistic) shift for every split.** Elegant, and it never needs a hard limit.
   Rejected: it hides the game's real limits instead of flagging them, and it makes brake % and
   diff lock % harder to read against the numbers the player types into the game.
3. **Patch only the bugs.** Keep the CANCEL budget growing for small biases, and add flags.
   Rejected as the whole answer: the mode-to-mode differences would stay. The continuity part of
   this approach is covered by approach 1 anyway.

## Design

### Group 1: ARB Bias in mech-balance units

New constant `ARB_BIAS_GAIN = 0.002` mech balance per step (±0.10 at ±50). On the default car,
that is about 3× WEIGHT's current reach and a little more than CANCEL's on AUTO.

For WEIGHT, CHASSIS, NEUTRAL CANCEL and NEUTRAL EQUAL ROLL:

1. **Centre.** Work out the mode's split at bias 0, exactly as today (`arbSplitOf` with bias 0,
   CANCEL's budget growth included). Read the roll-stiffness balance it gives:
   `rsBal0 = (rsSpR + rsAbR) / (rsSp + rsAb)`.
2. **Target, in the Mech Balance the player sees (owner's decision).**
   `displayTarget = displayBal0 + arbBias × ARB_BIAS_GAIN`, where `displayBal0` is the Mech
   Balance `computeTune` displays for the centre split.
   - In BeamNG, display and roll-stiffness balance differ only by linear offsets, so one pass
     lands on the target.
   - In Horizon and Motorsport, the display counts each tyre as a spring in series, which squeezes
     the balance more on stiff suspension. So ARB Bias gets a secant pass in `solveTune`, like
     MECH's (a trigger beside `hasBalTargetSolve`): adjust the roll-stiffness target
     `rsBalTarget` until the displayed balance lands on `displayTarget`.
   - At bias 0 no pass runs, and the result is exactly today's centre.
3. **Split.** Solve the split for that target with the `mech` kind of `arbSplitOf`
   (`K = t/(1−t)`). At bias 0 this returns the centre split exactly, so there is no step at 0.
4. **Budget.**
   - Under AUTO, grow the budget with `autoReachBudget` for the target's K, as MECH does today.
     It keeps its existing cap: bars at most 50% of roll stiffness, never both at MAX.
   - CANCEL's bias-0 growth stays as the centre's own budget. For a nonzero bias, use the larger
     of that budget and the target's reach budget, so moving off 0 never shrinks it.
   - ROLL, SHARE, BASIC and 1-WHEEL keep the user's budget. A target that budget can't reach
     raises the flag below.
5. **Flag.** A new tune flag, `arbBiasClamped`, is set when the displayed balance misses
   `displayTarget` by more than half a step's worth (0.001). The cause can be the [0,1] split
   clamp, the click floor or ceiling, or a fixed budget. The ARB Bias slider shows it the way
   `mechBalClamped` is shown.
6. **Click floor and ceiling.** These keep today's re-solve (pin one bar, re-solve the other to
   hold the balance), which already prefers holding the balance.

`mechSpringSplit`'s first guess (the second `arbBias*0.4` site) reads the same rule. It is only a
first guess, and the secant closes the rest.

**1-WHEEL.** The target is worked out per trial budget, `rsBal0(B) + bias × gain`, inside
`arbCapBudget`'s search, so the cap asks for the same split at every budget it tries. *(My call.)*

**The click floor and ceiling re-solve** keeps today's rule for these four modes: hold the
balance, which is now the biased target. Their split must not set `_rsBalK`; that variable
switches the re-solve to MECH's "land past, toward the target" rule. *(My call.)*

**`arbBiasClamped`** is judged on the split after the floor/ceiling re-solve but **before** the
0.1-click (or BeamNG grid) rounding, so rounding alone never sets it. The continuity test uses the
same reference point. *(My call.)*

The WEIGHT and CHASSIS 20–80% clamp stays on the centre only. It no longer limits the bias.

### Group 2: STANDARD damping uses 2^(bias/50)

`splitDampZetas`'s STANDARD branch, in the stored sign (+ = FRONT), with m = 2^(b/50):

- FRONT reference: `zF = anchor`, `zR = anchor / m`
- REAR reference: `zR = anchor`, `zF = anchor × m`
- SHARED: `zF = anchor × √m`, `zR = anchor / √m`

This is the same rule as `balancedZetas` with equal weights. Bump Bias under STANDARD goes
through the same function and follows it.

**SYNC and HYBRID flag.** Set `dampClamp.reb` (or `.bmp`) to `'crit'` and set `dampingClamped`
when both of these hold:
- the bias is nonzero;
- the solved front/rear ratio misses the bias's own 2^(bias/50) ratio, because `rateToZeta`
  returned 100 on an axle where the bias-0 solve did not.

A Hz mismatch that is already at critical at bias 0 is not the bias's doing and stays unflagged,
as today. HYBRID is in scope through its settle half. The DAMPERS card already shows
`dampingClamped`. The `'crit'` reason gets its own hint line: the bias can't push that axle past
critical damping. *(My call.)*

### Group 3: unchanged, with flags

Brake Bias and the diff shifts keep their formulas. The diff already records held values
(`clH` → `held`). Brake Bias gets the same treatment: when centre − shift lands outside
`BRAKE_BIAS_MIN..MAX`, the readout says the bias is held at the limit.

### Everything that reads ARB Bias

- **Mode suggestions (`arbSuggestion`).** Today they match on `tune.arbSplitRF`. They switch to
  matching on mech balance, which is now what the bias moves. `SUGGEST_LIM.arb` stays as it is
  (±20 / ±10 steps).
- **TYPICAL bands.** See "My calls": `BUILD_TYPICAL.arbBias` is converted, `dampBias` is kept.
- **BEG Balance** stays exactly WEIGHT's ARB Bias, and its reach grows with it (owner's
  decision).
  - The bar half becomes about 3× stronger. The spring half (`begBalMult`, `BEG_BAL_SPRING`,
    ±12%) is not retuned.
  - A Beginner setting and the same setting in Intermediate show the same number and give the
    same car.
  - `begBalMult` recovers its centre multiplier from the stored `arbBias`. After the preset refit
    it recovers from the new values, which is intended.
  - The Beginner tutorial check only looks for movement, so it is unaffected.
- **DNA.** Its `dampBias` axis is defined only under SYNC and already uses 2^(bias/50), so it is
  unaffected. DNA does not write `arbBias`.

## My calls (owner to check)

- **`ARB_BIAS_GAIN = 0.002`.** Proposed earlier and not objected to. It is one constant, easy to
  retune.
- **Presets are refitted, not reinterpreted.** "Reinterpret" covers players' saved tunes and
  share codes. The factory presets are the app's own, so their `arbBias` and `dampingBias`
  values are recomputed so each preset's outputs on the default car stay as they are now (within
  one step). Example: DRIFT's stored `dampingBias` 18 under STANDARD/FRONT gave
  zR = 0.82 × anchor. The new value is 50·log2(1/0.82) ≈ 14.3. PRESETS.md records both sets of
  numbers.
- **TYPICAL bands.**
  - `BUILD_TYPICAL.arbBias` is converted on the default car with AUTO stiffness: each old edge
    becomes the new bias that gives the same mech-balance change. Its numbers are estimates
    already, so one reference car is enough.
  - `BUILD_TYPICAL.dampBias` stays one band and **is not changed**. Inside its range (−20..+30),
    the old STANDARD rule and 2^(bias/50) differ by at most about 2 steps. The band was already
    right for the other three modes.
- **Preset detection** (anything that compares a save with `PRESET_SAVES`: "customised", ★)
  follows the refitted presets. `LEGACY_PRESET_SAVES_V9` is not touched, as it is intentionally
  retained legacy.
- **Group 3 flags** use existing UI (the readout and the held marker), with no new component.

## Tests (new or changed)

- **tests-balance.js:**
  - For each of WEIGHT, CHASSIS, CANCEL and EQUAL ROLL × AUTO and SHARE × Horizon and BeamNG,
    on the default car and two others from `CHASSIS`: within reach, Δ displayed Mech
    Balance = bias × `ARB_BIAS_GAIN` to within the click/grid resolution. In Horizon, include a
    stiff car (front Hz ≥ 3) to prove the tyre squeeze is corrected.
  - Monotone across −50..50.
  - `arbBiasClamped` is false within reach and true past it.
  - **Continuity:** under CANCEL + AUTO at Rear Multiplier 1.0–1.8, |Δ| at bias ±1 is ≤ 2 ×
    `ARB_BIAS_GAIN` plus one click's resolution.
  - Neither bar reads MAX at bias ±50 with Rear Multiplier 1.6 (the anti-goal).
- **Damping:**
  - In every balance mode × every Ride Reference, R/F ζ ratio ÷ centre ratio = 2^(bias/50)
    within reach.
  - SYNC at Rebound ζ 95 with bias +50 sets `dampingClamped` with reason `'crit'`.
  - The same setup at bias 0 does not set it.
- **tests-presets.js:** each preset's printed outputs are unchanged.
- **tests-direction.js:** no change expected. Directions keep their meaning, so it should still
  pass as is.
- **tests-docs.js** passes after the doc updates.
- **Helper:** `../parity.sh --sync`, regenerated `solver.js`, its tests updated where they pin
  biased outputs.

## Docs

SLIDERS.md (ARB Bias, Damping Bias and Bump Bias rows; reach and centre), FORMULAS.md (ARB Bias
and STANDARD damping formulas), PHYSICS.md (if it describes the bias split), HINTS.md (the ARB
Bias glossary entry: "up to 20 points … up to 50" becomes ±0.10 mech balance in every mode; the
new `'crit'` hint), PRESETS.md (refitted values), CODEC.md (meaning change for ids 8 `arbBias`,
33 `dampingBias` and 87 `bumpDampingBias`; no id change), HISTORY.md (the CANCEL jump, the reinterpretation, before and
after numbers), KNOWN_ISSUES.md (remove anything this fixes).

## Left to the builder

- Where `arbBiasClamped` sits in the tune object and how the slider shows it, following
  `mechBalClamped`.
- Whether the ARB group-1 solve lives in `arbSplitOf` as a new kind or wraps it in `computeTune`.
  Either works, as long as `arbCapBudget` (1-WHEEL) asks the same split at every budget it tries.
- Exact wording of the new hint lines (HINTS.md style).
