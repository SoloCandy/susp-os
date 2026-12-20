# Balance Guide redesign (E3) — design

Date: 2026-12-19. Status: **written by the owner and built** in four susp-os PRs (E3 1/4 – 4/4) plus
a BeamNG helper re-sync. The owner's spec follows unchanged; **As built**, at the end, lists where
the build departs from it and the open questions it answered.

Dec 19, 2026 · @Connor McMurtry

## Summary

Rebuild PRO’s Balance Guide as E3: one mech-balance strip with two named zeros, NATURAL (platform neutral) and GRIP TARGET (grip neutral), and every US/OS label measured from one of them. No solver math changes; every value shown is already computed in `index.html` (checked against `main` at 27fa3b7).

The current guide plots five markers on one strip, measures US/OS from three unlabelled zeros (0.50 grip, NATURAL and the RANGE band), shows GRIP BIAS on a 0–1 scale that reads like a mech balance, and uses ↑/↓ to mean “past the range”. E3 fixes each of these while keeping the strip in the units the player types in-game.

A working mock-up driven by sliders is on the [Balance Guide variations](https://claude.ai/artifact/M3NFcnTxLNDnGDfo8RVeKF) canvas (artboard E3, and first in the Explorer). Its numbers come from a fitted stand-in model, not from SUSP.OS.

## Principles

1. **Left = US, right = OS**, on every strip, readout and tag. Each strip carries `◀ US` / `OS ▶` at its ends.
2. **Grounded scale.** The strip stays in displayed mech balance, the number Forza shows and the player types. Grip margin appears only as a readout.
3. **Two named zeros.** NATURAL is platform neutral: the car with no balance added by the tune. GRIP TARGET is grip neutral: where the grip model reads 0.500. Every distance says which zero it is measured from.
4. **One meaning per marker.** NATURAL is a mech reading; GRIP BIAS is the grip model’s result at the model’s natural split. They are different values and never share a marker, a row or a scale.
5. **Show request and achieved.** When a bar hits its limit, the strip shows where the player asked for and where the car ended up.
6. **Uncalibrated is labelled.** A value whose size rests on an uncalibrated constant says so on screen.

## CHASSIS block

The guide opens with what the car is, before any tune. Three rows, then an optional warning.

| Row | Shows | Example (staggered RWD) |
| --- | --- | --- |
| ▮ NATURAL | `natMechBalance`, 3 dp, tagged `predicted` or `measured` (measured when `measuredNatBalOf(ch)` is set) | 0.544 predicted |
| GRIP BIAS | `gripMargin(ch, natRsOf(ch))` as signed %, 1 dp, plus the end that lets go first. No 0–1 value. | −3.6% · front lets go first |
| FOOTPRINT | `stabIdx` and its STAB\_BANDS tag, unchanged | 1.02 BALANCED |

GRIP BIAS colour: blue when negative (US), orange when positive (OS). It has no marker in the guide; its marker is a new ○ on the Handling Balance bar’s MID row (see Changes outside the guide).

**Stagger warning.** An amber line, `model estimate: the tyre-width term is uncalibrated`, shows when tyre width moves GRIP BIAS by more than 1.0%. Width term = GRIP BIAS minus `gripMargin` for the same chassis with the rear width set equal to the front. On the default chassis with 255 fronts, each 10 mm of rear stagger moves it about 1.5%, so the warning appears from about 7 mm; 255/295 contributes about −5.8%.

## YOUR TUNE strip

One mech-balance strip under a `YOUR TUNE · mech balance` heading, with `◀ US` at the left end and `OS ▶` at the right. Four markers, plus a fifth only when the solve misses.

| Marker | Value | Look |
| --- | --- | --- |
| ▮ NATURAL (platform neutral) | `natMechBalance` | light grey tick, full lane height |
| │ GRIP TARGET (grip neutral) | `gripNeutral` (at the tune’s roll stiffness) | teal line, full lane height |
| RANGE | `balanceBand.lo`–`hi` | green band |
| ▼ CURRENT | `tune.mechBalance`, what the springs and bars achieve | triangle: green in range, orange above, blue below (today’s `_tc` rule) |
| ▽ REQUEST | `feEffective.arbBalTarget`, only when it differs from CURRENT by more than 0.01 | faded amber triangle |

**What changes from today.** The strip’s main marker becomes what the car achieves, not what was requested; today the TARGET marker plots the request and the achieved value is only a text row. PHASE TARGET leaves the strip (it moves to the anchors line).

**Window.** Keep the existing zoom code and the `ZOOMED · SHOW FULL` toggle. `_marks` becomes NATURAL, GRIP TARGET, RANGE lo and hi, CURRENT and, when shown, REQUEST; PHASE is dropped from it.

**Legend line** under the strip, between the end values: `▮ platform · │ grip neutral · ▬ range`.

## Readouts and the MOVE line

Under the strip, CURRENT gets its value and three readouts, each naming what it is measured from.

| Row | Value | Format and colour |
| --- | --- | --- |
| ▼ CURRENT | `tune.mechBalance` | 3 dp, 15 px, `_tc` colour |
| from platform | CURRENT − `natMechBalance` | `+0.064 · OS`; `≈ platform` within 0.015 (today’s ≈nat threshold); orange OS, blue US, grey ≈ |
| from grip neutral | `phaseMargins(…).mid.total` | `−1.2% · US`, 1 dp; the same number as the Handling Balance bar’s MID |
| RANGE | `lo`–`hi`, then status | `✓ in range`, or the distance to the nearer edge: `0.004 OS of range` |

When REQUEST is shown, add an amber line: `REQUEST 0.850 is out of reach: front bar 1 (min), rear bar 65 (max)`, naming each bar that sits at its limit.

**MOVE line.** One line, `MOVE` then an action that depends on the mode. The aim is always the RANGE middle; the amount is measured from what the player set, not from what the car reached.

| State | MOVE says |
| --- | --- |
| CURRENT inside RANGE | `nothing: in range` |
| No target solve | `−0.018 toward US: rear bar softer or front bar stiffer` (toward OS: the opposite bars) |
| Solve, NATURAL target | `set the offset to <RANGE mid − NATURAL>` |
| Solve, MANUAL target | `set MANUAL to <RANGE mid>` |
| Solve, GRIP target | `set Balance Offset to <RANGE mid − GRIP TARGET>` |
| Solve, PHASE target | `set Balance Offset to <RANGE mid − PHASE TARGET>` |
| Solve, RANGE target, bar at a limit | `a bar is at its limit; change springs or the other bar` |

In GRIP and PHASE modes the player may sit outside RANGE on purpose, so MOVE stays advisory and never changes a setting.

**Anchors line**, last: `anchors: GRIP 0.638 · PHASE 0.538 · RANGE mid 0.590`, with the active target mode’s anchor in white and the others grey.

## Changes outside the guide

**Handling Balance bar: add a GRIP BIAS marker, leave CAR STARTS alone.** GRIP BIAS gets a hollow ○ marker on the bar’s MID row, at `gripMargin(ch, natRsOf(ch))`, blue or orange by sign.

Do not move the existing CHAS tick (CAR STARTS). In `phaseMargins` it is `gripMargin(ch, 1 − nf + off)`, the weight split, and it is the base the bar splits SPR and ARB from (`moved = mid − chas`, shared by `bSp`/`bAb`). Those biases are measured from the weight split, so re-basing CHAS on the natural split would misattribute the springs’ and bars’ contributions. On the staggered car the two read −3.8% (CAR STARTS) and −3.6% (GRIP BIAS); the hint for CAR STARTS should say it is read at the weight split.

**GRIP GAP panel: remove.** The MOVE line covers it in every mode, including GRIP. **GEOMETRY GAP stays** as the track-width detail under the guide.

## Data sources

Every value E3 shows already exists. Line numbers are `index.html` at 27fa3b7, approximate.

| Value | Source | Where |
| --- | --- | --- |
| NATURAL | `natMechBalance` = `natDisplayOf(ch, fe.gameMode)` | \~16482 |
| measured or predicted | `measuredNatBalOf(ch)` non-null = measured | used by `natOffsetOf` \~962 |
| GRIP BIAS (margin) | `gripMargin(ch, natRsOf(ch))` | `gripMargin` \~1926 |
| Stagger term | GRIP BIAS − `gripMargin` with rear width set to the front’s | new, one line |
| GRIP TARGET | `gripNeutral` = `gripNeutralOf(ch, gameMode, rollKOf(tune))` | \~15539 |
| RANGE | `balanceBand` = `balanceBandOf(…)`: `lo`, `hi`, `mLo`, `mHi` | read at \~18310 |
| PHASE TARGET | `phaseNeutral` | \~15543 |
| CURRENT | `tune.mechBalance` |  |
| REQUEST | `feEffective.arbBalTarget`, when `hasBalTargetSolve(fe)` | \~18312 |
| from grip neutral | `phaseMargins(ch, tune, brakeBias, diff).mid.total` | \~1993 |
| FOOTPRINT | `chassisAnalysis.stabIdx`, STAB\_BANDS | \~18341 |
| Bars at a limit | `tune.arbF` / `tune.arbR` against the game mode’s ARB min and max |  |

The one new helper is `balanceMoveOf(fe, tune, natural, gripNeutral, phaseNeutral, band)`, returning the MOVE text and amount. Keep it outside App so `tests-balance.js` can slice it.

## Copy, hints, glossary and tests

**Glossary entries to rewrite** (around line 13750):

- `balance-guide`: the two zeros, the four markers and REQUEST, the three readouts, MOVE and anchors. Drop the PHASE diamond, ↑/↓ and "Δ from NAT".
- `grip-bias`: margin %, the end that lets go first, measured at the model’s natural split, and the uncalibrated width term.
- `natural-balance`: add “platform neutral” as the guide’s name for it.
- `grip-neutral`: add “grip neutral” as the guide’s name for GRIP TARGET.
- `grip-gap`: becomes GEOMETRY GAP only.

**Short hints to rewrite:** `balance-guide` (\~13915), `grip-bias` (\~13990, which still says “above 0.5”), `natural-balance` (\~13928), plus the inline `Hint` texts on the guide’s rows and the CAR STARTS hint (weight split).

**Keep internal uses of the 0–1 GRIP BIAS.** BRAKES’ REC centre uses `(GRIP − 0.5) × 15`; only the display changes.

**Docs:** update the Balance Guide parts of `docs/PHYSICS.md` and `docs/FORMULAS.md`, and link the stagger warning from the width-exponent entry in `docs/KNOWN_ISSUES.md`.

**Tests:**

- [ ] `tests-docs.js` passes with the rewritten glossary and hints.
- [ ] `tests-balance.js`: `balanceMoveOf` gives the right text and amount in each mode of the MOVE table, and “nothing: in range” inside the band.
- [ ] `tests-balance.js`: the stagger term is 0 on square tyres and about −5.8% at 255/295 on the default chassis.
- [ ] `tests-balance.js`: GRIP BIAS margin and the 0–1 value always share a sign.
- [ ] Browser check: REQUEST shows only when it misses CURRENT by more than 0.01.

## Build order and acceptance criteria

Ship in four PRs, each one useful on its own.

1. **GRIP BIAS as margin %.** The CHASSIS row shows margin %, and the Handling Balance bar gets the ○ GRIP BIAS marker. The glossary and hints for `grip-bias` change.
2. **E3 layout.** CHASSIS / YOUR TUNE split, the strip’s new markers (CURRENT as achieved, REQUEST ghost, PHASE off), the three readouts and the anchors line.
3. **MOVE line.** `balanceMoveOf` with its tests, then remove the GRIP GAP panel.
4. **Stagger warning and docs.** The width-term warning, the glossary and docs updates, and the KNOWN\_ISSUES link.

Done when, on the default chassis with 255/295 tyres, RWD STREET:

- [ ] Every US/OS label in the guide names its zero (platform, grip neutral or range).
- [ ] NATURAL and GRIP BIAS never share a row, a marker or a scale.
- [ ] The guide’s grip readout equals the Handling Balance bar’s MID to 0.1%.
- [ ] A MANUAL target of 0.85 shows REQUEST and CURRENT on the strip and names the bars at their limits.
- [ ] The stagger warning shows; on square 255 tyres it does not.
- [ ] All existing test suites pass.

## Out of scope and open questions

Out of scope: calibrating `WIDTH_GRIP_EXP` and `MECH_BAL_GAIN`, any solver change, and the Handling Balance bar’s colour-blind segment colours (a separate open issue).

- [ ] Should the MOVE line also appear outside PRO, or stay PRO-only like the guide?
- [ ] In GRIP and PHASE modes, should MOVE aim at the mode’s own anchor instead of the RANGE middle?
- [ ] Is 1.0% the right threshold for the stagger warning, or should it wait for the FH6 telemetry calibration?
- [ ] Should NATURAL move from 2 dp (today) to 3 dp, to match CURRENT?

## As built

- **Changes outside the guide: dropped by the owner.** The spec's Handling Balance bar ○ GRIP BIAS
  marker and the CAR STARTS hint rewording were built and then reverted before review: the redesign
  is the Balance Guide in the tune section only. The bar, its legend, CAR STARTS and the expanded
  panel's footer are as they were. The GRIP GAP removal, also in that section, did ship (it sits
  under the guide).
- **Open questions, answered with defaults:** NATURAL at 3 dp; MOVE aims at the RANGE middle in
  every mode, PRO-only like the guide; the stagger warning at 1.0% (`GUIDE_STAGGER_WARN`).
- **MOVE's limit row** names a bar only when one is at an end of its travel (`barsAtLimitOf`). With
  none (RIDE BALANCE MECH, or MAN bars) it reads "the springs and bars can't reach it; change ride
  stiffness or the bar settings". PHASE with no anchor reads "PHASE TARGET unavailable".
- **In range** is judged on the distance as printed (3 dp), for the RANGE readout, the triangle's
  colour and MOVE alike. The anchors line lights the active mode only while something solves toward
  a target. Every signed figure in the guide prints a true minus (`fmtGuideSigned`).
- **Where the code is:** `gripBiasOf` in the pure physics (inside the helper's slices); the readout
  text, `staggerTermOf` and `balanceMoveOf` under `── Balance Guide readouts ──`, outside them.
