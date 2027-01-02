# ARB Stiffness AUTO, anchored to the chassis's natural roll — design

Date: 2026-12-08. Status: built, merged in SoloCandy/susp-os#65. Default offset decided: 0 %.

## Intent

ARB Stiffness Mode AUTO sizes the bar budget from the springs' own roll at an uncalibrated
7 % of roll stiffness per degree (5–50 %), and has no way to offset it. On the default car it
lands at 7–20 % bars. The owner wants AUTO to be a roll
target that comes from the chassis and adapts to the springs, **stiffer springs get softer
bars and vice versa**, with a slider to offset it. This replaces AUTO; it is not a new mode.

## Goals

- AUTO's target roll is anchored to a chassis-only **natural roll**, so the same offset means
  the same thing on every car.
- Stiffer springs give softer bars (while the bars carry under half the roll stiffness).
- One slider, **AUTO offset %**, on top of AUTO.
- Every existing share code and garage entry that uses AUTO prints the same tune it does today.

## Non-goals

- Calibrating the offset's default against in-game data (a follow-up, with `calibration-data/`).
- Exposing the compensation strength `k` (fixed at 0.5 by the owner).
- Changing ROLL °, SHARE %, BASIC or MAN.

## Anti-goals

- Keeping the old 7 %/° curve alive in the solver. It lives in the decode conversion only.
- Refusing any share-code version that loads today.

## The physics

`rsSp` is the springs' roll stiffness, F + R (`axleRollStiffness`). Define the chassis's
**natural roll stiffness** the way natural balance is defined: equal springs at a reference
frequency, no bars.

```
rsNat = axleRollStiffness(AUTO_ROLL_REF_HZ, m.front, trackF)
      + axleRollStiffness(AUTO_ROLL_REF_HZ, m.rear,  trackR)        AUTO_ROLL_REF_HZ = 2.5
φnat  = rollMomentOf(ch) / rsNat                                      // natural roll per g
      = 2g·(h − rc) / (ω0²·(wF·tF² + wR·tR²))                         // 1.39°/g on DEF_CH (corner masses, as computeTune uses them)
```

AUTO's total roll stiffness is a weighted geometric mean of the chassis natural and the
actual springs, scaled by the offset `o` (a fraction; the slider shows %):

```
rsTotal = rsNat^(1−k) · rsSp^k / (1 + o)          k = AUTO_FOLLOW = 0.5
        = √(rsNat·rsSp) / (1 + o)
share   = 1 − (1 + o)·√(rsSp / rsNat)             // bars' fraction of total roll stiffness
share   → clamp(0, AUTO_SHARE_MAX = 0.5)
B       = rsSp · share / (1 − share)              // the bar budget, as SHARE % and old AUTO use it
```

In roll terms: `φtarget = φnat·(1 + o)·√(φs/φnat)`. Half the change in spring roll still
reaches the car; the bars absorb the other half.

**Why the 50 % cap.** `dB/d rsSp < 0` exactly when `share < 1 − k = 0.5`. Above that, B
falls as springs soften, so the "stiffer springs, softer bars" rule would reverse. Capping at
50 % keeps it monotonic, and it is the ceiling old AUTO and `autoReachBudget` already use.

**Floor.** A share at or below 0 is a zero budget, which takes the existing vanishing-budget
path in `computeTune` (bars at the 1-click floor in Forza, 0 in physical modes).

**`autoArbShare` keeps its role, with a new signature**: `autoArbShare(ch, rsSp, o)` returns
the clamped share above. Its three callers (`feelToPhysics`'s MECH pre-inversion,
`resolveCoSolveSpringShare`, `computeTune`) pass the chassis and `fe.arbAutoOffset`.
`autoReachBudget` is unchanged.

### Balance targets that need more bar

The offset sets AUTO's own budget; a Balance Target can still raise it. Under MECH and
CO-SOLVE, `autoReachBudget` grows an AUTO budget to just past the smallest one whose split
reaches the target (×1.01), capped at `rsSp` (50 % share); NEUTRAL CANCEL does the same.
All of it is keyed on `arbMode === 'auto'`, so new AUTO inherits it unchanged, in
`computeTune` and in CO-SOLVE's Auto Spring Share simulation alike. Three things change
around it:

1. **Zero budget in physical modes.** Old AUTO never went below 5 %, so its budget was always
   positive. New AUTO reaches 0 (offset 0, springs ≥ 2.5 Hz). Forza turns a zero budget into
   a vanishing one (`rsSp·1e-6`) before the MECH/CO-SOLVE branch, but physical modes don't,
   and that branch is guarded by `rsAbBudget > 0`, so in BeamNG the target would be silently
   dropped. Fix: under AUTO, run `autoReachBudget` before that guard (or let the guard admit
   AUTO's zero budget). Test: BeamNG, MECH, AUTO at a share of 0 with a target the springs
   alone miss; the bars grow and the target is met.
2. **The slider can be overruled.** The grown budget is `max(offset budget, reach budget)`,
   so while the target holds the budget up, moving the offset toward less bar changes
   nothing. The slider's readout says so: `held by Balance Target`, with the offset the bars
   are actually at.
3. **Conversion and seeding use the budget before growth.** Old AUTO's pre-growth budget
   converts to the offset; growth then reproduces the grown bars, so the tune prints the
   same, and the offset keeps meaning AUTO's own sizing. `computeTune` exposes that budget
   alongside `arbBudget` (which is after growth).

The 50 % cap on growth is unchanged; past it the target clamps and `mechBalClamped` reports it,
as today.

Default car (`DEF_CH`), equal springs, bars' share of roll stiffness:

| Springs | Old AUTO | New AUTO, o = 0 | New AUTO, o = −20 % |
|---|---|---|---|
| 1.75 Hz (app default) | 20 % | 30 % | 44 % |
| 2.0 Hz | 15 % | 20 % | 36 % |
| 2.2 Hz (STREET) | 13 % | 12 % | 30 % |
| 2.5 Hz | 10 % | 0 % (floor) | 20 % |
| 3.0 Hz | 7 % | 0 % (floor) | 4 % |

## Controls

- **AUTO offset %** (`fe.arbAutoOffset`), −75 to +50, step 1 (−50 to +50 as first designed; widened at
  review so old AUTO on the stiffest springs still converts), shown under AUTO wherever the
  other ARB Stiffness sliders show (INT, PRO). BEG uses AUTO at the default offset.
  Negative = less roll than the target = more bar.
- Default: **0 %** (owner's decision): the chassis's natural roll, as the Balance Target
  defaults to natural. Uncalibrated until checked in game.
- Readout beside it: the resulting target roll and the natural, e.g. `target 1.67°/g · natural 1.39°`.
- **Switching into AUTO** seeds the offset that holds the current budget B (`switchSeed`,
  `holdSeed`, as ROLL ° and SHARE % do):
  `o = √(rsNat·rsSp) / (rsSp + B) − 1`, clamped to the range. One helper,
  `autoOffsetFor(ch, rsSp, B)`, serves both the seed and the decode conversion.

## Old codes and saved tunes: convert on decode

Old AUTO is retired as behaviour. The 7 %/° formula survives only as `legacyAutoShare`,
called by the conversion.

- **Codec v4.** `CODEC_VERSION` 3 → 4, because an absent offset in an older code no longer
  means what it did. `decodeTune` accepts 1–4. A v1–v3 code whose `arbMode` is `auto`
  (including the retired index 3, which decodes to `auto`) is converted on the code's own
  chassis: find the offset at which new AUTO's share equals `legacyAutoShare` at the springs
  the tune solves to (a fixed point: solve, read `rsSp`, take old AUTO's budget before any
  Balance Target growth (see above) at those springs, `autoOffsetFor(ch, rsSp, B)`, repeat).
  The solver never runs the old curve; only the conversion evaluates it. Like `migrateFeTargets`, it runs inside
  `decodeTune`, before the Parts system stages anything; `arbAutoOffset` joins the `arb`
  part's fields, so it reaches the live tune only when the reader ticks ARB. A chassis-only
  code (e.g. from an old helper) converts its default `fe` harmlessly; nothing applies it
  unless ARB is ticked.
- **New field** id **125** `fe.arbAutoOffset`, raw number, whole percent from the slider,
  up to 6 decimals when seeded or converted.
- **MECH and CO-SOLVE** solve springs and bars together. At the converted offset, the new
  share equals the old share at the old springs, so the old solution is still a solution.
  Tests prove it (below).
- **Clamps.** An offset outside the range clamps and the bars move (the range reaches every old
  AUTO tune within the app's limits); old AUTO at its 50 % cap
  converts to the offset giving exactly 50 %. Bars at the floor have many valid offsets;
  take the one that puts the share at exactly 0.
- **Partial loads.** Loading the ARB part of an old code onto a different car keeps the
  sender's offset, not the bars old AUTO would have given on the reader's car. Same
  limitation the v3 LANDING conversion has; goes in KNOWN_ISSUES.
- **Garage and live state.** `FE_SCHEMA` 2 → 3. A stored `fe` below 3 with `arbMode: 'auto'`
  converts the same way against its own (migrated) chassis, through the existing
  `fe.schemaV` migration path (PERSISTENCE "Travel targets: fe's own version").
- **Presets.** STREET (`arbMode: 'auto'`) takes the new default offset. Its output moves;
  update PRESETS.md and any pinned test.
- **DNA** compiles to SHARE % and ROLL °, not AUTO, so it is unaffected. Verify in `tests-dna.js`.

## Cross-project

- Physics and codec change: run `../parity.sh --sync` and commit the regenerated helper
  `solver.js`. `autoArbShare` is not in the helper's `EXPORTS`, so its new signature only
  needs re-extraction. The helper calls the exported `decodeTune`, so the conversion and
  everything it calls (`legacyAutoShare`, the solve) must sit inside the sliced `REGIONS`.
- An installed old helper still writes v3 codes; they keep loading (chassis part only).

## Tests

- `tests-share.js`: fixtures of v1–v3 AUTO codes across WEIGHT, NEUTRAL, MECH, CO-SOLVE, in
  Horizon, Motorsport and BeamNG. Each decodes to the same printed springs, bars and dampers
  as the old app. Plus clamp cases and a chassis-only code that must not convert.
- Physics: bars fall as springs stiffen while share < 50 %; offset 0 at 2.5 Hz equal springs
  gives a zero budget; `autoOffsetFor` inverts `autoArbShare`.
- `tests-garage.js`: an `fe` at schema 2 with AUTO migrates once and prints the same tune.
- `tests-docs.js` passes; the new slider row carries `<!--@range fe.arbAutoOffset-->`.
- `parity.sh` green.

## Docs in the same change

PHYSICS (new section, constants `AUTO_ROLL_REF_HZ`, `AUTO_FOLLOW`, `AUTO_SHARE_MAX`),
SLIDERS, CODEC (v4, id 125, conversion), PERSISTENCE (`FE_SCHEMA` 3), HINTS (AUTO and the
offset), PRESETS (STREET), HISTORY (AUTO redefined; 7 %/° retired), KNOWN_ISSUES (partial
loads, ±50 % clamp, default uncalibrated), CODE_MAP (`legacyAutoShare` as
intentionally-retained legacy), TUTORIALS if a step names AUTO's behaviour.

## Approaches considered

1. **New mode beside AUTO.** Leaves old AUTO's vague curve in place and adds another button.
   Rejected: the owner sees this as AUTO's evolution.
2. **Evolve AUTO, keep old AUTO as a hidden legacy mode for old codes.** Preserves tunes but
   keeps the old curve in the solver, the helper and the tests forever. Rejected.
3. **Evolve AUTO, convert old codes on decode (chosen).** Old tunes print the same; the old
   curve lives only in the conversion. Follows the v3 LANDING precedent.
4. **Drop legacy code versions.** Rejected: shared codes in the wild can't be updated by the
   app's update notice, and dropping them saves little (the garage needs the same migrations).

## Calls made by Claude (owner to check)

- Reference frequency 2.5 Hz, its own constant (`AUTO_ROLL_REF_HZ`), not `NAT_BAL_REF_HZ`.
- Offset as % of natural roll, range −75…+50 % (±50 % before review), step 1.
- 50 % share cap, 0 % floor.
- Codec version bump to 4 instead of a new enum value.
- Field id 125; `FE_SCHEMA` 3.
- STREET follows the new default, not converted.
- Slider tier gating follows the other ARB Stiffness sliders.
