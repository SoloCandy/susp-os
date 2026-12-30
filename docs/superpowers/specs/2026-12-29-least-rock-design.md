# LEAST ROCK: a rock balance to hold, and a cool zone on the pill

Date: 2026-12-29. Status: **approved by the owner and built.** Checked against `main` at a17149c.

## Why

The pill shows where a car rocks, not where it doesn't, and nothing helps you aim for the calm part. The owner asked for
a cool zone at the lowest rock, "precise, not very obtrusive", and a **locked** target: one that stays held as the car changes.

## What the numbers say

- The lowest rock anywhere on the pill is at the top, about 90% rebound, on all nine setups mapped. An overall target
  would overdamp every car, which is why KNOWN_ISSUES rejects one.
- At a fixed rebound the front/rear split does have a best place, so that is what is held.
- The bare minimum can't be locked. Two low spots trade places near 1.75 / 1.95 Hz, so the split leaps from +30 to +3 for
  0.02 points of rock. Over a sweep of Hz and rebound:

| Rule | Biggest leap per 1% of Hz | Mean rock saved vs an even split |
|---|---|---|
| Bare minimum, to ±30 | 28 | 1.63 points |
| Bare minimum, to ±15 | 13.5 | 1.03 |
| **To ±15, with a pull towards even (picked)** | **2.5** | **0.87** |

Measured on the built solver over every Ride Ref., the biggest leap is 3.7 (45% rebound, 2.5 Hz, SHARED); the table is
FRONT ref. only.

(b on the pill's scale, 50 = double. Bump at 56% of rebound, 2.7 m, 70 mph, FRONT ref.)

At 65% rebound, 1.75 Hz front, rock against an even split: equal Hz 3.9 → 3.3%; rear 1.57 Hz 5.8 → 3.7%; rear 2.10 Hz
0.5%, already lowest.

## Owner decisions

1. The target is locked, not a one-time move.
2. The cool zone is precise and unobtrusive.

Everything else here is *my call*.

## The balance

- A fifth Damping Balance Mode, `least`: **LEAST ROCK** in the standard controls, **ROCK** on the pill. INT and PRO.
- It picks b minimising `rock(b) + 0.006·b²` over ±15, with neither axle's rebound past 100%. Rock is in % of the bump.
  Where the anchor itself is past 100%, the split is even.
- Rebound at the ride reference never moves. More damping stays the user's choice.
- Damping Bias works as in the other modes: 0 is on the target, and an offset moves away from it.
- Bump is what the tune really runs: on SAME it follows the split being tried; on its own balance or CLICKS it stays put.
- Speed is `bumpMphOf`'s, as ROCK prints: Target Speed under FLAT RIDE, else 70 mph.
- Solved again after CO-SOLVE moves the rear Hz, as TIME SYNC is.
- Not offered for BUMP BALANCE: rock is mostly rebound's, and SAME carries bump along.
- Not the default, and no preset, build ◆ or suggestion picks it.

## The pill

- **Cool zone:** the exact 1% contour as a 1 px icy cyan line, with a flat, very faint fill (about 6%) inside. No glow or
  gradient. No label on the pad; the ⓘ explains it.
- The scan is finer than the purple's needs to be: contour points must read 1% ± 0.1 on `rockBackOf`.
- **ROCK line:** a thin cyan line like TIME and FORCE, showing the held split at each height. It is drawn, and can be
  snapped to, only while ROCK is the balance, as HYBRID is.
- Purple and the 10% line don't change. The ROCK card's switch hides purple and the zone; the held line stays.
- Status line, as for any balance: `ROCK: rear rebound 6.4 → 6.9 · ROCK 3.9 → 3.3%`.
- Why text: `The split that rocks least at this damping, without leaning far to one end.`

## Share codes and the helper

- `least` is appended to `DAMP_BAL_MODE_DEC` as index 4 (id 62). No new id. Indices are permanent.
- An older version reads index 4 as STANDARD, so the tune still loads but with STANDARD's split.
- The helper takes it by `./parity.sh --sync`. Merge susp-os first, then the helper.

## Docs

KNOWN_ISSUES (the rejection narrows to an overall target, with the reason), PHYSICS, SLIDERS, CODEC, VISUALS, HINTS, HISTORY,
the glossary, and the comments that say "never a target".

## Checks

- Unit: the solve matches a brute-force search; no leap over 4 per 1% of Hz; neither axle past 100%; the anchor holds on
  every Ride Ref; CO-SOLVE; every bump mode; the 1% contour's accuracy; share-code round trip.
- Every existing mode's printed tune is unchanged.
- Speed: the solve is about 61 scans, 2.6 ms. It must run only under this mode, and a drag must stay smooth.
- In a browser: pill at phone and desktop widths, purple and cyan together, snap, undo. Then `./parity.sh`.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| 1 | A button that moves the split once | No solver or codec change, but it goes stale when the car changes. Turned down by the owner |
| 2 | The pill rewrites Damping Bias whenever the car changes | No codec change, but it works only while the pill is on screen, and fills undo |
| **3** | **A real balance mode (picked)** | Holds everywhere, share codes included. Needs a codec index and a helper sync |

## Not doing

- An overall lowest-rock target, a grade or a flag.
- A settable cap or pull.
