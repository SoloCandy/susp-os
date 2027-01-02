# SUSP.OS — Alignment Target Reference

`computeAlignment(ch, tune, layout, alignBase, camberTarget)` derives
recommended camber, toe, and caster from the applied base (and the camber target), drivetrain layout,
front weight bias, front/rear spring Hz, and roll angle. Unlike the rest of
the physics engine (see [FORMULAS.md](FORMULAS.md)), none of its constants
are calibrated against Forza telemetry — they're reasonable static-alignment
starting points from general chassis-setup convention, not measured. This
file exists so they're documented *somewhere* rather than only as inline
magic numbers.

## The baseline, and a build's suggestion

Every car starts from one stated reference: dynamic camber **−1.0°** at 1 g, toe **0.0** at both ends,
caster **5.2°**, and TERRAIN's Rest Camber **−0.5°**. The car's own terms (roll, weight, spring Hz, stiff
rear, FWD) go on top of it. `dr.alignBase` says whose alignment is applied:

- `'baseline'`, the default. A build's figures are then a suggestion beside the printed ones.
- a build key, once its suggestion is taken. The same formulas read that build's rows of the tables below,
  RALLY's and OFFROAD's reduced roll included.

**Picking a Build Type writes nothing here.** It changes which build is suggested, and `buildPickOf` writes
`buildType` alone. One thing can still move: under BALANCE's RANGE target the build's band moves the
bars, so the car's roll moves, and camber with it, by about 0.1°. A factory preset keeps the live alignment
whole (`alignFieldsOf`); it brings its own springs, so camber follows those.

**Records from before the field** printed their build's alignment, so a missing `alignBase` reads as the
record's own `buildType` (`drAlignBaseOn`), never as the baseline. See [PERSISTENCE.md](PERSISTENCE.md) and
[CODEC.md](CODEC.md) id 137.

Where this file says "build" below, it means the applied base. The baseline's figures are choices, and the
builds' are estimates ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

## Game ranges and rounding

One set of limits, the game's:

| | Camber F | Camber R | Toe F | Toe R | Caster |
|---|---|---|---|---|---|
| `ALIGN_GAME`: what Forza accepts; in a Forza mode MANUAL, AUTO and AUTO + intent stay inside it | −5.0..+5.0° | −5.0..+5.0° | −5.0..+5.0° | −5.0..+5.0° | 1.0..7.0° |

`ALIGN_GAME` was read off the in-game tuning menu and is the same in Horizon and Motorsport,
all in 0.1° steps. BeamNG has no alignment menu limits of its own (each car's jbeam sets them), so
in a physical mode there is no game span: `alignSpan(k, gm)` is `ALIGN_GAME[k]` in Forza and
unbounded in BeamNG, and every alignment box and `alignOut` read it.

AUTO's recommendation has no band of its own. Until December 2026 it was held to `ALIGN_REC`
(camber F −4.0..0, R −3.5..0, toe F ±0.2, toe R 0..+0.3, caster 4.0..7.0), a design choice and
not a game limit; now `computeAlignment` only rounds each formula, and `alignOut` holds the
result to `alignSpan` as it does every offset (see [HISTORY.md](HISTORY.md)). So a tall, soft
DRIFT car can be told to run −4.6° front, a soft DRAG car 3.5° caster, and a much stiffer rear
on DRAG a touch of rear toe-out: what the formulas say.

Every recommended value goes through `alignRound(v)`: 0.1° half away from zero. Half away from
zero matters because the toe tables are full of ±0.05 entries: `Math.round` sends −0.05 to 0 and
+0.05 to 0.1, so every slight toe-out was lost while the matching toe-in survived. The formulas
below write `round(x)` for it.

MANUAL values are clamped to the game's span (`alignSpan`) but not snapped to 0.1°: a typed −1.23 goes through
as typed.

**Toe sign.** Inside the app, toe is **+ = toe-in**: every formula and table in this file, the
RESPONSE bar, the IN/OUT tags, the stored offsets and share-code ids 93/94. The games differ, and
that was checked on each car's wheels:

| Game | + toe means |
|---|---|
| Forza (Horizon, Motorsport) | **toe-out**: +1.0° front turns the fronts of the wheels outward |
| BeamNG | toe-in (front in), the same as the model |

Every toe number a tuner reads or types goes through `alignInGame(k, v, gameMode)`: the output
card, the intent slider's box and readout, the MANUAL fields, Tune Check DECODE, the RANGES strip
and the beyond-reach note. It negates toe in Forza and is its own inverse. So a Forza card prints
the model's −0.1 front toe-out as **+0.1 OUT**. The IN / OUT tag is read from the model, so it is
right in every game. Until this was checked, the app printed the model's sign in Forza too, so every
toe value it gave was reversed in-game; see [HISTORY.md](HISTORY.md).

`computeAlignment` itself is the AUTO recommendation's engine only. From INT, the ALIGNMENT
section adds intent offsets on top of it or replaces it with MANUAL values; `alignOut` makes
the alignment the output prints. See "Intent and MANUAL (INT+)" below.

## The ALIGNMENT output card

Each row prints the value to enter, and its meta tags (`alignView`):

| Row | Tags |
|---|---|
| Camber F / R | `dyn` (camber at the alignment's roll, `autoAlign.roll`: a solved figure under AUTO, which aims at it, info under MANUAL); `AUTO x°` when intent or MANUAL moved the value off AUTO |
| Toe F / R | `IN` / `OUT` from the sign (nothing at 0.0); then `AUTO x°` as above |
| Caster | `steer x° @ 10°`; `AUTO x°` as above |
| any | `[x°]`, first: what the Build Type would print here (`aln.build`), while it isn't applied and differs from the printed value. Toe carries its direction, `[+0.1° OUT]` |
| any | `LIMIT` note when `alignOut`'s `limit[key]` is set: AUTO (+ offset) held at the game's span (`alignSpan`; never in BeamNG) |

The header names the alignment applied: `AUTO · BASELINE`, `TERRAIN · DRIFT`, plus `· ADJUSTED` while an offset is
non-zero or the mode's target is off its default, or `MANUAL`.

**`[DRIFT]`, the build's suggestion.** The button at the header's end (`align.base`; BeamNG has it on the
FRONT card) carries the Build Type, and is lit while that build's alignment is applied. Its title lists the
distance from the baseline (`alignOffsetsText`). One tap is one undo step (`alignBasePatch`):

| State (`alignBaseState`) | A tap |
|---|---|
| `off`: the baseline, or another build's alignment, is applied | applies the build's, clean: both targets back to their defaults, the five offsets to zero |
| `adjusted`: the build's is applied, then moved by hand | the same, so it clears the adjustments |
| `applied` | goes back to the baseline |

The mode stays. Under MANUAL the tap writes the five values, so the numbers move as they do in AUTO. A control a
layout HOLDs keeps its value and is not counted, or the button would never leave `adjusted`; with
`align.base` itself held the button is disabled. Beginner prints pure AUTO, so what INT or PRO stored doesn't count there,
and a tap there changes only `dr.alignBase`: the stored values are kept for INT and PRO.

`steer` is `casterSteerCamber(caster)`: `−caster × sin(CASTER_REF_STEER)`, the negative camber
the outside front wheel gains from caster when steered. It's small-angle geometry with KPI left out,
not calibrated. `CASTER_REF_STEER` is 10°, a stated choice, since Forza never shows the
road-wheel angle.

The `AUTO` tag is the only gap figure. The gap between MANUAL's `dyn` and the
camber target is the same number, because both sit at the same roll.

Under AUTO, the card's ⓘ hint ends with the terms behind each value: `computeAlignment`'s
`why`, `[label, degrees]` pairs that sum to the unclamped value, followed by `adjust`, the intent
offset (terms under 0.005° are left out, except the build base). Wording in [HINTS.md](HINTS.md).

**In the Handling Balance.** Alignment leans the balance through `alignBalanceOf` ([FORMULAS.md](FORMULAS.md)
"Alignment"): toe on ENTRY and EXIT, camber off its dynamic target on MID. INT sizes it at a small,
uncalibrated scale like damping; PRO shows its direction only.

VISUALS' ALIGNMENT group draws the same values: camber against roll, and each value on its
range. See [VISUALS.md](VISUALS.md#alignment).

## Camber

```js
camberGain = clamp(0.55, 0.85, 1.05 - cgHeight*0.8)     // roll-compensation gain, higher CG → less gain
rearGainMult = FWD: 0.50 | AWD: 0.70 | RWD: 0.75         // rear camber reacts less to roll than front
// both from camberGainOf(ch, layout), which the ALIGNMENT output also reads
fwdReduction = FWD: 0.3 | else: 0.0                      // FWD front camber reduced (needs front grip for both steering and traction)
```

All builds use the same roll-compensated formula. `optimalCamber` is the dynamic camber target:
the tuner's Camber Target (`dr.alignCamberTarget`, see below) where one is set, else the build's
default from `CAMBER_TARGET_BY_BUILD`:

```js
roll       = rollDeg × (ALIGN_SURFACE_G[build] ?? 1)     // alignRollOf: RALLY 0.7, OFFROAD 0.6
recCamberF = round(optimalCamber - roll*camberGain + fwdReduction)
recCamberR = round(optimalCamber - roll*camberGain*rearGainMult)
```

The ALIGNMENT output adds the roll term back to show each axle's `dyn` camber:
`static + roll*camberGain` front, `static + roll*camberGain*rearGainMult` rear.
`computeAlignment` returns that `roll`, and the card's `dyn`, the balance's camber term
(`alignBalanceOf`) and VISUALS' camber chart all read it, so a figure never grades the camber at a
roll AUTO didn't aim at.

**Loose surfaces.** `tune.rollDeg` is the body roll at 1 g of cornering (`rollMomentOf`). Gravel and
dirt give roughly 0.6–0.8 g, so a RALLY or OFFROAD car never rolls that far, and compensating the
full figure left the soft springs these builds run with two to eight times their own target: a soft
OFFROAD truck got −2.7° front, a default TRACK car's camber. `ALIGN_SURFACE_G` scales the roll to the
build's lateral g, RALLY 0.7 and OFFROAD 0.6; every other build corners at the model's 1 g. Both
figures are estimates ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)). On a default RWD car at 1.8 Hz RALLY's
front goes from −2.0° to −1.6° and OFFROAD's from −1.5° to −1.0°. The card hint names the term
`roll @0.7 g`. Under
AUTO that lands on `optimalCamber` (plus `fwdReduction` on a FWD front) unless the game's span or an
intent offset moved the static value; under MANUAL it shows what the typed camber gives at that roll.
A camber offset moves the static and the dynamic camber by the same amount, so Camber F / R
set the dynamic target as well.

| Build | default target (`CAMBER_TARGET_BY_BUILD`) |
|---|---|
| **Baseline** | **−1.0** |
| Drift | −2.5 |
| Drag | −0.2 |
| Street | −1.0 |
| Track (or unmatched) | −1.5 |
| Race | −2.0 |
| Rally | −0.8 |
| Offroad | −0.3 |

Drift and Drag used to be fixed constants, ignoring CG height, track width,
and actual roll angle entirely — two drift cars with very different CG
heights got the same camber recommendation. Fixed to use the same
roll-compensated formula as every other build (see
[HISTORY.md](HISTORY.md) for the history).

Race is the one place RACE differs from TRACK: slicks run more camber, so its default target is
−2.0° against TRACK's −1.5°. That figure is an estimate, listed in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).
Every other alignment table gives RACE TRACK's values.

### Camber Target (INT+)

The target is the one build-keyed value a tuner can set. It is a control because the balance bar's
alignment term (`alignBalanceOf`) and VISUALS' "IS THE TYRE FLAT ON THE ROAD?" grade the camber
against it: before, a tune could read off a target nothing let you change.

- **Home.** `dr.alignCamberTarget`, degrees in 0.1° steps (`camberTargetClamp` rounds, nothing
  more). The slider spans −3.5…0.0 (`CAMBER_TARGET_MIN/MAX`); its box
  and a share code may pass that: the target is a goal, not a game setting. The slider is the first row of the ALIGNMENT section, under AUTO and MANUAL
  alike: under MANUAL it is still what the typed camber is graded against. Under TERRAIN the Rest
  Camber takes its row; the target (stored or default) still grades the camber.
- **Default.** `null`, which means the applied base's default (`camberTargetOf(dr)`, `camberTargetDefOf`).
  A tune, garage entry or share code that never set it holds no number, so it prints as it did
  before the field existed; the codec writes no id 127 for it ([CODEC.md](CODEC.md)).
- **Front.** A FWD front aims `fwdReduction` (0.3°) less than the target; the box holds the
  target (the rear's), and on FWD the readout adds the front's (`F −1.2°`).
- **In `why`.** The first camber term is named for the applied base (`RACE −2.00`) while the target sits on
  its default, and `TARGET` once it is moved.
- **Offsets.** Camber F / R still move the static camber off AUTO, a deliberate deviation from the
  target, so they read off target where the target slider does not.
- **Build pick.** Leaves the target alone, set or not.
- **Marks.** The ref mark is the applied base's default (`BASELINE`, `DRIFT`). The bracket is the build's usual range,
  labelled with its distance from the baseline (`DRIFT −1.5°`, just `STREET` where it is none). Rest Camber's are the same.
  Turn-in, Rear stability and Steering feel centre the build's bracket on the offset that would print its suggestion,
  so it sits on AUTO once that is applied. Camber F and R keep theirs on AUTO: the target's bracket shows the build's camber.
- **Beginner** has no ALIGNMENT section and always aims at the applied base's default; a hand-set target
  is kept, not applied, like the offsets.

## Toe front (`recToeF`)

```js
recToeF = round(toeFByBuild + (frontBias-50)×-0.003 + (fHz-1.8)×0.010)
```

Rounded to 0.1° (see above), because Forza's toe input only accepts one decimal place.
`toeFByBuild`'s 0.05° entries therefore land on a whole 0.1° step: on a default chassis,
TRACK RWD/AWD's −0.05 prints −0.1 and STREET FWD's +0.05 prints +0.1.

| Build | toeFByBuild (FWD / other layouts) |
|---|---|
| **Baseline** | **0.0 / 0.0** |
| Street | 0.05 / 0.0 |
| Track | 0.05 / −0.05 |
| Race | 0.05 / −0.05 |
| Drift | 0.0 / −0.10 |
| Rally | 0.0 / 0.0 |
| Offroad | 0.05 / 0.05 |
| Drag | 0.0 / 0.0 |
| *(unmatched build)* | −0.05 (fallback) |

Sign convention, in the model's sign (see "Toe sign" above; Forza shows the opposite): positive is
toe-in, negative is toe-out. The `(frontBias-50)×-0.003` term therefore nudges
slightly toward toe-**out** with front-heavier cars (this doc said toe-in until
an audit checked it against the sign convention); `(fHz-1.8)×0.010` nudges
toward more toe-in with stiffer front springs (verified against the actual
formula — an earlier version of this doc had that direction backwards too).

## Toe rear (`recToeR`)

```js
recToeR = round(toeRBase + (rearBiasFraction-0.5)×0.20 + max(0, rHz-fHz)×-0.03)
```

Same 0.1° rounding as `recToeF`.

`toeRBase` by build/layout (`toeRByBuild[build][layout]`, a lookup table
matching `toeFByBuild`'s style):

| Build | RWD | AWD | FWD |
|---|---|---|---|
| **Baseline** | **0.0** | **0.0** | **0.0** |
| Drift | 0.05 | 0.05 | 0.05 |
| Drag | 0.0 | 0.0 | 0.0 |
| Offroad | 0.15 | 0.15 | 0.10 |
| Rally | 0.10 | 0.08 | 0.05 |
| Street | 0.15 | 0.08 | 0.05 |
| Track, Race (or unmatched) | 0.10 | 0.08 | 0.05 |

The `(rearBiasFraction-0.5)×0.20` term adds toe-in as the car gets more
rear-weight-biased; `max(0, rHz-fHz)×-0.03` reduces rear toe-in when the
rear is stiffer than the front (a stiffer rear already resists rotation,
so it needs less toe-in help).

## Caster (`recCaster`)

```js
recCaster = round(casterBase + (fHz-1.8)×0.4 + (frontBias-50)×0.04 + (layout==='FWD' ? -0.5 : 0))
```

| Build | casterBase |
|---|---|
| **Baseline** | **5.2** |
| Drift | 4.8 |
| Drag | 4.0 |
| Offroad | 4.5 |
| Street | 5.2 |
| Track / Race / Rally (or unmatched) | 5.8 |

Stiffer front springs and more front weight bias both increase recommended
caster (more self-centering force needed); FWD gets a flat −0.5° reduction
regardless of build (unlike camber/toe, which differentiate AWD from RWD,
caster only special-cases FWD vs everything else).

## TERRAIN (the second AUTO)

Everything above is CORNER, the AUTO that aims the outside tyre flat **mid-corner**. TERRAIN
(`dr.alignAuto: 'terrain'`, INT+) aims the tyres flat **at rest**, for high-speed rough ground:
trophy trucks, prerunners, gravel rally. On a soft, heavy truck CORNER's roll term runs camber to
−3…−5° (Forza's −5.0 limit); a truck that mostly puts power down in a straight line and keeps its
tyres on rough ground wants almost none. `computeAlignment(…, camberTarget, auto, restTarget)`
takes `auto` (`'corner'` default) and the Rest Camber, and returns the same shape either way, so
`alignOut`, the intent offsets, share codes and MANUAL's translation are unchanged.

```js
rest    = dr.alignRestTarget ?? TERRAIN_REST_BY_BUILD[build]          // restTargetOf
recCamberF = round(rest + fwdReduction)                               // no roll term
recCamberR = round(rest × (TERRAIN_REAR_SHARE[build] ?? 0.5))
recToeF    = round(TERRAIN_TOE_F + (fHz − 1.8) × 0.010)                // 0.1° toe-in
recToeR    = round(TERRAIN_TOE_R + ((1 − frontBias/100) − 0.5) × 0.10) // 0.1° toe-in, never toe-out
recCaster  = round(TERRAIN_CASTER + (fHz − 1.8) × 0.2 + (frontBias − 50) × 0.02 − (FWD ? 0.5 : 0))
```

| Build | `TERRAIN_REST_BY_BUILD` (front) | rear share |
|---|---|---|
| **Baseline** | **−0.5** | **0.5** |
| Offroad | −0.3 | 0 (a solid-axle rear: 0°) |
| Rally | −0.8 | 0.5 |
| Street / Track / Race / Drift / Drag | −0.5 / −0.8 / −1.0 / −1.5 / 0.0 | 0.5 |

`TERRAIN_TOE_F` and `TERRAIN_TOE_R` are 0.1°, `TERRAIN_CASTER` 6.5° (Forza stops it at 7.0 with
LIMIT). Where they come from: desert builders set about 0° camber at ride height; trophy trucks run
a solid rear axle, whose camber stays about 0 however the body rolls; gravel rally keeps camber close
to zero and never runs rear toe-out; desert trucks run about ¼ in of total front toe-in and ⅛ in rear
for straight-line stability, and high caster (around 7°) to track straight through rough ground. All
are estimates ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

TERRAIN keeps CORNER's `target` and `roll` in its result: the card's `dyn`, the balance's camber
term (`alignBalanceOf`) and VISUALS' camber chart still grade the camber at the corner, so they show
what TERRAIN gives up there. `why` lists TERRAIN's own terms (`REST`, `REST ×share`, `TERRAIN`,
`front Hz`, `weight`, `FWD`) for the card hint.

## Adding a new build type

1. Add its default camber target to `CAMBER_TARGET_BY_BUILD`, and its TYPICAL band to
   every row of `BUILD_TYPICAL` (`tests-typical.js` fails on a missing one).
2. Add a `toeFByBuild` entry.
3. Add a `toeRBase` case (all three layouts).
4. Add a `CASTER_BY_BUILD` entry (`casterBase`).
5. Update the tables in this file to match.

## Intent and MANUAL (INT+)

The ALIGNMENT section (INT and PRO; not in BEG) has two modes, stored in `dr` with the rest of
the build (`DEF_DR`):

| `dr` field | Meaning |
|---|---|
| `alignManual` | `false` = AUTO + intent (default), `true` = MANUAL |
| `alignOfsCamberF` / `CamberR` / `ToeF` / `ToeR` / `Caster` | intent offsets AUTO adds, ± degrees; the sliders span `ALIGN_OFS_RANGE`, a typed or carried offset any value |
| `alignManCamberF` / … / `alignManCaster` | MANUAL values, absolute degrees within the game's span (`alignSpan`) |

**AUTO + intent.** Five sliders (`ALIGN_INTENT_ROWS`), each an offset from that value's AUTO
recommendation. Each slider's box shows the resulting value, the number to type into the game,
and typing there sets the offset back from it. Because they store offsets, the alignment keeps
following the chassis, springs and build type, with the preference on top.

| Slider | Value | Ends (− ↔ +) | Range |
|---|---|---|---|
| Camber F | front camber | MORE ↔ LESS (negative camber) | ±2.0° |
| Camber R | rear camber | MORE ↔ LESS | ±2.0° |
| Turn-in | front toe | SHARP (toe-out) ↔ STABLE (toe-in) | ±0.3° |
| Rear stability | rear toe | FREE ↔ PLANTED (toe-in) | ±0.3° |
| Steering feel | caster | LIGHT ↔ WEIGHTED | ±1.5° |

The table lists each slider's ends by offset sign. Camber F and the two toe sliders are drawn
mirrored (`flip` in `ALIGN_INTENT_ROWS`), so the looser end is on the right, as on every balance
slider ([SLIDERS.md](SLIDERS.md)'s direction rule). Camber F's + end, less negative camber, is on
the left, because more front camber is more front grip; on screen it reads LESS ↔ MORE. Camber R
is not flipped: more rear camber is more rear grip, the understeer side, so MORE stays on the left.
The toe sliders' + end, toe-in, is on the left, so toe-out is on the right; on screen they read
STABLE ↔ SHARP and PLANTED ↔ FREE. Only the drawing flips; the stored offset, the box and share
codes are unchanged.

```js
value = clamp(alignSpan(k, gm), round0.1(autoRec[k] + offset[k]))   // alignOut; no clamp in BeamNG
```

The result reaches out to the game's limit, the only one AUTO itself has. That was the owner's
call: the sliders exist to override the recommendation.

**MANUAL.** Five number fields across the game's span (`alignSpan`), for an alignment already in the game. Tune
Check DECODE feeds it, and that's why it's in INT: DECODE's step 1 has an ALIGNMENT
block (INT+, Forza modes), and loading it through LOAD CODE writes it here with `alignManual: true`. Only the
groups typed are imported, so an alignment goes in without the suspension, and the other way
round, in one undoable commit.

**Switching carries the numbers across** (`alignModePatch`, App's `setAlignMode`; AUTO here is
whichever AUTO, CORNER or TERRAIN):

- AUTO → MANUAL: the MANUAL values become what AUTO + intent printed. `alignAuto` is kept, so
  leaving MANUAL by the same button returns to the same AUTO.
- AUTO ↔ TERRAIN: the intent offsets stay as they are, nudging whichever AUTO is active.
- MANUAL → AUTO: the offsets become `alignOfsFrom(auto, manual)` against the AUTO being picked (not
  the one stored), the offsets that land it closest to the MANUAL values: `manual − autoRec`, rounded to 0.1°. `ALIGN_OFS_RANGE` is only the
  sliders' span, so this is exact for every MANUAL value inside the game's span. One outside it (a
  stored value, since the fields won't take one) lands on the game's end: `alignBeyondReach` lists it, and the `align.reach` flag (and a line in SHARE, with
  DRIVETRAIN ticked) says where it will land, e.g. `camber F -4.8 → -4.4°`.

**Leaving the device.** A share code carries only the offsets (ids 91–95, the ALIGNMENT part;
see [CODEC.md](CODEC.md)). Under MANUAL, `alignDrOut` translates the MANUAL values into offsets
first, the same way MANUAL → AUTO does. So a received alignment is always AUTO + intent and keeps
following the reader's car, and applying it puts the reader in AUTO. Garage SAVE / OVERWRITE
store the whole `dr`, so MANUAL comes back exactly on this device, with the translated offsets
beside it for the entry's COPY CODE.

**Loads that carry no alignment keep the live one.** A factory preset, and a garage build saved
before alignment moved into `dr`, keep every alignment field of the live tune
(`alignFieldsOf`, over the payload's: a preset's own `DEF_DR` spread would reset them; `buildDrOnLoad` for a garage build).
A garage build with any alignment field brings its whole alignment instead. A share code's DRIVETRAIN part never touches it either; only its
ALIGNMENT part does. The SHARE panel's DRIVETRAIN box says it carries the alignment.

**BEG** reads pure AUTO (`alignOut` with tier `beginner`). The stored mode, offsets and MANUAL
values are kept, not reset, the same as the BRAKES shift, so returning to INT brings them back.

**Retired: Nudge MECH / GRIP and Nudge Strength.** PRO used to tilt camber and toe toward the
Mech Balance Target's gap (MECH) or against the chassis's grip tendency (GRIP), scaled by a
0–100% strength. It was abstract, rounded back to the AUTO value at most strengths, and the
balance model never saw it, so the intent sliders replaced it. A saved `mech` or `grip` mode
migrates to AUTO. See [HISTORY.md](HISTORY.md).

**Migration.** Alignment used to live in its own key, `suspos_al_v2`. `migrateLegacyAl` runs
as `suspos_dr_v8`'s repair: a stored `dr` without `alignManual` predates the move and takes MANUAL
and its angles from the old key. See [PERSISTENCE.md](PERSISTENCE.md).

## Design decisions

From the alignment revamp that began in November 2026, which put the section in tuner vocabulary. The first four phases (output, controls, DECODE,
VISUALS) shipped and are described above and in [VISUALS.md](VISUALS.md#alignment); the fifth grew into the
[symptom fixer](IDEAS.md#symptom-fixer-int), still an idea.

| Decision | Choice | Why |
|---|---|---|
| Nudge MECH / GRIP | **Retired**. A saved `mech`/`grip` migrates to AUTO | Abstract (it follows a balance gap), often invisible (rounds back to the AUTO value), and the balance model never sees it |
| BEG | AUTO, plus the clearer output | Beginners read values; they don't tune alignment |
| INT | AUTO + intent sliders, **and MANUAL** | Tune Check's DECODE takes an existing in-game alignment and imports it into MANUAL, and DECODE is open below PRO |
| PRO | Everything in INT, plus the symptom fixer | The camber sliders came down to INT: MANUAL camber has to translate into something AUTO holds |
| Balance model | **Shipped, following dampers:** INT sizes alignment in points like DAMP (small, uncalibrated); PRO shows its direction only (`alignBalanceOf`, see [FORMULAS.md](FORMULAS.md)). The Handling Balance headline reads ENTRY · MID · EXIT in words from INT up; INT stays on its own point model, since PRO's % model rests on PRO-only inputs (track widths, measured natural balance) | None of the alignment constants are calibrated |
| VISUALS | Camber-vs-roll chart, and range strips | Picked from a longer list; the tyre front view and the top-down toe diagram are not planned |
| Reference steer angle | 10° (`CASTER_REF_STEER`) | Owner's call |
| Intent reach | Offsets may carry a value to the game's span (`alignSpan`); AUTO itself has no narrower band since December 2026 | Owner's call: the sliders exist to override the recommendation |
| What travels | Intent only. MANUAL translates to its closest AUTO setting on the way out, and on switching to AUTO; AUTO → MANUAL starts from what AUTO + intent shows | Owner's rule, so a received alignment keeps following the reader's car |

Still open: the intent sliders' ranges are first guesses, to be tuned with use. Left out of the VISUALS group: a second dot at the
ENTRY / EXIT roll.
