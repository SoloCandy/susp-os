# MANUAL springs and dampers: design

Date: 2026-12-27. Status: built, merged in SoloCandy/susp-os#115. Plan: `docs/superpowers/plans/2026-12-27-manual-springs-dampers.md`. Checked against `main` at 6866b95.

## Summary

Bars (MAN) and alignment (MANUAL) can already hold the numbers typed into the game. Springs and
dampers cannot: they are always worked out from a frequency and a damping percentage. This adds a
**MANUAL** choice to three existing controls:

```
RIDE      Stiffness     HZ · BOTTOM G's · MANUAL           Front 400    Rear 300 lb/in
DAMPERS   Rebound Mode  CHARACTER · SETTLE TIME · MANUAL   Front 6.0    Rear 4.0
          Bump Mode     BUMP RATIO · INDEPENDENT · LANDING · MANUAL
                                                           Front 3.6    Rear 2.4
```

The three are independent, so MANUAL springs can sit under CHARACTER dampers and so on.

**Why:** a tune copied from the game keeps the game's numbers, can be adjusted a click at a time, and
decodes with nothing lost. **The trade:** MANUAL values do not follow the car. HZ and CHARACTER stay
the defaults.

**No existing tune, build or share code may change.** Every printed value with MANUAL off is identical
before and after.

## Owner decisions

1. MANUAL springs and dampers are added, in their own spec.
2. Built after the DECODE import fixes and before the new DECODE window, so LOAD CODE's chooser is
   built once, around the final modes.

Everything below was approved with this spec.

## What each MANUAL does

### Springs

- Front and rear rates, in the UNITS spring unit; BeamNG types the menu value in N/m.
- Frequency, bottom-out g, roll stiffness and balance are read from those springs. Hz stays visible.
- Ride Balance and the stiffness slider hide, since both axles are set. The stored mode is kept.
- **MECH and CO-SOLVE.** Ride Balance MECH and ARB Balance CO-SOLVE solve springs, so neither runs.
  CO-SOLVE is read as WEIGHT and its button is off, as under MAN bars today. ARB Balance MECH still
  works: it moves the bars around your springs.
- Ride Ref. stays, because SETTLE TIME, LANDING and the damper balance modes use it. Changing it moves
  no spring.
- Rates outside 0.5–6 Hz are allowed. The solver gave finite results from 0.3 to 9 Hz in all three
  games.
- The Stiffness control now always shows. Today it hides without ride heights, since BOTTOM G's was its
  only alternative; that button stays greyed until they are entered.

### Rebound

- Front and rear clicks (0.1 steps, 1 to the game's maximum), or N/m/s in BeamNG.
- Each axle is held to the game's range on its own. The other modes scale the pair together to keep
  its ratio, which would change a number you typed.
- Damping Balance Mode and Damping Bias hide: front and rear are both set.
- ζ and settle time are still shown per axle.

### Bump

- The same as rebound, and Bump Balance and Bump Bias hide.
- Bump above rebound is allowed, and FLAGS treats it as it does now.

### Rebound MANUAL with bump in another mode

| Bump Mode | Result |
|---|---|
| BUMP RATIO | that percentage of each axle's own rebound |
| INDEPENDENT, LANDING | the anchor as now; with Bump Balance SAME, split front/rear in your rebound's ratio |

Bump Balance's own modes work as they do today.

## Switching

- **Into MANUAL:** starts from the values on screen, so nothing moves.
- **Out of MANUAL:** the new mode is seeded to hold the same tune, as mode switches do now. Where it
  can't (springs outside 0.5–6 Hz, or a split beyond 2:1), it lands as close as it can.
- **Springs to HZ:** if the stored Ride Balance can't hold both springs, it becomes INDEPENDENT, or
  MULTIPLIER when Ride Ref. is SHARED: the rule a Ride Ref. switch already follows.
- **Weight, bias or tyre edits:** MANUAL numbers stay; Hz and ζ move.
- **Horizon ↔ Motorsport:** clicks stay, held to the new game's maximum (20 / 40).
- **Forza ↔ BeamNG:** 1 click is 1,000 N/m/s, so dampers convert exactly, then round to the new game's
  step. Springs are stored in one unit for every game and need no conversion.
- **BeamNG motion ratios and JBEAM ADJUST:** like MAN bars, the value is stored at the wheel, so editing
  these moves the menu number and keeps the car's behaviour.
- **Presets and factory builds** replace MANUAL with their own modes.

## Tiers

INT and PRO. Beginner has no mode controls, so switching into it (or loading a MANUAL tune there) turns
the values into HZ, MULTIPLIER, CHARACTER and BUMP RATIO. Beginner already uses one damping bias of 0,
so an uneven damper split is lost, as it is today; the existing Beginner note names what changed and ↩
restores it.

## Storage and share codes

| Field | New value or id |
|---|---|
| `rideStiffMode` (id 63) | `man`, enum index 2 |
| `dampCharMode` (id 51) | `man`, enum index 2 |
| `dampingMode` (id 11) | `man`, enum index 3 |
| `rideManF`, `rideManR` | ids 131, 132: lb/in at the wheel |
| `rebManF`, `rebManR` | ids 133, 134: clicks, or N/m/s in BeamNG |
| `bumpManF`, `bumpManR` | ids 135, 136: the same |

- Ids are permanent. 131 is the next free one today; recheck when building.
- No version bump: old codes read as before.
- An app version from before this change reads MANUAL as HZ / CHARACTER / BUMP RATIO. So that such a
  reader gets a close tune, not a stale one, the code also carries the equivalent stored values of those
  modes. They cannot always be exact.
- The springs belong to the SPRINGS part and the dampers to DAMPERS. A part taken without the game mode
  converts its dampers, as MAN bars do.

## LOAD CODE matching

- **MANUAL is offered as an option** on STIFFNESS, REBOUND and BUMP, set to do on your car what the tune
  did on the sender's.
- **A MANUAL code on a different car** shows AS SENT with the fit it really gives, usually ~ or ✗, next
  to the modes that do match.
- **A picked MANUAL hides the row below it** (RIDE BALANCE, damper BALANCE, BUMP BALANCE), since there is
  nothing left to choose. The same goes for ARB BALANCE under MAN bars, which today shows an
  unavailable option reading "not in your game".
- The solve budget in `tests-match.js` still holds.

## Everywhere else modes are listed

- **Layouts:** HIDE and HOLD entries for the six values. Holding a mode holds its values' meaning too.
- **FLAGS:** a MANUAL value outside the game's range, and existing ζ, bump-over-rebound and click flags,
  read from the result.
- **Mode guide, COMPARE, hints and glossary:** a line for each: what it is for, and that it does not
  follow the car.
- **Mode suggestions and build nudges:** never suggest MANUAL, the existing rule for ARB.
- **Garage, backup and undo:** no change beyond the new fields.
- **BeamNG helper:** the solver, codec and markers it reads change. Re-extract with
  `./parity.sh --sync`. Merge susp-os first, then the helper.

## Approaches considered

- **A. A MANUAL option in each existing control. Chosen.** Same pattern as bars and alignment, and each
  group can be mixed.
- **B. One MANUAL TUNE switch for the whole car.** Simple to explain, but it would drop bars and
  alignment that already have their own, and forbid useful mixes.
- **C. Type over the output cards, back-solving Hz and ζ.** No new modes, but the numbers would still
  move with the car, and the old limits would remain.

## Order of work

1. **Solver and storage:** modes, fields, ids, Beginner's conversion, unit crossing. Then the helper sync.
2. **Controls:** sidebar, switching, layouts, flags, guide text.
3. **LOAD CODE matching.**

1 and 2 ship together, so no code can hold a mode the app has no control for.

## Tests

- With MANUAL off, a fixed set of tunes prints identically before and after.
- Typed values print back exactly in every game, on every Ride Ref., with each group MANUAL alone and
  all together.
- Weight and bias edits leave MANUAL numbers alone.
- Into and out of MANUAL holds the printed tune wherever the target mode can.
- Forza → BeamNG → Forza returns the same clicks within a step.
- CO-SOLVE or MECH stored under MANUAL springs moves nothing.
- Share codes round-trip; old codes are unchanged.
- Matching: a MANUAL tune on the same car is ✓ throughout; on another car the MANUAL option is ✓.
- Beginner: a MANUAL tune lands on working controls.
- Browser: each control at INT and PRO, all three games, 375 px.
- `./parity.sh`.

Docs in the same commits: SLIDERS, PHYSICS, CODEC, PERSISTENCE, HINTS, CODE_MAP, HISTORY, and TUTORIALS'
"What each tier adds".

## Not included

Limits on spring rates per car (the game's range differs by car and the app doesn't know it), a MANUAL
for brakes, and any change to MAN bars.
