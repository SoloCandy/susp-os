# The landing drop: bump, read as a landing

Date: 2026-12-29. Status: built, merged in SoloCandy/susp-os#125. Checked against `main` at ca8a8cd.
Amends `2026-12-28-damper-pill-design.md` (its amber drop line and chip go) and the LANDING section of `docs/VISUALS.md`.
Clickable mockup: `2026-12-29-landing-drop-mockup.html`, beside this file.

## Why

A landing should read the same in the pill, its car, the LANDING chart and the header line. Today "DROP" means two things: a stored
landing (`physics.landingDrop`) on the pill, and the biggest one the bump catches (`landingDropOf`) on the chart. Outside LANDING the
pill's amber line looks like a control, but dragging it moves no damper, only a number nothing else uses.

Bump and drop are one dial read two ways. Bump sets the landing the car catches; a drop asked for sets the bump.

## Owner decisions

1. **Every landing visual shows what the current bump does.** While the mode stays put, only a change to the car or its dampers moves them.
2. **They play one fixed landing in every bump mode**, so more bump hits the stops later and softer, then opens a gap below them. An end that
   catches under 100% visibly bottoms out.
3. **The amber line goes, and the drop is printed on B.** Under LANDING, B drags the drop. In other modes it drags bump and prints what it catches.
4. Each unit has one job: **% is always a drop, a length is always suspension movement.**
5. The LANDING chart is one trace per end on a shared clock, drawn as a hit from below that pushes the wheel up.
6. The 15 review findings are fixed on the same branch.

Decisions 1 to 3 replace two earlier ones: a drop that is blank until set, and LANDING keeping a drop set elsewhere.
Everything marked *(my call)* is a detail the owner hasn't ruled on.

## Goals, non-goals, anti-goals

- **Goal:** every view shows the same landing, the same figures and the same words.
- **Non-goals:** LANDING's solve, EQUAL CATCH, the 10–600% range, saved tunes and share codes don't change.
- **Anti-goal:** a control that looks like it changes the car and doesn't.

## Words and units

| Word | Means |
|---|---|
| Test landing | the one hit every view plays, 100% |
| Drop | the landing you ask for. Only exists under LANDING |
| Catches | the biggest landing an end absorbs without passing its bump stops |
| Bump stops | the end of usable travel: ride height less its top 12% |
| Bottoms out | an end reaches its stops on the landing played |
| Risk | SAG's figure: how much cornering and road load an end holds before its stops. Not about landings |

"Catches" is the app's word already (the Catch row, EQUAL CATCH, the flags), so nothing is renamed. "Test landing", not "standard", because
STANDARD is a balance mode. *(my call)*

- **%** is a drop, and both ends use the same base, the RIDE REF. axle's ride height (SHARED: the average), so they compare directly.
- **Inches or cm** are movement: ride height, sag, compression, bump stops.
- **One exception:** LANDING's Drop control prints the height too, `75% · 4.1 in`, to picture the jump while choosing.
- **Speed**, in the app's speed unit, is only how fast an end hits its stops.
- **No % of travel** anywhere. *(my call)*
- **Texts that break these rules today:** `susp.bumpStops` ("to 138% of its travel" becomes how fast it hits), `damp.landing` and the
  Catch row's tooltip (both print drops as lengths too), and the TYPICAL label, which guides a landing.

## The landing shown

Every view plays the same one:

- **In every bump mode, LANDING included:** a drop of 100%, as high as the RIDE REF. axle's ride height, on every build. Printed as
  `Test landing 100%`. So `catches 39%` bottoms out and `catches 120%` doesn't: the figure on B is the verdict.
- **LANDING's drop** sets bump and is judged in words under the test landing, `Your 75% drop: caught`. It isn't played. *(my call)*

Because the landing never changes, more bump always reads the same way: an end hits its stops later and slower, then clears them, then
leaves a growing gap. Playing the drop under LANDING hid that, since a firmer bump came with a bigger landing.

Bottoming out on the test landing is a reading, since nobody asked for that landing: it raises no flag and no pill warning. A missed drop
does. *(my call)*

Rejected: the middle of the build's TYPICAL range (street 120%, race 310%). The line between catching it and bottoming out would move with
the build, and most of those ranges are low confidence. They stay as a guide behind the card's bars.

Rejected: playing the biggest landing the bump catches. The weaker end then always peaks exactly at its stops, so bump never seems to change
the travel used.

**One judge, in every mode:** `landingStopsOf`, no longer LANDING's alone. An end within half a damper step of the test landing, or of
LANDING's drop, catches it and prints that figure, so an end that prints under 100% always bottoms out on the test landing and one that prints 100% never
does. *(my call)*

## What you see

| | No ride heights | RATIO and the other bump modes | LANDING |
|---|---|---|---|
| B on the pill | no figure | `catches 39%`; dragging moves bump | `drop 75%`; dragging moves the drop, and bump follows |
| Pill's card | the button to enter ride heights | the test landing, and what each end catches of it | the same, and whether the drop is caught |
| Car | placeholder stance, said in its hint | plays the test landing; an end that runs out visibly hits its stops | the same |
| LANDING chart | the group's line asking for ride heights | the test landing | the same, and whether the drop is caught |
| Header line | `NEEDS RIDE HEIGHT` | SAG's risk and the catch, `F MED RISK · CATCHES 39%` | `F MISSES 220% DROP` if an end can't catch the drop, else the same two |

- The card's bars sit on a fixed scale that only steps up (200, 400, 600%), so they move when bump does. A line marks the landing
  played, and the build's TYPICAL range is shaded behind. *(my call)*
- The header gives both figures because the group answers for both: a stiff car on soft bump is `LOW RISK · CATCHES 82%`, and `LOW RISK`
  alone would contradict a chart that says it bottoms out. *(my call)*
- B's figure, and the header's, is the lower of the two ends. A catch past 600% prints as it is and fills its bar.
- `LANDING INTO STOPS` goes: beside a test landing that clears its stops it would read as a contradiction. `susp.bumpStops` names the drop in
  its title for the same reason. *(my call)*
- The pill's card is titled for the landing played. It stops being a layer button, since there is no line to show or hide; a stored layer
  setting is ignored.
- Letting go of B plays the landing; letting go of R plays the bump, whose rock-back is rebound's. *(my call)*
- `susp.bumpStops` and `damp.landing` stay LANDING's own, as today. Amber on a figure still means a Missed flag only.

## The LANDING chart

Two plots stacked, front over rear, on one time axis and one height scale. Each is one end taking the landing as a single hit, which is
what the landing maths already is: at ride height, then given the drop's speed at once.

- **Height** is the wheel's travel up from ride height. Only two heights are named: ride height, and the bump stops with how far up they are
  (`Bump stops, 4.9 in up`). No numbered scale and no grid.
- **Time** starts at the hit, labelled `Hit`. The line runs flat at ride height before it. The window is a fixed 0.6 s, where the hit
  happens, so a later hit is further right on every tune. The clip plays on past it.
- **The hit** is a plain arrow from below, always the same size.
- **Bottoming out:** the line ends its climb in a burst on the stops, marked `BOTTOMS OUT` and bigger for a faster hit, then falls away from
  them. The stops are taken to absorb the speed that is left, so it comes back as if let go from there. That is an assumption, not
  something measured in game. *(my call)*
- **The scale** comes from ride height alone, with the stops always near the top, so the peak itself drops as bump goes up.
- **While B is dragged** the line and peak it started from stay as a faint dotted one, until the clip after it ends. Typing a value leaves one
  too. *(my call)*
- **Over each plot:** what that end catches in %, and `hits its stops at 2.1 mph`, `just reaches its stops` or `1.0 in to spare`. *(my call)*
- **At the left** a wheel on its spring shares the height scale, under a fixed body, and meets the body
  when it bottoms out. On the pill's car the body jolts and a `STOPS` tag stays over that wheel until the clip ends.
- **▶** plays the pill's car, the wheels and a marker on each line on one clock. The same button is on the pill's card and the chart, since
  a phone can't show both at once. Reduced motion shows the deepest moment of the end nearest its stops instead. *(my call)*
- The pill's car drops its body onto wheels that stay on the road; the chart holds the body and moves the wheel. Same squeeze, and up for
  compression is what the chart draws today.

Considered: travel bars (quickest to read, but no motion or bounce), the car frozen at its lowest point (repeats the pill's car), and both
ends on one plot (two sets of stops and ride heights a few pixels apart).

## Switching modes

As today. LANDING opens on the drop the RIDE REF. axle's bump catches now, so bump stays put and the views don't change; leaving it keeps the bump it solved,
except that BUMP RATIO stops at 100% of rebound, so a firmer bump comes down to rebound and the status line says so. If the
other end is the weaker one, LANDING can open with that end short, and says so. A bump that catches under 10% still firms up on the way in
(KNOWN_ISSUES).

## Storage

Nothing changes: `landingPct` keeps its default, share-code id 124 and its saved form. It is read under LANDING only
(EQUAL CATCH, the other reader, exists only there). `landingDropOf` returns the test landing in every mode, and the pill reads it too instead of
`physics.landingDrop`. It is in the BeamNG helper's slice, so `solver.js` is regenerated; no damper changes.

## The 15 findings

- **Settled by this design:** the two DROPs, LANDING's caption, the chip's jump, the DROP card's margin text, and the guide's LANDING card.
- **The pill's car and ROCK graph:** clips and graph last as long as the tune needs; the still follows the tune; keys, typing and balance
  buttons play the clip too; the hint is honest without ride heights; the spoken rock-back matches the printed one.
- **The charts:** one front blue, F and R on every readout, one precision for lengths, and a labelled time axis on LANDING.

## Approaches

| | For | Against |
|---|---|---|
| **The drop on B, a fixed 100% landing played everywhere (picked)** | one dial; bump visibly changes the travel used; nothing new to store | RATIO can't warn that a landing you wanted isn't met |
| Drop blank until set, amber line as a target | keeps that warning | looks like a control and moves no damper; blank has to be stored |
| Start from the build's typical drop | always a target | the app's guess, mostly rated low confidence |
| Keep 75% and judge against it | least work | warns about a landing nobody asked for |

## Done when

- One tune gives the same landing and the same catch figures in the pill, car, chart and DAMPERS table, in every BUMP MODE.
- In every mode, more bump makes an end hit its stops later and slower, or widens the gap below them, on scales that hold still, and B's figure, the card, the car and the chart change together.
- An end that prints under 100% bottoms out on the chart and the car, and one that prints 100% or more doesn't.
- The test landing raises no flag or pill warning on any build, and the header never says less than the chart.
- Switching bump modes moves no damper that it doesn't move today.
- The chart, its wheels and the pill's car reach the stops at the same moment while ▶ plays.
- Old saves and codes print the same dampers as before.
- No drop prints as a length outside LANDING's Drop control, and no movement prints as a %.
- Every suite and `../parity.sh` pass, and each state in the table above has been looked at in a browser at phone and desktop widths.
- VISUALS, HINTS, TUTORIALS, SLIDERS, PHYSICS, CODE_MAP, KNOWN_ISSUES and HISTORY say what the app now does.
