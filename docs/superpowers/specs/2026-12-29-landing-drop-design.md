# The landing drop: what you want the car to handle

Date: 2026-12-29. Status: **draft, waiting for the owner's approval.** Checked against `main` at ca8a8cd.
Amends `2026-12-28-damper-pill-design.md` and the LANDING section of `docs/VISUALS.md` wherever they differ.

## Why

A landing should read the same in the pill, its car, the LANDING chart and the header line. Today "DROP" means two things: the landing
asked for (`physics.landingDrop`) on the pill, and the biggest one the bump catches (`landingDropOf`) on the chart. On one soft tune the
pill said `DROP 4.1 in, Front is 1.9 in short` beside a chart saying `DROP 2.2 in`, front at 100%.

## Owner decisions

1. The drop is the user's intention: the landing they want the car to experience.
2. It is blank until they set it. Nothing is judged against a landing nobody asked for.
3. BUMP MODE → LANDING keeps a drop that is set, and solves bump for it.
4. The 15 review findings are fixed on the same branch.

Everything marked *(my call)* is a detail the owner hasn't ruled on.

## Goals, non-goals, anti-goals

- **Goal:** every view uses one drop, one verdict and the same words.
- **Non-goals:** the landing physics, LANDING's solve, EQUAL CATCH, and the 10–600% range don't change.
- **Anti-goal:** a landing verdict on a tune whose user never set a drop.

## Words

| Word | Means |
|---|---|
| Drop | the landing you ask for. Never a result |
| Takes | the biggest drop an end can land without reaching its bump stops |
| Bump stops | the end of usable travel: ride height less its top 12% |

EQUAL CATCH keeps its name. The DAMPERS table's Catch row becomes **Takes**, printed as a length like everywhere else. *(my call)*

## What you see

| | No ride heights | Drop blank | Drop set |
|---|---|---|---|
| Pill's DROP card | the button to enter ride heights | what each end takes, and **Set a drop** | the drop, and what each end takes against it |
| Pill's amber line and chip | none | none | the least bump that takes the drop at both ends |
| Car | placeholder stance, said in its hint | ▶ for the drop is off | plays the landing; an end that runs out visibly hits its stops |
| LANDING chart | the group's line asking for ride heights | what each end takes, and **Set a drop**, no trace | the landing, against each end's bump stops |
| Header line | `NEEDS RIDE HEIGHT` | SAG's risk only | `LANDING INTO STOPS` if an end runs out, else SAG's risk |

The card with a drop set:

```
DROP 4.1 in                      ▶
              ▼
Front █████   |     takes 2.2 in
Rear  ████████|     takes 3.6 in
Front runs out of travel
```

- The bars and the marker share one scale, in drop height.
- Every view shows this in every BUMP MODE, not only under LANDING.
- `landingStopsOf` stays the one judge, with its half-step rounding allowance. The figures printed are the actual ones, without it.
- The `susp.bumpStops` Risk also covers every BUMP MODE once a drop is set. `damp.landing` stays LANDING's own. *(my call)*
- Amber on a figure still means a Missed flag only.

## Setting it

- A **Drop** box in DAMPERS, in the length unit, shown in every BUMP MODE when ride heights are set. Under LANDING it is today's slider.
  The build's TYPICAL range shows beside it as a guide, never as a value. *(my call)*
- **Set a drop** goes to that box; on the pill it opens on the card itself. With a drop set, the pill's chip and line drag as now.
- Clearing the box makes the drop blank again. Under LANDING it can't be blank, since the solve needs it. *(my call)*
- It stays stored as a % of the RIDE REF. axle's ride height, so it follows the car's size as it does now: raising the car raises the drop.
  *(my call; a fixed height would be a truer intention, but it would change what shared LANDING tunes mean)*

## Switching to LANDING

- **Drop set:** it is kept, and bump moves to take it. The status line says what moved.
- **Drop blank:** LANDING opens on the drop the bump takes now, as today, so no damper moves. That becomes the set drop. *(my call)*
- Leaving LANDING keeps the bump it solved, as today, and keeps the drop.

## Storage

- `landingPct: null` is blank, the way `rideBottomG: null` already is. `physics.landingDrop` is null when it is blank.
- **Share codes:** id 124 stays, with no version change. Codes have always left out a drop of exactly 75%, so:
  - reading: a missing 124 is 75% under LANDING, and blank otherwise;
  - writing: a set drop is always sent, 75% included; a blank one is left out. Older apps read that as 75%, as they do now.
- **Saved tunes** convert once (`FE_SCHEMA` 4): exactly 75% outside LANDING becomes blank. Under LANDING every drop is kept.
  Any other stored value counts as set. Some of those were filled in by the app when LANDING was tried, and can't be told apart.
- **BeamNG helper:** `solver.js` is regenerated. It never writes a drop itself.

## The 15 findings

- **Settled by this design:** the two DROPs, LANDING's caption, the DROP card's margin text, and the guide's LANDING card.
- **The chip's jump** is fixed by dragging from the line's real height.
- **The pill's car and ROCK graph:** clips and graph last as long as the tune needs; the still follows the tune; keys, typing and balance
  buttons play the clip too; the hint is honest without ride heights; the spoken rock-back matches the printed one.
- **The charts:** one front blue, F and R on every readout, one precision for lengths, and a time axis on LANDING.

## Approaches

| | For | Against |
|---|---|---|
| **Blank until set (picked)** | "drop" always means the user's choice; works like ride heights | a new car has no landing to play; blank has to be stored |
| Start from the build's typical drop | always something to show | the app's guess, mostly rated low confidence |
| Keep 75% and judge against it | least work | warns about a landing nobody asked for |

## Done when

- One tune gives the same drop, the same takes figures and the same verdict in the pill, car, chart, header and flags, in every BUMP MODE.
- A blank drop gives no landing verdict anywhere.
- Old LANDING codes and saves print the same dampers as before, including those at exactly 75%.
- Setting 12 in and then picking LANDING still says 12 in.
- Every suite and `../parity.sh` pass, and each state in the table above has been looked at in a browser at phone and desktop widths.
- VISUALS, HINTS, TUTORIALS, SLIDERS, CODEC, PERSISTENCE, PHYSICS, CODE_MAP, KNOWN_ISSUES and HISTORY say what the app now does.
