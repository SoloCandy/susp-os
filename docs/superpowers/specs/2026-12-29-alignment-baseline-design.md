# Alignment from one baseline, builds as bracketed suggestions

Date: 2026-12-29. Status: **approved by the owner, 2026-12-29.** Checked against `main` at a17149c.
No app code yet. Line numbers move; names are given instead.

## Why

AUTO's camber, toe and caster depend on the Build Type, through tables that are mostly estimates. The
card prints the result as *the* answer, and the TYPICAL bracket on Camber Target is centred on the same
table, so it always agrees with itself. A tuner can't see what is the car and what is the build's opinion.

Every car now starts from one stated reference. The build's opinion is drawn beside it, as an offset,
and does nothing until the tuner takes it. (The "why" is my reading; the owner hasn't corrected it.)

## Owner decisions

1. The baseline, the "0", is **dyn −1.0°**.
2. A build is a **bracketed suggestion**, shown as an offset from that baseline.
3. **Picking a build changes no printed alignment number.** One tap applies the suggestion.
4. The tune remembers whose alignment is applied (approach 1 below), with the defaults in this doc that
   were listed when it was picked: toe 0.0, caster 5.2, TERRAIN −0.5° at rest, the tap's behaviour,
   Beginner included, old tunes unchanged.

Everything marked *(my call)* is a detail the owner hasn't ruled on.

## Goals, non-goals, anti-goals

- **Goals:** one reference for every car; the build's effect visible as a number; old tunes and codes
  print what they printed.
- **Non-goals:** no recalibration, so the build tables keep their values and become the suggestions.
  Springs, bars, dampers, diff and brakes still follow the build as they do now. No change to the roll
  or weight maths.
- **Anti-goals:** a suggestion that applies itself; a saved tune that changes without a word.

## Approaches

| | What a tap stores | Trade-off |
|---|---|---|
| **1. Whose alignment is applied (picked)** | one field: `baseline` or a build | Old tunes read exactly as before, and RALLY and OFFROAD's reduced roll comes with the tap. Costs one permanent share-code id |
| 2. Plain numbers | the camber target and the toe and caster offsets | Simplest to explain. The reduced roll isn't a fixed number, so it goes wrong when the springs change, and old codes still need a marker |
| 3. No memory of old tunes | nothing | Least code. A saved DRIFT tune silently loses 1.5° of camber |

## The model

New field `dr.alignBase`: `'baseline'` or a build key. `DEF_DR` has `'baseline'`.

**`computeAlignment` takes `alignBase` where it takes `buildType` today.** `buildType` stops reaching the
alignment maths. `baseline` is a new row in each table:

| | Baseline | Where the build's figure goes |
|---|---|---|
| Dynamic camber target | −1.0° | suggestion |
| Roll compensated | at 1 g | RALLY 0.7 g and OFFROAD 0.6 g go with their suggestion |
| Toe F / R | 0.0 / 0.0, every layout | suggestion |
| Caster | 5.2° | suggestion |
| TERRAIN Rest Camber | −0.5°, rear takes half | suggestion (OFFROAD's rear 0 included) |

The car's own terms stay in the baseline: roll × gain, weight, spring Hz, stiff rear, and the FWD
adjustments (front camber +0.3°, caster −0.5°). TERRAIN's toe and caster never read the build.

The suggestion is `computeAlignment` run again with `alignBase` set to the current `buildType`. There is no
second table and no second formula.

What today's code prints per build against the baseline, for RWD, 52% front, 2.2/2.3 Hz, 2.5° roll, CG
0.45 m (model sign, + toe = in):

| | Camber F | Camber R | Toe F | Toe R | Caster |
|---|---|---|---|---|---|
| **Baseline** | **−2.7** | **−2.3** | **0.0** | **0.0** | **5.4** |
| STREET | −2.7 | −2.3 | 0.0 | +0.1 | 5.4 |
| TRACK | −3.2 | −2.8 | −0.1 | +0.1 | 6.0 |
| RACE | −3.7 | −3.3 | −0.1 | +0.1 | 6.0 |
| DRIFT | −4.2 | −3.8 | −0.1 | 0.0 | 5.0 |
| RALLY | −2.0 | −1.7 | 0.0 | +0.1 | 6.0 |
| OFFROAD | −1.3 | −1.1 | 0.0 | +0.1 | 4.7 |
| DRAG | −1.9 | −1.5 | 0.0 | 0.0 | 4.2 |

STREET differs from the baseline only in a little rear toe-in.

**Grading.** The balance bar's camber term, `dyn` and VISUALS all grade against the applied base's target
and roll, or a hand-set target. A DRIFT car on the baseline is therefore on target at −1.0, not 1.5° off.

## A build pick

- Moves the brackets, and nothing else in alignment. If DRIFT is applied and TRACK is picked, the numbers
  stay DRIFT's and the header says so.
- `camberTargetCarry` and `restTargetCarry` go. They shifted a hand-set target when the build changed,
  which decision 3 rules out.
- The note under Build Type loses its camber part and keeps the centre split.
- A factory preset keeps the live alignment, `alignBase` included, with no shift.

## The card

```
ALIGNMENT              AUTO · BASELINE    [ DRIFT ]
Camber F   −2.7°  [−4.2]   dyn −1.0°
Camber R   −2.3°  [−3.8]   dyn −1.0°
Toe F       0.0°  [+0.1 OUT]
Toe R       0.0°
Caster      5.4°  [5.0]
```

- `[…]` is the suggestion's value for that row, in the game's toe sign. A row where it equals the printed
  value has no bracket.
- `[ DRIFT ]` is the one button, named for the current build. Tap applies; its hint lists each offset from
  the baseline (`camber −1.5° · caster −0.4°`).
- When applied, it is lit, the header reads `AUTO · DRIFT`, and the row brackets vanish.
- The header names the **applied** base, never just the current build. `ADJUSTED` still marks nudges.
- Forza's and BeamNG's cards, and every tier, behave the same. Beginner has no sliders, so the card is
  where it sees and takes the suggestion.
- The printed value must stay the most prominent number in the row. *(my call)*

## The tap

- **Applies** `alignBase = buildType`, clears `alignCamberTarget` and `alignRestTarget`, and zeroes the five
  offsets. One ↩ step.
- **Tapping when applied and unadjusted** returns to `baseline`, cleared the same way.
- **Tapping when applied but adjusted** re-applies the suggestion clean; the next tap returns to the
  baseline. *(my call)*
- **Under MANUAL** it also writes the resulting five values into the MANUAL fields and stays in MANUAL.
  "Adjusted" there means any field differs from the suggestion. *(my call)*
- CORNER or TERRAIN is kept.
- HOLD works as it does for a load: a held field keeps its value through the tap. With the whole section
  held, `alignBase` is held too, so the button is disabled. `HOLD_DEPS` lists the base for the held offsets,
  because a held offset means something different on another base. *(my call)*

## The sliders (INT, PRO)

```
Camber Target                         −1.0°
LESS ───────●───────[══════]────────── MORE
         BASELINE   DRIFT −1.5
```

- **Camber Target:** same span and box (dyn degrees). Its mark is the applied base's target. The bracket is
  the current build's existing `BUILD_TYPICAL.camberTarget` band, labelled with the offset from −1.0.
- **Rest Camber:** the same, from −0.5.
- **Turn-in, Rear stability, Steering feel:** the TYPICAL bracket moves from around 0 to around (suggestion −
  applied AUTO), keeping its width. Once applied, it is back around 0.
- **Camber F / R:** brackets stay around 0. Camber's build offset is already shown on Camber Target.
- Section RESET returns to the baseline.

## Old tunes and codes

An absent `alignBase` means "from before the field", and is replaced **on load** by the record's own
`buildType`. It must not stay absent, or a later build pick would move the numbers.

- **This device's current tune:** `repairDr` converts it, reading the raw record as `migrateCenterOfs` does.
  So an existing user sees no change, and the build reads as applied. **They reach the baseline by tapping the
  button or by RESET; only a new visitor starts on it.**
- **Garage builds:** any build whose `dr` holds alignment fields but no `alignBase` is converted. One with no
  alignment fields keeps the live alignment, as today. `alignBase` joins `ALIGN_DR_KEYS`. `migrateEntry`
  returns early for a build saved without a chassis, so LOAD BUILD must convert those itself. So must every
  other place that fills an old `dr` from `DEF_DR` (a build's COPY CODE, the V9 import): the default would
  turn the old tune into a baseline one. The places that write `diffCenterOfs:null` are the list to check.
- **Share codes:** a new `dr` id, an enum with its own permanent table: `baseline` 0, `street` 1, `track` 2,
  `race` 3, `drift` 4, `rally` 5, `offroad` 6, `drag` 7. It is `always: true`, like id 128: without that, a
  baseline tune would be written with the field missing and read back as its build. The next free id on
  `main` is **137**; recheck when building.
- **ALIGNMENT part:** carries `alignBase`. The conversion from the sender's id 19 happens at decode, before
  parts are picked, so taking ALIGNMENT without BUILD still lands on the sender's alignment.
- **An older copy of the app** skips the id and prints the build's alignment. The hosted page is always
  current, so this only affects saved copies.
- An unknown index reads as `baseline`. *(my call)*

## What else changes

- **FLAGS:** the "held at the game's range" fix for toe and caster says "Pick another Build", which no
  longer does anything. Under an applied build it becomes "Return to the baseline", linked to the button.
- **`alignHintLead`** and the first `why` term name the base (`BASELINE −1.00`), and the loose-surface text
  follows the applied base.
- **LOAD CODE's** alignment summary names the applied base.
- **Section and hide registries:** the button gets its own id; `alignBase` joins ALIGNMENT's fields.
- **Docs:** ALIGNMENT, CODEC, PERSISTENCE, PRESETS, SLIDERS, HINTS, TUTORIALS, VISUALS, KNOWN_ISSUES
  (the build figures are still estimates; caster 5.2 and toe 0.0 are choices), HISTORY.

## Tests

- Every build with `alignBase` equal to it matches today's five values, across layouts, both AUTOs and a
  grid of cars.
- Picking any build, or loading any preset, leaves the printed alignment identical in every tier and mode.
- Tap, tap returns to the baseline; one ↩ undoes a tap; a tap under MANUAL lands on the suggestion.
- A pre-field code, garage build and stored tune print as before, including ALIGNMENT taken alone.
- A baseline DRIFT tune survives a share-code round trip as baseline.
- Existing tests that assert the carry, or the build moving alignment, change on purpose. List them in the PR.

## Order of work

1. The landing-drop branch had to merge first, as both edit `index.html`. It has (PR 125).
2. Build on `alignment-baseline`, updated from `main`.
3. `computeAlignment` and its tables are in the helper's `solver.js`, so the change needs a re-sync even
   though the helper prints no alignment. **Merge susp-os first**, then `./parity.sh --sync` and the helper.

## Left to the builder

Exact spacing and colours of the brackets, the phone-width layout of the card, function names, and how the
suggestion's second `computeAlignment` call is memoised.

## Corrections found while planning (2026-12-29)

Checked against the code; none changes an owner decision.

- **"No printed number changes" holds for the same springs and bars.** Under BALANCE's RANGE target, the build's band moves the bars, so
  the roll moves and camber can shift by 0.1° (OFFROAD does this). A preset brings its own springs, so its camber follows those.
- **Presets reset the alignment today.** `loadPreset` means to keep the live one, but the presets' own defaults overwrite it. This work fixes that.
- **DNA builds** (saved, pasted, and the FACTORY BUILDS cards) are one more place that fills `dr` from `DEF_DR`. They keep STREET's alignment, as they print now.
- **Garage builds are converted where they are read**, not in `migrateEntry`: one rule covers builds with and without a chassis.
- **The "held at the game's range" fix** says "Return to the baseline" only where that clears the limit; otherwise it says to soften the front springs.
- **Beginner's button** ignores adjustments stored from INT or PRO when deciding what a tap does, because Beginner doesn't print them.
