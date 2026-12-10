# TUNE / INPUT guidance pass: explanations, mode first, build bands, RACE, presets, Beginner — design

Date: 2026-12-09. Status: implemented, all merged to `main` on 2026-12-10. Approved in discussion
with the owner, section by section, and written up here before any code. Each numbered step landed
as its own PR, in order: step 0 in #70; step 1 in #71, #77 (the rest of the mode guide) and #78
(the sliders' EACH END sections); step 2 in #72; step 3 in #73; step 4 in #74; step 5 in #75;
step 6 in #76. #79 then made the EACH END and COMPARE toggles easier to see. Still outstanding:
the BeamNG helper's `../parity.sh --sync` for RACE (share-code id 6), and checking the estimated
bands in game (`docs/KNOWN_ISSUES.md`).

## Intent

The INPUTS sidebar has the right controls, but nothing helps a user pick the right mode, and the
bias sliders are often dragged to their ends to fix a mode that doesn't suit the car. This pass:

1. Explains every setting, and every option of every mode, **side by side**: how the options
   differ, what the driver feels, where each is used and when not to use it, with a
   "Pick this if…" line that steers the user to the right choice before any slider.
2. Makes **mode first, bias second** visible, and suggests a better mode when a bias is doing a
   mode's job by hand.
3. Shows a **typical range per build type** on the input sliders, as guidance only.
4. Applies one direction rule to every slider: **left = understeer / softer, right = oversteer /
   stiffer**.
5. Adds a **RACE** build type, rebuilds the **factory presets** from the same table as the bands,
   and revamps the **Beginner** panel.

## Goals

- Every mode setting has a visible "Pick this if…" line and an expandable COMPARE section.
- Every input slider follows the direction rule, or the exception is written down.
- Typical bands for seven builds, from one table that also holds the presets and Beginner's build
  points. Bands never clamp or change a value.
- RACE as a build type; one factory preset per build.
- Beginner: three numbered steps and four sliders (Stiffness, Balance, Damping, Throttle).
- A mode suggestion under a bias slider when another mode gives the same tune with a much smaller
  bias and there is a reason to prefer it.
- Every saved tune, garage entry and share code loads exactly as it does today.

## Non-goals

- Changing the solver's physics. The only behaviour changes are listed under each step, and none
  touches `solveTune`'s math. The RACE tables and presets are new data, not new formulas.
- Calibrating any estimated band in game. Estimates are marked as such (see "Sources of each
  band") and listed in `docs/KNOWN_ISSUES.md` for later checking.
- Changing the 70% Rebound ζ default (`DEF_FE.reboundZeta`). It sits just above STREET's band;
  that is noted, not fixed, here.
- Pro modes in Beginner. Beginner uses only what needs no calibration: weight, front bias,
  layout and build. CHASSIS, MECH, CO-SOLVE and Balance Target modes need wheelbase and track
  widths or a MEASURE NAT BAL reading, which Beginner does not have.

## Anti-goals

- Locking or clamping a value because it is outside a band.
- Switching a mode automatically.
- A new stored field or localStorage key for anything in this pass except RACE's share-code id.
- Suggesting a mode on a numerical coincidence alone (see step 6).

---

## Step 0 — Direction rule and the five flips

**The rule** (goes into `docs/SLIDERS.md`'s conventions, beside the existing right = OVERSTEER
line):

- A slider that moves the balance: left = understeer, right = oversteer.
- A slider that moves stiffness: left = softer, right = stiffer.
- Where a slider does both, the two must agree (Rear/Front Multiplier already does).
- Exception, written down: the MANUAL diff locks and Centre Split stay 0 → 100 left to right,
  as the game's own menu runs. They follow "right = stiffer" (more lock), even where more lock
  means more understeer (Decel lock, FWD and AWD-front Accel lock).
- Left alone: Target Roll Angle (a number box, not a slider) and PHASE's EXIT Load (its balance
  direction depends on layout).

**The five sliders that run backwards today:**

| Slider | Today | Why it's backwards | Fix |
|---|---|---|---|
| Settle Target (DAMPERS, SETTLE TIME) | 0.10 s left, 1.50 s right | Right is a longer settle: less damping, softer | Draw it reversed: 1.50 s left, 0.10 s right. `SETTLE_ZONES` then read SOFT → PLANTED left to right |
| Character (Beginner) | STABLE left, AGILE right | STABLE has more damping, so stiffer is on the left | Replaced in step 5 by Damping, SOFT ↔ FIRM |
| AUTO Offset (ARB, AUTO) | −75 left, +50 right | Negative = less roll, more bar, so stiffer is on the left | Show it negated (−50 left, +75 right), as Damping Bias already is |
| Decel (BRAKES, Pro, Centre GRIP) | 0.30 g left, 1.50 g right | More decel moves GRIP's bias forward: steadier entry, more understeer | Draw it reversed: 1.50 g left, 0.30 g right |
| Camber F (ALIGNMENT, AUTO) | MORE left, LESS right | More front camber is more front grip, so left is the oversteer side | Flip: LESS left, MORE right. Camber R stays (more rear camber is understeer) |

All five are display only: stored values, the codec and the physics are unchanged, as with the
existing Damping Bias, ENTRY and Target Speed flips. Settle Target and Decel keep their number
box in real units (seconds, g), as Target Speed's box does. AUTO Offset's box holds the slider's
own (negated) number, as the flipped sliders' boxes do; its hint changes to match.

Touches: the five controls in `index.html`, `docs/SLIDERS.md` (the rule and five rows),
`docs/HINTS.md` (any hint quoting "left" / "right"), tutorial text that names a direction for
these, `docs/HISTORY.md`. New test: each slider's intended direction, pinned, so a flip can't
drift back.

## Step 1 (A) — Explanations

### Where they go

- **Always visible:** a "Pick this if…" line under each mode selector, for the option that is
  picked. It replaces the current `MODE_INTENT` line in the same place and style.
- **One tap:** a `COMPARE ▸` toggle under each mode selector, opening inline, staying open until
  closed. It holds what the setting decides, why the mode matters more than the slider under it,
  a short side-by-side table, and one block per option: **Pick this if / Feels like / Typical use
  / Don't use when**.
- **The ⓘ and the glossary** keep the mechanism (how the option calculates).
- **Tiers:** each tier's COMPARE lists only the options it can use; Intermediate gets one line
  naming what Pro adds.
- **One source:** a `MODE_GUIDE` table keyed like `MODE_INTENT`, per setting `{decides, whyMode,
  table, options:{key:{pick, feel, use, avoid}}}`. `docs/HINTS.md` quotes it; a test checks every
  option of every setting has all four parts, as `tests-sections.js` checks `MODE_INTENT` today.
- **MODE NOTES** (a layout switch) hides the line and the toggle, as it hides intent lines now.
- **Sliders** get the same shape: a summary hint plus an expandable section on what each end
  feels like, where it is used, and the point past which the mode is probably wrong. Each slider
  hint carries a phase tag: ENTRY / MID / EXIT / BUMPS / ALL.

Writing rules: compare the options against each other, not each alone. Describe what the driver
notices in specific terms (where in the corner, which end, what the steering or throttle does);
no "more stable". Name real use cases and when not to use each option. Every explanation says the
mode gets the car close and the bias slider is for the last few clicks.

### Settings that get the full treatment

Build Type (seven builds) · ARB Stiffness Mode · ARB Balance Mode · Split Direction · Neutral
Method · Ride Ref. · Stiffness (HZ / BOTTOM G's) · Ride Balance · Rebound Mode · Damping Balance
Mode · Bump Mode · Bump Balance · Alignment Mode · Brakes (RACE / STOCK) · Brake Centre · Diff
Type · Diff Mode · Split Mode · Balance Target (Pro) · CG Height Source · Spring Share AUTO ·
Beginner's Balance modes (KEEP MY CAR / COUNTER MY CAR).

Written and reviewed a section at a time, Build Type and ANTI-ROLL BARS first.

### Which phase each balance slider acts in

Goes into the glossary as the main "versus" explanation between the bias sliders.

| Slider | Acts in | What the driver feels |
|---|---|---|
| ARB Bias, Rear/Front Multiplier | MID | Balance held through the corner |
| Damping Bias | ENTRY, transitions | Which end settles first at turn-in and in quick direction changes; barely moves the mid-corner balance |
| Bump Bias | BUMPS | Which end soaks up a kerb or landing |
| Brake Bias, ENTRY (diff) | ENTRY | Rotation under trail-braking or lift-off |
| EXIT (diff), POWER SPLIT, Exit vs MID | EXIT | Line on throttle: wheelspin against tightening |

### Build Type intent lines

They say what the build changes **in the app**; springs, dampers and bars come from the ★ preset.

- **STREET:** Road and mixed use. Forgiving diff and brakes, mild camber. Pair with ★ STREET for springs and dampers.
- **TRACK:** Road cars on a circuit. More camber and caster than STREET, more lock on power, brakes a little forward.
- **RACE:** Race cars on slicks and aero. The most camber of the grip builds; diff and brakes as TRACK.
- **DRIFT:** Sustained slides. Rear diff near full lock on and off throttle, the most camber, brakes moved back.
- **RALLY:** Loose and mixed surfaces. Softer diff, moderate camber, a calmer balance band.
- **OFFROAD:** Rough ground and jumps. The softest diff, little camber, the most stable balance band.
- **DRAG:** Straight-line launches. Hard lock on power, none off it, near-zero camber, the most rear brake.

### Full draft: ARB Balance Mode

The reference for depth and tone; every other setting follows it. Intermediate sees WEIGHT and
NEUTRAL; Pro adds CHASSIS, MECH and CO-SOLVE. Beginner's KEEP MY CAR / COUNTER MY CAR reuse the
WEIGHT · SAME and WEIGHT · OPPOSITE text.

**Always visible (the picked option's line)**

- **WEIGHT · SAME:** Pick this if you've only entered weight and front bias, or you want the car's own character kept, just sharper.
- **WEIGHT · OPPOSITE:** Pick this if the car's weight is the problem: a nose-heavy car that won't turn, or a tail-heavy one that steps out.
- **NEUTRAL · CANCEL:** Pick this if you set the springs for ride and want the bars to undo the push or pull the springs add.
- **NEUTRAL · EQUAL ROLL:** Pick this if you like the balance your springs give and only want the car flatter.
- **CHASSIS:** Pick this if you've entered real wheelbase and track widths, or taken a MEASURE NAT BAL reading.
- **MECH:** Pick this if you have a specific Mech Balance number and want the bars alone to hit it.
- **CO-SOLVE:** Pick this if MECH runs out of bar to reach your target, or you'd rather share the change with the rear springs.

**COMPARE ▸**

*What this decides.* Your bars resist body roll. How their stiffness is split front to rear
decides which end of the car gives up first in the middle of a corner. Balance Mode picks where
that split *starts*; ARB Bias only trims from there.

*Pick the mode first.* The right mode puts the car near the balance you want before you touch a
slider, and keeps the tune behaving the same when you load it on another car. ARB Bias is for the
last few clicks. If you find yourself dragging it past halfway, the mode is probably wrong for
this car, and the slider can't fix that: under WEIGHT it only reaches 20 points of split either
way.

| Mode | The split starts from | It knows about | Best when |
|---|---|---|---|
| WEIGHT · SAME | the weight split | weight only | nothing measured yet; you like the car as it is |
| WEIGHT · OPPOSITE | the weight split, mirrored | weight only | the car's weight is what you're fighting |
| NEUTRAL · CANCEL | the point where bars undo the springs | your springs | springs chosen for ride, bars for balance |
| NEUTRAL · EQUAL ROLL | the springs' own split | your springs | the springs' balance is already right |
| CHASSIS *(Pro)* | the car's natural balance | geometry, or your NAT BAL reading | the car is measured |
| MECH *(Pro)* | your Mech Balance Target | the target | you have a number to hit, springs stay put |
| CO-SOLVE *(Pro)* | your Mech Balance Target | the target, and moves rear springs | the target is too far for bars alone |

**WEIGHT · SAME** *(default)*

- *Pick this if:* you've only entered weight and front bias, or the car already feels right and you want it rolling less, not behaving differently.
- *Feels like:* the car keeps the balance it was born with, just with less lean. A nose-heavy car still runs wide in long corners: past the apex you're adding steering lock while the car drifts to the outside. A mid- or rear-engined car stays eager to rotate: lifting mid-corner tightens the line quickly. WEIGHT ignores the springs, so a stiffer rear spring (Rear/Front Multiplier above 1) adds its own looseness on top.
- *Typical use:* the first stop on any build. STREET and RALLY front-engined cars, where a mild push is a useful safety margin. Any car you already enjoy.
- *Don't use when:* the car's natural lean is the complaint, such as a FWD hatch that pushes in every corner, or a mid-engined car that snaps when you lift. SAME keeps that lean. Use OPPOSITE instead of pulling ARB Bias to its end.

**WEIGHT · OPPOSITE**

- *Pick this if:* the car's weight distribution is what you're fighting.
- *Feels like:* the bars lean against the heavy end. On a front-heavy car (FWD hatch, front-engined GT) the rear bar becomes the stiffer one: through a long corner the front holds its line instead of washing wide, and lifting off tucks the nose toward the apex. On exit the inside rear wheel may lift off the ground; on FWD that's harmless and is the classic hatchback setup. On a rear-heavy car the front bar becomes the stiffer one: turn-in is a touch slower to bite, but the tail no longer steps out when you lift or crest a rise mid-corner.
- *Typical use:* FWD hatches and front-engined GT cars on STREET, TRACK and RACE; mid- and rear-engined cars that feel nervous.
- *Don't use when:* the car is close to 50/50 (a 55%-front car only goes from 52% to 48% front bar); DRIFT on a rear-heavy car (it fights the rotation you want); a powerful front-engined RWD car, where the stiff rear bar unloads the inside rear on exit so it spins up and steps out on throttle. There, keep OPPOSITE and pull ARB Bias a little left, or add GRIP on the diff's EXIT.

**NEUTRAL · CANCEL**

- *Pick this if:* you chose the springs for how the car rides (a stiffer rear for a level ride over bumps, say) and want the bars to undo the effect that has on balance.
- *Feels like:* the springs set how the car rides bumps and pitches under braking, while the bars take the springs' push or pull back out; the Handling Balance bar's springs-and-bars reading lands at zero. It does not correct the car's own weight lean: a nose-heavy car still pushes. To cancel a stiffer rear spring the bars usually end up strongly front-heavy, often 75–85% front, so the front feels stiff over kerbs and one-wheel bumps and the inside front can feel light in tight corners.
- *Typical use:* FLAT RIDE or a high Rear/Front Multiplier on STREET comfort tunes; any tune where Ride Balance was set for ride feel rather than handling.
- *Don't use when:* the springs are near equal (little to cancel); you want to fix weight lean (use OPPOSITE); RALLY and OFFROAD, where a very stiff front bar makes the front skip over ruts (use the 1-WHEEL stiffness mode to cap the bars).
- *Watch out:* ARB Bias reaches 50 points here, from front-only to rear-only bars, so move it a little at a time.

**NEUTRAL · EQUAL ROLL**

- *Pick this if:* the springs already give the balance you like, and you want the car flatter and quicker to respond without changing it.
- *Feels like:* less body lean and a crisper response to the first bit of steering, but the same end gives up first as with springs alone. Each axle's bar carries the same share of that axle's roll stiffness, so a one-wheel bump feels alike at both ends.
- *Typical use:* TRACK and RACE, once the balance is set with the Rear/Front Multiplier and you only need more roll stiffness.
- *Don't use when:* you don't like the springs' balance (this keeps it exactly); a soft STREET tune where you want the bars to change the handling (they won't).

**CHASSIS** *(Pro)*

- *Pick this if:* you've entered the real wheelbase and track widths, or taken a MEASURE NAT BAL reading, and want WEIGHT's behaviour from the car's true balance.
- *Feels like:* the same as WEIGHT on an ordinary car. It differs where geometry and weight disagree: a wide rear track or wider rear tyres put the centre less loose than WEIGHT would; a narrow rear puts it looser. SAME keeps the car's real character; OPPOSITE counters it.
- *Typical use:* any build once the car is measured; cars on staggered tyres or with track-width upgrades.
- *Don't use when:* you haven't measured or entered geometry. CHASSIS then guesses from defaults and is no better than WEIGHT, only less honest about it.

**MECH** *(Pro)*

- *Pick this if:* you have a specific Mech Balance number, from the Balance Guide, a target mode or another tune, and want the bars alone to hit it while the springs stay as set.
- *Feels like:* the balance lands exactly on the target, as Forza's Mech Balance display reads it. The price is bar stiffness: a target far from the car's natural balance can drive one bar to its limit (1 or 65 clicks in Horizon), and that end then crashes over kerbs and one-wheel bumps. There's no ARB Bias: the target is the dial.
- *Typical use:* calibrated TRACK and RACE cars; matching a known tune.
- *Don't use when:* the car isn't calibrated (the target number means little); the target is far from natural (the bars max out; use CO-SOLVE); loose surfaces, where a maxed bar makes that end skip.

**CO-SOLVE** *(Pro)*

- *Pick this if:* MECH can't reach your target with the bars alone, or you'd rather spread the change between the bars and the rear springs.
- *Feels like:* the bars move less than under MECH, but the rear spring rate moves too, so the ride changes with it. A stiffer rear is busier over bumps, squats less on throttle, and the inside rear can lift in tight corners (the SPRINGS card warns past ×1.20 rear/front). Spring Share sets how much each side carries.
- *Typical use:* RACE cars with targets far from the car's natural balance; any car where MECH reports a bar at its limit.
- *Don't use when:* you tuned the rear springs for ride (CO-SOLVE will move them); the car isn't calibrated; RALLY and OFFROAD, where rear spring rate is part of what keeps the car settled on rough ground.

### Copy fixes found while reading

- Beginner Ride Stiffness's hint and tutorial say "FIRM is the best starting point" for every
  build; replace with the build's own band.
- The glossary's "55–70% typical" for Rebound ζ: replace with a pointer to the build bands.
- `docs/SLIDERS.md` and ARB Share's hint call 20–30% "typical sport"; presets and DNA seeds run
  5–15%. Replace with the build bands.
- ARB Bias's ends read FRONT HEAVY / REAR HEAVY where the other balance sliders read UNDERSTEER /
  OVERSTEER. Direction is right; align the words.

Touches: `MODE_GUIDE` and the COMPARE toggle in `index.html` (`OptionSeg`'s intent line, and the
Build Type `Toggle`, which has none today), every hint string listed, `GLOSSARY`,
`docs/HINTS.md`, `tests/tests-docs.js` anchors, `tests/tests-sections.js` (every option covered),
`docs/CODE_MAP.md` (the new table and component), `docs/TUTORIALS.md` where tutorial text is
rewritten.

## Step 2 (C) — Typical bands per build

### How they're drawn

- One table, `BUILD_TYPICAL[slider][build] = [lo, hi]`, with a source comment on each row (C, D
  or E, below).
- `SliderTrack` gets a `typical` prop: a thin bracket under the track labelled `TYPICAL · TRACK`,
  separate from the zones the slider already has (Ride Stiffness's SOFT / ROAD / FIRM / RACE,
  Rebound ζ's, Settle Target's, Bump ζ's). Quieter than the zones.
- Bump Ratio's single `TYPICAL 40–65%` zone (`BUMP_RATIO_ZONES`) is replaced by the build band.
- Bands show only in the mode they were made for: ARB Bias's band under WEIGHT and CHASSIS only;
  each ARB stiffness slider only under its own Stiffness Mode.
- The screen-reader value adds "inside typical" or "outside typical".
- **BeamNG:** the bands built on Hz (Stiffness, Rear / Avg Stiffness, Bottom-Out g) are hidden
  until there is BeamNG calibration data. The rest show.
- Guidance only: no stored field, no codec change, no clamp.

### Sources of each band

- **C** — anchored on values in the code: presets, DNA archetype seeds, defaults, code tables.
- **D** — worked out from code values.
- **E** — an estimate made in this pass; listed in `docs/KNOWN_ISSUES.md` to check in game.
- **R** — from the research below.

### The table

Slider units throughout: positive = right / oversteer; Damping Bias positive = REAR; AUTO Offset
in its **stored** sign (the slider shows it negated after step 0). "—" = no band for that build.

| Slider | STREET | TRACK | RACE | DRIFT | RALLY | OFFROAD | DRAG | Src |
|---|---|---|---|---|---|---|---|---|
| Ride Stiffness Hz (Beginner Stiffness) | 1.6–2.3 | 2.2–2.8 | 2.8–3.8 | 1.8–2.6 | 1.3–1.9 | 0.8–1.3 | 1.4–2.2 | C (presets 2.20 / 2.50 / 3.20 / 1.80 / 1.55 / 0.90; DNA GT3 3.30), widths E; DRAG E |
| Rear/Front Multiplier × | 1.05–1.20 | 0.98–1.12 | 0.90–1.05 | 1.15–1.35 | 0.98–1.10 | 0.95–1.08 | 0.85–1.00 | C (presets 1.15 / 1.05 / 0.92 / 1.30 / 1.05 / 1.00; DNA 0.96–1.225); DRAG E |
| ARB Bias / Beginner Balance (WEIGHT) | −20..0 | −10..+10 | −10..+10 | +10..+40 | −25..−5 | −30..−10 | — | D (order from `BALANCE_BAND_MARGINS`: OFFROAD < RALLY < STREET < TRACK < DRIFT), numbers E |
| ARB Share % | 10–20 | 10–25 | 5–20 | 10–25 | 5–12 | 0–8 | — | C (default 15, RALLY 8, X COUNTRY 5, DNA 4.5–12.5) + E |
| Target Roll ° (box: band in its hint, not drawn) | 1.5–2.5 | 1.2–2.0 | 0.6–1.2 | 1.0–2.0 | 2.0–3.5 | 3.0–5.0 | — | C (default 1.8, TRACK 1.5, MOTORSPT 0.8) + E |
| AUTO Offset % (stored sign) | −10..+10 | −20..0 | −40..−15 | −20..+10 | 0..+30 | +20..+50 | — | E (default 0) |
| ARB Stiffness BASIC % | 30–55 | 40–65 | 55–85 | 40–70 | 15–40 | 5–25 | — | E (default 50) |
| One-Wheel Coupling % | 8–15 | 12–25 | 20–35 | 10–25 | 5–10 | 2–8 | — | C (`docs/SLIDERS.md`: default 10, gravel 5–10, tarmac up to 30) + E |
| Rebound ζ % | 30–60 | 40–60 | 55–75 | 50–70 | 45–65 | 30–50 | 30–60 | R + C (presets 30.3 / 36.6 / 45.8 / 60 / 58 / 40.7; DNA 39–57.5) |
| Settle Target s | 0.50–0.90 | 0.35–0.60 | 0.20–0.40 | 0.35–0.60 | 0.50–0.80 | 0.80–1.30 | 0.40–0.80 | C (authored targets 0.55 / 0.40 / 0.25 / 1.00) + E |
| Bump Ratio % | 45–60 | 50–65 | 55–70 | 38–50 | 35–48 | 30–45 | 40–60 | C (presets 52 / 58 / 64 / 40 / 38 / 38; DNA 39–63); DRAG E |
| Bump ζ % (INDEPENDENT) | 15–30 | 20–38 | 30–50 | 20–35 | 16–30 | 10–22 | 15–30 | D (rebound band × bump ratio band, rounded inward) |
| Damping Bias (+ = REAR) | −10..+5 | −10..+5 | −15..0 | −20..+10 | 0..+10 | −10..+5 | +10..+30 | C (presets 0 / −5 / −10 / −18 / +5 / −5; DNA −10..+10); DRAG R |
| Bump Bias | mirrors Damping Bias | | | | | | | — |
| Drop % (LANDING) | — | — | — | — | 60–150 | 120–400 | — | E (default 75) |
| Bottom-Out g | 2.3–3.0 | 2.8–3.6 | 3.2–4.5 | 2.5–3.5 | 2.3–3.2 | 1.8–2.8 | — | D (preset Hz with assumed ride heights), low confidence |
| Brake Bias shift | −3..+2 | −2..+3 | −2..+3 | 0..+5 | −2..+4 | −3..+2 | — | E (the centre already includes the build's offset) |
| Decel g (GRIP) | 0.9–1.2 | 0.9–1.2 | 1.1–1.5 | 0.6–1.0 | 0.5–0.8 | 0.4–0.7 | — | E (default 1.0) |
| Entry vs MID % | −2..0 | −1..+1 | −1..+1 | +1..+4 | 0..+2 | −2..0 | — | E |
| EXIT / Beginner Throttle | −15..0 | 0..+10 | 0..+15 | FWD/AWD +10..+30; RWD — | −10..+5 | −10..+5 | −20..0 | C (presets −10 / +5 / +10 / +22 / −5 / 0; DNA −5..+20) + E |
| ENTRY | −15..0 | −5..+5 | −5..+10 | +10..+25 | +5..+20 | −5..+10 | — | C (presets −10 / 0 / +5 / +18 / +15 / 0; DNA −5..+15) |
| EXIT — FRONT AXLE (AWD) | −10..0 | −5..+5 | −5..+5 | 0..+15 | −5..+10 | −10..0 | — | E |
| Exit vs MID % | −2..0 | −1..+1 | −1..+1 | +2..+6 | 0..+3 | −2..+1 | — | E |
| Balance Offset, Mech Balance Target (NATURAL, MANUAL) — Pro | the build's RANGE band, per chassis | | | | | | | C (`balanceBandOf`, drawn in every target mode, not only RANGE) |

DRAG has bands only on Stiffness, the spring ratio, the dampers and EXIT, as decided.

Beginner's Damping slider band is the Rebound ζ band converted through its mapping (step 5).

**No band, and why:**

- POWER SPLIT and Centre Split: the REC point already moves with the build.
- The five ALIGNMENT intent sliders: AUTO already varies by build; a band would count it twice.
- MANUAL diff locks: already banded per diff type (`DIFF_TYPE_RANGES`), and diff type follows build.
- Target Speed (depends on Hz; a hint tied to Ride Stiffness instead), Independent Hz (from
  Ride Stiffness × Multiplier), Front Weight Bias (a measured value), Spring Share and EXIT Load
  (they change how, not what).

### Research behind the Rebound ζ bands

The app's damping is linear: one ζ for slow and fast suspension movement. Real race dampers are
firmer at low speed than high speed, so a published figure carries over only roughly. Most
published figures don't say which stroke they mean, and rebound runs above a quoted average
(rebound to bump about 1.5:1 to 3:1).

| Discipline | Published guidance | Quality |
|---|---|---|
| Road cars | Textbooks: ζ 0.2–0.3 for comfort. Milliken: 0.45 for best road-holding on a compact car | Good |
| Circuit racing | 0.65–0.70 race-car baseline, low damper speed. Student racing (FSAE): 0.5–0.7 | Medium (an OptimumG talk transcript) |
| Rally | No number. High rebound needed for clean landings; firmer at low damper speed than high on gravel | Weak |
| Off-road | No number. Softer rebound than bump, so wheels drop back fast | Weak |
| Drift | No number. Set up toward understeer, broken loose with power | Weak |
| Drag | No ζ. Soft front rebound so the nose rises and weight moves back; rear depends on track prep | Good on direction |

Consequences recorded here:

- ★ TRACK (36.6%) and MOTORSPT (45.8%) sit below their new bands. Step 4 re-sets both.
- DRIFT's Damping Bias at FRONT −18 is kept: it matches the "toward understeer" view. Its band
  is wide (−20..+10) until tried in game.
- DRAG's Damping Bias gets a REAR band (+10..+30): the research is about the split, not the level.
- The 70% Rebound ζ default sits just above STREET's 30–60%. Left alone (see non-goals).

Sources:
[Understanding Dampers (OptimumG transcript)](https://www.scribd.com/doc/264095247/Understanding-Dampers) ·
[DN Damper Work Book](https://www.scribd.com/document/505142385/DN-Damper-Work-Book-1) ·
[eng-tips: damping ratio (Milliken 0.45)](https://www.eng-tips.com/viewthread.cfm?qid=471668) ·
[f1technical: road car damping ratios](https://f1technical.net/forum/viewtopic.php?p=717379) ·
[Politecnico di Torino thesis (rally landings)](https://webthesis.biblio.polito.it/32366/1/tesi.pdf) ·
[Autosport forum: damper curves](https://forums.autosport.com/topic/106159-specifying-damper-curves) ·
[Classic Motorsports: over-damping](https://classicmotorsports.com/forum/grm/suspension-gurus-what-happens-when-you-over-dampen/191553/page1) ·
[Pro-Touring: critical damping](https://www.pro-touring.com/threads/47645-Critical-damping) ·
[Dragzine: front shock tuning with QA1](https://www.dragzine.com/?p=10045) ·
[Penske: drag shock setup](https://www.penskeshocks.com/blog/top-tips-for-drag-racing-shocks-setup) ·
[Penske: drag suspension issues](https://www.penskeshocks.com/blog/top-5-issues-impacting-your-drag-racing-suspension-performance) ·
[GTPlanet: drift dampers](https://www.gtplanet.net/forum/threads/drift-how-to-tune-dampers.388852/latest) ·
[GTPlanet: Camaro drift setup](https://www.gtplanet.net/forum/threads/need-help-chervolete-camaro-z28-302.88785/latest)

Touches: `BUILD_TYPICAL`, `SliderTrack` / `FeelSlider` / `Field` (`typical` prop), every
slider listed, `docs/SLIDERS.md` (a TYPICAL section and the per-slider rows), `docs/VISUALS.md`
(the marker style), `docs/CODE_MAP.md`, `docs/KNOWN_ISSUES.md` (every E and low-confidence D),
`docs/HISTORY.md`. New `tests/tests-typical.js`: every build × slider covered or explicitly "—";
`lo < hi`; every band inside its slider's range.

## Step 3 (E) — RACE build type

TRACK now means a road car on a circuit; RACE means slicks, aero and a race car. TRACK is the one
build whose bands were too wide to guide (2.4–3.3 Hz across two presets), and the research
splits it the same way.

- **Share code:** `BUILD_ENC.race = 6`, appended to `BUILD_DEC`. Ids are permanent
  (`docs/CODEC.md`).
- **Tables keyed by build:** RACE copies TRACK everywhere — toe (`toeFByBuild`, `toeRByBuild`),
  caster base, the FWD and RWD diff bases, `AWD_LOCK_BASE`, `AWD_SPLIT_BIAS` (18), the brake
  offset (+3), `BALANCE_BAND_MARGINS` for all three layouts, `recommendedDiffType` (race) —
  **except camber**: `optimalCamber` −2.0° against TRACK's −1.5° (E: slicks run more camber).
- **Labels and copy:** `BUILD_LABEL`, the build buttons in Beginner and Intermediate,
  `HIDE_OPTS['build.type']`, the glossary, the Build Type intent line and COMPARE entry.
- **Existing tunes:** a saved `track` stays `track`, and TRACK's tables are untouched, so no saved
  tune moves. Only TRACK's drawn bands get narrower.
- **Older readers:** an older app tab, or an un-synced helper, reads id 6 through `sanitizeTune`'s
  fallback as STREET. Said in `docs/CODEC.md`.
- **Balance band test:** `tests/tests-balance.js` property 5 (builds in rotation order) needs RACE
  placed; equal to TRACK passes "never further toward understeer".
- **Helper:** the codec and these tables are in the helper's generated `solver.js`, and the
  helper passes the build to `solveTune`. Run `./parity.sh --sync` from the manager folder and
  commit the regenerated `solver.js` in `beamng-helper`, per the manager's rule 1.

Touches: `index.html` (the tables, codec, labels), `docs/CODEC.md`, `docs/ALIGNMENT.md`,
`docs/FORMULAS.md` (diff and brake per build), `docs/PHYSICS.md` (Balance Guide RANGE band),
`docs/PRESETS.md`, `docs/SLIDERS.md`, `docs/HISTORY.md`, the helper's `solver.js`.

## Step 4 (F) — Factory preset revamp

### Problems with today's six

1. DRAG has no preset (its ★ points at TRACK); TRACK has two (TRACK, MOTORSPT).
2. Values outside the new bands: ★ TRACK's rebound ζ 36.6% (band 40–60); MOTORSPT's 45.8% (RACE
   band 55–75).
3. A preset loads differently in Beginner than in Intermediate: `loadPreset` forces ARB AUTO and
   zeroes Damping Bias in Beginner, so TRACK, MOTORSPT, RALLY and X COUNTRY lose their ARB mode
   and five presets lose their damping split. ★ TRACK at 2.5 Hz under AUTO with no offset leaves
   almost no bar budget.
4. Inert values: DRIFT's EXIT +22 does nothing on RWD (the rear accel lock already sits at
   `DRIFT_LOCK_MAX`); DRIFT's `diffRearAccel` / `diffRearDecel` (65 / 15) apply only under MANUAL,
   and the preset is AUTO.
5. **Bug, FWD:** presets store `diffBiasExit` as one raw number, but the EXIT slider flips it on
   FWD. ★ STREET's EXIT (stored −10, meant as GRIP) loads as LOOSE on a FWD car.
6. MOTORSPT and X COUNTRY don't match the build names; `PRESET_DESC` lines are vague.

### The revamp

- **One preset per build, named after it:** STREET (slot 1), TRACK (2), RALLY (3), DRIFT (4),
  RACE (5, was MOTORSPT), OFFROAD (6, was X COUNTRY), DRAG (7, new).
  `BUILD_PRESET_MAP = {street:[1], track:[2], rally:[3], drift:[4], race:[5], offroad:[6], drag:[7]}`.
- **Built from the band table.** Each preset's values are chosen inside its build's bands, and
  they are Beginner's build points (step 5). A test checks every preset value lies inside its
  build's band.
- **Same tune in every tier.** Every preset uses ARB AUTO with an AUTO Offset (negative offsets
  give stiff-sprung builds their bars back: at 2.8 Hz an offset of −30% leaves bars about 22% of
  roll stiffness) and STANDARD damping balance, so Beginner's forced modes change nothing.
  Whether Beginner should keep zeroing a preset's Damping Bias is settled in step 5.
- **No inert values.** DRIFT drops its MANUAL locks and its RWD-inert EXIT.
- **EXIT stored as intent.** Presets store EXIT in slider terms; `loadPreset` converts it for the
  layout (negated on FWD), as DNA's apply does (`dnaNeg`).
- **Clearer `PRESET_DESC`** in the style of the build intent lines.

### The trap to avoid

The one-time migration guarded by `suspos_builds_migrated_v1` decides whether an old browser's
preset slots (`suspos_saves_v9`) were customised by comparing them to `PRESET_SAVES`. Changing
the presets would make untouched old slots look customised and import them into MY BUILDS. Keep a
frozen copy of today's six presets (`LEGACY_PRESET_SAVES_V9`) for that comparison only, recorded
in `docs/CODE_MAP.md`'s intentionally-retained legacy section.

Saved tunes are unaffected: a preset is copied when loaded, and garage saves are copies.

Touches: `PRESET_SAVES`, `PRESET_DESC`, `BUILD_PRESET_MAP`, `loadPreset`, the migration effect,
`docs/PRESETS.md`, `docs/CODE_MAP.md`, `docs/HISTORY.md`, `docs/TUTORIALS.md` (the first Beginner
step names the presets), the preset-in-band test.

## Step 5 (D) — Beginner revamp

### What's wrong today

1. Build Type doesn't touch the suspension; only the ★ preset carries it, and nothing on the
   Beginner panel points there.
2. Character runs backwards, only reaches rebound ζ 45–95% (three presets load pinned at AGILE,
   `docs/KNOWN_ISSUES.md`), and moves Bump Ratio against rebound.
3. Ride Stiffness says FIRM is the best start for every build.
4. Balance's centre is labelled NEUTRAL, but it splits the bars by weight, so the car keeps its
   own lean (a nose-heavy car still understeers there), and the Beginner bar reads about +6 at
   that point on every car.
5. **Bug:** Balance's spring half depends on how the slider is moved, not where it ends. Each
   step's change to `rearHzMult` is rounded to 0.01 and lost: arrow keys or a slow drag from 0 to
   +50 leave it at 1.20; one jump gives 1.25.
6. On stiff tunes Balance's bar half does nothing: above about 2.5 Hz, ARB AUTO sizes the bars
   to their floor, so moving the split changes nothing (NET range ±9.7 at 1.2 Hz, ±5.0 at 1.75,
   0.0 at 2.8).
7. Beginner already applies EXIT and ENTRY from presets or Intermediate without showing them.
8. Switching to Beginner rewrites the ARB and damping balance modes, Damping Bias, Bump Bias and
   Ride Balance (deliberate, `docs/HISTORY.md`), without saying so.

### The new panel

**1 · YOUR CAR** — Layout, Weight, Front Weight Bias (unchanged).

**2 · WHAT IT'S FOR** — Build Type, with its intent line. **USE ALL** loads the ★ preset for the
build in one undoable step; the build points on the sliders below are that preset's values.
Picking a build moves nothing by itself.

**3 · FEEL** — four sliders, each with its build's band and a clickable build point (clicking a
labelled point already sets a slider to it):

| Slider | Ends | Acts in | Writes |
|---|---|---|---|
| **Stiffness** (was Ride Stiffness) | SOFT ↔ STIFF | ALL | `fe.rideStiffness`, as today |
| **Balance** | UNDERSTEER ↔ OVERSTEER | MID | `fe.arbBias` and `fe.rearHzMult` |
| **Damping** (was Character) | SOFT ↔ FIRM | ENTRY, BUMPS | `fe.reboundZeta` only |
| **Throttle** (new) | GRIP ↔ LOOSE | EXIT | `dr.diffBiasExit`, with the FWD flip EXIT uses |

**Balance:**

- Two modes, weight only, from fields that already exist:
  - **KEEP MY CAR** (default): WEIGHT with SAME (`arbSplitOpposite:false`). The bars follow
    the weight split; the car keeps its character.
  - **COUNTER MY CAR**: WEIGHT with OPPOSITE (`arbSplitOpposite:true`). The bars lean against
    the heavy end. Intermediate shows the same choice as Split Direction.
- The centre point is labelled **YOUR CAR**; the readout is relative: MORE UNDERSTEER / AS THE
  CAR / MORE OVERSTEER.
- **Springs at ±12%:** `rearHzMult = base × (1 + 0.0024·c)`, applied as
  `new = old × (1 + 0.0024·c) / (1 + 0.0024·prevC)` and rounded to 0.0001, so the same position
  always gives the same ratio and returning to centre restores the base. Clamped to 0.50–3.00 as
  today; at a clamp the round trip can't be exact. Fixed reach, chosen over a reach that grows as
  the bars run out.
- Above about 2.5 Hz the mode choice greys out with "Bars at minimum: springs carry Balance."

**Damping:** `reboundZeta = 60 + 0.7·v` for v in −50..+50, so ζ 25–95%, centred on 60% (the
app's FASTEST SETTLE point). Every build band and preset fits; the 70% default reads +14. Bump
Ratio is left where it is, so bump firms up with rebound. AGILE and STABLE move into the hint.
Closes the Character item in `docs/KNOWN_ISSUES.md`.

**Throttle:** readout MORE TRACTION / AS BUILT / MORE ROTATION. On RWD DRIFT the right half does
nothing (the lock is at its cap): the readout says MAX LOCK and that stretch is drawn dimmed. With
a MANUAL diff left over from Pro it is disabled with "Diff set by hand in Pro."

**Notes Beginner adds:**

- A one-line note when ENTRY isn't 0: "Entry lock −10 STABLE, set in Intermediate."
- A one-line note when switching into Beginner: "Beginner uses simple damping and balance modes; ↩
  to restore." First check that ↩ really restores them; if not, that is a separate fix.

**Kept:** zone ids `layout-build`, `build-type`, `weight`, `ride-stiffness`, `balance`,
`character` (only labels change), so the tutorial and layout code that target them keep working.
New zone id `throttle`. No codec or stored-field change.

Touches: the Beginner block in `index.html`, the Beginner lock effect, `loadPreset`'s Beginner
branch, the glossary (`ride-stiffness`, `balance-slider`, `character`, a new Throttle entry),
`docs/SLIDERS.md` (Beginner table), `docs/TUTORIALS.md` (the Beginner tour and "What each tier
adds"), `docs/HINTS.md`, `docs/KNOWN_ISSUES.md`, `docs/HISTORY.md`, `docs/CODE_MAP.md` (the zone
id).

## Step 6 — Mode suggestions

Replaces the generic "far from centre" nudge. When a user's bias is doing by hand what another
mode does by itself, a faint line under the bias slider points to that mode.

### When a suggestion appears

All three must hold:

1. **The numbers match.** The other mode gives the same output the bias controls (the front/rear
   bar split, the damping split, the brake %) with its own bias within ±10, and at most half the
   user's current bias. The user's bias is at least ±20.
2. **There's a reason to switch.** The pair is in the table below.
3. **The mode is available.** In this tier, and for CHASSIS only when the car is calibrated.
   MECH and CO-SOLVE are never suggested.

| Setting | User's situation | Suggest | Why it's better |
|---|---|---|---|
| ARB Balance Mode / Beginner Balance | SAME, bias pushed toward the car's light end | OPPOSITE / COUNTER MY CAR | Leans against the weight by itself, and on another car |
| | OPPOSITE, bias pushed back toward the heavy end | SAME / KEEP MY CAR | The bias is undoing what OPPOSITE adds |
| | WEIGHT, spring ratio well away from ×1, bias pushed against the springs | NEUTRAL · CANCEL | Undoes the springs by itself, and keeps up when they change |
| Damping Balance Mode | STANDARD, bias near what TIME SYNC gives at 0 | TIME SYNC | Follows the spring ratio |
| | STANDARD, bias near what EQUAL FORCE gives at 0 | EQUAL FORCE | Follows weight and springs |
| Bump Balance | the same pairs with Bump Bias | | |
| Brake Centre (Pro) | REC plus a shift landing near GRIP | GRIP | Follows braking load and grip |
| Balance Target (Pro) | NATURAL or RANGE offset landing near another mode's anchor | that mode | Its anchor follows the car |

Never suggested: a Build Type (it changes alignment, diff and brakes too), CHASSIS on an
uncalibrated car, MECH, CO-SOLVE, or a mode the tier lacks.

### Evidence from the solver

On WEIGHT · SAME with springs at 1.75 Hz and rear ×1.15:

| Car | User's setting | Same bar split under |
|---|---|---|
| Front-engine RWD, 60% front | SAME +50 | OPPOSITE 0 |
| FWD hatch, 63% | SAME +50 | OPPOSITE −15 |
| Mid-engine, 44% | SAME −25 | OPPOSITE +5 |
| Every car tested | SAME −50 | CANCEL about −2 (a coincidence: excluded by rule 2) |

TIME SYNC at 0 equals STANDARD at about −13 on every car (it depends only on the spring ratio);
EQUAL FORCE at 0 ranges from STANDARD −32 to +48 with weight split.

### How it behaves

- One faint line in the hint colour, for example "≈ OPPOSITE at 0 · leans against the weight on
  its own · USE". No icon, no amber.
- **USE** switches the mode and sets the new mode's bias to the value that keeps the printed tune
  (a search like `switchSeed`'s, checked with `printedTuneKey`). One ↩ undoes it. If no value
  holds the tune exactly, the line says how many output values would move.
- The ordinary mode buttons are unchanged: clicking one still shows that mode's effect.
- **✕** hides a suggestion until the bias moves 10 or more, or the mode changes. Session only:
  no new storage.
- MODE NOTES hides it.
- Cost: the ARB check is about 20 solves per candidate, run only when the bias is past ±20 and
  after the slider settles. Damping and brakes are closed-form.

Touches: a suggestion finder per setting (pure, beside `switchSeed`), a `suggest` line under the
bias sliders, `docs/HINTS.md`, `docs/SLIDERS.md`, `docs/CODE_MAP.md`, `docs/HISTORY.md`. Tests:
each pair finds the expected match; USE keeps `printedTuneKey` exactly; SAME −50 produces no
CANCEL suggestion.

---

## Bugs found, separate from the design

| Bug | Fixed in |
|---|---|
| Beginner Balance's spring half lost to 0.01 rounding: arrow keys and slow drags never move `rearHzMult` | Step 5 |
| Presets store EXIT raw, so ★ STREET's GRIP loads as LOOSE on FWD | Step 4 |
| RWD DRIFT: EXIT's right half does nothing (rear accel lock already at `DRIFT_LOCK_MAX`); the DRIFT preset's +22 is inert | Step 4 (preset); step 5 (Throttle shows it) |
| Five sliders run against the direction rule | Step 0 |

## Verification, every step

- Every suite: `f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]`
- `node tests/tests-docs.js` after each docs change.
- `node tests/browser/smoke.mjs` (every tier and game renders).
- A look in the browser for every UI change: each flipped slider, the COMPARE sections, the
  bands in all three games, the Beginner panel at all four layouts.
- `../parity.sh` before finishing each step; `../parity.sh --sync` and the helper commit for
  step 3.
- `/code-review` on each PR before merging.
