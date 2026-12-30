# VISUALS — the readout column

VISUALS is a peer of the inputs and the tune output: a docked column between them on a
wide screen, or a view that swaps with the tune cards on a narrower one. It holds the app's
graphs in one place and opens the ones that fit whichever input section is being edited.
This file documents what each group draws: its scale, its bands, what every marker
and colour means, and which `tune` / `physics` fields it reads. It is the reference
for anyone changing a chart, and for anyone answering "what is that ring?".

The math the charts plot lives in [PHYSICS.md](PHYSICS.md); this file links to it
rather than restating it. Where a chart makes a presentation choice the physics does
not force — a band edge, a colour, an axis limit — the reason is given here.

`tests-docs.js` checks the numbers this file states that the code also holds: the ζ
zones, the settle band, and the ARB bands. The prose is not checked.

## The container

- **Where:** `visualsPanel` in `App`, one `<div id="zone-visuals">` with a header row and a
  scrolling body (`data-vis-box`) that renders `visualsBody()`. The header's **VISUALS**
  button opens and closes it: in the desktop header's INPUTS · VISUALS switch, and on a
  phone as the bottom tab bar's **VISUALS** tab. Where it goes depends on the window width against `VIS_COL_MIN`:
  - **At or above `VIS_COL_MIN`** (1200 px): a docked column between the sidebar and the
    output panel, 360–420 px wide (`visColW`). It is a flex sibling, so the output gets
    narrower rather than being covered. Open or closed is remembered (`visUI.dock`).
  - **Below it**: the column would leave the output about 300 px, so VISUALS swaps with the
    tune cards inside the output panel instead (`visView`, session-only, so a reload always
    lands on the tune). The balance bar stays under it. Its header has **TUNE ›** to swap
    back, except on a phone, where it is one of four tab-bar views (INPUTS · VISUALS · TUNE ·
    GARAGE) and every switch is one tap; see [CODE_MAP.md](CODE_MAP.md#phone-views).
  Neither home changes the sidebar's size, so the inputs keep their scroll position.
- **Hidden** in BEG (`uiMode==='beginner'`), and while the active layout hides the whole
  `visuals` section (the layout panel's VISUALS tab, or the header's HIDE / SHOW in the edit
  view). Single groups hide the same way (`visuals.q.*`), and so does each chart inside a group
  (`VisPart`, `visuals.q.<group>.<part>`), from the panel only. Layouts stored with the retired
  per-mechanism ids come back with them mapped (`migrateVisHidden`): a hidden old group becomes
  its charts' new ids, never a new group, since no new group holds the same set. A guide step that focuses
  `visuals` shows it whatever VIS says (`visTut`); on a phone only when no sidebar section
  shares the step, since the INPUTS view would cover it.
- **Which groups are open** follows the sidebar. Opening a section opens its groups
  (`VIS_FOR_SEC`, filtered by `visAvail`: the gates in the table below, and not hidden in the
  edit view); collapsing it closes them again, unless another open section or a pin still
  wants them. Groups a section doesn't name are left alone, so one opened by its own header
  stays until that header closes it; a header click toggles only its own group. When VISUALS
  appears (a load, or VIS pressed) it matches the sections already open. Opening BRAKES also
  turns the grip group's phase to ENTRY, DRIVETRAIN to EXIT. Nothing moves during a guide.

  | Section | Groups |
  |---|---|
  | ANTI-ROLL BARS | lean, grip |
  | RIDE (springs) | lean, ride, bottom |
  | DAMPERS | ride, bottom |
  | CHASSIS | bottom, grip |
  | BUILD | lean |
  | BALANCE | lean, grip |
  | BRAKES, DRIVETRAIN | grip |
  | ALIGNMENT | tyre |

  Each section opens the questions its controls change, not the charts that draw it: stiffening a
  bar moves the balance and the grip, so ANTI-ROLL BARS opens those two.

- **? GUIDE**, in the header beside ✕ / TUNE › (and on the phone's VISUALS tab), opens the VISUALS
  guide, a card per question and per chart that lights each on the reader's own tune; it is not
  shown in the edit view. While it runs, each card opens its group, the section tracking below sits
  out, and groups and charts the layout hides are shown; closing it puts every group back open or
  folded as it was. It closes with VISUALS. See [TUTORIALS.md](TUTORIALS.md#visuals-guide).
- **PIN**, on every group header, takes that group out of the section tracking: it opens and
  closes only from its own header, so no section opening or collapsing moves it, and one
  collapsed by hand stays collapsed (a pinned WHERE IS THE GRIP GOING? keeps its phase too). Pinning opens it.
  Pins are remembered (`visUI.pins`, [PERSISTENCE.md](PERSISTENCE.md)); open/closed is not, so
  pinned groups open the first time VISUALS appears in a session and are left alone after. Pins
  of the retired groups carry over once (`repairVisUI`): RIDE · ROLL · DAMPING pins lean and ride,
  DYNAMICS ride and bottom, SAG bottom, ALIGNMENT tyre, LOAD TRANSFER and GRIP USE grip.
- The section label beside the title names the section last opened or touched (`activeSec`). A
  control pinned to MY CONTROLS counts for its home section; MY CONTROLS itself never does.
- **Groups**, in order, each answering one tuning question, with its own collapse key on `open`:

| Group | `open` key | Hide id | Shown when |
|---|---|---|---|
| [WHICH WAY WILL IT LEAN?](#which-way-will-it-lean) | `visLean` | `visuals.q.lean` | always |
| [WHERE IS THE GRIP GOING?](#where-is-the-grip-going) | `visGrip` | `visuals.q.grip` | PRO (`uiMode==='pro'`) |
| [HOW DOES IT RIDE AND SETTLE?](#how-does-it-ride-and-settle) | `visRide` | `visuals.q.ride` | always |
| [WILL IT BOTTOM OUT?](#will-it-bottom-out) | `visBottom` | `visuals.q.bottom` | always; its charts need both ride heights (`hasRideHeights(ch)`), and without them one line says where to enter them |
| [IS THE TYRE FLAT ON THE ROAD?](#is-the-tyre-flat-on-the-road) | `visTyre` | `visuals.q.tyre` | a Forza game mode (`!physMode`) |

Every group header is a `VisQHeader`: the question and an ⓘ that says how its answer is read and
opens the group's `vis-*` glossary entry, then its **answer line**
right-aligned, ▲/▼ and PIN. The answer shows open or folded, so a folded column reads as a list of answers; on a narrow
column it wraps under the question whole. Inside a group each chart keeps its title as a
`VisSub` row, with its ⓘ. The groups replaced per-mechanism ones (RIDE · ROLL · DAMPING, DYNAMICS,
SAG vs LOAD, ALIGNMENT, LOAD TRANSFER, GRIP USE); see [HISTORY.md](HISTORY.md).

### Answer lines

Each reads the figure its charts or the balance bar already show, through one helper under the
`── VISUALS: answer lines ──` banner, so the line and the chart can't disagree. Capitals, at most
about four words and a figure. Amber only for a Missed flag, so only the tyre line has any.

| Group | Reads | Says | Amber |
|---|---|---|---|
| lean | the balance bar's MID headline figure, `hbVal` (`visLeanAnswer`, through `balWord`) | `NEUTRAL`, or PUSH / LOOSE (STRONG past the strong band) and the figure: `LOOSE +1.2%` in PRO, `PUSH −4 PTS` in INT | never |
| grip | `gripUseOf` at the group's phase (`visGripAnswer`) | `{PHASE} · EVEN` when the axle with grip to spare has under 2% of it, else `{PHASE} · FRONT FIRST · R 12% SPARE` | never |
| ride | the DYNAMICS RIDE trace's settle (`traceSettle`, `visRideAnswer`) | `SETTLES 0.71 S`, the slower axle; `>4.00 S` when one runs past the window; adds `· BUMP > REB` when bump crosses above rebound (`dampZetasOf`, the DAMPERS table's 0.5-point margin) | never |
| bottom | SAG's risk (`bottomGOf`, `bottomRiskOf`) and what the weaker end catches on the test landing (`landingViewOf`), both in `visBottomAnswer`: the group answers for both, and either alone could contradict the other's chart | `F MED RISK · CATCHES 39%`, `LOW RISK · CATCHES 120%`, `R BOTTOMS · CATCHES 39%`; the axle with the lower bottom-out g, front on a tie. Under BUMP MODE LANDING a drop an end misses takes their place, `F MISSES 220% DROP` (no letter when both do), exactly when `damp.landing` or `susp.bumpStops` is up; `BOTTOMS` still comes first. `NEEDS RIDE HEIGHT` without ride heights | never |
| tyre | CAMBER vs ROLL's `dyn` figures against `computeAlignment`'s target (`visTyreAnswer`) | `ON TARGET` within 0.25° on both axles, else the worse, `F 0.6° OFF`; under TERRAIN, which aims at rest, `TERRAIN · F −2.6° at roll` | any `align.limit` value |

**Colours.** Front is blue and rear is orange throughout. The ROLL SPLIT and the
tracks and SAG vs LOAD use `#60a5fa` / `#fb923c` (`VIS_COL_F`/`VIS_COL_R`, which SAG's
local `COL_F`/`COL_R` alias); DYNAMICS uses a lighter sky blue, `#38bdf8`, for the front
trace. Grey `#94a3b8` means the chassis's **natural** balance and green `#4ade80` the
**Balance Target**, in every group that shows either. Amber `#f59e0b` on a figure means a Missed flag names it, and
nothing else: a near-limit value, a Risk, a Check and a plain reading such as a lifted wheel are
neutral. Bands and labels that belong to a chart's scale keep theirs: SAG vs LOAD's risk bands, the
ARB track's top band, GRIP USE's last 5%, LANDING's BUMP STOPS zone and labels.

These and the app's other meaning-colours are named once, under the `── colour meanings ──`
banner in `index.html`, and used everywhere rather than retyped:

| Constant | Colour | Means |
|---|---|---|
| `C_OS` | orange `#f97316` | oversteer, a + balance figure (the MECH Δ colour) |
| `C_US` | blue `#60a5fa` | understeer, a − balance figure |
| `C_WARN` | amber `#f59e0b` | on a tune figure or a filled badge (`FlagBadge`), a Missed flag; on a chart's scale, the end to stay out of; elsewhere (storage, garage, Tune Check) a warning. Risk and Check badges are grey outlines |
| `C_CAUTION` | yellow `#eab308` | a caution a step short of a warning (SAG vs LOAD's MED risk) |
| `C_ERR` | light red `#f87171` | an error or hard failure (bottomed out, bad input) |
| `C_GOOD` | green `#4ade80` | in range, matched, target met |
| `C_TAG` | grey `#94a3b8` | a neutral category tag (ROAD, MED…) |
| `CAT_RAMP` | greys `#72829a` → `#e2e8f0` | an ordered scale with no good/bad meaning: soft → stiff, low → high. Its first step is `T_FAINT`'s value, since the ramp colours text tags (SOFT, BOUNCY, OFF) too |
| `T_MUTED` / `T_FAINT` | `#7c8aa0` / `#72829a` | secondary text (hints, units, sub-headers) / the dimmest text allowed (separators, sub-labels, unlit options, toolbar buttons) |

Every text grey clears 4.5:1 (WCAG AA) on the panels text sits on, `#020617`, `#0a0f1a` and
`#0f172a`: `T_MUTED` is 5.8:1 / 5.5:1 / 5.1:1, `T_FAINT` 5.2:1 / 4.9:1 / 4.6:1. Neither does on a
`#1e293b` fill (4.2:1 and 3.7:1), so text on one uses `#94a3b8` (5.7:1). Text is made quieter by
colour, never by `opacity`, which takes it under the floor: the LOAD TRANSFER table's reference
rows were 2.5:1 at 0.55. The CSS rules `.tbtn`, `.lp-head`, `.lp-seg button`, `.lp-opt.off` and
`.num::placeholder`, and the pre-React loading and error screens, repeat `T_FAINT`'s hex because
CSS can't read the constant. `#334155` and `#475569` are border and fill colours only. The
guide's 12% dimming of the zones it is not showing is exempt: it marks them as not part of the
step, not as something to read.

Red is no longer a balance colour, so a large oversteer number doesn't read as a fault.
Character axes that are neither balance nor good/bad — RESPONSE, the Balance Guide's
FOOTPRINT tag, spring and damper categories, diff lock amount — use `C_TAG` and
`CAT_RAMP`. Front blue (`VIS_COL_F`) is the same hex as `C_US` but means *front axle*; the
two never share a chart element. No text anywhere is smaller than 10 px on screen: SVG
labels are sized in viewBox units so they reach 10 px at the narrowest sidebar (about
1:1 on a 375 px phone).

## WHICH WAY WILL IT LEAN?


The whole car's roll split, then the ARB track. The tracks (this one, and the ride group's RIDE Hz
and ζ) put front and rear as rows on one shared scale per quantity, compared by position, every
value printed. They replaced three arc dials (`SpringDial`, `ArbDial`, `DampingDial`) whose values
showed only on hover; see
[HISTORY.md](HISTORY.md#changed--visuals-dials-replaced-by-the-ride--roll--damping-tracks).

The render IIFE computes `mechBal = tune.mechBalance`, falling back to the raw
roll-stiffness rear fraction `(rsSpR+rsAbR)/total` when that is null, so the card
still draws.

Components (module scope, under the `── VISUALS: ride · roll · damping tracks ──`
banner): `VisRollSplit`, `VisSuspTracks` (its `parts` prop picks the tracks: `['arb']` here,
`['hz','damp']` in the ride group, both fed `suspTrackProps()`), the shared `VisTrack` row
renderer, and the `visGhost` helper. Parts: `visuals.q.lean.split`, `visuals.q.lean.arb`.

### ROLL SPLIT (`VisRollSplit`)

One horizontal bar, front on the left and rear on the right.

- **Divide:** at `1 − mechBal`, the display-space rear fraction that the MECH BALANCE
  strip plots, so the divide sits exactly where that strip's CUR does. Header prints
  `F nn · R nn`.
- **Shading within each end:** solid (opacity 0.85) = springs, light (0.35) = ARBs,
  each as a share *of that end* (`rsSpF/(rsSpF+rsAbF)` and the rear equivalent).
  Springs sit at the outer ends and ARBs toward the divide, so the ARB part reads as
  the part that moves the divide. These shares are model-space stiffnesses; they are
  a split of one end, never a second balance, so the display-space divide and the
  model-space shading are never compared with each other.
- **Ticks:** grey = NAT (`natMechBalance`, from `natDisplayOf`); green = the Balance
  Target (`feEffective.arbBalTarget`), drawn only when it differs from NAT by at
  least 0.005 so the two don't sit on top of each other, and only while something solves toward it
  (`hasBalTargetSolve`; `visTarget`, which the ghost rings read too).
- **Footer**, two lines so each label fits at 10 px. The first line has `roll` on the
  left and `spr … arb` on the right; the second has `nat F nn · R nn  tgt F nn · R nn` centred.
  - `roll X.XX°`: body roll at 1 g (`tune.rollDeg`, two decimals), amber when `tune.rollClamped`. In
    ROLL ARB mode it adds `/ rollTarget`.
  - `nat … tgt …`: the two tick values, printed in the header's `F nn · R nn` form (`splitFR`, the
    same display-space rear fraction the divide uses), so they compare with the divide at a glance.
    `tgt` is omitted when its tick is.
  - `spr N · arb M%`: springs vs ARBs as a share of total roll stiffness
    (`tune.arbShare`).

Reading it: a divide to the right of the green tick means more front roll stiffness
than targeted (toward understeer); to the left, toward oversteer.

### The ARB track

Drawn by `VisSuspTracks`, described with the other tracks under
[HOW DOES IT RIDE AND SETTLE?](#the-tracks-vissusptracks-over-vistrack); its ghost rings are under
[Ghost rings](#ghost-rings).

## WHERE IS THE GRIP GOING?

PRO only, since both charts read the grip model: the loads at 1 g, then how much of each axle's
grip is in use at the limit, under one phase choice.

### LOAD TRANSFER

The grip model's own lateral load transfer at 1 g cornering, from `loadTransferOf` (see
[FORMULAS.md](FORMULAS.md) "Load transfer readout"), so the springs and bars move it
(`visLoadBody`; parts `visuals.q.grip.wheels`, `.table`, `.foreAft`).

| Part | Meaning |
|---|---|
| FRONT TAKES · WEIGHT | the front axle's share of the total transfer beside the weight split; `C_US` blue when the front takes more than its weight share (leans understeer), `C_OS` orange when less, white within 1 point |
| top-down sketch | the four wheels in a left turn, load moving to the right-hand (outer) side; front blue, rear orange. Each wheel is an outline with a bar growing outward from it, its **length** the wheel's load against the heaviest wheel's, and the load printed under it; the caption names the mass unit. A lifted wheel is a white dashed outline reading LIFT, with no bar. Length, not shading, so it reads apart from GRIP USE's meters at a glance: one is pounds per wheel, the other % of grip per axle |
| CORNER | static corner mass |
| XFER | each axle's transfer per g, then split into SPR+ARB (through the springs and bars: the part the tune moves) and GEOMETRY (through the roll centre: fixed) |
| OUT / IN | outer and inner wheel loads; IN reads LIFTS in white once the inner wheel unloads, and OUT is then the whole axle |
| FORE-AFT · AXLE LOADS | front and rear axle loads, and % front, under `ENTRY_G` braking and `EXIT_G` drive, with no cornering |

It sat at the bottom of the expanded Handling Balance panel until it was rebuilt; it moved
to VISUALS because it pictures the car's loads rather than the balance.

### GRIP USE

A prediction, before the car is driven, of how much of each axle's grip is in use when the car
reaches its limit, from `gripUseOf` (see [FORMULAS.md](FORMULAS.md) "Grip use"; `visGripUseBody`,
parts `visuals.q.grip.use`, `visuals.q.grip.notes`). The full-width MID / ENTRY / EXIT toggle at the
top of the group picks the phase (`gripPhase`, session-only) for this chart and the answer line.

| Part | Meaning |
|---|---|
| FRONT / REAR meters | one per axle, front blue and rear orange: the fill runs 0–100% to the share in use, into an amber band (`C_WARN`, not red, which is for errors) over the last 5% before the limit. On ENTRY / EXIT the fill's hatched start is the part the braking or drive takes. The line above each meter prints the share, on ENTRY / EXIT the braking or drive share, `INNER LIFTS` in white when the inner wheel unloads, then LIMIT for the axle that runs out first (its meter outlined white) or the other's share to spare |
| caption | `% OF GRIP IN USE AT THE LIMIT · {phase}`, so the unit is never in doubt beside LOAD TRANSFER's pounds |
| verdict | which axle runs out first and what that means at the limit: front → understeer, rear → oversteer, within 2% → balanced |
| ENTRY / EXIT note | the figures include pitch, the car's own weight transfer, so they predict the car; the bar's ENTRY / EXIT leave it out (that line says `excl. pitch`) to show what the settings change. Use the bar's to decide brake bias, centre split or diff; use these to know which end lets go first |

Both tyres on an axle use the same share: they run one slip angle, so the model splits the
axle's force in proportion to their capacity. That is why it draws a meter per axle: it replaced
a four-wheel sketch whose left and right wheels always printed the same figure. The model has no friction coefficient, so the
limit itself has no g figure, only the shares.

## HOW DOES IT RIDE AND SETTLE?

Ride frequency and damping per axle, then how each axle settles. Parts: `visuals.q.ride.hz`,
`visuals.q.ride.damp`, `visuals.q.ride.dynamics`.

### The tracks (`VisSuspTracks` over `VisTrack`)

The ARB track sits in the lean group, the other three here. Each track has two rows, F then R, on one shared scale. The zone bands are drawn
solid, each colour mixed toward the card's `#1e293b` by `VIS_BAND_MIX` (0.55, through `mixHex`)
rather than faded with opacity, so adjacent bands stay told apart on any backdrop; a band's label is printed under the track when the band is at
wide enough for the label (six units a character, plus four). The filled dot is the value; the printed number at the right
edge is the same value in the unit the output card uses.

| Track | Scale | Bands | Header summary |
|---|---|---|---|
| RIDE Hz | `HZ_MIN`–`HZ_MAX` | SOFT / ROAD / FIRM / RACE, from `HZ_BANDS` and `HZ_BAND_COLS` (`CAT_RAMP`, darkest grey to lightest), the same edges as the Ride Stiffness readout | `R/F ×ratio`, amber when either axle clamped |
| ARB | 0 to the game's click ceiling (`lim.arb`) | 50%, 75% and 90% of the ceiling: grey, lighter grey, then amber for the last 10% | `of {ceiling}` |
| REBOUND ζ | 1–200 %, the Rebound ζ slider's range | `ZETA_ZONES`, see below | none |
| BUMP ζ | the same 1–200 %, shared with REBOUND ζ | `BUMP_ZETA_ZONES`, see below | `B/R f% · r%` |

**RIDE Hz.** `tune.fHz` / `tune.rHz`. A dot goes amber, with the
summary, when the band clamped that axle (`hzClampedOf`: the front under a REAR reference, the rear
under FRONT, under SHARED whichever sit at the band's ends). The SPRINGS card's CLAMPED tag and the
RIDE section's read-outs read the same helper.

**ARB.** `tune.arbF` / `tune.arbR`. In a
physical-unit game mode (`physMode`) there is no ceiling, so the caller passes a
dynamic full scale, the stiffer bar plus 25% headroom, and sets `physical`. The bands
are then suppressed, because they would imply a limit that
doesn't exist, and the printed values are the N/m that `arbOut` gives the ARB card, so
the track can never contradict the number you type into the game.

**REBOUND ζ and BUMP ζ.** `tune.zetaF`/`zetaR` (rebound) and `tune.bumpZetaF`/`bumpZetaR`
(bump): the ζ the printed clicks give, the same figures DYNAMICS and the DAMPERS table read
(`dampZetasOf`). They fall back to `physics.*` only if the tune lacks them. On two tracks that are
one hideable part (`visuals.q.ride.damp`). Both run 1–200%, so a bump dot sits
straight below where the same value would sit on REBOUND ζ. The BUMP ζ track also rings each
axle's rebound (a ghost ring in that row's colour), so bump below rebound still reads across, as
it did when one track held both dots. When bump exceeds rebound by more than half a point (the
DAMPERS table's CROSSED margin, so click rounding at a 100% ratio doesn't trip it), which is
unusual enough to flag, `damp.crossed` says so; the track stays neutral, since it is a Risk. REBOUND ζ prints the value; BUMP ζ prints the
value and its band (`39 SPORT`, from `bumpZetaBand`), because bump's 10-unit bands are too
narrow on this axis for the track's own labels: only FIRM prints under it.

Until this split there was one DAMPING ζ track, rebound filled and bump hollow, joined by a bar,
both on rebound's zones, so the default 39% bump read BOUNCY here and SPORT on the Bump ζ slider.

**With the damper pill on** (DAMPERS' experimental toggle), the DAMPERS table leaves the sidebar and its Settle, Force, Roll ζ and
Catch rows (plus Bump Settle and Bump Force under an own BUMP BALANCE) are drawn right under these tracks, which print the two ζ
rows. App's `damperTable` draws both places. It belongs to `visuals.q.ride.damp`: hiding the tracks hides it, and FLAGS' SHOW RESULT for
`dampers.table` opens this group.

**The pill's own layer** is drawn on the pad in DAMPERS:

- **Rock**, purple: how far the car would rock back after BUMP's step (`rockBackOf`, the figure DYNAMICS prints) with rebound at each spot
  and bump as it is set now. Nothing under 4% of the bump, full strength near 15%, and a lilac line at 10%. Bump on RATIO, or split like
  rebound, follows rebound across the map; otherwise it stays put. The speed is BUMP's own: Target Speed under FLAT RIDE, else 70 mph.
  `pillRockField` uses a shorter scan than `rockBackOf`, close enough for a shade; no figure is printed from it. A map, not a target
  ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

**B carries the landing's figure**: `catches 39%`, the biggest drop bump catches at both ends as a % of ride height, or under LANDING the
drop it is set to, `drop 75%` (`pillTag` on `landingViewOf`). An amber line of the least bump for the drop used to say this. It sat off the
pill on a soft car, and moved outside LANDING without any damper moving. The tag is to B's right, or its left when B is right of the middle or R is in the way.

TIME, FORCE and HYBRID are drawn on a dark edge, so they still read where they cross the purple.

**Under the pad, a side view of the car**, front on the left so its wheels sit under FRONT and REAR. Letting go of R plays BUMP's step and
letting go of B the test landing (the step without ride heights). An arrow key, a typed figure or a balance pick plays the same clip a moment after.
The motion is the app's own (`computeOscillation`, `landingTraceOf`), slowed down but
not exaggerated. Every tune of a car takes the same bump (`PILL_CAR.step`, or its smaller gap), so two can be compared by eye, and the
body leans by its true share of it: rocked back furthest, that is ROCK's figure.

The car stands as entered (`pillCarOf`). The wheels can't move from under their columns, so the wheelbase sets the scale instead: a longer
car's tyres and movements are smaller. Tyres and rims are to size, and the gap over each tyre is that end's travel to the bump stops
(`landingTravel`), so rake shows and a wheel meets its arch as it bottoms. The landing falls and squashes on that scale; a tall fall starts only as
high as fits. An end that reaches its stops jolts, and a `STOPS` tag stays over that wheel until the clip ends. A very tall or short car is drawn smaller all round, bar its wheelbase. Without ride heights both gaps are a plain default. The
body is one sketch for every car. What isn't the model's: the road's step is drawn as a short
slope, which the wheels finish climbing as the traces start, the jolt at the stops is only a sign of them, and the last part of a clip eases back to rest. A clip lasts until its furthest lean or squash has shown,
so a soft car's is longer, and plays faster. The model has no tyre, no
mass at the wheel, and treats each axle on its own ([PHYSICS.md](PHYSICS.md)). With reduced
motion nothing plays by itself, and ▶ shows the clip's telling moment (furthest rocked back, or deepest squash) for the tune as it is now, then the car at rest again.

**ROCK** prints DYNAMICS BUMP's rock-back and draws the car's lean over DYNAMICS' window (`dynWindowOf`), nose up above the line, 10% nose down dashed.
**Test landing 100%** has a bar per end, the drop it catches as a % of ride height, against a white line at 100: short of the line, that end
bottoms out on the test landing. The scale steps, 200, 400 or 600% (`pillBarFull`), so bars can be compared between tunes, and the grey behind
is the build's usual landings. Then the verdict in words, and under LANDING whether its own drop is caught (`landingSays`). ROCK has its layer's switch, and both have a
▶. Neither grades: a bar, a wheel or a figure is amber only where `damp.landing` is Missed.

REBOUND ζ's zones are `ZETA_ZONES`, the same table the Rebound ζ slider draws its zones from, 40, 70 and 100:

| Zone | Range | Label | Colour |
|---|---|---|---|
| under-damped, bouncy | 1–40 | BOUNCY | `CAT_RAMP[0]` |
| below Butterworth | 40–70 | SOFT | `CAT_RAMP[1]` |
| at or past Butterworth | 70–100 | FIRM | `CAT_RAMP[2]` |
| past critical, sluggish | 100–200 | OVERDAMPED | `CAT_RAMP[3]` |

A grey ramp, light for more damping: none of these zones is an error, and the old
blue/green/amber/red read as understeer, good, warning and danger. The words match the
text beside the Rebound ζ slider (FIRM, OVERDAMPED); they replaced UNDER / →BW / BWORTH+ /
OVER, whose UNDER read as understeer. BOUNCY's band is too narrow for its label at the
10-unit size, so only SOFT, FIRM and OVERDAMPED print.

The Rebound ζ slider shows all four, and marks Butterworth itself (ζ≈70.7%, a point rather
than a region) as a BUTTERWORTH point at the 70% edge (`ZETA_REFS`, via `REBOUND_ZETA_REFS`).
`tests-docs.js` fails if the Rebound slider stops passing `ZETA_ZONES`, or its range stops
matching the track's.

The sliders also draw a TYPICAL bracket for the build (`BUILD_TYPICAL`, see
[SLIDERS.md](SLIDERS.md#typical-bands-per-build)): a thin ⊓ in a row of its own under the zone
labels, in `SLI_EDGE` at low opacity, brighter while the value is inside, and labelled
`TYPICAL · TRACK` at 9 px in `T_FAINT`. It is drawn quieter than the zones on purpose: a zone
grades the value, the bracket only says where the build usually sits. While the value is outside, the
bracket is also a button that moves it just inside (SLIDERS.md). The VISUALS tracks don't
draw it. They show the tune's result per axle; the bands are about the input that sets it.

The **Bump ζ** slider (BUMP MODE → INDEPENDENT) and the BUMP ζ track do not use this table.
These zones are rebound's, and they call the usual bump range BOUNCY. Bump has its own,
`BUMP_ZETA_ZONES`, rules of thumb from the `bump-zeta` glossary entry, on the same grey ramp:

| Zone | Range | Label | Colour |
|---|---|---|---|
| compression nearly free, bump stops take the big hits | 1–20 | COMFORT | `CAT_RAMP[0]` |
| the common road compromise | 20–30 | ROAD | `CAT_RAMP[1]` |
| firmer platform, still absorbing | 30–40 | SPORT | `CAT_RAMP[2]` |
| starts pushing the body instead of using travel | 40–200 | FIRM | `CAT_RAMP[3]` |

The Bump ζ slider carries no Butterworth point: that is a whole-system figure, and on a bump
slider it read as a bump target. The text beside Bump ζ and Bump Ratio names the bump band
(`bumpZetaBand`). FIRM runs to 200 so the table spans the BUMP ζ track; the slider clips it to
its own 1–115, as `SliderTrack` does any table. `tests-docs.js` checks the table is contiguous,
covers the slider, spans the track, that the track shares REBOUND ζ's axis, and that the table is
stated here.

### Ghost rings

The hollow rings on the RIDE Hz and ARB tracks show where the **derived** axle, the
one Ride Reference doesn't fix, would have to sit for that component alone to carry
a given balance: grey for natural balance, green for the Balance Target. On the RIDE Hz track they
describe the lean group's balance from inside the ride group; its ⓘ says so. They sit on
the rear row unless Ride Reference is REAR, in which case they sit on the front row.

A ring is omitted when its value is off the track's scale, and the green ring is
omitted when it is within 0.03 Hz (RIDE) or 2% of full scale (ARB) of the grey one, or nothing
solves toward the Balance Target.
The formula is `visGhost`, documented in
[PHYSICS.md](PHYSICS.md#visuals-ghost-rings-visghost), including what it
approximates.

### DYNAMICS

A damped step response per axle: the trace starts displaced and settles back to ride
height, as after one bump or one corner. It shows how fast each axle settles, whether
it overshoots, and how ride Hz and damping interact.

- **Inputs:** `tune.fHz`/`rHz`, and rebound and bump ζ per axle from
  `tune.zetaF`/`bumpZetaF`/`zetaR`/`bumpZetaR`. The fallbacks are the anchor
  `physics.reboundZeta` / `physics.bumpZeta`, then 70 / 39.
- **Trace:** `computeOscillation`, which switches between rebound and bump ζ by the
  sign of the velocity, so bump is fully represented here. Each half-cycle is one closed-form
  stroke from rest (`strokeOf`), so the curve is exact.
- **RIDE / ROLL / BUMP toggle** (full width, ending the card, session-only `dynView`, not persisted): ROLL
  scales each axle's ζ by `s = √(rsSp/(rsSp+rsAb))` and its Hz by `1/s` — the bar
  adds roll stiffness without damping. Same band, markers and readouts. A
  comparison view: roll centres and chassis coupling are ignored. LANDING, once a third view, is
  its own chart under [WILL IT BOTTOM OUT?](#landing). The chart's ⓘ follows the view.
- **Measurement:** `traceSettle` and `traceCross`, solved on the trace rather than read off the
  plotted points. The DAMPERS table's Settle-row MEAS and the ride answer line use the same
  `traceSettle`, so all three quote the same number.
- **Window:** `dynWindowOf`: 0.5, 0.75, 1, 2 or 4 s, the smallest that holds every axle's need in
  RIDE and in ROLL, so switching views keeps the scale. An axle needs 1.5 periods, or 1.1 × its
  settle time if longer; RIDE's rear adds BUMP's delay, which can widen a stiff
  tune's window. Counting damped cycles instead would make the scale jump near critical.
- **Axes:** a 280 × 180 frame. Time runs across, with a hairline and a label at each of the
  window's tick steps (`DYN_WINDOWS`), the last carrying the unit. Displacement is vertical, up =
  compressed, and the centre line is ride height. The height fits the tune: ride height sits low for a
  well-damped trace and moves up for a bouncy one, so the overshoot never clips, with room under it for
  the ±10% strip at least.
- **Card height:** the same in every view and for every tune, so the view buttons under the readouts
  don't move. The readout block is always three lines tall; ROLL and BUMP leave the third empty.

| Mark | Meaning |
|---|---|
| shaded strip, labelled ±10% at the right edge | the settle band (`SETTLE_ENV`), which the settle time is measured against |
| blue / orange trace | front / rear displacement |
| dashed vertical line | settle time: the **last** time the trace leaves the ±10% band |
| small ring on the centre line | the first neutral (ride-height) crossing: a rise-speed marker, not a settle marker. None when it falls after the window; the readout still gives it |

Readouts per axle: `settle Xs` (or `>4.00s` when the trace is still outside the band
then, with the dashed line pinned to the window's edge), and `neutral ≈Xs` (or
`no neutral cross` for a trace that never crosses, or not within 4 s, as just under critical).

Under them, in RIDE only, one line: `CYCLE 2 · F x% · R y%`, the height the trace starts
its second cycle at, as a % of the first. It is `cycleResidual(rebound ζ, bump ζ)`, fed the
same `fReb`/`fBmp`/`rReb`/`rBmp` the chart draws, so it describes the
curve above it. Each half-cycle is one stroke from rest and keeps `exp(−πζ/√(1−ζ²))` of its
height, rebound then bump, so the figure is the two multiplied and Hz drops out. A stroke at
or past 100% never turns round, and that axle reads `NO RETURN`; under 0.05% reads `<0.1%`.

- **Exact:** it is the height of the drawn trace's first return peak.
- **Plain text** in the chart's neutral readout colour (`#cbd5e1`, as LANDING's DROP line): no
  band, verdict or colour grade. It is a fact about the curve, not a rating.
- **Hidden in ROLL**, where ζ is scaled by the spring share, and in BUMP, which has its own readouts.
- **One line**, the readouts' third. The widest case, `NO RETURN` on both axles, is about 210 px, so it never wraps.
- **No rebound + bump sum** anywhere on the chart: at the same sum the split changes the decay,
  so a sum would claim what the model doesn't. [HISTORY.md](HISTORY.md) has the figures.

Three things about the dashed line surprise people. All three follow from the
last-band-exit definition, not from the integration:

- Past ζ ≈ 60% it can land **before** the neutral ring, because the trace enters the
  band on the way down and never leaves.
- It moves in **steps**, not smoothly, as ζ rises.
- The quickest settle is **not** at critical damping.

The band is drawn precisely so the first of these reads as what it is. The
derivation and the figures are in
[PHYSICS.md](PHYSICS.md#critical-damping-is-the-fastest-settle-is-true-of-the-envelope-only).

This settle figure deliberately differs from the analytic one the DAMPERS card
quotes. The analytic figure sees rebound ζ only, and SETTLE TIME mode back-solves
against it, so changing it would break that round trip. The chart's ⓘ links to its
`dynamics-chart` glossary entry, which says so; the hint itself is too short to.

#### BUMP

Whether the axles come back together after one bump: the thing FLAT RIDE sets the rear Hz for. RIDE's curves,
with the rear held at its start until its wheel reaches the bump (`bumpDelayOf`, wheelbase / speed), and the car's
lean under them.

| Mark | Meaning |
|---|---|
| blue / orange trace | front / rear displacement, as in RIDE; the rear flat until its wheel arrives |
| dashed orange line | when the rear wheel arrives. Left out when that is past the window |
| white line, lower half | lean: rear minus front. Up is NOSE UP, down NOSE DOWN |
| dashed grey line | the same car with the rear on the front's Hz (its own ζ). Left out when the two are within 0.005 Hz |

- **One scale** for both halves, so a 2% lean looks like 2%. The plot is shared out by what each half needs, so
  nothing clips. No ±10% strip, settle lines or rings: they belong to RIDE.
- **Speed** (`bumpMphOf`): Target Speed while FLAT RIDE sets the rear Hz, else 70 mph. Printed in the user's speed
  unit, not set here.
- **Readouts:** `ROCK-BACK 0.3% · EQUAL HZ 2.6%`, the largest nose-down lean (`rockBackOf`) for this car and for the
  dashed one, over a fixed span rather than the drawn window; then `70 MPH · REAR +0.09 S`. Under 0.05% reads
  `<0.1%`. Plain text with no band or grade: damping moves it as much as Hz does
  ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
- **The model** and what it leaves out are in [PHYSICS.md](PHYSICS.md#rock-back-what-dynamics-bump-view-measures).

## WILL IT BOTTOM OUT?

Whether the travel holds: under load and cornering (SAG vs LOAD), and landing a drop (LANDING).
Both need the ride heights; until Ride Height F and R are entered in CHASSIS the group shows one line
saying so, and its answer reads `NEEDS RIDE HEIGHT`.

### SAG vs LOAD

Suspension compression from rest against load, per axle (`sagLinesOf`), with the ride height as the
bottom-out line (`visSagBody`, part `visuals.q.bottom.sag`). It draws only when both ride heights are
entered (`hasRideHeights(ch)`), whatever the CG Height Source; it reads no tyre size, so none is needed (it once also
required both to parse, inherited from the ride-height CG estimate it arrived with). The model is in
[PHYSICS.md](PHYSICS.md#natural-sag-and-bottoming-risk-sag-vs-load).

- **Inputs:** `tune.fHz`/`rHz`, `ch.rideHeightF`/`R`, `tune.rollDeg` and `ch.trackF`/`R`.
- **Title row:** `F {risk} · R {risk}`, the letter in the axle's colour and the risk in its own:
  LOW `C_GOOD`, MED `C_CAUTION`, HIGH `C_WARN`, BOTTOMED `C_ERR`. Risk rates the axle's
  bottom-out g (`bottomGOf`, `bottomRiskOf`): BOTTOMED at 1 g or below (on the stops at rest,
  which a set ride height never is), HIGH below 1.5 g, MED below 2.0 g, LOW from 2.0 g.
- **X axis:** load in g, from 0 to `gMax`. `gMax` is the largest bottom-out g on the
  chart plus 25%, at least 2 and at most 6, so a bottom-out point is always on
  screen when there is one within 6 g. It starts at 0 so the outside-wheel line, which
  starts at 0 g lateral, fits. Integer ticks.
- **Y axis:** compression from rest, from 0 to 8% above the taller ride height. The top
  label is in cm or in, following the length unit.

| Mark | Meaning |
|---|---|
| dashed horizontal line | the axle's ride height: compression past it is bottoming |
| lightly shaded strip under it | the top 12% of travel (`BUMP_STOP_ZONE`), a bump-stop reminder: real springs go progressive here, and the lines are linear. BUMP MODE → LANDING catches drops below it |
| solid line from 0 at 1 g | compression from rest under uniform vertical load, `(n − 1) × sag_1g` |
| hollow ring at 0, 1 g | rest: the static operating point, where the car sits at its ride height |
| filled dot on the ride-height line | vertical bottom-out, `1 + rideHeight / sag_1g` (`bottomGOf`) |
| short-dashed line from the origin | the **outside** wheel in a corner: the body roll's spring compression per g lateral, `rollDeg × track / 2`, from 0 at 0 g |
| hollow ring on the ride-height line | where that outside-wheel line bottoms |

The left edge carries only `0` and the length unit. Each axle's ride height and static sag (the solid line's rise per g) print
under the chart instead (`F ride … · sag … in`), as text that wraps: four values in the margin
collided, front beside rear (`5.124.72`) and the tallest ride height under the axis label.

Readouts per axle: `bottoms ≈Xg` (or `no bottom ≤gMax g`) for the vertical line, and
`outside ≈Xg lat` (or `outside: no bottom`) for the cornering line. The two are g of
different things, vertical load and cornering, so either can come first. On the default car
the vertical one comes first: about 2.6 g at the front, against about 4.9 g lateral outside.

Braking load transfer and bump loads are not modelled by either line. Treat HIGH,
BOTTOMED and every bottom-out figure as a prompt to check, not a certainty.

### LANDING

Once a DYNAMICS view (`visLandingBody`, part `visuals.q.bottom.landing`). The RIDE trace starts
displaced, so its first stroke is rebound and bump only acts on the overshoot. LANDING shows bump's
own job: the car drops the stored LANDING height, each axle meets
the ground at √(2g·drop), and the first stroke is a compression arriving at speed, against the
bump stops.

- **Inputs:** the drop (the same metres for both axles), and per axle `tune.fHz`/`rHz`, rebound and
  bump ζ (as the RIDE view) and `ch.rideHeightF`/`R`. These are the DAMPERS table's own inputs, so
  each peak² is the drop over that axle's Catch row.
- **Drop:** `landingDropOf`. Inside BUMP MODE → LANDING, its own Drop (`physics.landingDrop`, `landingPct` % of the
  RIDE REF. axle's ride height). Outside it, the drop the current bump catches on the RIDE REF. axle
  (SHARED: the axles' mean bump, Hz and ride height), so the chart depends only on the dampers. It is
  measured with `landingSeedPct` on the printed bump ζ and Hz the peaks are drawn from, so that axle
  sits exactly on the line: the requested anchor on the pre-snap Hz, which entering LANDING seeds
  from, put it a click's rounding past (101% on BeamNG's default car) and turned the answer line
  amber. The two drops differ by that rounding only. It once used the stored `landingPct` there, which is 75%
  on a fresh tune whatever the bump, so the same clicks measured differently per BUMP MODE until
  LANDING had been opened once. A bump that catches less than the Drop slider's 10% floor seeds
  10%, so its RIDE REF. axle reads past the line here and LANDING firms it up.
- **Gate:** both ride heights (`hasRideHeights(ch)`), like BUMP MODE's LANDING and the Catch row,
  through the group: without them the group shows its direction line instead of both charts. Tyre
  sizes are not needed.
- **Peak:** `landingPeakOf(drop, bump ζ, Hz, ride height)`, as a fraction of the axle's travel to
  the bump stops (`landingTravel`, carried per axle as `landingAxesOf`'s `travel`): `√(drop / landingCatchDrop)`.
  The chart draws it times that travel, as a distance. It is the LANDING solve's own
  figure, exactly 1 at the drop the bump catches, so inside BUMP MODE → LANDING the RIDE REF. axle
  peaks on the line by design (below it at FLOOR, above it at ⚠ MAX).
- **Trace:** `landingTraceOf`. The bump stroke up to the peak is the closed form (`landingStrokeOf`,
  the same three damping cases as `peakCompressionFactor`), because it starts with
  speed rather than from rest. From the peak on it is
  `computeOscillation` (the RIDE view's trace, which starts displaced at rest) scaled by the
  peak, so rebound and the later strokes behave as there. `tests.js` checks the drawn maximum
  against `landingPeakOf` and the independent `V·factor/ωn`, and the tail against
  `computeOscillation`.
- **Window:** `landingWindowOf`: the later axle's peak time plus 1.5 periods of the slower axle,
  0.6–3 s, shared by both traces.
- **Axes:** a 280 × 90 frame with a 28-unit left gutter for the height ticks. Height is
  compression from rest as a distance, one scale for both axles: each trace is
  `landingTraceOf`'s fractions times its axle's travel. With `T` the larger axle's travel, the range
  runs from −0.25·T (or the trace's lowest point) to 1.15·T (or the highest peak plus 0.08·T),
  capped at 3·T, past which the trace is clipped and the readout carries the number. It used to be
  each axle's own % of travel. That scale stretched with Hz (sag moves the travel) and put front and
  rear on different rulers on one plot.
- **Ticks:** `landingTicksOf`: whole steps of the CHASSIS length unit (cm or in) from a 1, 2, 2.5,
  5 ladder, the smallest with at most four above rest, the top one carrying the unit. Labels keep up
  to two decimals (0.25, not 0.3) and stay inside the frame at the top.

| Mark | Meaning |
|---|---|
| dashed line in the axle's colour, labelled `F BUMP STOPS` / `R BUMP STOPS` (the letter in the axle's colour, the words amber), faint amber above it | that axle's bump stops, at its own travel from rest (`landingTravel`: ride height less the top `BUMP_STOP_ZONE`): the axle's verdict line. The label sits under its line, or above it when the line is too close to REST for the label to clear it. Two lines closer than a label share one label, `F R BUMP STOPS`, placed for the lower |
| line at 0, labelled REST in the gutter | the car at rest on its springs |
| gutter numbers, faint guides | compression in the length unit |
| blue / orange trace | front / rear compression after touchdown |
| ring | the axle's peak compression; amber under LANDING when a Missed `damp.landing` names the axle |

Readouts per axle: `F peak 1.3 in of 1.9 in · 68%`, the peak and that axle's travel as lengths,
then the %, with `⚠ INTO BUMP STOPS` once it rounds past 100% under BUMP MODE LANDING by more than half a damper step's rounding (amber as the ring). Outside
LANDING the softer axle passes 100% by design, so nothing is said. Then
`TRAVEL = ride height − 12%, from rest`, so what sets each line is on screen: static sag is
already spent at rest, so it takes nothing off. Then `DROP p% of {front / rear / average} ride height · length`,
then one muted line. Inside BUMP MODE → LANDING it says the reference axle peaks on the line by
design. Outside it, it says the drop is the one the bump catches on the RIDE REF. axle, what LANDING
would open on. Neither
the ±10% band nor the settle and neutral markers are drawn, since this view is about the peak.

## IS THE TYRE FLAT ON THE ROAD?

The outside tyre's camber as the body rolls, and where each alignment value sits in its range.

### ALIGNMENT

Two panels, `VisCamberRoll` and `VisAlignStrips` (parts `visuals.q.tyre.camber`,
`visuals.q.tyre.strips`), reading the alignment the output prints
(`align`, from `alignOut`) and AUTO's own (`autoAlign`). Forza modes only: `ALIGN_GAME` is
Forza's range (BeamNG has no alignment span, `alignSpan`). Like every VISUALS group it starts below BEG, so in practice
INT and PRO. The maths is in [ALIGNMENT.md](ALIGNMENT.md).

**CAMBER vs ROLL.** The outside tyre's camber as the body rolls, per axle.

- **X axis:** body roll in degrees, 0 to `max(3, ceil(roll × 1.6))`, `roll` being the alignment's
  (`autoAlign.roll`: the tune's, ×0.7 on RALLY and ×0.6 on OFFROAD), so that roll sits a
  little past the middle. Integer ticks.
- **Y axis:** camber in degrees, the drawn values ±0.3° rounded out to the next 0.5°, labelled at
  both ends. A solid line marks 0° when it is in range, labelled when there is room.
- **Header:** `dyn F … · R …`, the dynamic camber at that roll, the same figure as the
  output card's `dyn` tag. On a narrow phone it drops below the title as a whole rather than
  breaking either one.

| Mark | Meaning |
|---|---|
| solid line | static camber + roll × gain: front gain `camberGain`, rear `camberGain × rearGainMult` (`camberGainOf`) |
| dashed horizontal | the dynamic camber target (`computeAlignment`'s `target`: the Camber Target, or the build's default where none is set, plus `fwdReduction` on a FWD front) |
| ring at 0° roll | TERRAIN only (`rest`): the camber at rest TERRAIN aims for, the static camber; the dot then shows what it gives up mid-corner |
| dot | the camber at `autoAlign.roll`; on its dashed line when AUTO reaches its target with no camber offset |
| `F` / `R` | direct labels at the lines' right ends, nudged apart when close |

Front draws over rear, so on a RWD or AWD car at AUTO both dots and both targets coincide and the
front's hide the rear's; the header still prints both.

**RANGES.** One strip per value: camber F, camber R, toe F, toe R, caster.

| Mark | Meaning |
|---|---|
| track | the span: camber −5..+5° and caster 1..7° (`ALIGN_GAME`); toe ±1° (`ALIGN_STRIP_SPAN`). A value past it pins to the end. Every mark and figure is in the game's sign (`alignInGame`), so a Forza toe-in sits left of 0. No shading: AUTO has no band of its own since December 2026 |
| short tick | 0°, on the camber and toe strips |
| hollow ring | AUTO's value (`autoAlign`) |
| filled dot | the value in use, amber when `align.limit` holds it at the game's limit |
| right-hand figure | the value in use, amber at LIMIT |

Toe is drawn across ±1° rather than the game's ±5° because on ±5° the band and every intent offset
would fit in a few pixels. A toe beyond ±1° pins to the strip's end, and its figure gives the real
value. `MANUAL` shows in the header while MANUAL is on.

## Changing a chart

- A new group is a new question. It needs an `open` key initialised in the `open` `useState`
  (`tests-docs.js` checks this) and listed in `VIS_KEYS`, its gate in `visAvail`, its hide id
  `visuals.q.<group>` in `VIS_HIDE_ID` (and a `HIDE_ITEMS` row; each chart inside it is a
  `VisPart` `visuals.q.<group>.<part>` with a row of its own, which `tests-sections.js` checks), a
  place in the `VIS_FOR_SEC` rows whose controls change its answer, a `VisQHeader` with an answer
  helper under the answer-lines banner, a row in the container tables above, and a section here.
- A retired hide id or pin key is never reused; map it in `VIS_HIDE_MIGRATE` / `VIS_PIN_MIGRATE`.
- Keep front blue and rear orange, NAT grey and target green. The card is read by
  colour at a glance, and a group that disagrees costs every other group its meaning.
- Components that render only inside VISUALS are listed in
  [CODE_MAP.md](CODE_MAP.md); the tutorial steps that point at the card are in
  [TUTORIALS.md](TUTORIALS.md).
