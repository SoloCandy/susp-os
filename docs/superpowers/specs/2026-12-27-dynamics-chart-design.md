# DYNAMICS chart: exact curves, a taller card, and a BUMP view

Date: 2026-12-27. Status: built, merged in SoloCandy/susp-os#118, SoloCandy/susp-os#119. Checked against `main` at f5944aa.

## Why

Automation's suspension graph starts the rear trace late, by wheelbase / speed, so you can see whether
the axles come back together. DYNAMICS can't show that, and reviewing it turned up faults of its own:

| Fault | Measured |
|---|---|
| Stiff tunes are squashed left by the 1.5 s minimum window | 3.2 Hz, 70/39: settled at 0.13 s; movement over 2% ends 19% of the way across |
| No time axis | |
| 300-step Euler draws the overshoot small | 12% small at 1.75 Hz, 21% at 3.2 Hz (70/39) |
| That can put an overshoot inside the ±10% band when it isn't, so settle reads about half | 3.2 Hz, 58% rebound: 0.11 s shown, 0.21 s true. MEAS and the ride answer line share it |
| The ±10% label overlaps the traces; the lower half is mostly empty | |
| FLAT RIDE is invisible: both axles start at t = 0 | 70 mph, 2.7 m wheelbase: the rear should start 0.086 s later |

## Owner decisions

1. BUMP is a third view: two delayed curves plus a lean line, with the lean line at the axles' own scale.
2. The whole card is taller, the same height in every view and for every tune.
3. The view buttons sit at the bottom of the card.
4. All views share one time scale for a given tune.
5. Sliders for speed and drop size are a later idea, not part of this.

![The approved look](2026-12-27-dynamics-chart-mockup.png)

The mockup's ROLL assumes the springs do half the roll work.

## Order of work

- **PR 1, chart fixes:** exact curve, time window and axis, taller card, buttons at the bottom.
- **PR 2, BUMP.** It gets its own plan after PR 1 merges.

Both touch code the BeamNG helper slices, so each needs its `solver.js` re-synced. susp-os merges first.

## PR 1: chart fixes

**Exact curve.** ζ switches only where velocity crosses zero, so every stroke is a constant-ζ release from
rest and has a closed form. `computeOscillation` keeps its signature and evaluates that. Settle and the
ride-height crossing are solved from the same strokes, not read off sampled points. Checked against a
fine-step RK4 run over 0.5–6 Hz and 1–200% ζ: the worst difference was under 1e-6 of the bump.

This corrects DYNAMICS, the DAMPERS row's MEAS, the ride answer line and LANDING's tail. The analytic Settle
row, which SETTLE TIME solves against, does not change. No tune output changes.

**Time window.** The longest need of any axle in any view, rounded up to 0.5, 0.75, 1, 2 or 4 s. An axle needs
1.5 / Hz, or 1.1 × its settle time if longer. 1.5 / Hz rather than a count of damped cycles, because a
damped cycle grows without limit near 100% ζ and the scale would jump. LANDING's window uses the same 1.5.
A settle past 4 s still reads `>4.00s`.

**Card.** Top to bottom: title, chart, readouts, buttons.

- The chart is 280 × 180 in every view. The readouts always take the height of three lines, so the card and
  its buttons stay put when the view changes. The mockup gave RIDE a slightly shorter plot instead; that
  only lines up at one card width.
- Height fits the tune: ride height sits low for a well-damped tune and moves up for a bouncy one. Room
  under it is never less than 0.14 of the bump, so the ±10% strip always fits.
- Labelled time ticks. The ±10% label moves to the right edge, above the strip.
- Marks, colours and readouts otherwise stay as they are.

## PR 2: BUMP

- **Tiers:** INT and PRO, where FLAT RIDE is.
- **Curves:** the RIDE curves, with the rear held at its start until its wheel reaches the bump.
- **Lean line:** rear minus front distance to ride height, so positive is nose up. Labelled NOSE UP and
  NOSE DOWN, at the axles' scale. A dashed line shows the same front with the rear at the front's Hz and
  the rear's own ζ; hidden when the two Hz match.
- **Speed:** Target Speed when FLAT RIDE is running, else 70 mph, also at OFF (200). Printed, not set here.
- **Readouts:** `ROCK-BACK 0.3% · EQUAL HZ 2.6%` and `70 MPH · REAR +0.09 S`, in the user's speed unit.
  Plain text, no grade.
- **Rock-back** is the largest swing opposite to the first lean, as a % of the bump. It is measured over a
  fixed span, never the drawn window: a 20/11 tune read 11.6% over 0.75 s and 14.6% over 2 s.
- **Window:** the rear's delay adds to its need, and every view uses the result.

### What BUMP models

The road steps up; each axle is released from rest, one bump height from its new ride height. Up on the
chart is compressed. It leaves out the kick a sharp step sends through the damper (a true step with no
tyre exaggerates it), the tyre, and the coupling between axles through the body. The ⓘ and glossary say so.

Rock-back, 1.75 Hz front, 70 mph, 2.7 m wheelbase:

| ζ | Equal Hz | FLAT RIDE (×1.18) | ×1.5 |
|---|---|---|---|
| 70/39 | 2.6% | 0.4% | 1.9% |
| 55/31 | 7.7% | 2.0% | 4.4% |
| 40/22 | 17.1% | 5.2% | 13.2% |

At 1.75 and 2.5 Hz and 50, 70 and 110 mph, FLAT RIDE always beat equal Hz. It is not always the exact minimum.

## Approaches considered

- **Substeps instead of the exact curve:** 16 per point still drew overshoot up to 2% small and took about
  6 times as long.
- **BUMP as two lines only:** simplest, but at 70/39 FLAT RIDE's effect is hard to see.
- **BUMP as a rocking car:** easy to grasp, but more work, hard to compare, and needs a still version.
- **Lean line enlarged ×6:** the first lean runs off the top and a 2% movement looks large.

## Not doing

- **A total-pitch figure.** It always favours a stiffer rear, even past FLAT RIDE.
- **A target or grade for rock-back.** More damping lowers it too. This is not the rejected least-pitch
  damper mode in KNOWN_ISSUES.
- **Pitch against speed.** There is no dip at Target Speed to see.
- **A rounded bump.** The car rocks back coming down its far side whatever the springs do.

## Later

Sliders for speed and drop size. The model is linear, so drop size would change heights in cm but no shape or
percentage; speed changes both. PR 2 adds this to `docs/IDEAS.md`.
