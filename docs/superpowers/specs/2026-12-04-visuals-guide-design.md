# VISUALS guide — design

Status: built, merged in SoloCandy/susp-os#56. Builds on the VISUALS regroup (PR #55, branch `visuals-regroup`);
this work branches from it (`visuals-guide`).

## Intent

VISUALS now answers six tuning questions, each with charts that take some reading: rings,
bands, ticks, hatching, traces. Today the tier guides explain it in passing (INT's VISUALS and
ARB Bias & Visuals steps, PRO's Load Transfer step), a sentence or two each, which is too little
to read the charts and too much for a tour of the whole app. The explanation moves into a
guide of its own, opened from VISUALS, that teaches what each group answers and how to read
each chart on the user's own tune. The tier guides then point to it.

## Goals

- A **VISUALS GUIDE**: a sixth `TUTORIALS` key, `visuals`, rendered by `TutorialPanel`, opened
  only by a **? GUIDE** button in the VISUALS header (INT and PRO, docked, swapped or the phone
  tab).
- **Depth (user's choice): one card per group, plus one per chart that needs reading help.**
- Each card spotlights the live part it describes, on the user's own tune, and ends with what
  to change to move it.
- The tier guides' VISUALS explanation shrinks to a pointer to the ? GUIDE.

## Non-goals

- No new look: same card, font, capitals and spotlight as the other guides.
- No auto-open, no seen flag, no resume, no stored progress. Opt-in, starts at card 1, like the
  LAYOUT guide.
- No new chart behaviour or copy changes in VISUALS itself, beyond a `data-spot` where a card
  needs a target finer than a chart.

## Anti-goals

- A card describing something that isn't on screen (a PRO group in INT, a Forza chart on
  BeamNG, DNA without a link). Those cards are skipped.
- Moving the sidebar or the user's VISUALS state as a side effect of reading the guide.

## Approaches

- **A. A sixth guide built like the LAYOUT guide (chosen).** Own state, own button; steps
  name the group they need open and skip when it isn't shown. Spotlights the real charts.
  Cost: the panel guides learn step skipping.
- B. Run it through the tier-guide machinery (`tutMode`). Skip and progress for free, but
  tangled with tier unlocking, `TUT_END_NOTE` and the stored progress shape. Rejected.
- C. A static "how to read VISUALS" reference like TERMS. Cheap and skimmable, but points at
  nothing and repeats VISUALS.md and the glossary. Rejected.

## Cards

In VISUALS order. **G** = group card (the question, how its answer line reads, which sidebar
sections open it); **C** = chart card. Skip conditions in brackets.

| # | Card | Spot | Must cover |
|---|---|---|---|
| 1 | VISUALS (intro) | none (the card sits by VISUALS) | each header is a question with its answer on the right; editing a section opens the questions it changes; fold, PIN; ⓘ opens TERMS |
| 2 | G · DNA MATCH [no DNA link] | `visuals.dna` | TARGET vs NOW, ✓ / ≠, MODE |
| 3 | G · WHICH WAY WILL IT LEAN? | `visuals.q.lean` | the answer is the balance bar's reading, and why springs and bars set it |
| 4 | C · ROLL SPLIT | `.lean.split` | the divide; springs solid vs bars light; grey NAT and green target ticks; divide right of green → understeer |
| 5 | C · ARB track + ghost rings | `.lean.arb` | rows on one scale; hollow rings = where the derived axle would sit for natural balance (grey) or the target (green) |
| 6 | G · WHERE IS THE GRIP GOING? [not PRO] | `visuals.q.grip` | which axle runs out first; MID / ENTRY / EXIT; BRAKES and DRIVETRAIN set the phase |
| 7 | C · LOAD TRANSFER [not PRO] | `.grip.wheels`, `.grip.table` | bar length = wheel load; FRONT TAKES vs WEIGHT and its colour; LIFT; SPR+ARB is the part the tune moves |
| 8 | C · GRIP USE [not PRO] | `.grip.use` | % of grip in use at the limit; amber last 5%; LIMIT; hatching = braking or drive share; pitch included here, not in the bar |
| 9 | G · HOW DOES IT RIDE AND SETTLE? | `visuals.q.ride` | what the answer reads (settle, overshoot, bump vs rebound) |
| 10 | C · RIDE Hz and ζ tracks | `.ride.hz`, `.ride.damp` | stiffness and damping per axle on one scale; the rings here belong to the lean question |
| 11 | C · DYNAMICS | `.ride.dynamics` | the trace after one bump; settle time; overshoot; RIDE vs ROLL |
| 12 | G · WILL IT BOTTOM OUT? | `visuals.q.bottom` | travel under load and landing; without RIDE HEIGHT → CG it says where to turn it on |
| 13 | C · SAG vs LOAD [no RIDE HEIGHT CG] | `.bottom.sag` | compression against load; the ride height as the bottom-out line |
| 14 | C · LANDING [no RIDE HEIGHT CG] | `.bottom.landing` | the drop, the first stroke against the bump stops; what MED RISK / INTO STOPS mean |
| 15 | G · IS THE TYRE FLAT ON THE ROAD? [BeamNG] | `visuals.q.tyre` | outside tyre camber as the body rolls |
| 16 | C · CAMBER vs ROLL and the strips [BeamNG] | `.tyre.camber`, `.tyre.strips` | where the tyre is flat; each alignment value in its range |

So INT on BeamNG sees 8 cards (10 with RIDE HEIGHT → CG on); PRO on Forza with a DNA link and
CG on sees all 16. Each card's
TERMS chips are the group's `vis-*` entry plus the chart's existing entry (`load-transfer`,
`grip-use`, `sag-vs-load`, `dynamics-chart`, `ride-roll-damping` and so on). Bodies stay within
the length the tier guides already use (under about 390 characters).

## Behaviour (my calls)

- **Opening groups.** A step names its group (`visQ`); the guide opens it. On close, the groups
  return to the open/closed state they had before the guide.
- **Hidden parts.** While the guide runs, VISUALS shows groups and charts the layout hides, as
  tier guides do. This does not use `guideOn`, which also reorders the sidebar; it is a narrower
  flag for VISUALS only.
- **Section tracking** is frozen while the guide runs, as during the other guides.
- **Closes when** VISUALS closes (TUNE ›, the VISUALS switch, another phone tab), the tier
  changes, or the game changes (the card list would change under it). Esc and ✕ as the other
  guides. It cannot run at the same time as another guide: opening one closes the other.
- **Skipping** is evaluated when the guide opens, from tier, game, `dnaLink` and
  `ch.useRideHeightCG`, so the `n / total` count is stable.

## Tier-guide changes

- INT **VISUALS**: says where VISUALS is and what it is for, then "its ? GUIDE explains each
  question and chart"; spotlights the ? GUIDE (`data-spot="vis.guide"`).
- INT **ARB Bias & Visuals** → **ARB Bias**: the VISUALS half goes; spot `arb.bias` only.
- PRO **Load Transfer**: becomes a pointer — PRO adds WHERE IS THE GRIP GOING?, and the
  VISUALS ? GUIDE explains it. Step kept (not removed), so stored tier progress indices hold.

## Docs and tests

TUTORIALS.md (a sixth guide: table, opening, step text quotes), VISUALS.md (the button and the
guide's effect on open groups and hidden parts), CODE_MAP.md (state and spot id), HINTS.md if a
quoted step changes, HISTORY.md (the tier-guide steps that moved). Tests: step skipping per
tier/game/DNA/CG, restore of open groups on close, the guide closing on tier and game change,
and `tests-docs.js` for the quotes.

## Left to the builder

Exact card wording (quoted in TUTORIALS.md and reviewed in the PR), the button's placement in
the header row at each width, and where the card sits on a phone.
