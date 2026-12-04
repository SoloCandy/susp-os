# VISUALS rebuild — value sources and how to draw them

Research for the VISUALS rebuild, not a design. It lists every value the column draws today,
every value the app already computes but doesn't draw, and the mechanics the existing physics
can chart with no new model. Each entry gives the best-practice representation and what
it would take. Nothing here has been approved.

Ground rule from the brief: lose nothing. Every value in part 1 keeps a home in the rebuild,
even when the chart around it changes.

## 1. What VISUALS draws today

| Group | Value sources | Drawn as now | Best representation | Gain |
|---|---|---|---|---|
| DNA MATCH | DNA axis targets, current values, drift flags | table | keep a table: it is a checklist, not a quantity | none needed; restyle only |
| ROLL SPLIT | `mechBalance`, `natMechBalance`, `arbBalTarget`, `rsSpF/R`, `rsAbF/R`, `arbShare`, `rollDeg`, `rollTarget`, `rollClamped` | one split bar, NAT and target ticks, four footer figures | **balance curve** (part 3, A): the split as a point on the curve it actually moves along | shows *why* the divide sits where it does and how far each lever can move it |
| RIDE Hz track | `fHz`, `rHz`, `rearHzClamped`, `HZ_BANDS`, ghost rings (`visGhost`) | dot per axle on a banded track | keep the track; add the **flat-ride target** from `flatRideRearHz` at `fe.targetSpeed` as a marker | the ratio stops being a bare `×1.18` and reads against the target it is solved to |
| ARB track | `arbF`, `arbR`, `lim.arb`, physical N/m in BeamNG | banded track | keep, but bands are 50/75/90% of ceiling, which says "near the limit", not "what it does" | low; fold into the roll-stiffness stack (part 3, B) |
| REBOUND ζ / BUMP ζ tracks | `zetaF/R`, `bumpZetaF/R`, `ZETA_ZONES`, `BUMP_ZETA_ZONES` | two banded tracks, ghost ring for rebound on bump | **damper force–velocity plot** (part 3, D): rebound and bump as two slopes through zero, per axle | the asymmetry and front/rear difference become shape, not two dots on two tracks |
| DYNAMICS · RIDE | Hz, ζ per stroke, `computeOscillation`, `measureSettle`, `cycleResidual` | step-response traces, ±10% band, settle line, neutral ring | keep the step response: it is the right chart. Fix the 1.5 s floor so short settles aren't squashed | add a **pitch view** (part 3, E) beside it |
| DYNAMICS · ROLL | the same, scaled by `√(rsSp/(rsSp+rsAb))` | same chart | keep, label as a comparison index | — |
| DYNAMICS · LANDING | `landingPeakOf`, `landingTraceOf`, `landingCatchDrop`, `BUMP_STOP_ZONE`, ride heights | travel-normalised trace to the bump-stop line | **the model chart for the rebuild**: one question, one verdict line, the answer is where the trace sits against it | keep as is |
| SAG vs LOAD | Hz, ride heights, `rollDeg`, tracks, risk bands | compression vs g, ride-height line, two diagonals | change to a **travel budget bar** per axle: static sag, roll at 1 g, landing peak, left to the bump stops, stacked in one length | the linear lines carry one number each; a stacked bar shows every user of the travel at once, and LANDING's peak joins it |
| ALIGNMENT · CAMBER vs ROLL | static camber, `camberGainOf`, `rollDeg`, target | two lines over roll | keep, but at AUTO it is a straight line to its own target. Show the **contact-patch angle** (camber minus target) instead, so 0 is "flat tyre" | the chart says something when AUTO is on |
| ALIGNMENT · RANGES | `align`, `autoAlign`, `ALIGN_REC`, `ALIGN_GAME`, `align.limit` | five range strips | keep: range strips are the right form for bounded settings | — |
| LOAD TRANSFER | `loadTransferOf` (corner, xfer, elastic vs geometric, out/in, lifts, fore-aft axle loads) | top-down sketch with bars, two tables | top-down sketch stays; replace the tables with the **load-sensitivity curve** (part 3, C), where the four wheel loads sit as dots | shows the cost of the transfer, which is the mechanism the whole balance model runs on |
| GRIP USE | `gripUseOf` per phase: use, lon share, outer/inner, lifts, limit axle | two meters, phase toggle | **friction-circle per axle** (part 3, F): the lateral and longitudinal use as a vector in each axle's circle | ENTRY/EXIT's hatched start becomes a direction, which is what it is |

## 2. Computed but not drawn anywhere in VISUALS

These already exist in `index.html`. Most appear as text in a card or panel.

| Value | Where it lives now | Worth drawing as |
|---|---|---|
| `phaseMargins`: MID (CHAS / SPR / ARB), ENTRY (BRK, PITCH), EXIT (DRIVE, PITCH) | expanded Handling Balance panel (PRO) | **corner timeline** (part 3, G) |
| INT bar lanes: `bBrakeEntry`, `bDiffDecel`, `bDiffAccel`, `bDampBias`, `alignBal` toe/camber | balance bar | the same corner timeline in points, for INT |
| `balanceBand`, `gripNeutralOf`, PHASE target | Balance Guide strip | markers on the balance curve (part 3, A) |
| `damperMetrics`: settle, force share, bump settle, bump force, roll ζ, catch drop; `damperTargets` | DAMPERS table | force share and catch drop on the force–velocity plot; the rest stay in the table |
| `gripBrakeBiasOf` (ideal bias), `entryBrakeBiasFor`, current brake bias | BRAKES card | **ideal brake curve** (part 3, H) |
| `computeDiff` locks, centre split, `idealDriveFOf`, `exitSplitOf` | DRIVETRAIN card | the EXIT side of the corner timeline; AWD split on a drive-share bar against `idealDriveFOf` |
| `balanceEnvelope` flags (`hard` / soft) | FIT? badge | a hatched "model extrapolating" region on the balance curve |
| `coSolveSpCorr`, `coSolveAbCorr`, `coSolveLiftRisk` | CO-SOLVE hint text | two arrows on the balance curve: what springs moved, what bars moved |
| clamp flags: `rollClamped`, `shareClamped`, `mechBalClamped`, `neutralClamped`, `dampingClamped` | amber text in cards | end-stops drawn on whichever chart the clamped value lives on |
| `springF/R`, damper clicks, ARB clicks | tune cards | not charted: these are what you type into the game, the cards are their home |
| chassis: weight, `frontBias`, `cgHeight`, `wheelbase`, tracks, `rollCenterHeight`, `rollMomentOf` | inputs only | a **side and front elevation** of the car to scale, CG and roll centre drawn (part 3, I) |
| tyre fit (`tyreFitOf`: tyre Hz, 1σ, range) | MEASURE / SPRING SPLITS | posterior curve, MEASURE only; not a VISUALS group |

## 3. New charts the existing physics can draw

Each is a sweep of a function that already exists, unless it says otherwise.

**A. Balance curve.** `gripMargin(ch, rs)` swept over the rear roll-stiffness share. X is
the split, Y is grip margin (+ oversteer). Markers on the one curve: NAT, target, current,
grip-neutral (where it crosses 0), the RANGE band as a shaded span, ROLL SPLIT's spring and bar
contributions as two arrows from NAT to current, and the envelope flags as a hatched area.
Replaces ROLL SPLIT's ticks with the thing they are ticks *on*. The curve's slope also shows
how sensitive this car is to bar changes, which nothing in the app shows today.

**B. Roll stiffness stack.** Per axle, one stacked bar: spring roll stiffness + ARB roll
stiffness, with `rollDeg` at the top as the result. Absorbs the ARB track and the shading
inside ROLL SPLIT. Physical bars in BeamNG need no ceiling here.

**C. Tyre load-sensitivity curve.** `fy(Fz)` from `axleGrip`, the hyperbolic curve set by
`TIRE_LOAD_SENS`. Draw a straight reference line, grip ∝ load, under it. Put each axle's
inner and outer wheel load from `loadTransferOf` on the curve as dots joined by a chord; the
chord's midpoint sits below the static point, and that drop is the axle's grip lost to transfer.
This is the textbook picture of why roll stiffness moves balance (Milliken, *Race Car Vehicle
Dynamics*), and it is the model this app runs. The stiffer axle's chord is longer and loses more.

**D. Damper force–velocity plot.** Damping coefficient `c = 2ζ√(k·m)` from Hz, corner mass and ζ,
per stroke. X is shaft velocity (± for rebound / bump), Y is force. Two lines per axle through the
origin, steeper on rebound. This is the format every damper dyno sheet uses. The app's dampers are
linear, so it is two straight segments each; that is honest, and the shape still shows the
bump/rebound ratio and front/rear force share at a glance. Needs a small helper; `solveDampRaw`
already holds the formula.

**E. Pitch over a bump (flat ride).** The front axle hits a bump, the rear hits it
`wheelbase / speed` later. Draw both `computeOscillation` traces with that delay at
`fe.targetSpeed`, which the flat-ride solve already uses. Olley's flat-ride idea is that the
rear catches up with the front so the body stops pitching: the gap between the two traces is the
pitch. The difference trace (front − rear) is the pitch angle over time. No new physics.

**F. Friction circle per axle.** From `gripUseOf`: lateral use and longitudinal use (`lon`)
are the two components, the circle is 100%. One circle per axle, side by side, the vector drawn
for the chosen phase, or all three phases as three points so ENTRY → MID → EXIT reads as a path.
This is the standard representation of combined slip (g-g diagram), scaled per axle since the
model has no μ.

**G. Corner timeline.** ENTRY, MID and EXIT on one horizontal line, balance on the vertical
(grip-margin % in PRO, points in INT), with each term stacked as a labelled step (BRK, PITCH, CHAS,
SPR, ARB, DRIVE, diff, damping, toe). The car's "story" through a corner in one picture, and the
first place VISUALS would show what brakes, diff and damping do to balance.

**H. Ideal brake curve.** `gripBrakeBiasOf(ch, decel)` swept from 0 to about 1.2 g gives the
bias at which both axles lock together; it curves because load moves forward as braking grows.
The current bias is a horizontal line across it. Where the line is above the curve the fronts
lock first (stable); below, the rears lock first. The 0.3 g ENTRY reference is a marker on it.
This is the standard ideal-distribution diagram from brake engineering.

**I. Car elevation.** Side view to scale: wheelbase, CG height, front/rear weight as axle
loads. Front view: tracks, CG, roll centre (`rollCenterHeight`), the roll moment arm between
them, and body roll at 1 g drawn at `rollDeg`. Static context for everything else; no new math.

**J. Ride frequency response (needs new math).** Transmissibility |H(f)| for a linear
quarter-car at each axle's Hz and an average ζ. The peak sits near the ride Hz and its height
is set by damping. This is the standard ride-comfort chart. The app's model uses different ζ
for each stroke, so a single response curve would be an approximation. I'd only add it if
labelled as one.

## 4. Cross-cutting findings

- **One question per chart.** LANDING works because it asks one thing ("does it reach the bump
  stops?") and draws one line to answer against. Every group above can be framed the same way.
- **Draw the curve, not just the point.** Most groups today put a dot on a track. The physics
  gives a curve for nearly every value (balance vs split, grip vs load, bias vs decel), and the
  dot means much more on its curve.
- **Keep the colour grammar.** Front blue, rear orange, NAT grey, target green, amber warning.
  It is documented and tested; the rebuild should keep it whatever else changes.
- **Bands at 0.28 opacity are invisible**, which the review found. Any banded chart that stays
  needs a stronger treatment.
- **Group by question, not by input section.** "How does it turn in?", "How does it ride?",
  "Will it bottom out?", "Where is the grip going?" map better to how a player tunes than the
  sidebar's sections do.

## Sources

- [Tire load sensitivity (Wikipedia)](https://en.wikipedia.org/wiki/Tire_load_sensitivity),
  citing Milliken, *Race Car Vehicle Dynamics*.
- [The ideal brake curve, explained by an engineer (The Autopian)](https://www.theautopian.com/an-engineer-describes-the-ideal-brake-curve-and-why-cars-have-such-vastly-different-brake-sizes/)
- [Quarter-car transmissibility study (Southampton ePrints)](https://eprints.soton.ac.uk/336946/1/CSP15_Final_Paper.pdf)
- [Forza ride frequency calculator thread](https://forums.forza.net/t/ride-frequency-tuning-calculator/90841),
  for what other Forza tools show (spring rates and Hz, no charts).
- The app's own `docs/PHYSICS.md` (Olley's flat-ride rule) and `docs/FORMULAS.md` (grip model).
