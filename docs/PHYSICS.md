# SUSP.OS — Hz, Spring, and Damping Formulas

The core physics engine: how a ride-stiffness slider position becomes a
spring rate in lb/in, how a damping ratio becomes a damper click count, and
how the various rear-Hz modes (FLAT RIDE / MULTIPLIER / MECH / CO-SOLVE /
INDEPENDENT / SHARED) derive the secondary axle's frequency. Scope note: this file
covers the *solve* math (Hz → physical output). For the separate *balance
direction* math (which axle being stiffer means oversteer vs understeer),
see [FORMULAS.md](FORMULAS.md). For camber/toe/caster, see
[ALIGNMENT.md](ALIGNMENT.md).

---

## Calibration constants

Key empirical constants calibrated from real Forza data:

| Constant | Value | Description |
|---|---|---|
| `ARB_RS_SCALE` | 540 | Default ARB click → roll stiffness per m² of track (N·m/rad), at the suspension, before the tyre. Per-car override via MEASURE ARB — see [ARB click scale](#arb-click-scale-measure-arb) |
| `TYRE_HZ` / `TYRE_REF_MASS` | 3.94 Hz / 269 kg | The tyre as a spring in series with each axle in Forza's displayed balance: a 3.94 Hz spring on a 269 kg corner, stiffening with √(corner mass). See [Tyres in series](#tyres-in-series-with-the-suspension-displayrsbalance). The default for every car; MEASURE NAT BAL's SPRING SPLITS fit a car its own — see [Per-car tyre stiffness](#per-car-tyre-stiffness-spring-splits) |
| `TYRE_HZ_MIN` / `TYRE_HZ_MAX` | 2.0 / 12 Hz | The range SPRING SPLITS' tyre fit searches. Readings that can't tell the tyre from either edge are flagged on the card: no real tyre is there, so a setup error is likelier |
| `TYRE_HZ_PRIOR_SD` | 0.25 (log) | The tyre fit's prior: log-normal around `TYRE_HZ`, 1σ 3.07–5.06 Hz. Picks inside the band one split leaves, and sets an untaken row's range. See [Per-car tyre stiffness](#per-car-tyre-stiffness-spring-splits) |
| `TYRE_FIT_SLACK` | 0.002 | 1σ of game/model disagreement beyond the 2dp rounding, softening the edges of each reading's ±0.005 in the tyre fit |
| `TYRE_BAND_Z` | 1.96 | The tyre fit's reported range (2.5–97.5%), and the range an untaken split row shows |
| `TYRE_SPLIT_DEF` | 2.5/4.5 and 4.5/2.5 Hz | SPRING SPLITS' starting front/rear Hz for its two rows, a mirrored pair. Editable per car on the card, as spring rates in the UNITS spring unit; each default starts at the rate the card prints (to its 0.1 lb/in, or the metric unit's one decimal), and the rows are stored and fitted as Hz |
| `MEASURE_BAR_CLICKS` | 1 | The bar clicks every MEASURE reading is taken with (Forza's floor), counted in the anchor (`natAnchorRsOf`), the step-2 probes and the split fit. See [Tyres in series](#tyres-in-series-with-the-suspension-displayrsbalance) |
| `TYRE_HZ_STALE_TOL` | 0.05 Hz | How far the car's tyre may move from the one a measured ARB scale was fitted on (`measuredArbTyreHz`) before the scale reads RE-MEASURE |
| `DAMPING_CALIBRATION` | 0.001 | Maps a damping coefficient (N·s/m) → Forza damper clicks: 1 click = 1,000 N·s/m = 1 N/mm/s. Measured from Forza Horizon 6 telemetry, good to about ±20% — see [Damper click scale](#damper-click-scale) |
| `TIRE_LOAD_SENS` | 0.15 | Grip falloff per unit Fz/Fz_ref — the tyre load sensitivity that lets roll stiffness shift balance |
| `TIRE_MECH_SCALE` | 0.08 | Tyre width rear/front ratio → mech balance offset via `0.08 × ln(twR/twF)`. Forza's displayed mech balance incorporates tyre width asymmetry; this correction ensures the calculator's output matches Forza's reading. Calibrated from Stage 2 testing (same suspension, tyre widths swapped) across MX-5, Ultima, and Scirocco |
| `MECH_BAL_GAIN` | 1.8 | Axle grip-capacity delta → balance offset (calibrated to the 0.5-neutral scale). Scales only the 0–1 figures; PRO's grip-margin percent leaves it out |
| `WIDTH_GRIP_EXP` | 0.4 | Tyre width → grip capacity, sub-linear exponent. Uncalibrated, and since the CHASSIS contributor it sets how large a tyre stagger reads on the Handling Balance bar — see [KNOWN_ISSUES.md](KNOWN_ISSUES.md) |
| `MECH_BALANCE_TARGET` | 0.60 | MANUAL Balance Target's raw default (`DEF_FE.arbBalAbs`), and the solvers' fallback for an unresolved `fe`. No longer what an untouched target aims at: `resolveArbBalTarget` resolves `null` to natural (a 0 offset). Not a physics constant — a default *goal*. Set from the Forza community's published road/circuit window of 0.55–0.65, whose neutral baseline is ~0.60 (0.62–0.65 is a rotation-biased touge setting). Was 0.65 until it was checked against that window — see [HISTORY.md](HISTORY.md). Measured in-game, 0.60 was neutral on none of the three RWD cars tested (loose on a 240SX and a Mustang Cobra R, short on a 911 Turbo), while natural understeered mildly on all four cars, which is why the untouched default moved to natural — see [KNOWN_ISSUES.md](KNOWN_ISSUES.md) |
| `AUTO_ROLL_REF_HZ` | 2.5 Hz | ARB Stiffness AUTO's reference: the chassis's natural roll is the roll of equal springs at this frequency with no bars (`autoNatRs`). Its own constant, not `NAT_BAL_REF_HZ`, which is frozen for MEASURE NAT BAL. Not calibrated — see [ARB AUTO: natural roll](#arb-auto-natural-roll) |
| `AUTO_FOLLOW` | 0.5 | AUTO's `k`: the share of a spring change that still reaches the roll. 0 would hold the roll fixed (ROLL °), 1 follow the springs |
| `AUTO_SHARE_MAX` | 0.5 | AUTO's ceiling on the bars' share of roll stiffness, `1 − AUTO_FOLLOW`: past it, softer springs would mean softer bars |
| `DIFF_BIAS_SCALE` | 0.14 | Diff lock % → handling bias contribution |
| `DIFF_TYPE_SCALE` | race 1.00 / sport 0.88 / rally 0.76 / offroad 0.52 / drift 1.10 | Effective lock per lock %, per diff type: the model says the same slider % produces less effective lock on Rally/Offroad than Race, more on Drift. **Unverified.** The code calls the values community-estimated, but no source or in-game measurement is on record, and the published guides checked describe the types as differing only in which sliders they unlock — see [KNOWN_ISSUES.md](KNOWN_ISSUES.md). AUTO divides its wanted (Race-equivalent) lock by it, so gentler types get more %; the balance multiplies the % by it — see [FORMULAS.md](FORMULAS.md). Sport is accel-only (no decel slider in-game) |
| `BRAKE_BIAS_SCALE` | 0.20 | Brake balance deviation → handling bias contribution |
| `FIT_HZ` / `FIT_CORNER_KG` / `FIT_TYRE_W` | 2.5–3.5 Hz / 269–476 kg / 215–335 mm | Not calibration — the *bounds of the calibration*. The spans of spring frequency, corner mass and section width the tyre-series fit was taken over, read by `balanceEnvelope` so the app can say when a figure is extrapolated. Nothing is clamped to them. See [Calibration envelope](#calibration-envelope-balanceenvelope) |

Constants other than `DAMPING_CALIBRATION` validated through a structured test protocol across three cars —
2017 Mazda MX-5 Cup, 2015 Ultima Evolution Coupe 1020, and 2011 Volkswagen
Scirocco R — covering balanced, understeer, and oversteer tyre configurations
and ARB ±10 click sensitivity sweeps.

**These constants only apply to the two Forza modes.** `ARB_RS_SCALE` and
`DAMPING_CALIBRATION` exist to bridge real physics onto Forza's abstract 1–N
"click" scales, which are needed because Forza hides its internal units. The
**BEAMNG** mode skips that step entirely and emits the pre-conversion values
the solver already works in — see [Physical-unit output](#physical-unit-output-beamng-game-mode)
below — so it introduces no new calibration constant and needs no validation
protocol.

**Ride-height-derived CG height** (INT/PRO CHASSIS section, CG Height Source
toggle, defaults to RIDE HEIGHT) is a plain geometric heuristic, not a
measured/validated constant — see [KNOWN_ISSUES.md](KNOWN_ISSUES.md) for the
full caveat.

**Game limits:** Horizon — ARB 65 clicks, damper 20 clicks. Motorsport — ARB
40 clicks, damper 40 clicks. BeamNG — none (see Physical-unit output below).

**Mechanical balance accuracy.** Mechanical balance (the **MECH BALANCE**
readout) is the rear fraction of roll stiffness *as Forza displays it*: each
axle's suspension (springs + bars) in series with its tyres (see below), plus
the tyre-width correction `TIRE_MECH_SCALE` and the MEASURE NAT BAL offset.
Against 33 in-game readings on three cars — springs split front/rear by up to
±0.15 at 2.5–3.5 Hz — the display model's rms error is about 0.006, inside
Forza's 2-decimal readout. The geometric natural balance (no measurement)
reads 0.017–0.028 below Forza on those cars; MEASURE NAT BAL removes that per
car.

### Tyres in series with the suspension (`displayRsBalance`)

Forza's displayed balance treats each tyre as a spring in series with its
axle: an axle shows `K·Kt/(K+Kt)`, where `K` is its suspension roll
stiffness and `Kt = tyreRollStiffness(cornerMass, track)`. That compresses
front/rear differences, and compresses them more the stiffer the suspension:
the stiffer spring stops being the soft link.

The evidence, from a far-offset sweep with the springs doing all the work
(RIDE BALANCE MECH, ARB 1/1): on the MX-5 Cup the game moved only **0.70** of the
predicted shift at 2.5 Hz, **0.675** at 3.0 Hz and **~0.61** at 3.5 Hz — a
straight line at each Hz, flattening with stiffness. A constant ratio and a
fixed extra stiffness (which would make the ratio *rise* with Hz) were both
ruled out. The series tyre fits all 13 MX-5 rows at once. Fitting the MX-5,
Scirocco R (65% front) and Ultima Evo (38% front, 245/335 tyres) together —
33 readings, including the equal-Hz natural readings each car was measured at
— gave:

- **Tyre frequency 3.94 Hz on a 269 kg corner** (`TYRE_HZ`, `TYRE_REF_MASS`),
  stable from the MX-5 alone (3.96) to all three cars.
- **Stiffness growing with √(corner mass).** Best fit 0.35 power; √ is within
  noise. A load-independent tyre would make natural balance drift with Hz on
  uneven cars, which none of the three did; stiffness proportional to load
  misses the Scirocco's rows. `tyreRollStiffness` expresses this as the tyre
  spring on a corner of mass `√(m·TYRE_REF_MASS)`.
- **No width term.** The Ultima's rows were predicted before measurement both
  with and without a width-proportional tyre; the width-free model won every row
  where they differed.

The Ultima rows were a genuine out-of-sample check: the model was fixed from
the other two cars first.

**Where it applies.** Only the displayed `mechBalance` in the Forza modes, and
MEASURE ARB's solve. The solvers (`mechSpringSplit`, CO-SOLVE, the ARB split)
still work in suspension space; `solveTune` re-runs them with an adjusted
internal target until the *displayed* balance meets the target (secant, at most
8 extra passes), then judges `mechBalClamped` against the target asked for.
A step that leaves the result unchanged means a clamp held both runs (Hz band,
bar limits); the loop steps on, doubling, instead of stopping, since the target
can lie past the clamped stretch, and it keeps the best run either way.
The physical (BeamNG) modes run the same loop against the suspension balance —
nothing is displayed there, but spring snapping still moves the result off the
target the solvers aimed at, and the loop takes that back out. So a
target-seeking mode asks for bigger spring or bar splits than before, and runs
into Forza's spring and bar limits sooner — targets that were never reachable in
the game now say so. Roll angle, the GRIP BIAS model, the contribution bars and
the physical (BeamNG) balance itself are unchanged: the calibration is of Forza's balance
readout, and nothing here measured the rest.

**MEASURE NAT BAL with the tyre term.** At equal ride Hz the display model's
natural balance moves slightly with Hz on an uneven car (about 0.01 per Hz on
the Ultima), so the Hz a reading was taken at is stored with it
(`ch.measuredNatBalHz`, set from NAT BAL SETUP's Measure Hz) and
`displayNatOffsetOf` anchors the display to the reading at that Hz, **with both bars at 1**:
Forza's bars bottom out at 1 and every MEASURE reading is taken there, so the anchor setup
(`natAnchorRsOf`) is the equal springs plus one click per axle (`MEASURE_BAR_CLICKS`) at the
car's click scale. It used to be the springs alone. That left the model unable to reproduce a
reading on the setup it was taken on, low by 0.0014 on a 1747 lb Ultima (MEAS. NAT BAL 0.63 at
2.26 Hz), where one click is about 2.4% of an axle's spring roll stiffness. The game showed 0.71
at bars 1/27.6 on that car's tune, where the old anchor said 0.703. With the click counted, the
model says 0.705 there and 0.699 at 1/20.4, where the game showed 0.70. The bias grows as the
car gets lighter or the Measure Hz softer. Readings
saved before the field existed use `NAT_BAL_REF_HZ` (2.5, which was the card's
default when those readings were taken). The card now defaults to **2.20 Hz**;
`NAT_BAL_REF_HZ` is frozen at 2.5 and must not follow it, or every legacy
reading is reinterpreted at springs it was never taken on.

**Natural balance lives in two spaces, and each has its own function.** "Natural" is the
chassis's own balance at equal springs with the bars at 1, Forza's floor:

| Function | Space | Measured | Unmeasured | Used by |
|---|---|---|---|---|
| `natRsOf(ch)` | roll stiffness — the real car's rear roll-stiffness fraction | reading − `tireCorr` | `natGeomOf` | `gripNeutralOf`/`gripBiasOf` (the grip model), CHASSIS ARB split |
| `natDisplayOf(ch, gameMode)` | display — what the game shows | the reading, verbatim | `natDisplayModelOf` | Balance Target deltas and `sanitizeTune`'s clamp, Balance Guide, MECH BALANCE strip, the VISUALS roll-split ticks and ghost rings |

`natDisplayModelOf` is the model's prediction of what MEASURE NAT BAL would read: the
tyre-series display (`displayRsBalance`) at equal springs of `NAT_BAL_PROBE_HZ` (2.20, the
card's default) with one click per bar at the car's click scale, plus `tireCorr`, in the Forza modes, and plain geometry plus `tireCorr` in
physical modes, which display the suspension fraction. The measured and unmeasured
branches agree by construction: `displayNatOffsetOf` reproduces a reading at the Hz it was
taken, and `natRsOf + tireCorr` is the reading.

A 0-delta target is therefore "display exactly the natural". The solvers convert a
display target to their model roll-stiffness space as `target − tireCorr − natOffset`,
which returns exactly to the geometric baseline when measured and in physical modes;
unmeasured in Forza it lands within the tyre-series compression of it (a few thousandths
on an ordinary car), which `solveTune`'s display-space pass closes. `tests-beamng.js`
checks the end result: a 0-delta MECH target displays its own natural in every mode.

**A reading describes one car in one state.** `natDisplayOf` returns the
reading **verbatim** and never consults the chassis, so editing front bias, track
widths or tyres afterwards leaves the app reporting a balance the car no longer
has. `measuredNatBalRef` records what the model itself predicted at the moment of
the reading — `natGeomOf(ch) + tireCorrOf(ch)`, the geometry estimate plus the
tyre term, which is exactly the quantity the reading replaces — and `natBalStale`
flags the reading when that prediction has since moved by `NAT_BAL_STALE_TOL`.

The tolerance is **0.01**, the resolution MEAS. NAT BAL is typed and displayed at:
a smaller move cannot be distinguished from the precision of the measurement it
would invalidate. On the default chassis that is about **1 point of front weight
bias** (1 pt ≈ 0.0100, so 2 pt flags and 1 does not) or **3 cm of track**
(5 cm ≈ 0.0162 flags, 1 cm ≈ 0.0033 does not) — pinned in `tests-beamng.js` so a
change to `natGeomOf` or `TIRE_MECH_SCALE` that makes the flag hair-trigger or
useless fails there.

**Uniform weight does not move it at all**, and that is not an approximation:
corner mass appears in both the numerator and the denominator of `natGeomOf`, so
it cancels exactly. Only the front/rear *split* does. Which is also physically
right — at equal Hz the axle roll stiffnesses scale with the same mass factor, so
the natural balance is genuinely unchanged.

Readings taken before `measuredNatBalRef` existed carry `null` and are never
flagged: there is nothing to compare against, and guessing would flag every
pre-existing reading at once. Same treatment `measuredArbNatHz` gets via
`NAT_BAL_REF_HZ`.

### Per-car tyre stiffness (SPRING SPLITS)

`TYRE_HZ` is the best single value for the three calibration cars, not every car's. A 1098 kg
50/50 car on 315/360 tyres (MEAS. NAT BAL 0.51 at 3.5 Hz, click scale 747) showed it: on its
tune's springs, 3.19 Hz front and 3.94 Hz rear, the game read **0.58** at bars 1/1 where the
model said 0.567. The game needed 54.7/4.5 bars to show 0.51, while the app solved 41.3/4.5. On
springs that stiff a front click moves the balance only about 0.001, so a 0.011 display error is
13 clicks. Both readings fit together only if this car's tyre acts like a **4.2–5.5 Hz** spring
(refitting its click scale through each candidate). The calibration rows point the same way where
they can: the MX-5 rows with one axle near 4 Hz read 0.008–0.009 further from neutral in-game than
the model, once its natural is taken as the 0.525 its mirrored pairs average to rather than the
0.52 typed. But the joint fit still prefers 3.94 (rms 0.0048, against 0.0049 at 4.1 and 0.0060
at 4.3), because the Scirocco gets worse as the tyre stiffens. So the default stays and a car can
measure its own.

**The readings.** Step 1 of MEASURE takes up to two more readings, optional and Forza only, with
the bars still at 1 and the springs split front/rear. Each row's front and rear Hz are set per
car, since a car's spring range decides what it can reach (one car's front goes to 5.4 Hz,
another's rear only drops to 1.1). The defaults (`TYRE_SPLIT_DEF`) are a mirrored pair, 2.5/4.5
then 4.5/2.5. A mirrored pair separates the two unknowns: its **spread** is set by the tyre, since
a stiffer tyre squeezes a split less, and its **average** is the natural. Modelled on the 315/360
car, the MX-5 and the Scirocco with 2-decimal readings (1σ of the tyre Hz):

| Split | Tyre Hz, 315/360 car | MX-5 | Scirocco |
|---|---|---|---|
| 2.5 / 3.5 | ±0.15 | ±0.11 | ±0.12 |
| 2.5 / 4.5 | ±0.09 | ±0.07 | ±0.07 |
| 2.0 / 5.0 | ±0.07 | ±0.05 | ±0.05 |

The stiff side matters most, because the tyre only becomes the soft link once the spring is
stiff. On the 315/360 car's tune, ±0.09 Hz of tyre is about ±1 front click. A single split
reading pins the tyre nearly as well (±0.12 Hz), but it carries the natural's rounding as well,
about another ±0.2 Hz.

**The fit** (`tyreFitOf`, `fitTyreHz`) is joint, over the MEAS. NAT BAL reading and the splits.
It solves for the tyre Hz `T` and a natural anchor `a`. A split reading is modelled the way
`displayNatOffsetOf` models the tune, `displayRsBalanceAt(springs, T) −
displayRsBalanceAt(step 1's equal springs, T) + a`, which is linear in `a`.

Every reading is 2dp, so it is an interval, ±`ARB_READ_HALF_STEP` (0.005), not a point. At a
given `T` each reading therefore pins `a` to a window: NAT BAL to its typed value ± 0.005, a split
to its reading minus its modelled offset, ± 0.005. Where the windows overlap, `T` agrees with
every reading to within the game's rounding. With `a` and the rounding both uniform, the
likelihood of `T` is the length of that overlap, its edges softened by `TYRE_FIT_SLACK` (0.002)
so readings that slightly disagree still fit smoothly. Times a weak log-normal prior around
`TYRE_HZ` (`TYRE_HZ_PRIOR_SD`, 1σ 3.07–5.06 Hz), on a log-Hz grid across `TYRE_HZ_MIN..MAX`, that
is the tyre's posterior. The fit reports its mean (in log Hz) as the tyre, its 1σ (`sd`) and a
2.5–97.5% range (`lo`/`hi`, `TYRE_BAND_Z`). The anchor `a` is the least-squares anchor of the
readings at that tyre, clamped to the typed value ± 0.005.

That replaced a least-squares search for `T`, with `a` clamped to ± 0.005 of the typed value.
That fit treated NAT BAL's rounding as an interval and the splits' as points, so it pulled `a`
toward the typed value and pushed the error into `T`. With one split, a whole band of tyres fits
both readings exactly, and it returned whichever end of the band sat nearest the typed natural:
5.12 Hz for the motivating 0.58 reading, whose band runs 4.22–6.01. The posterior puts it at 4.98.
The prior is there for that case. A mirrored pair outweighs it: a 6 Hz tyre, 1.7σ out, still fits
5.91. The anchor stayed least squares rather than becoming the middle of the windows. The two
differ by under a rounding step, but on the Ultima, the one car with real step-2 readings to judge
by, the middle tipped step 2's ARB fit from 370/395 (residuals 0.0006) to a single 361 (residuals
0.0047). Both
sides carry the 1-click bars the readings were taken with, at the car's click scale. They were
first left out, which shifted the Ultima's front-stiff split by 0.005, a whole rounding step. Counting
them ties the tyre to the ARB scale, which is itself fitted through the tyre, so step 2 fits the
two together (`fitArbScalesStable`: fit the scale, put it on the car as MEASURED stores it, refit
until the rounded scale stops moving, at most four passes; it settles in two). The first pass
starts from the default scale, not the car's own: the tie can settle a click either side within
the readings' rounding, and MEASURED refits on every edit, so starting from the stored scale made
the same readings give 375 or 374 depending on the order they were typed. The tie is one click
deep, so a few percent of scale moves the tyre by hundredths of a Hz. Recovery from 2dp readings
of a mirrored 2.5/4.5 pair, on the 315/360 car with its true natural 0.513: a true 4.7 Hz tyre
fits 4.84 ± 0.11, 3.94 fits 3.92 ± 0.07 and 6.0 fits 5.91 ± 0.16. Each true tyre falls inside the
fit's range.

**What MEASURE shows from it.** Three things, all from the same model:

- **An untaken row's range.** Beside a split not yet read, where its reading can land
  (`splitBandOf`): the other split's fit carried to this row's springs if that split is in,
  else the prior's range. On the 315/360 car at 2.5/4.5 the prior alone gives 0.61–0.72, so a
  first split well off the seed is information, not a typo. With the mirror read it narrows to a
  hundredth or two.
- **CHECK on a read row** that falls outside that range by more than the rounding. The range
  leaves the row out, since a reading measured against a fit that includes it always looks close.
  With two splits that disagree, both read CHECK: NAT BAL alone can't say which is off.
- **How tightly the rows' Hz would pin the tyre** (`tyreSplitSdOf`), live as the rows' spring boxes move: the
  Fisher information of 2dp readings (rounding σ = 0.005/√3) on `T` and `a`, at the tyre in use.
  It is the table above, for the car on screen. On the 315/360 car it gives 0.15, 0.086 and
  0.072 Hz for the three rows. A stiffer stiff side tightens it, and a softer soft side barely
  moves it.

IN USE prints the fitted tyre with its 1σ. When the readings disagree (`misfit`) the posterior
collapses onto the least-bad tyre and its 1σ shrinks toward 0, which would read as precision, so
the ± is dropped then.

**What it changes.** `displayRsBalance` runs on `tyreHzOf(ch)`, the fit or `TYRE_HZ`, and
`measuredNatBalOf` returns the fit's refined natural. Everything Forza displays, every natural
anchor and step 2's ARB fit (through `arbProbeBalOf`) pick both up from there. The readings are
stored, not the fit (codec ids 116–121), so the fit follows step 1 when it is retaken and never
goes stale against it. A measured ARB scale records the tyre it was fitted on (id 122,
`measuredArbTyreHz`) and reads RE-MEASURE once the tyre moves more than `TYRE_HZ_STALE_TOL`
(`arbTyreStale`). With illustrative splits for a 4.7 Hz tyre (0.70 and 0.33), the 315/360 car's
step-2 readings refit to a 4.85 Hz tyre and a click scale of 569 rather than 747 (the splits alone
fit 4.84 ± 0.11). Its solve is
then 54.9/5.2, against the 54.7/4.5 the game asked for, where it used to be 41.3/4.5.

Re-running the three-car calibration with the 1-click bars counted leaves `TYRE_HZ` where it was:
rms 0.0048 at 3.94 against 0.0047 at 4.0 and 0.0049 at 3.9, so the default did not move.

A car without split readings returns from `tyreFitOf` on two property reads and is bit-for-bit
what it was. The fit holds only at the tyre pressures it was taken at, like every MEASURE reading
(see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

### ARB click scale (MEASURE ARB)

One Forza ARB click adds `arbClickRsOf(ch, axle)` = `arbScaleOf(ch, axle)·track²`
of suspension roll stiffness on that axle, before the tyre. Every click↔roll-stiffness
conversion in the Forza modes goes through `arbClickRsOf`. `arbScaleOf` returns
`ch.measuredArbClick` when MEASURE ARB is set, else `ARB_RS_SCALE`. For the rear it
returns `ch.measuredArbClickR` instead when that is set, which happens only when
step 2 found the axles differ; `null` means "same as the front". MEASURED also
records the MEAS. NAT BAL and Hz the scale was measured against
(`measuredArbNat`/`measuredArbNatHz`), and the tyre it was fitted through
(`measuredArbTyreHz`, see [Per-car tyre stiffness](#per-car-tyre-stiffness-spring-splits)),
and `arbScaleStale` flags RE-MEASURE once those stop matching. The scale is still used while flagged; the flag only says it
was solved against a different anchor.

The constant was 240, then 285, both fitted without the tyre term, which folded
the tyre's softness into the click. Refitting the same in-game MAN bar sweep
(three cars at 2.50 Hz, equal springs, bars swept front- and rear-biased) under
the tyre-series model gives about **579 (MX-5 Cup), 438 (Ultima Evo) and 626
(Scirocco R)**, each within Forza's rounding. The spread is the same as before:
Forza normalises the 1–N slider per car, so no single constant fits every car.
540 is the compromise default. The bar data alone,
with each car's scale free, prefers a tyre frequency of 3.5 Hz or more and is
flat from there, so it agrees with the springs' 3.94 without pinning it.

**The axles can differ.** An earlier fit of separate front and rear scales, made
before the tyre refit, gave ratios within noise of 1. That no longer holds up.
Under the tyre-series model the Scirocco R's two in-game readings (FWD, 65% front,
bars 14/51 → 0.47 and 62/3 → 0.31) fit only front/rear ratios of **1.02–1.31**,
never ≤ 1. Two readings can't narrow that further, but it is why the four-reading
fit below allows a split. The `track²` weighting itself is kept: a per-axle scale
absorbs any error in it along with any real difference in Forza's slider.

MEASURE ARB (TUNE CHECK's MEASURE mode, **step 2**, below NAT BAL SETUP) finds
the per-car value. MEASURE presents the two procedures as numbered steps in one
column, in the order they have to happen: step 2 is solved against step 1's
reading, on step 1's springs, and is locked until that reading exists. On the NAT
BAL springs, the user sets the bars to each of `arbProbesOf(H)` in turn — `1 / H`,
`H / H`, `H / 1` and `h / h`, an order that moves one bar per step until the last (`H` = the ARB ceiling, `lim.arb`, 65 in Horizon and
40 in Motorsport; `h = round(H/2)`) — and types Forza's mech balance for each.
`arbProbeBalOf` is the display model each reading is compared against (tyres,
`tireCorr` and the MEASURE NAT BAL offset, which is why that must be set first),
as a function of a front and a rear scale. It is handed the Hz **step 1 was read
at** (`ch.measuredNatBalHz`, falling back to `NAT_BAL_REF_HZ`), not the live
Measure Hz (the NAT BAL row's Hz box): step 2 is defined to be taken on step 1's
springs, and the offset the solve subtracts is isolated at that same Hz. The card
seeds Measure Hz from it on open, and marks the row RETAKE if it is later moved away.
`solveArbScale` remains the one-reading, one-scale bisection on the same model. The probe's
anchor carries the 1-click bars at the *candidate* scales (`displayNatOffsetAt`), so a probe at
1/1 on step 1's springs reads exactly step 1's reading whatever scale is being tried.

**Why four readings.** `1 / H` is almost all rear bar and `H / 1` almost all
front, so with only those two, a per-axle solve rests each axle's scale on one
2-decimal reading. Simulated on the app's own functions (default car, 62% front,
and an 8 cm wider rear track; readings carrying ±0.005; worst balance error over
bars 20/20, 30/10, 10/30 and 40/40):

| true front/rear ratio | one scale, 2 readings (before) | per-axle, 2 readings | per-axle, 4 readings, with fallback |
|---|---|---|---|
| 1.0 | 0.002–0.004 | 0.012–0.014 | 0.002 (one scale chosen every time) |
| 1.3 | 0.017–0.019 | 0.010–0.015 | 0.004 |
| 1.6 | 0.032–0.034 | 0.010–0.011 | 0.004–0.005 |

Per-axle on two readings is 3–5× worse on a car whose axles match. `H / H` and
`h / h` read the axles against each other, which is what makes the split solvable;
in the same simulation they beat both `H / h · h / H` and `H / H · 1 / 1`.

**The fallback is the rounding, not a threshold.** `fitArbScales` first looks
for one scale that puts *every* reading within `ARB_READ_HALF_STEP` (0.005, half
of Forza's 2-decimal step) of what was shown: the least-squares single scale, or,
failing that, the one that minimises the worst residual. If one exists, the
readings cannot tell the axles apart, and both share it (`split: false`). Only
when none does is a front and a rear scale fitted, by least squares (coordinate
descent of log-space golden-section searches, seeded from the single fit). A
ratio threshold would have to be tuned and would be wrong somewhere; this asks the
readings directly whether they exceed their own precision. A reading no front/rear
pair in `ARB_SCALE_MIN..MAX` (150–1500) could produce is marked CHECK
(`arbReadReachable`) and nothing is fitted.

Each reading shows its residual against the chosen fit — FITS, or OFF ±0.00x —
rather than only the result. The result alone hid the one thing worth seeing:
whether the readings agree, since a fit through three good readings and a
mistyped one is bad and nothing said so. Past `ARB_FIT_MISFIT` (**0.0075**, 1.5
display steps) on any reading, no pair explains them. A pair fitted to
exactly-rounded readings never leaves one step, while a mistyped digit lands at
0.01 or more. The warning names the worst reading and suggests rather than accuses,
and MEASURED still applies the fit: it informs, it does not block.

This replaced the two-reading version's `ARB_SCALE_SPREAD_WARN` (0.45), which
flagged the gap between the two readings' single-scale solves. That gap was mostly
rounding (up to 29.5% on a car the model fits exactly) plus front/rear asymmetry
(~34% at 5%, ~49% at 20%). Under four readings the asymmetry is fitted rather than
warned about, and per-reading single-scale solves no longer mean anything.

Which scale the car uses is a **SCALE IN USE** toggle: `DEFAULT 540` against
`MEASURED n`, or `MEASURED front / rear` when split (`fmtArbScale`). It is a toggle
rather than an APPLY/RESET pair. `DEFAULT` nulls the stored reading, holding
`sanitizeTune`'s invariant that `useMeasuredArbClick` being false means
`measuredArbClick`/`measuredArbClickR`/`measuredArbNat`/`measuredArbNatHz` are
null. The typed readings live in the modal, so flipping back costs one tap while
it is open. `MEASURED` is disabled until there is a scale to select.

`H` is the ceiling rather than a fraction of it because the wider the bar
spread, the more of the displayed balance the bars account for: **±5.3%** of the
scale against ±5.8% at 70% of the ceiling, at the 2.20 Hz default. That gain
shrinks and then reverses as the springs soften — by 1.0 Hz the balance sits far
enough toward the extremes that the tyre-in-series term compresses it, and 70%
reads better — so the ceiling and the probe Hz below are **not** additive. No
car's reading leaves the card's 0.05–0.95 entry bounds at any scale in
`ARB_SCALE_MIN..MAX`.

**Softer probe springs sharpen the reading.** The lower the Measure Hz, the more
of the displayed balance the bars account for, so the same 2-decimal reading pins
the scale harder: about ±6.8% of the scale at 2.5 Hz, ±6.0% at 2.20 and ±4.8% at
1.5. The field's default is 2.20 rather than lower because the spring rate it
asks for still has to exist in the game's range on a heavy car; the field goes
down to 1.0 for anyone whose car allows it, and the card says so. Scales measured before the tyre term (codec ids 70/71)
are dropped, not converted.

Changing the scale moves clicks, not stiffness: AUTO, SHARE, ROLL and the
balance solves ask for the same roll stiffness and print fewer or more clicks.
MAN clicks are taken as typed, so their stiffness, roll angle and balance
change instead.

The physical at-limit tendency (**GRIP BIAS**) is derived separately from a
lateral-load-transfer model — see [Mech balance grip model](#mech-balance-grip-model-axlelatgmechbalancelltbalancefromrsbal)
below. The two are reconciled by bisection so a balance target round-trips to
the spring/ARB split that achieves it.

---

## Ride Stiffness slider ↔ Hz

```js
HZ_MIN = 0.5, HZ_MAX = 6.0                          // the whole app's spring-frequency band
                                                    // (HZ_MAX can't pass 6: see rsToHz)
rsToHz = rs => rs > 6 ? 0.8 + (rs/100)*2.7 : rs      // migrates old 0-100 integer saves to Hz
hzToRs = hz => round(clamp(HZ_MIN, HZ_MAX, hz), 0.001) // snaps a raw Hz value to the grid, in range
```

`fe.rideStiffness` stores Hz directly today; the `rs>6` branch in `rsToHz`
exists only to auto-migrate pre-Hz saves/share-codes that stored an
integer 0-100 slider position instead.

### The 0.001 Hz grid

`hzToRs` and `sanitizeTune` both round `fe.rideStiffness` to **0.001 Hz**. This
is the floor under every stiffness input, not any slider's step — the Hz sliders
themselves still step by 0.01, which is what arrow keys and the wheel move by.

The grid is finer than the sliders because BOTTOM G's does not write Hz directly:
it solves Hz from a g target (`hzOfBottomG`: `Hz = √(LANDING_G·(g − 1) / rideHeight) / 2π`,
bottoming from rest) whose slider steps by 0.01 g. That map is `Hz ∝ √(g − 1)`, so
`dHz/dg = Hz / 2(g − 1)` and one g step is worth less and less Hz as the target rises.
On the default car's 0.13 m front it is roughly 0.012 Hz at the soft end and 0.002 Hz
at the stiff end. On the old 0.01 Hz grid most of the stiff-end steps rounded to the
value they started from, so several consecutive g steps changed nothing. 0.001 Hz is
finer than any step that slider can take on ride heights up to about 0.23 m; above
that the stiff end of the slider steps finer than the grid, and a g step there can
land on the Hz it started from.

The secondary axle is unaffected either way: `rearHzMan` and `rearHzMult` are
clamp-only in `sanitizeTune`, so a derived secondary Hz carries full precision. In
BeamNG both axles are re-derived from the snapped spring rate anyway
(`PHYS_SNAP.spring`), which is coarser than either grid.

## Spring rate (`solveSpring`)

```js
solveSpring(hz, mass, mr) = (hz*2π)² * mass / mr² / LB_IN_TO_NM
```

Standard `k = m·ωₙ²` spring-rate-from-natural-frequency relationship
(`ωₙ = hz*2π`), divided by motion ratio squared (`mr` — always `1` in this
app's calls, since Forza's displayed spring rate is wheel-rate, not
suspension-lever-rate) and converted from N/m to lb/in via
`LB_IN_TO_NM = 175.126790921` (the constant is N/m per lb/in, despite the name).

Springs are the one output that was never click-based, which is why the
physical-unit game mode below needs no change to this solve at all — only the
display conversion differs.

## Damper clicks (`solveDampRaw` + `computeTune`'s `clampDamp`)

```js
criticalDamping(hz, mass) = 2 * sqrt((hz*2π)² * mass * mass)   // cc, the ζ=100% reference
solveDampRaw(hz, mass, z) = criticalDamping(hz, mass) * (z/100) * DAMPING_CALIBRATION
```

`z` is the damping ratio (ζ) as a percentage (>100% = overdamped, allowed
because some Forza dampers support it) — 1-200% for Rebound ζ, 1-115% for
Bump ζ (`DAMP_ZETA_FLOOR`, see [The 1% floor keeps the split](#the-1-floor-keeps-the-split)). `DAMPING_CALIBRATION = 0.001`
makes one click 1,000 N·s/m; how that was measured is under
[Damper click scale](#damper-click-scale).

`solveDampRaw` is deliberately unclamped. `computeTune` solves all four
values from it, then scales front and rear together (`dampScale`) so the
pair fits the game's click limit without losing their ratio, and only then
applies the `1..lim` bound per value (`clampDamp`). Clamping before scaling
would distort the front/rear relationship, which is why there is no
clamping single-value helper — a `solveDamp` that did its own clamp existed
once but had no callers left and was removed. `tests.js` still mirrors that
older shape; see the note above its copy there.

One exception: under BUMP BALANCE → EQUAL CATCH the bump pair is never scaled. Its balance is
in catches, not in the pair's click ratio, so each axle is held to `1..lim.damping` on its own.
At the floor `catchZetas` has already balanced the two catches (`catchFloorOf`, under
[BUMP BALANCE](#bump-balance-a-mode-of-bumps-own)), and scaling up to keep the ratio would firm
the other axle without bound as the stiffer axle's need falls. At the ceiling, scaling down would
leave both axles short of a drop one of them can catch; capped on its own, only the capped axle
is short, `dampClamp.bmp` reads `'ceil'`, and the LANDING warning names that axle and the ceiling
rather than the clamp warning's "keeping its front/rear ratio".

### `impliedZeta` — back-calculating ζ from the final click value

```js
impliedZeta(v, hz, mass, calib) = v * 100 / criticalDamping(hz, mass) / calib
```

The exact inverse of `solveDampRaw`. Once `rebF`/`rebR`/`bumpF`/`bumpR` are
solved (scaled and clamped to `1..lim.damping`, then 0.1-click rounded),
`computeTune` reassigns `zetaF`/`zetaR`/`bumpZetaF`/`bumpZetaR` by running
each final click value back through `impliedZeta` — so everything
downstream of that point (`settleF`/`settleR`, the output cards' ζ%
sub-labels, `bDampBias`) describes the damping the *displayed* click value
actually produces, not the pre-clamp target that was originally solved
for. `dampClamp` (`{reb, bmp}`, each `'ceil'`, `'floor'` or null) records which bound each stroke's
scale fitted, so the output warning can say which way to move; `dampingClamped` is either being set.
Same treatment `rsAbF`/`rsAbR` already get for ARB (recomputed from
the clamped click values rather than the pre-clamp roll-stiffness target,
"so the balance bar shows what the game will really do").

Because `solveDampRaw` is linear in `z`, a uniform proportional scale-down
(`dampScale`) applied to the raw value is mathematically identical to
scaling ζ itself by the same factor — so front and rear converge on the
*same* implied ζ when they were clamped from the same target, even though
their Hz/mass differ and their final click values differ. A car requesting
115% ζ on both axles but hitting the 1–20 click ceiling might show 18.1/20.0
clicks and **23%** ζ on both — a large, meaningful gap from the nominal
115% target, not rounding noise. In the unclamped case this is a no-op
beyond ~0.1-click rounding.

### Damper click scale

Measured in Forza Horizon 6 in December 2026 from its Data Out telemetry (suspension travel in
metres, about 244 samples a second). Two cars were driven over speed bumps with rebound and bump
set to the same clicks on both axles: a 2,223 lb car, and a 4,717 lb one on soft and on stiff
springs. A two-axle model of the car was fitted to how the bounce dies away, using only the part
after the rear wheels are clear of the bump. Measuring while they are still on it gives false
answers. A tenth run used the light car with its real tune, rebound 3.2 / 3.5 and bump 1 / 1, on
55 psi tyres instead of 27, fitted with rebound and bump kept separate.

| Car, springs front/rear | Clicks | N·s/m per click | Constant that gives the right ζ |
|---|---|---|---|
| Light, 128 / 198 lb/in | 1 | 883 | 0.00098 |
| | 2 | 815 | 0.00113 |
| | 3 | 922 | 0.00090 |
| Light, 128 / 198 lb/in, 55 psi | rebound 3.2 / 3.5, bump 1 | 968 | 0.00093 |
| Heavy, 123 / 123 lb/in | 1 | 1,110 | 0.00084 |
| | 2 | 1,210 | 0.00071 |
| | 3 | 982 | 0.00084 |
| Heavy, 327 / 379 lb/in, 15 psi | 1 | 859 | 0.00101 |
| Heavy, 327 / 379 lb/in, 55 psi | 1 | 918 | 0.00097 |
| | 3 | 718 | 0.00114 |
| **Mean** | | **939** | **0.00095** |

The two columns differ because the fit also finds the spring rate, which comes out at 67–88% of
the tuned one; the last column is the constant that makes the app's ζ, worked out on the tuned
spring, match the ζ the car showed. 0.001 is used rather than either mean: it sits between what
the two columns imply (0.00107 and 0.00095), and the spread, about ±20%, can't tell it from them.

It was 0.00135 (741 N·s/m per click) from May to December 2026
([HISTORY.md](HISTORY.md)). No run's ζ asks for that much. The evidence is not one-sided, though:
with the click held at each value, 1,000 follows the motion better in seven of the ten runs, by a
wide margin on the soft springs, and 741 very slightly better in the other three.

The tenth run is mostly a test of rebound. Fitted on its own, bump came out at 726 N·s/m, but at
1 click it barely affects the motion, so that figure is weak.

What it doesn't cover: an exact figure for bump on impact, Motorsport, and more than 3.5 clicks.
See [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Physical-unit output (`beamng` game mode)

Both Forza modes express springs, dampers and ARBs as abstract "clicks" on a
fixed `1..N` scale, because Forza hides its real internal units — that is what
`DAMPING_CALIBRATION` and `ARB_RS_SCALE` exist to bridge. BeamNG builds its
tuning sliders per-vehicle from the car's Jbeam `variables` block, so there is
no universal scale to calibrate against and inventing a third click range would
mean inventing a constant with nothing to validate it.

Instead `GAME_LIMITS.beamng = {damping:null, arb:null, physical:true}` marks a
mode that **skips the click-compression step** and emits what the solver already
works in. `computeTune` branches on `isPhysical(gameMode)`, never on the mode
name, so a future physical-unit game costs one `GAME_LIMITS` entry.

**Units are taken from BeamNG's own tuning sliders**, verified against a screenshot
of a stock vehicle's defaults. They are not the most conventional SI spellings and
must not be "tidied":

| Output | Forza | BeamNG slider | Bridge |
|---|---|---|---|
| Spring Rate | lb/in | **N/m** (*not* N/mm — a 1000× error) | the solve is identical; `LB_IN_TO_NM` is already N/m per lb/in |
| Bump/Rebound Damping | 1..`lim.damping` clicks | **N/m/s** (≡ N·s/m) | `solveDampRaw`'s `calib` argument: `DAMPING_CALIBRATION` or `1` |
| Anti-Roll Spring Rate | 1..`lim.arb` clicks | **N/m**, a *linear* rate | `clk()` skipped, then `k = 2·rs/track²` at the display layer |

`cc = 2·√(wr·mass)` has units kg/s ≡ N·s/m, so `cc·(ζ/100)` is a genuine damping
coefficient — the same quantity BeamNG's damping variables hold. No new empirical
constant is introduced anywhere in this path.

Note the ARB conversion changes *kind*, not just scale: the solver's currency is
torsional roll stiffness (N·m/rad) while BeamNG asks for a linear rate. The
inversion of `rs = k·track²/2` is the same relationship the spring side already
uses. `fe.arbMan{F,R}` is always **stored** as roll stiffness; the N/m a user sees
and types in a physical mode is converted at the field boundary only, so the
game-mode selector's conversion (`crossArbUnits`) and `computeTune` both stay in
one unit.

**The ARB conversion assumes the bar acts at the wheels, until ARB Motion Ratio is set.** BeamNG's linear
anti-roll rate is specified at the *bar's own lever*, not at the wheel, and reaches
roll stiffness through that lever squared: the BeamNG forum gives it as *"the
stiffness you get would equal the beamSpring you put in multiplied by length of the
arm to the power of 2,"* alongside a warning that the motion ratio means real-life
values don't transfer. `k = 2·rs/track²` implicitly assumes the arm **is** the full
track — i.e. that the bar acts at the wheels. A real bar attaches inboard, so its
arm is shorter and the required N/m is higher by `(track/arm)²`. This is why the
output measures 4–6× soft against a stock vehicle. The fix is the PRO ARB Motion Ratio
F / R input, `k = 2·rs/(track²·mr²)`, defaulting to 1.0. While an axle stays at 1.0 its
Anti-Roll row also prints a `≈` figure, the same rate at `ARB_MR_TYPICAL = 0.45` (≈4.9× on
the default chassis), so BEG and INT, which have no ratio field, still see a usable number.
It is display only and not a default: nothing solves on it, and saves and share codes are
untouched. Two things remain unknown and are not guessed at: the exact coefficient
(`k·arm²` vs `2·k·arm²`) and any given vehicle's arm length ([KNOWN_ISSUES.md](KNOWN_ISSUES.md#open--beamngs-anti-roll-rate-rests-on-an-arm-ratio-the-app-cant-know)). The full derivation
and the eliminated hypotheses are in [HISTORY.md](HISTORY.md#arb-motion-ratio-f--r).

**Snapping to BeamNG's slider increments.** Confirmed in-game (not guessed):
Spring Rate snaps to the nearest 500 N/m, Anti-Roll Spring Rate to the nearest
1000 N/m, Bump/Rebound Damping to the nearest 100 N/m/s. These live in
`PHYS_SNAP` beside the calibration constants.

This is BeamNG's counterpart to Forza's click grid, and `computeTune` treats it
the same way. **The snap happens at the output boundary, and the physics the app
reports is then derived from the snapped value** — not from the pre-snap target:

| Snapped | Re-derived from it |
|---|---|
| spring rate (500 N/m) | `fHz`/`rHz`, and through them `rsSpF`/`rsSpR`, the ARB budget, `rollDeg`, settle times |
| rebound/bump (100 N/m/s) | `zetaF`/`zetaR`/`bumpZetaF`/`bumpZetaR` via `impliedZeta`, and `settleF`/`settleR` |
| anti-roll rate (1000 N/m) | `rsAbF`/`rsAbR`, and through them `mechBalance`, `bAb`, `bTot`, `arbShare` |

The reason is the same one that made Forza back-calculate ζ from its clamped
click values: this app is a starting-point calculator whose numbers get typed
into a tuning menu, so the figure printed next to an output row has to describe
the tune the user can actually dial in. A front spring printed as `45500 N/m`
beside `1.75 Hz` was previously a small lie — 45500 N/m gives 1.7476 Hz on the
default chassis, and 1.75 Hz needs 45627 N/m, a rate the slider cannot hold.

Springs are the one place BeamNG snaps where Forza does not: Forza's spring
input is fine-grained enough that the pre-snap Hz *is* the Hz you get, so
`solveSpring`'s result flows through untouched there. Ordering matters — the
spring snap runs before the damper solve and before `rsSpF`/`rsSpR`, so a single
forward pass leaves everything downstream consistent with no second solve.

Three things deliberately do **not** snap:

- **ARB `MAN`.** It is a value the user typed rather than one the solver chose,
  and Forza's `MAN` likewise bypasses `clk()`'s own 0.1-click rounding.
- **`arbView`'s FLOOR/CEILING.** It reads the raw pre-conversion `v`, not `o.value`, so the
  pinned-bar badge keys off the unrounded number.
- **The SPRINGS band tag.** `springView` tags each row from the pre-snap Hz
  (`physics.frontHz`, `tune.rHzTarget`), the Hz the Ride Stiffness slider tags.
  The snapped Hz can sit just under a band edge: 2.50 Hz snaps to 2.497, prints
  as `2.50 Hz` and read FIRM beside a RACE slider. The printed Hz stays snapped.

The rounding in `springOut`/`dampOut`/`arbOut` remains in place and is now
normally a no-op re-application of a snap already performed upstream. It is kept
because it is the last thing between a raw coefficient and the UI, and the paths
that do not run through `computeTune` — TUNE CHECK, the ARB `MAN` field's own
round-trip — still land there.

### Motion ratio

Forza's tuning screen displays **wheel rate**, which is what `solveSpring` produces
(`mr` is always 1 at its call sites). BeamNG's sliders act at the **spring and
damper**, so an inboard spring must be stiffer by `1/mr²` to give the same wheel
rate. `ch.motionRatioF`/`motionRatioR` (PRO CHASSIS, physical modes only, default
1.0) apply that correction.

`ch.arbMotionRatioF`/`arbMotionRatioR` (same range, same default) do the same job
for the anti-roll bar, whose arm is the drop link rather than the spring mount:
`k = 2·rs / (track · mr)²`. At the default 1.0 the bar is assumed to act at the
wheels, which is why the untouched output reads low — see
[KNOWN_ISSUES.md](KNOWN_ISSUES.md) for the research behind the figure.

It is applied **at the display layer and deliberately not in `computeTune`**. Hz,
roll stiffness, mech balance and every handling-balance figure are wheel-rate
quantities and must not move when a motion ratio is entered — only the number you
type into the game changes. `tests-beamng.js` asserts that invariant directly.

That invariant is why `snapPhys` snaps in **wheel-rate space, with no motion-ratio
term**, even though the grid physically belongs to the post-`mr²` number on the
slider. Letting `mr` choose the snap point would make Hz and the balance bar shift
when a motion ratio is entered, which is exactly what the invariant forbids. The
cost is a corner case at `mr ≠ 1`: the printed value is snapped a second time by
the output helper *after* the `/mr²` division, so it can sit up to half a step away
from the rate the reported physics describes. At the default `mr` of 1.0 the two
coincide exactly, so this only affects tunes that opt into the advanced field. See
[HISTORY.md](HISTORY.md).

BeamNG does not expose motion ratio, and it differs per vehicle *and* per axle, so
it cannot be derived — only entered. Left at 1.0 the output is the wheel rate.

`ch.damperMotionRatioF`/`damperMotionRatioR` give the damper its own ratio when it
mounts at a different point than the spring. The default is **SAME**, stored as 0,
which `dampMr` reads as the spring's Motion Ratio, so a tune that never sets it
prints the damping it always did. Same display-only rule.

**JBEAM ADJUST.** The menu value is not always what the physics gets: a jbeam can
write `"beamDamp":"$=$damp_bump_R - 1000"`. Per output and axle,

```
actual = menu × scale + offset                       (the jbeam's expression)
menu   = snap( max(0, (atMount − offset) / scale) )  (what the card prints)
```

where `atMount` is the wheel value divided by `mr²` (Motion Ratio for springs,
`dampMr` for dampers, the existing `2·rs/(track·amr)²` for the bar), and `snap` is
that output's slider grid. The motion ratio comes first, then the jbeam. Tune Check
and the ARB MAN entry take menu values, so they apply the inverse,
`wheel = max(0, menu × scale + offset) × mr²` (`checkToWheel`, `checkArbRs`).
Nothing in `computeTune` reads any of it.

Three consequences worth knowing:

- **Nothing is clamped or floored, and none of Forza's quantisation applies.**
  `dampScale` has *two* branches (it scales up when the softer damper falls below
  1 click, not only down at the ceiling); both are bypassed, as is `clampDamp`'s
  0.1-click rounding. Physical modes are not unquantised, though — they snap to
  BeamNG's own grid instead, as described above.
- **Balance figures differ slightly from Forza for identical inputs.** Forza
  deliberately recomputes `rsAbF`/`rsAbR` back out of the *rounded, clamped*
  click values, so the balance bar reflects what the game will really do with the
  numbers you type. Physical modes have no quantisation to model, so the ARB
  budget flows through untouched. This is correct, not drift.
- **BASIC ARB stiffness is unavailable.** Its budget is defined as a percentage
  of the click ceiling (`1 + (lim.arb-1)·pct/100`), so it has no meaning without
  one. AUTO, ROLL ° and SHARE % are unaffected.

CO-SOLVE's Auto Spring Share normalises spring and ARB utilisation against
`lim.arb`. Because the same denominator divides *both* sides of its comparison,
it cancels — physical modes substitute a nominal `ARB_UTIL_REF = 65` and reach
the identical `S`. The one place it does not cancel is the `Math.min(1, …)`
saturation on the spring side, which is why the constant is pinned to Horizon's
value rather than being arbitrary. `tests-beamng.js` asserts the equivalence
across a 21-point Mech Balance Target sweep.

## Damping Balance Mode: equal-metric ζ split (`balancedZetas`)

`settleZetas` generalizes into `balancedZetas(rideRef, wF, wR, refZeta,
biasMult)`, which holds `ζ·w` equal between axles at `biasMult=1` for
whatever per-axle weight `wF`/`wR` the caller passes:

```js
balancedZetas(rideRef, wF, wR, refZeta, biasMult):
  rideRef==='rear':   zR = refZeta;               zF = refZeta * (wR/wF) / biasMult
  rideRef==='shared':  avg=(wF+wR)/2; b=sqrt(biasMult)
                       zF = refZeta * (avg/wF) / b;  zR = refZeta * (avg/wR) * b
  rideRef==='front' (default): zF = refZeta;      zR = refZeta * (wF/wR) * biasMult
```

The reference axle (whichever the Ride Stiffness slider anchors) holds
`refZeta` exactly; the other axle's ζ is derived so both axles reach the
held-equal metric at `biasMult=1`, then skewed by `biasMult =
2^(-dampingBias/50)` — moving the Damping Bias slider toward REAR (positive
displayed value) shifts weight onto the rear regardless of which axle is
the reference. The sign is inverted because the slider stores
`-dampingBias` as its displayed value, matching every other bias slider's
FRONT/REAR convention.

`refZeta` itself is **REBOUND MODE's** job, independent of Damping Balance
Mode: CHARACTER passes `reboundZeta` (typed directly); SETTLE TIME instead
back-solves it from the Settle Target at the ride-reference axle's Hz via
`2.302/(settleTarget·refHz·2π)*100`, clamped to **100%** (critical damping)
rather than the slider's full 200% ceiling — critical damping is the fastest
possible settle (see `settleTimeFromZeta` below), so an unreachable target
stops there instead of overshooting into overdamped territory where a higher
ζ actually settles *slower*. This combined value is `baseZeta` in
`feelToPhysics`. Whichever REBOUND MODE is active,
Damping Balance Mode then does the exact same split from that one number:

- **`settleZetas(rideRef,fHz,rHz,refZeta,biasMult)`** — holds *real* settle
  time equal between axles. Used by TIME SYNC (stored `sync`) and, averaged, by HYBRID, under either REBOUND MODE. Ignores
  corner mass. Solves in rate-space via `dampRate`/`rateToZeta` (the same
  piecewise rate `settleTimeFromZeta` uses below), not a naive `ζ·Hz`
  constant — that naive version is only correct while both axles stay
  underdamped, and quietly stops meaning "equal settle time" the moment a Hz
  mismatch, a Damping Bias skew, or a high Rebound ζ/Settle Target anchor
  pushes either axle past 100% ζ. Falls back to critical damping (100%) on
  the derived axle when its Hz is too low to ever reach the reference's real
  settle time no matter how hard it's damped. Reduces to the exact old
  linear formula whenever both axles stay underdamped, which is true of
  most tunes — this is a from-scratch physical fix, not a behavior change,
  for the range where it actually diverges.
- **`forceZetas(rideRef,mF,fHz,mR,rHz,refZeta,biasMult)`** — `wF,wR =
  mF·fHz, mR·rHz`. Holds actual damping force equal (force ∝ `ζ·m·Hz`, see
  `solveDampRaw` above). Used by EQUAL FORCE (stored as `neutral`), under either REBOUND MODE.
  Corrects for corner-mass asymmetry that TIME SYNC ignores.
- **HYBRID** (stored as `hybrid`; a peer of the other three, not a sub-mode of TIME SYNC) — `balModeZetas` averages the `settleZetas` and
  `forceZetas` results per axle. Both hold the anchor axle at `refZeta`, so
  the mean does too.
- **LEAST ROCK** (stored as `least`) — STANDARD's split about the place `leastRockB` finds; see
  [LEAST ROCK](#least-rock-the-split-that-rocks-least).
- **STANDARD** doesn't call either — it biases `baseZeta` directly by the
  ratio `m = 2^(dampingBias/50)`, independent of Hz or mass entirely, under either REBOUND MODE.
  The ride-reference axle (`rideRef`) holds `baseZeta` exactly regardless of
  Damping Bias direction; the other axle is divided (FRONT ref.) or multiplied (REAR) by `m`
  (`√m` each way under `rideRef==='shared'`, so neither axle is a fixed anchor), the same
  2^(bias/50) the other three modes apply to their split. It was a linear `dampingBias/100`
  swing until 2026-12 ([HISTORY.md](HISTORY.md)). Before this, the exact-anchor axle flipped with the
  Damping Bias slider's sign rather than following Ride Reference at all.

Under SETTLE TIME, only TIME SYNC guarantees *both* axles hit the target time —
STANDARD, EQUAL FORCE, HYBRID and LEAST ROCK still anchor the reference axle to it exactly, but the
other axle's real settle time is whatever that mode's split produces (`
tune.settleF`/`settleR` report the honest achieved values either way, not
a claim of equality).

### The bump stroke gets the same split

Everything above describes the *rebound* anchor. With BUMP BALANCE on SAME (the
default) the bump stroke is split front/rear by the same Damping Balance Mode,
and how it gets there depends on BUMP MODE:

- **BUMP RATIO** needs no extra work. Bump ζ is one percentage of rebound
  ζ, so scaling both `zetaF` and `zetaR` by `bumpRatioVal/100` carries
  whatever split the balance mode already solved straight onto bump.
- **INDEPENDENT** has no such link — the typed `fe.bumpZeta` is an anchor
  in its own right, not a function of rebound. So under TIME SYNC, HYBRID and EQUAL FORCE it is
  run through the *same solver a second time*, with the typed value as
  `refZeta` and the same `biasMult`. `balModeZetas(mode, …)` exists for
  exactly this: it picks `forceZetas` or `settleZetas` by mode, so the two
  anchors cannot drift apart. Under STANDARD the typed value is biased by
  percentage the same way `baseZeta` is. Under LEAST ROCK it takes rebound's
  front/rear split (`bumpLikeRebound`): the search is for rebound, not bump's own anchor.
- **LANDING** is INDEPENDENT with a solved anchor instead of a typed one:
  `landingBumpZeta` turns the drop height into a bump ζ on the ride-reference
  axle (see [LANDING bump mode](#landing-bump-mode)), and from there it takes
  exactly INDEPENDENT's path through every balance mode.

Both splits clamp to 1–200%. Bump is deliberately **not** clamped to the
axle's own rebound ζ: crossing above rebound is a warned-but-allowed state
everywhere else (the slider reaches 115% and the readout says `⚠ CROSSED`),
so clipping it here would contradict the rest of the app.

#### The 1% floor keeps the split

The floor does not clamp axles one at a time. `floorDampPair` checks the
pair: when the softer axle would land under 1%, **both** axles are scaled by
`1/softer`, so the softer sits on 1% and the front/rear ratio the mode and
bias asked for survives. The 200% ceiling still clamps per axle. Clamping
only the soft axle, as the splitter used to, flattened the split toward 1:1
exactly when the bias was doing the most (a soft anchor with a big bias). It
covers both strokes: every `splitDampZetas` result, and RATIO bump on SAME,
which scales the rebound pair. `DAMP_ZETA_FLOOR` is the floor of every ζ setting: Rebound ζ,
Bump ζ, the SETTLE TIME back-solve, BUMP RATIO's bump and LANDING's solve (`LANDING_ZETA_MIN`).

The cost is that the anchor axle sits above its anchor. Under SETTLE TIME
that axle then settles a little faster than the target. Both are shown honestly in the DAMPERS
table rather than forced.

**Why 1%, not the 10% it was.** The 10% floor did nothing a game needed. In Horizon and
Motorsport `computeTune`'s `dampScale` already lifts a pair whose softer axle is under 1 click,
both axles by one factor, so the split survives at the game's real minimum (EQUAL CATCH's bump
excepted: `catchZetas` balances it at the game's own floor itself); BeamNG's N·s/m
dampers have no minimum to fit. So a car that can run softer damping gets the ζ asked for, and
one that can't is held by its game, not by the model. The floor is 1% rather than 0 because a zero
pair would leave `dampScale` no ratio to keep, and 1% sits under every game's resolution (a
fraction of a Forza click; about one 100 N·s/m BeamNG step on most cars).

### BUMP BALANCE: a mode of bump's own

BUMP BALANCE (`fe.bumpBalMode`) set to STANDARD, TIME SYNC, HYBRID or EQUAL FORCE
detaches the bump split from rebound. The bump anchor then goes through
`splitDampZetas` with that mode and `fe.bumpDampingBias` instead of `dampBalMode`
and `dampingBias`, under every BUMP MODE. Under BUMP RATIO the anchor is
`baseZeta·bumpRatio` (clamped 1%..`baseZeta`, the same `physics.bumpZeta` the
slider readout shows), so RATIO's shortcut of scaling the rebound pair applies only
on SAME. Rebound is untouched: it is split by `dampBalMode` and `dampingBias` alone.

`splitDampZetas` holds both cases, STANDARD's 2^(bias/50) ratio included, so
`feelToPhysics` and `computeTune` run one splitter for both strokes.
**EQUAL CATCH** (`bumpBalMode:'catch'`, BUMP MODE → LANDING only) does not split an anchor
at all. `catchZetas` runs `landingBumpZeta` once per axle, on that axle's own Hz and ride
height, for the target drop: the per-axle version of what LANDING does for the ride-reference
axle alone. Bump Bias multiplies the drop on the non-reference axle by `2^(displayed/50)`
(SHARED: by its square root each way), so a positive bias asks the rear to catch more. The
floor keeps that balance in drops: an axle whose solve floors catches more than asked,
so both drops scale up until that axle's catch at the floor is its target and the other re-solves.
The Catch row then keeps Bump Bias's ratio, and the car lands level. The floor is the softest bump
the game can print (`catchFloorOf`), as a ζ on that axle's Hz and corner mass, never under
`LANDING_ZETA_MIN`: 1 click in Forza, one `PHYS_SNAP.damp` step (100 N·s/m) in BeamNG. Both sit
well above 1% on a stiff or light axle, which is where an axle floors, so a 1% floor would balance
catches the printed tune doesn't have. Past the floor, stiffer springs firm the other axle a little:
it is matching an axle that can't go softer. At the click ceiling the balance gives way instead
(each axle is capped on its own, above). The
mode needs LANDING's drop height, so `ownBumpBalMode` resolves a stored `catch` to null
(SAME) under any other BUMP MODE.

`computeTune` re-solves each stroke on the post-CO-SOLVE rear Hz when that stroke's
own mode is not STANDARD, so rebound on STANDARD with bump on TIME SYNC re-solves
bump only. Bump under LANDING always re-solves, STANDARD included: STANDARD's split
is Hz-agnostic, but LANDING's anchor is not. An own mode equal to the rebound's with an equal bias reproduces SAME
exactly under INDEPENDENT and LANDING. Under RATIO it lands within rounding, since
TIME SYNC is not linear in ζ.

Before this, INDEPENDENT under TIME SYNC/EQUAL FORCE did the opposite of both rules —
it fed the same typed ζ to *both* axles and then clipped each to that axle's
rebound ζ. See [HISTORY.md](HISTORY.md).

**`settleTimeFromZeta(zetaPct,hz)`** computes the displayed `settleF`/
`settleR` (and, inverted, the SETTLE TIME back-solve above) from ζ and Hz.
It's piecewise on ζ because the 10%-envelope decay rate isn't `ζ` once ζ
passes 100%:

- **Underdamped (ζ≤100%)**: the envelope's *exponent* is exactly `-ζωn·t`,
  so `rate=ζ` and `t=2.302/(ζ·ωn)` (`2.302=ln10`). Note this drops the
  envelope's `1/√(1-ζ²)` amplitude factor, so it is a simplification of the
  standard envelope formula rather than an exact settling time — see
  *What this formula is, and is not* below.
- **Overdamped (ζ>100%, reachable up to the 200% slider max)**: response is
  governed by the *slower* of two real poles, `rate=ζ-√(ζ²-1)`, which falls
  as ζ climbs past 100%. Critical damping (ζ=100%) is the fastest possible
  settle in this model; pushing ζ higher makes it settle more slowly
  (sluggish), not faster. The single-branch `rate=ζ` formula used before
  this got that backwards — it kept reporting shorter settle times as ζ
  rose past 100%, and the SETTLE TIME back-solve would chase a fast target
  by pushing ζ past 100% (up to the old 200% clamp), which actually made
  the real settle time *worse*. Both are now piecewise-correct.

### What this formula is, and is not

It is a **simplified decay envelope**, and the gap between it and settling
time proper — "the last time the response leaves a ±10% band" — is worth
being precise about, because the two are not close everywhere.

The free decay modelled here (x(0)=1, v(0)=0) is algebraically the step-
response **error** signal of a prototype second-order system, so textbook
settling-time results transfer directly. The true underdamped response is

    x(t) = e^(-ζωn·t)/√(1-ζ²) · sin(ωd·t + acos ζ)

whose envelope carries a **1/√(1-ζ²)** amplitude factor. The standard
envelope-based settling time keeps it — `t = -ln(0.1·√(1-ζ²))/(ζωn)` for a
10% band — and that version *is* a genuine upper bound on the real settling
time. `settleTimeFromZeta` drops the factor (`t = -ln(0.1)/(ζωn)`), which
leaves it neither an upper nor a lower bound: against the exact trace at
1.4 Hz it runs **long** below ζ≈79% (0.582s vs 0.546s at ζ=45%) and
**short** above it (0.262s vs 0.442s at ζ=100%, a 41% underestimate — the
critically damped response carries a `(1+ωn·t)` factor the plain
exponential ignores). The overdamped branch is short for a similar reason:
the slow pole's residue exceeds 1, so `rate=ζ-√(ζ²-1)` gets the exponent
right but not the amplitude (0.977s vs 1.009s at ζ=200%).

That is acceptable for what it feeds — a per-axle spec figure, and the
SETTLE TIME back-solve, which only has to invert *consistently* — but it is
why the VISUALS DYNAMICS chart does **not** use it for its dashed settle
markers. That chart uses `traceSettle`: the last exit from the ±10% band, solved on the
exact trace (`computeOscillation`, one closed-form stroke per half-cycle), so it also
picks up the rebound/bump ζ alternation `settleTimeFromZeta` cannot see —
it takes rebound ζ only. So the chart's readout sits **above** the DAMPERS
figure past ζ≈79% and below it under that; both are correct for what they
measure, and the chart's `dynamics-chart` glossary entry (linked from its ⓘ) says so.

The DAMPERS table (label | FRONT | REAR; rows Rebound ζ, Bump ζ, Settle,
Force, Roll ζ) quotes the analytic figure in its **Settle** row (what SETTLE
TIME mode targets); that row's hover text adds **MEAS**, `traceSettle`'s
bump-aware figure, identical to the chart's. The **Bump ζ** row's hover adds **AVG ζ**,
`(rebound ζ + bump ζ)/2` per axle — an asymmetric damper removes roughly as
much energy per cycle as a symmetric one at the mean, so it approximates how
damped the car is overall. It is informational and uncoloured on purpose: it
hides which stroke comes first, and whether softer bump helps depends on
surface (see KNOWN_ISSUES on bump damping in the RESPONSE bar), so it must
not read as a verdict. Rebound ζ 59% at Bump Ratio 60% reads ≈47%, not 59%.

A mismatched row has a grey ◄/► on the leading, firmer or
faster axle; the wording is in the row's hover text. A row's values are amber only when a Missed flag
names it in its `rows` (`flagRowsMissed`): most modes leave most rows different by design. **Force** is each
axle's share of `ζ × corner mass × Hz`. The row the Damping Balance Mode
equalises is highlighted (STANDARD → Rebound ζ, TIME SYNC → Settle, EQUAL FORCE → Force, HYBRID →
both). LEAST ROCK evens none of them, so it highlights none.

Settle and Force read rebound ζ only. When BUMP BALANCE has its own mode, two more rows
sit above Roll ζ: **Bump Settle** (`settleTimeFromZeta` on each axle's final bump ζ) and
**Bump Force** (each axle's share of `bump ζ × corner mass × Hz`). Without them the metric
bump's mode equalises showed nowhere. The bump row that mode equalises is highlighted the
same way (STANDARD → Bump ζ, TIME SYNC → Bump Settle, EQUAL FORCE → Bump Force, HYBRID →
both, EQUAL CATCH → Bump ζ and Catch). On SAME the rows are hidden: bump follows the
rebound split, and the rebound rows already show what that split equalises. Like the
rebound rows they read the final, click-snapped ζ, so a small mismatch can show.

**Roll ζ** is rebound ζ in roll, per axle. The same damper resists roll, but
the ARB adds roll stiffness with no damping. Treating each axle's two corners
as a pair rolling about its centre, track width and corner mass cancel, which
leaves `ζ_roll = ζ × √(rsSp / (rsSp + rsAb))`. The axle with less roll damping takes its load first on turn-in; the arrow
points at it, and the hover text reads `F LEADS n%` / `R LEADS n%` (n =
difference over the mean), or MATCHED under 3%. The bar scaling is identical for bump and rebound, so one row
covers both. Because dampers are per axle, ride and roll can only both match
when the bar fractions match, which is what EQUAL ROLL enforces. It is a
front/rear comparison index, not the true body-roll mode: it ignores roll
centres and the chassis coupling the axles.

### "Critical damping is the fastest settle" is true of the envelope only

The bullets above are right that within this envelope model the decay rate
peaks at ζ=100%. The real ±10%-band settling time does **not**: it is
minimised at **ζ≈59.1%**, where the first overshoot peak stops clearing the
band (`e^(-πζ/√(1-ζ²)) = 0.1`). At 1.4 Hz the exact settling time steps from
0.456s at ζ=59% to 0.267s at ζ=60%, then climbs steadily to 0.442s at
ζ=100% — critical damping is about **1.65× slower** than the true optimum.
The same algebra reproduces the classic ζ≈0.78 optimum for a 2% band, which
is the standard check on this result.

Two consequences worth keeping in view. The first is now marked on the slider; the second
is still not addressed:

- The settling-time-vs-ζ curve is genuinely **discontinuous** at ζ≈59.1%,
  so the DYNAMICS marker jumps between ζ=58% and 60%. That is the metric,
  not the integration. The Rebound ζ slider marks it as a FASTEST SETTLE
  point at 60%, the first whole step past it (`SETTLE_KNEE_ZETA`, computed
  from `SETTLE_ENV`). Only rebound ζ moves it: `computeOscillation` starts
  from a displaced, still body, so the first overshoot is entirely rebound
  stroke, and once it stays in the band every later peak (bump stroke
  included) is smaller. So the step sits between 59% and 60% at every Hz, whatever
  the bump.
- SETTLE TIME Rebound Mode clamps its back-solve at ζ=100% on the stated
  grounds that critical damping is "the true fastest achievable". That
  holds inside the envelope model it inverts, and is self-consistent, but
  against the real response an aggressive target would be better served
  near ζ≈59% than at 100%. See [HISTORY.md](HISTORY.md).

### Rock-back: what DYNAMICS' BUMP view measures

The road steps up by one bump height. Each axle is then a release from rest, one bump from its new ride
height, which is exactly `computeOscillation`'s start; the rear's is held for `bumpDelayOf`, wheelbase / speed.
Lean is rear minus front, so positive is nose up. The front moves first, so the first lean is always nose up,
and **rock-back** (`rockBackOf`) is the largest nose-down lean after it, as a % of the bump.

1.75 Hz front, 70 mph, 2.7 m wheelbase (the rear starts 0.086 s late):

| Rebound / bump ζ | Equal Hz | FLAT RIDE (×1.18) | ×1.5 |
|---|---|---|---|
| 70/39 | 2.6% | 0.4% | 1.9% |
| 55/31 | 7.7% | 2.0% | 4.4% |
| 40/22 | 17.1% | 5.2% | 13.2% |

At 70/39, FLAT RIDE beat equal Hz at 1.75 and 2.5 Hz and at 50, 70 and 110 mph (`tests.js`). It is not always the
exact minimum: there the default ×1.20 gives 0.3%.

Firm damping ends the advantage. With bump at 56% of rebound, equal Hz falls to nothing while FLAT RIDE creeps up,
and they cross between 92 and 95% rebound; at 110% they read 0.0% and 0.2%. More damping doesn't always lower
rock-back either: at ×1.5 it goes from 1.9% at 70% rebound to 2.9% at 90%.

- **Speed** (`bumpMphOf`): Target Speed while FLAT RIDE sets the rear Hz, else 70 mph: also at OFF, and under
  CO-SOLVE or MANUAL springs, which override a stored FLAT RIDE.
- **A fixed span** (`BUMP_SPAN`), not the drawn window. The window steps between sizes, and rock-back read over it
  would step too: 20/11 gave 11.6% over 0.75 s and 14.6% over 2 s. Very soft springs peak late: 0.5 / 0.6 Hz at 10/5
  reads 59.5% over 4 s and 60.9% over 8 s.
- **Left out:** the kick a sharp edge sends through the dampers (a true step with no tyre exaggerates it), the
  tyre, and the body tying the two axles together.

### LEAST ROCK: the split that rocks least

`leastRockB` holds the ride-reference axle's rebound and searches the front/rear split for the least
`rock-back + 0.006·b²`, where `b` is 50·log2(rear ζ ÷ front ζ), over ±15 (`LEAST_ROCK`: about 23% firmer or 19% softer than
the other axle) and with neither axle past 100%. At or past a 100% anchor the split is even. Damping Bias then works from
that place as it does from even under STANDARD.

- **Not the bare minimum.** Two low spots trade places near 1.75 / 1.95 Hz: over the whole pill the best split leapt from +30 to
  +3 for 0.02 points of rock. The cap and the `b²` pull hold a 1% change of Hz to under 4 (the worst found is 3.7, at 45% rebound on 2.5 Hz, SHARED), and give up about half the
  rock the minimum saves over an even split (0.87 points against 1.63, on average over a sweep of Hz and rebound).
- **Never more damping.** Over all rebounds the least rock is at the top, so the anchor stays the user's.
- **Bump** is what the tune will run (`leastOf`): a share of rebound, a bump anchor split like it, or its own pair under a
  BUMP BALANCE, EQUAL CATCH or MANUAL.
- **Speed** is `bumpMphOf`'s, handed on as `physics.rockDelay`. `computeTune` solves it again on CO-SOLVE's rear Hz.
- `rockScan` is a shorter scan than `rockBackOf`, within about 0.02 points where rock is under 3%.

`computeTune` re-runs whichever of TIME SYNC, HYBRID, EQUAL FORCE or LEAST ROCK is active a second time
after CO-SOLVE resolves `effectiveRHz`, so the settle-time or force split
matches the *post*-CO-SOLVE rear Hz rather than the pre-solve value
`feelToPhysics` saw. It runs under **either** REBOUND MODE, including
SETTLE TIME, and anchors to `baseZeta` — not the raw `reboundZeta` slider —
so the settle-time guarantee survives a CO-SOLVE rear-Hz shift. (What is
still pre-solve under SETTLE TIME is `baseZeta`'s own back-solve, which
used the pre-CO-SOLVE reference Hz; a scope limit, not a skipped pass.) The
INDEPENDENT bump anchor is re-split in the same pass, off the same
`effectiveRHz`, so the sidebar preview and the exported tune agree. A LANDING
anchor is re-*solved* there first, because it depends on the ride-reference
axle's Hz, which CO-SOLVE can move.

## Rear/secondary Hz modes

`fe.rearHzMode` (the RIDE section's **Ride Balance** control, Hz MODE before it was
renamed) picks which of these derives the non-anchored axle's
frequency (dispatch lives in `feelToPhysics`):

- **FLAT RIDE** (`flatRideRearHz` / `flatRideSharedHz`)
  — solves the rear (or, in `shared` ride-ref mode, both axles from an
  average) so front and rear wheels hit the same bump in phase at the
  target speed, cancelling pitch. The rear wheel arrives `t = wheelbase/speed`
  seconds later, so the rear is stiffened by exactly that much period:

  ```js
  1/rearHz = 1/frontHz − t        // ONE traverse time, not two
  ```

  `flatRideSharedHz` inverts the same relationship as a quadratic to solve
  for `fHz` when the slider represents the *average* of both axles rather
  than the front alone — `t·fHz² − fHz·(2 + 2·avg·t) + 2·avg = 0`, smaller
  root. Both are disabled at and above 200mph (they return the input frequency
  unchanged, which is what makes 200 read as flat-ride OFF on the Target Speed
  slider — see [SLIDERS.md](SLIDERS.md)). Below 1 m/s the relationship goes
  numerically unstable and each falls back differently: `flatRideRearHz` returns
  `fHz*1.2`, while `flatRideSharedHz` splits the average as `fHz = avgHz/1.1`
  with the rear taking the remainder. This section quoted the first figure for
  both until an audit separated them.

  The offset was `2·t` until it was checked against real flat-ride practice.
  Olley stated the rule as front natural **frequency** ≈ 80% of rear (rear
  ≈ ×1.25); the commonly published practical band is rear 10–20% above front.
  Every ratio in this section is a **frequency** ratio, never a spring-rate
  one — rate goes as Hz², so ×1.20 in frequency is ×1.44 in rate. The doubled
  offset gave far more, and got worse the harder you tuned:

  | | old (`2t`) | now (`t`) |
  |---|---|---|
  | stock chassis, 70 mph | ×1.43 | ×1.18 |
  | 2.5 Hz front, 70 mph | ×1.76 | ×1.28 |
  | 3.0 Hz front, 70 mph | ×2.07 (hit `HZ_MAX`) | ×1.35 |
  | stock chassis, 30 mph | ×3.39 | ×1.54 |

  FLAT RIDE **was** the default Ride Balance mode when this bug was found, so it was
  also the app's out-of-box state: a fresh install put the rear axle in the
  RACE band while the front sat in ROAD, and the handling balance bar read
  **+14.9 oversteer** before the user touched anything. `tests.js` pins the
  ratio at two speeds and two stiffnesses so the doubling cannot silently
  return. The default has since moved to MULTIPLIER (below) — see
  [HISTORY.md](HISTORY.md) for both behaviour-change notes.

  **Two limits worth knowing before relying on this mode:**

  1. **The precondition isn't checked.** Olley's flat-ride result only holds
     when the vehicle's pitch dynamic index is close to 1
     (`k² ≈ a·b`, where `k` is the sprung mass's radius of gyration in pitch
     and `a`/`b` are the CG-to-front/rear-axle distances) — that's what lets
     front and rear be treated as two independent one-DOF systems in the
     first place. SUSP.OS has no pitch-inertia input and never tests this;
     the per-axle rule is applied unconditionally. For a car whose weight is
     unusually concentrated away from the axles (heavy overhangs, mid-engine
     packaging), the underlying assumption may not hold and the "ideal"
     ratio is less meaningful than the formula implies.
  2. **The ratio is only exact at one speed.** Marzbani and Jazar's analysis
     found that a fixed front/rear frequency ratio cancels pitch fully at one
     vehicle speed — the flat-ride condition is inherently speed-dependent,
     not a constant a passive suspension can satisfy everywhere at once.
     This is the reason Target Speed is a control here rather than a single
     baked-in multiplier, and it's a genuine advantage over a fixed ratio —
     but it also means the "ideal" framing only applies near whatever speed
     you've set. Outside a car's chosen Target Speed the cancellation
     weakens by design, not by a bug in the app.

  Sources: Maurice Olley's original flat-ride criteria; Marzbani et al.,
  *"Flat Ride; Problems and Solutions in Vehicle"* (*Nonlinear Engineering*
  1(3–4), 101–108, doi:10.1515/nleng-2013-0002); Crolla & King, *"Olley's
  'Flat Ride' Revisited"* (Vehicle System Dynamics 33(sup1), 762–774, 1999).
  That last title was credited here to Sharp & Pilbeam until it was checked —
  their related paper is *"Achievability and Value of Passive Suspension
  Designs for Minimum Pitch Response"* (1993). Also: Penske Racing Shocks,
  *"Natural Frequency, Ride Frequency, and CPM in Race Car Suspension"*;
  Race Comp Engineering, *"Spring Rates Part 2: Suspension Frequencies."*

  Practically: if the RIDE section's flat-ride advisory banner appears
  (ratio above ×1.25), raise Target Speed or lower Ride Stiffness — see
  [SLIDERS.md](SLIDERS.md).
- **MULTIPLIER** (the fresh-install default) — `rearHz = frontHz *
  fe.rearHzMult` (or the inverse split for `shared` ride-ref) — a fixed
  ratio, no chassis math involved.
- **INDEPENDENT** — `fe.rearHzMan` used directly, fully decoupled.
- **MECH** (PRO only) — solves the secondary axle's Hz so that, combined
  with the bars, the resulting roll-stiffness rear fraction hits
  `resolveArbBalTarget`'s target. This is the most complex branch
  in the file — conceptually it's "given the ARB's
  contribution, what spring Hz ratio makes springs+ARBs sum to the
  target." Under ARB Balance WEIGHT (and legacy MANUAL) or CHASSIS the bars
  split without looking at the target, so they dilute the spring correction:
  `mechSpringSplit` models them as carrying a fraction `p` of the total roll
  stiffness at their own rear fraction, read exactly as `computeTune` splits
  them (`arbBalance`, or `natRsOf` under CHASSIS, with OPPOSITE and ARB Bias),
  and `p` from the Stiffness Mode's budget (AUTO's share, SHARE %, ROLL °'s
  and BASIC's absolute budgets). AUTO's share and ROLL's budget both move with
  the springs, so it bisects the Hz ratio on the combined balance through the
  caller's own Hz, band clamp included. Under MECH, CO-SOLVE and EQUAL ROLL
  the bars do not dilute (they split toward the target, or follow the
  springs), so the springs aim at the target directly. NEUTRAL CANCEL is
  not offered with it: its bars cancel the springs' balance, so no spring
  ratio moves the result, and the app switches a stored MECH to MULTIPLIER
  under CANCEL (`neutralCancelOf`). In BeamNG with AUTO or
  SHARE this first pass now lands within about 0.002 of the target on average,
  against 0.02–0.03 before. MAN
  stiffness is solved separately. MAN is solved in closed form around the typed bars (`mult_man`, a
  quadratic on the SHARED ride-ref path), reading them through `manArbRsOf`:
  clamped as `computeTune` clamps them, and taken as N·m/rad in BeamNG. It keys
  on `arbMode`; MAN also makes a stored CO-SOLVE inert, so MECH stays available.
- **SHARED** — only offered when `rideRef==='shared'` *and* the STIFFNESS
  toggle is BOTTOM G's (see [BOTTOM G's stiffness mode](#bottom-gs-stiffness-mode)
  below); selecting it any other way (a hand-edited share code, say) falls
  through to FLAT RIDE, same as INDEPENDENT does outside `shared` ride-ref.
  Where MULTIPLIER/MECH/FLAT RIDE all pick a front/rear **Hz ratio**, SHARED
  instead solves front and rear Hz so both axles bottom out at the
  **identical g** — the two axles can have very different ride heights, so
  an equal-Hz or flat-ride ratio does not generally mean an equal bottom-out
  g. Given `avgHz` (what the Avg Bottom-Out slider represents) and each
  axle's own ride height:

  ```js
  frontHz = avgHz * sqrt(rhAvg_mm / rhF_mm)
  rearHz  = avgHz * sqrt(rhAvg_mm / rhR_mm)
  ```

  Substituting back into `bottomGOf(hz, rh) = 1 + rh·(2π·hz)²/9.81` collapses
  both axles' g to `bottomGOf(avgHz, rhAvg)` — exactly the value the Avg
  Bottom-Out slider already shows — so the slider target *is* the shared
  bottom-out g, not just an average of two different numbers. The split
  needs only `rh·ωn²` equal on both axles, so it is the same whether
  bottom-out is measured from rest (`1 + …`, today) or from the unloaded
  spring (before the static model). Clamped to
  `HZ_MIN`/`HZ_MAX` per axle same as the other modes.
- **CO-SOLVE** (PRO only — the branch in `feelToPhysics`, plus the main
  solve in `computeTune`) — solves rear Hz *and* ARB split together, with
  `fe.springShare` controlling how much of the balance correction comes
  from springs vs ARBs. The solve runs front → rear: `coSolveRearOf(ch,
  fHz, …)` gives the rear Hz for a front Hz, and `computeTune` clamps it into
  the band as `effectiveRHz`. Under a REAR or SHARED Ride Reference the
  slider sets the rear (or the average), so `feelToPhysics` first bisects
  the front Hz that `coSolveRearOf` carries to it — on the unclamped rear for
  REAR, on `(front + clamped rear)/2` for SHARED — and pins the front at a band
  edge when the target lies beyond it. Bisection rather than a ratio: under
  Auto Spring Share, `S` moves with the front Hz, so `rHz/fHz` is not a
  constant. The two-pass fixed point that used to stand here never settled
  under ROLL and missed by up to 0.4 Hz on a heavy FWD car; the rear rises
  with the front everywhere but a few thousandths of a Hz at `S`'s search
  kinks, so bisection holds to the 0.002 Hz `tests-ride.js` asks for.

  Both MECH and CO-SOLVE (and the REAR/SHARED inversion, through the same
  `resolveCoSolveSpringShare`) convert the
  absolute `resolveArbBalTarget`/`arbBalTarget` reading into a *physical*
  roll-stiffness target the same way: subtract `tireCorr` (tyre-width) and
  `natOffset` (`natOffsetOf(ch)`) before it enters any ratio-inversion
  math, then add both back on the reported `mechBalance`. `natOffset` is 0
  unless MEASURE NAT BAL is on; then it is the measured reading minus the
  geometric track-width/mass estimate **minus `tireCorr`**. The measured
  value is read off Forza's display, which already includes the tyre-width
  effect, so leaving `tireCorr` inside `natOffset` counted it twice on any
  car with different front/rear tyre widths.

  These targets are in suspension space. In the Forza modes the reported
  balance is the tyre-series display, so `solveTune` adjusts the target these
  solvers receive until the displayed balance meets the user's — see
  [Tyres in series](#tyres-in-series-with-the-suspension-displayrsbalance).
  Without this, a MEASURE NAT BAL reading that differs from the geometric
  estimate made every one of these solvers "correct" a gap that wasn't
  real, even when the Balance Target sat exactly on the measured NAT (0
  bias). See [HISTORY.md](HISTORY.md) for the full incident and
  all four sites this touched (`resolveCoSolveSpringShare`'s `R_baseline`,
  the CO-SOLVE `Kcs` pre-inversion's `Rbl` — since replaced by the bisection
  above, which reads `resolveCoSolveSpringShare`'s — `computeTune`'s ARB-split
  `_mechTgt`/`mechBalance`, and MECH's own `rsBalTgt`).

  **How far the ARB split can reach.** With ARB Balance MECH the bars split a fixed budget
  `B` front/rear on top of the springs, so the reachable balance is bounded by one bar at its
  floor and the other taking all of `B`. Under AUTO stiffness that budget is sized for roll
  feel, not for balance, so it covered only a narrow band around where the springs alone put
  the balance: a rear multiplier of ×1.2 on the default car could not get below 0.47. With
  MECH or CO-SOLVE on AUTO, `computeTune` grows `B` (`autoReachBudget`) to the smallest value
  that reaches the target, `max(rsSpR/K − rsSpF, K·rsSpF − rsSpR)` with `K = Kr/Kf` the
  target's rear/front ratio (plus 1%), capped at the spring roll stiffness. This mirrors
  NEUTRAL's expansion. ROLL, SHARE and BASIC keep the budget the user set, because there the
  budget *is* the setting. Under CO-SOLVE the springs take Spring Share's part of the
  correction and the bars the rest, so a low Spring Share needs the grown budget: at 0%, the
  plain budget left a third of a sweep of cars and targets more than 0.01 short. Auto Spring
  Share's search (`resolveCoSolveSpringShare`) simulates the same grown budget through the same
  helper, so the share it picks is judged against the bars `computeTune` will produce.
  When the target is still out of reach, the `arb.balTarget` flag (`mechReachParts`) names
  the cause: which bar is at its click ceiling, or which bar is at its floor with those springs
  already past the target. It then gives the spring-side fix (RIDE multiplier, RIDE BALANCE MECH,
  or Spring Share under CO-SOLVE) and, for a floor, the budget control of the active stiffness mode.
  Under 1-WHEEL % it names the setting that reaches the target, if one does (`arbAdviceOf`).

  **Auto Spring Share** (`fe.springShareAuto`, the default) picks `S`
  itself instead of taking it from the slider: `resolveCoSolveSpringShare`
  binary-searches `S ∈ [0,1]` for the point where spring utilisation equals
  ARB utilisation. Both are expressed in the same currency so the
  comparison is meaningful — spring utilisation is the incremental rear
  roll-stiffness the spring correction is carrying (relative to its `S=0`
  baseline), converted through the same per-axle `arbClickRsOf(ch, axle)` relationship
  real ARB clicks use, then scaled 0..1 against `lim.arb`: "how many ARB
  clicks would this same physical correction have cost, had bars done it
  instead." ARB utilisation is the heavier bar's clicks against `lim.arb`,
  **or** — since a lopsided split can just as easily want an axle *near
  zero*, which the game's 1-click floor then rounds up to real stiffness
  the split never asked for — `1/max(0.05, lighter bar's clicks) - 1`,
  whichever is larger. That floor term is unbounded the same way ceiling
  overshoot already is, so wanting an axle below the floor counts as
  "ARB is maxed" too, instead of reading as comfortable slack and leaving
  the search parked on a small `S` that the real click floor then quietly
  undermines. Whichever side is cheaper for a given `S` absorbs more of the
  correction, and the search converges on the split where neither is
  disproportionately stressed. A prior version compared Hz distance against
  the game's Hz range instead — see [HISTORY.md](HISTORY.md) for
  why that mismatch left AUTO pinned at 100% spring / 0% ARB in almost
  every real case; a later fix (also documented there) is the floor term
  above, for the opposite failure — AUTO understating how much correction
  springs needed to take on when the Balance Target sat far from a
  MEASURE NAT BAL reading.

  Note that only spring Hz feeds the RESPONSE/transient breakdown
  (`responseFactors` — Hz F and Hz R together are 55% of that score); ARB
  clicks feed only the steady-state balance bar (`bAb`). So for the same
  target, more of the correction landing on springs vs ARBs changes how much
  the fix also shifts PLANTED↔REACTIVE character as a side effect, not just
  which numbers move.

### When the band clamp is reported (`physics.rearHzClamped`)

Every mode above clamps its solved frequencies into `HZ_MIN..HZ_MAX`. One flag,
`rearHzClamped`, says whether that clamp actually bit, and it drives three things:
the `ride.hzClamp` flag (`flagsOf`), which names the axle that clamped,
and its `CLAMPED` markers on the Hz readouts.

The name is historical — it means **the derived axle was clamped**, not
specifically the rear. Under a REAR ride reference the derived axle is the front,
and under SHARED both are solved together, so the banner names the axle it is
actually talking about rather than always saying "Rear".

Which modes can raise it:

| Mode | Raises the flag? |
|---|---|
| FLAT RIDE | yes — the solve genuinely runs out of band |
| MECH | yes |
| SHARED | yes |
| MULTIPLIER | yes — under a FRONT/REAR reference when the ratio throws the derived axle out of band, under SHARED when it throws one end of the split out |
| INDEPENDENT | no — the field itself is already clamped on entry |
| CO-SOLVE | no — forced false, since `mechBalClamped` covers its limits instead (a rear `computeTune` clamps at the band edge is not flagged at all; see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)) |

Two gaps here were closed together, both of which made the flag lie rather than
merely under-report. Under a REAR reference the assignment step discarded the
derived axle's clamp entirely and hard-set the flag false, so a front axle floored
at `HZ_MIN` — ordinary with inverse FLAT RIDE at a low Target Speed — reported
nothing at all. And in the SHARED multiplier and MECH paths `frontHz` carried only
a `HZ_MIN` floor with no ceiling, so a multiplier below 1.0 printed a front Hz
*above* `HZ_MAX` with no marker, while the multiplier path separately reported
`clamped:false` unconditionally and hid a rear pinned at the ceiling. All three
SHARED sites now share one `splitAvgHz` helper that clamps both axles and reports
off the raw values — which also means a solve landing exactly *on* a bound no
longer reports itself as clamped. See [HISTORY.md](HISTORY.md).

### Anti-roll bars at a click limit

In the Forza modes a bar that wants past `lim.arb`, or below the 1-click floor, is
pinned there and the **other** bar is re-solved so the roll-stiffness balance,
`(rsSpR+rsAbR)/rsTotal`, stays where the unclamped split put it. Scaling both bars
by one factor, as `dampScale` does for dampers, would not keep it: the springs'
share doesn't scale with the bars. Total bar stiffness moves instead, and ROLL °/
SHARE % report that through `rollClamped`/`shareClamped`. When the re-solved bar
also hits a limit the balance can't be held, and lands as close as the limits
allow. MAN is untouched (a typed value), and the physical modes have no ceiling.
The ANTI-ROLL BARS output tags a pinned bar FLOOR or CEILING (`arbView`).

The bar to pin is normally the one furthest out of range. In WEIGHT, CHASSIS and
NEUTRAL, if its partner's re-solve would leave the range but pinning the partner
instead would hold the balance, the partner is pinned. A bias pushing the split
against the springs' own proportion causes that at a small budget: the bar the
split starves is not the one the balance needs on the floor. MECH and CO-SOLVE
keep the first choice. Their split already leans as far toward the Balance Target
as the budget allows, so the balance being held is a compromise short of the
target, and a first choice that can't hold it lands past it, toward the target.

**No bar budget.** ROLL ° with a target softer than the springs alone give, or
SHARE at 0%, leaves `rsAbBudget` at or below zero. Both bars still have to sit at
least at 1 click, and two floored bars shift the balance toward the bars' own 1:1
split. As the budget shrinks, every Balance Mode's floor handling converges on
holding the springs' own balance (the bars add stiffness in the springs' F/R
proportion and move nothing). So `computeTune` solves the Forza modes against a
vanishing budget, `rsSp·1e-6`, rather than none, and the pin above does the rest:
the lighter bar sits at 1 click and the other carries the springs' proportion.
The output is continuous across the point where the budget reaches zero.
- EQUAL ROLL then shows equal ARB roll % F/R, which is its whole purpose.
- ARB Bias has nothing to act on there; the split it shifts is multiplied by a
  budget of zero.
- MECH lands no further from its target than 1 / 1 would, and in the sweep that
  checked this, never further than before.
- CO-SOLVE's AUTO Spring Share already reads a zero budget as unbounded ARB
  strain and hands the springs the whole correction, so the springs carry the
  target and the bars hold what the springs set.

The physical modes floor at 0, where two zero bars already hold the springs'
balance, so they are left alone.

`neutralClamped`, NEUTRAL's chip, judges the outcome rather than the bar position,
for both methods. A bar at a limit whose partner held the balance doesn't count.
- **EQUAL ROLL** fires when the held roll balance misses the one the split asked
  for, `(rsSpR + B·rF)/(rsSp + B)`, by more than half a 0.1-click step on each bar.
- **CANCEL** fires on that same miss, and also when the budget can't reach the
  cancelling split at all (the unclamped split leaves 0–1), or when there is no budget
  and the springs alone don't sit at NET 0. ARB Bias steps from that centre, and its
  own miss is `arbBiasClamped` (below).

`neutralClampEnd` names the limit for the chip: `'ceiling'` (ARB MAXED) when either
bar sits at `lim.arb`, otherwise `'floor'` (ARB AT FLOOR). A floored bar is how a
budget too small to cancel shows, SHARE 0% included.

## ARB Bias: a Mech Balance step

ARB Bias moves the Mech Balance by `ARB_BIAS_GAIN` (0.002) a step from the Balance Mode's own centre:
WEIGHT, CHASSIS, NEUTRAL CANCEL and EQUAL ROLL, under every Stiffness Mode but MAN.

1. **Centre.** The bias-0 split (`arbSplitOf` on the mode's own spec), at the budget in use. Its
   roll-stiffness balance is `t0 = (rsSpR + B·rF0)/(rsSp + B)`. Under AUTO the centre is taken at
   AUTO's own budget, CANCEL's growth included, and held there (`t0` on the spec, `arbBiasAutoOf`):
   the growth below must not move what the step is measured from. The centre is what that split
   prints, the click re-solve included (`arbPinOf`, `arbBiasCentreT`): where the split is past a
   bar's stop and the re-solve can't hold it (CANCEL at a high Rear Multiplier), the print is the
   centre, not the split.
2. **Split.** `arbSplitOf` kind `'bias'` solves the split whose roll-stiffness balance is
   `t0 + bias·gain + arbBiasCorr`, as MECH solves for its target (`K = t/(1−t)`), clamped to 0–1.
3. **Budget.** AUTO grows it with `autoReachBudget` when the step needs more bar, as for MECH (capped at
   the springs' roll stiffness, never both bars at MAX). ROLL °, SHARE %, BASIC and 1-WHEEL % keep theirs.
4. **Forza's display.** Forza's Mech Balance counts each tyre as a spring in series, which shrinks the
   step on screen, most on stiff cars. `solveTune` runs a secant over `arbBiasCorr` (the loop MECH's
   Balance Target uses: 8 runs, 0.0005) until the displayed balance lands on `tune.arbBiasWant`, the
   centre's display plus `bias·gain`. BeamNG's display is the roll-stiffness balance plus fixed
   offsets, so its one pass lands and no secant runs.
5. **Ride Balance MECH.** The rear springs solve the Balance Target, so `solveTune`'s Balance Target
   pass clears `arbBiasWant` and the flag: the bias moves the split, the springs carry it back.
6. **Flag.** `tune.arbBiasClamped` when the unrounded bars' display misses `arbBiasWant` by more than
   0.001 (half a step): a bar at its stop or a budget that can't reach. The ARB card warns.

The click floor and ceiling keep their re-solve (one bar pinned, the other holding the balance).
1-WHEEL's cap works the centre out at each budget it tries, so it asks the same split at every one.

## ARB AUTO: natural roll

ARB Stiffness Mode AUTO sizes the bar budget from a roll target anchored to the chassis, and the
slider `fe.arbAutoOffset` (−75…+50 %, default 0) moves it. The range reaches further down than up so
that every old AUTO tune converts (`legacyAutoOffset`): old AUTO's 5 % floor on the stiffest springs
(`HZ_MAX`, the tallest CG on the narrowest track) needs about −62 %. The chassis's **natural roll stiffness**
is the roll stiffness of equal `AUTO_ROLL_REF_HZ` springs and no bars, the way natural balance is
defined:

```
rsNat = axleRollStiffness(2.5, m.front, trackF) + axleRollStiffness(2.5, m.rear, trackR)   // autoNatRs
φnat  = rollMomentOf(ch) / rsNat          // 1.39°/g on DEF_CH; corner mass cancels against the roll moment
```

AUTO's total roll stiffness is a weighted geometric mean of that natural and the springs' own
`rsSp`, scaled by the offset `o` (a fraction here; the slider shows percent):

```
rsTotal = rsNat^(1−k) · rsSp^k / (1 + o)      k = AUTO_FOLLOW = 0.5
share   = 1 − (1 + o)·(rsSp/rsNat)^(1−k)       // autoArbShare, clamped to 0 … AUTO_SHARE_MAX
B       = rsSp · share / (1 − share)           // the bar budget, as SHARE % uses it
```

In roll terms `φtarget = φnat·(1 + o)·(φs/φnat)^k`: half of a spring change still reaches the
roll, and the bars take up the other half. `dB/d rsSp < 0` exactly when `share < 1 − k`, so
stiffer springs get softer bars only while the bars carry under half the roll stiffness; the
share is capped there, the ceiling `autoReachBudget` already uses. At or below 0 the bars get no
budget, the vanishing-budget path every Stiffness Mode takes. `autoOffsetFor(ch, rsSp, B)` is
the inverse: the offset at which AUTO's budget is B.

**Balance targets that need more bar.** The offset sets AUTO's own budget; a Balance Target can
still raise it. Under MECH and CO-SOLVE `autoReachBudget` grows an AUTO budget to just past the
smallest one whose split reaches the target (×1.01), capped at `rsSp`; NEUTRAL CANCEL grows it the
same way. All of it is keyed on `arbMode === 'auto'`, and CO-SOLVE's Auto Spring Share simulates the
same grown budget. AUTO can hand the bars no budget at all, which a physical mode keeps at exactly 0
(Forza turns it into a vanishing one), so `computeTune` lets AUTO into the MECH/CO-SOLVE branch with
a zero budget: the growth runs, and a budget still 0 after it (the springs alone sit on the target)
skips the split. `computeTune` returns AUTO's own budget as `arbAutoBudget` and `arbAutoHeld` when a
target grew it; the grown one stays `arbBudget`. While the target holds the budget up, moving the
offset toward less bar changes nothing, which the offset's readout says.

Default car, equal springs, the bars' share of roll stiffness:

| Springs | Before (7 %/°) | Offset 0 | Offset −20 % |
|---|---|---|---|
| 1.75 Hz | 20 % | 30 % | 44 % |
| 2.0 Hz | 15 % | 20 % | 36 % |
| 2.2 Hz | 13 % | 12 % | 30 % |
| 2.5 Hz | 10 % | 0 % (no budget) | 20 % |
| 3.0 Hz | 7 % | 0 % (no budget) | 4 % |

AUTO before this was `clamp(5, 50, 7 × spring-only roll°) / 100`, uncalibrated round numbers,
with no offset. It survives as `legacyAutoShare`, which no solver runs: only the conversion of
old codes and saved tunes reads it ([CODEC.md](CODEC.md)). The new default is not calibrated
either; [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## ARB 1-WHEEL: one-wheel coupling

AUTO, SHARE %, ROLL ° and BASIC price the bar in roll. A bar also couples the two wheels of its
axle: it does nothing in two-wheel heave, but it adds rate when one wheel moves alone. On loose or
broken surfaces that coupling, not roll, is often what limits bar stiffness. ARB Stiffness Mode
**1-WHEEL %** (`arbMode: 'wheel'`, slider `fe.arbWheelMan`, 0…50 %, step 0.5, default 10) prices the bar
in that currency instead.

**The model.** `axleRollStiffness` is `k·t²/2` for a wheel rate `k` across track `t`, so an axle's
springs have wheel rate `2·rsSp/t²`, and its bar `2·rsAb/t²` in roll (the linear rate BeamNG's
Anti-Roll Spring Rate prints). One wheel moving `z` with the other on the ground twists the bar through
half the roll differential, so the bar adds `rsAb/t²` to that wheel, half its roll rate. The track
cancels in the ratio:

```
r      = rsAb / (2·rsSp)          per axle                        // wheelCouplingOf
Hz₁    = Hz · √(1 + r)            the corner's frequency against a one-wheel hit
```

Bars at 15 % of total roll stiffness, split as the springs are, give `r = s/(2(1−s)) = 0.088` (one-wheel
Hz +4.3 %); at 40 %, `r = 0.333` (+15.5 %). Gravel wants roughly 0.05–0.10, tarmac up to about 0.30.
`r = 0.5` is a bar as stiff as the springs on the binding axle, the same "bars at most half the roll
stiffness" line `AUTO_SHARE_MAX` and `autoReachBudget` hold, which is why the slider stops there.

**A cap, not a sizing.** The budget is the largest `B` whose split under the active Balance Mode
keeps both axles at `rsAb ≤ 2r·rsSp` (`arbCapBudget`). The Balance Mode still decides the split, and the
cap only decides how much there is to split; a sizing that forced the bars into the springs' split
would fight every Balance Mode but EQUAL ROLL. The split comes from `arbSplitOf`, the one copy
`computeTune` also uses. "Largest" means the first crossing: every smaller budget obeys the cap too.
Where the split moves with the budget (ARB Bias, whose step is in balance, not split, and whose centre is worked out at each budget) one bar
could shrink as `B` grows, so the budgets that obey the cap need not be one interval. The bars' sum can't pass the caps' sum, so `arbCapBudget` scans
`[0, 2r·rsSp]` in `ARB_CAP_SCAN` (64) steps for the first one past a cap and bisects that step. A split
fixed whatever the budget (WEIGHT, CHASSIS with ARB Bias centred) has the closed form `B = 2r·min(rsSpF/(1−rF), rsSpR/rF)`.
The readout names the binding axle: FRONT, REAR, or BOTH under EQUAL ROLL with ARB Bias centred, where
the split is the springs' own and `B = 2r·rsSp` exactly.

**What the tune reports** (`tune.arbWheel`, in every mode): `rF`/`rR` and `hzF`/`hzR` from the bars as
printed, after click rounding, pinning and BeamNG's grid. Under 1-WHEEL also `r`, `bind`, `floor`: the
Forza axles whose 1-click bar, `arbClickRsOf`, is already stiffer than `2r·rsSp` (that bar can't come down
to the cap at any budget). And `clamped` when a printed bar is past the cap by more than half a bar
step (`halfArbStep`: 0.05 click, or half BeamNG's grid step), whether a floor, a ceiling pin's re-solve or
rounding put it there. The cap holds the budget before any of that.

**r = 0** gives no budget, so Forza takes the vanishing-budget path and a physical mode keeps 0,
exactly as SHARE 0% does.

**Balance Targets.** Under MECH and CO-SOLVE the cap is a ceiling no target grows past:
`autoReachBudget` stays keyed on AUTO, and 1-WHEEL's budget is already the largest its cap allows.
MECH reaches the target iff `B ≥ bReq = max(rsSpR/K − rsSpF, K·rsSpF − rsSpR)`. That is before
Forza's 1-click floor and click ceiling, which can hold a bar short of its half of the split, so no closed form
gives the r that reaches. `arbAdviceOf` solves the tune at each slider step above the current one instead, and
the `arb.balTarget` flag names the first that meets the target, or says raising it alone does not. CO-SOLVE's Auto Spring Share
simulates the capped budget at each candidate rear spring (the rear cap moves with them), under the
same split `computeTune` caps with.

**The limit.** The model prices coupling as a rate ratio against the springs. It holds the body still,
leaves the other wheel on the ground and ignores tyre compliance, as SUSP.OS's ride Hz does, so
`Hz·√(1+r)` is an index, not a mode of the car. Nor does it model surface grip: r is a budget for
compliance, not a prediction of how a surface will behave.

## RESPONSE / transient character (`responseFactors`)

A feel score, not a physical output — nothing downstream consumes it, and it
is deliberately kept separate from the US/OS balance bar. Weights sum to 1:

| term | weight | source |
|---|---|---|
| Hz F | 0.35 | front ride frequency, normalised over `HZ_MIN`–`HZ_MAX` |
| Hz R | 0.20 | rear ride frequency, same normalisation |
| TOE F | 0.15 | front toe, −0.20° (reactive) to +0.20° (planted) |
| DAMP F | 0.12 | front rebound ζ over 1–115%, inverted — less damping reads more agile |
| CASTER | 0.10 | recommended caster over a 3.5° span |
| DAMP R | 0.08 | rear rebound ζ over 1–115%, inverted |

Both damping terms normalise over **ζ 1–115%** — `DAMP_ZETA_FLOOR` to the INDEPENDENT bump ζ
input's ceiling, not rebound's own 1–200% range, which is what they actually read. Rebound
above 115% therefore saturates: 120% and 200% score the same. Kept as-is
deliberately. The bottom moved from 10% to 1% with the damper floor, which shifted every
build's score a little once (a 70% rebound's term from 0.57 to 0.61). Widening the denominator to 190 would re-slope the term across its
whole range and move the RESPONSE score of every saved build, not just those above
115%, which costs more than the saturation does.

Both damping terms read **rebound ζ only**. That is a deliberate omission, not
an oversight — a bump term was built here and reverted; see the entry in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md) for the full reasoning. The short version:

Bump damping pulls transient feel in two opposite directions depending on
surface. At low shaft speed it resists roll initiation, which reads **planted**.
At high shaft speed it stops the wheel absorbing an impact and deflects the car
instead, which reads **skittish** — the rally/baja case. `bumpZetaF`/`bumpZetaR`
are single low-speed ratios and cannot separate the two, so any sign chosen here
is right on smooth tarmac and wrong on rough ground.

Worth noting the same criticism lands on the rebound terms that *are* here:
heavy rebound packs the suspension down over rough ground for the same reason.
RESPONSE has always been a smooth-surface model. That is an argument for reading
the bar with that in mind, not for compounding it with a second term whose sign
is even less determinable.

Bump *is* fully represented in the VISUALS DYNAMICS chart, which measures the
drawn trace and so takes no position on feel at all. It is likewise absent from
`bDampBias` (the DAMP contributor to the US/OS bar), there because that number
is what the rest of the app is calibrated against — an invented coefficient
would move every saved tune's balance figure.

## Mech balance grip model (`axleLatG`/`mechBalanceLLT`/`balanceFromRsBal`)

```js
mechBalanceLLT(ch, Kf, Kr):
  sF = Kf/(Kf+Kr)                                          // front's share of roll stiffness
  dWf, dWr = lateral load transfer per axle (elastic + geometric terms, via cornerMasses/rollCenterHeight)
  tF, tR = min(dWf, wF), min(dWr, wR)                      // an axle cannot transfer more load than it carries
  fy(Fz) = Fz / (1 + TIRE_LOAD_SENS*(Fz/FzRef - 1))        // tyre grip falls off as load rises, saturating
  FyF, FyR = combined outer+inner grip per axle (from tF/tR), scaled by tyre width^WIDTH_GRIP_EXP
  return clamp(0, 1, 0.5 + MECH_BAL_GAIN*(FyF/(Mf*g) - FyR/(Mr*g)))
```

This is the *physical at-limit* grip balance (0.5 = neutral, >0.5 =
oversteer-prone), derived from lateral load transfer distribution — a
different model from the roll-stiffness-ratio-based `natMechBalance`
Forza itself displays. `balanceFromRsBal(ch, rsBal)` is the inverse-facing
helper: converts a roll-stiffness rear fraction into the equivalent
`Kf/Kr` ratio and runs it through the same LLT model, used wherever the
UI needs "what grip balance would this roll-stiffness split produce."
`TIRE_LOAD_SENS`, `MECH_BAL_GAIN`, `WIDTH_GRIP_EXP` are in the Calibration
constants table above.

The per-axle figures before the gain come from `axleLatG(ch, Kf, Kr, ax, fxF)`, which returns
`{gF, gR}`; `mechBalanceLLT` is that difference through `MECH_BAL_GAIN` and the 0–1 clamp. With
`ax` (g, + accelerating, − braking) it also:

- moves `Mt·g·ax·h/L / 2` per wheel from the front axle to the rear (capped at the axle's own
  load, for the same reason as the lateral cap below), and
- takes the longitudinal force `Mt·g·|ax|`, split by `fxF` (the front's share), out of each
  axle's capacity by the friction circle, `Fy = √(Fy² − Fx²)`, floored at zero.

At `ax = 0` neither step runs, so every 0–1 balance figure is bit-for-bit what it was. PRO's
Handling Balance reads `axleLatG` directly as grip-margin percent — `gripMargin`, the difference
with no gain — at `ENTRY_G = 0.3` g braking and `EXIT_G = 0.2` g drive
([FORMULAS.md](FORMULAS.md), "Phase margins").

### The transfer cap, and what happens past lift

`tF`/`tR` cap each axle's lateral load transfer at its own static wheel load. An axle
cannot move more load than it carries: at `dW = w` the inside wheel is already off the
ground and there is nothing left to transfer. Without the cap the model kept
transferring past that point, and because the surplus could only land on the outside
wheel the axle *gained* capacity — so more rear roll stiffness came back as **less**
oversteer, from `rsBalance` 0.555 on a tall-CG car. See [HISTORY.md](HISTORY.md),
including why the saturating `fy` is *not* what fixed it.

Past lift the balance curve goes **flat**, never backwards: the lifted axle's capacity
stops changing, so further roll stiffness on that end moves nothing. `balanceEnvelope`
raises a soft `LIFT` flag there — the figures are sound, but the axle has stopped
responding, which is worth knowing while tuning.

The cap lives in `axleLatG` (under `mechBalanceLLT`), not in `latLoadTransfer`, whose other consumers
(LOAD TRANSFER and `balanceEnvelope`'s LIFT check) want the uncapped transfer.

`fy` itself is hyperbolic rather than linear-with-a-floor: same value and same slope at
`FzRef`, so `TIRE_LOAD_SENS` keeps its meaning and `MECH_BAL_GAIN` needed no refit, but
it saturates instead of peaking at `z/FzRef≈3.8` and going negative at `≈7.7`. Neither
of those was reachable in the tunable band. Removing them is not free: the grip-neutral point (`gripNeutralOf`) moves by up to 0.025, toward 0.5 on cars far from
an even weight split — 0.690 → 0.666 on a 63%-front FWD car, 0.371 → 0.388 at 41% front,
under 0.005 near 50/50. That is the figure that matters: GRIP-mode targets and DNA's
`balanceOffset` are stored as offsets from it, so a saved GRIP tune's absolute target moves
by exactly this much. Accepted deliberately (physics over compatibility); no migration.

## Calibration envelope (`balanceEnvelope`)

Every constant in the mech-balance chain was fitted over a bounded set of cars and
states, and the app used to present a figure from outside those bounds with exactly
the confidence of one from inside. `balanceEnvelope(ch, tune, gameMode)` returns the
bounds the current tune is outside, as `{tag, detail, hard}`, and the FIT? badge in the Handling
Balance header shows them — **in PRO only**. Every flag concerns a figure only
PRO displays (`mechBalance`, target solves, GRIP BIAS, GRIP mode), so outside PRO it was
reporting on numbers the user cannot see; it shipped un-gated and was corrected.

| Tag | Severity | Raised when |
|---|---|---|
| `HZ` | soft | Either axle's solved Hz is outside `FIT_HZ`. The fitted band is narrow against the app's own 0.5–6.0 Hz range, so an ordinary street tune at 2.2 Hz is legitimately outside it |
| `MASS` | soft | Either corner mass is outside `FIT_CORNER_KG`, where the √load tyre scaling is extrapolated |
| `TYRE` | soft | Either section width is outside `FIT_TYRE_W` |
| `LIFT` | soft | An inside wheel unloads completely at 1 g, so that axle has stopped responding to roll stiffness. Soft since the transfer cap: the model stays monotone through lift, so this reports a fact about the car, not a broken figure |
| `CG` | hard | The ride-height CG estimate (`cgEstMmOf`) is below the CG Height field's 10 mm floor, so CG has stopped responding to ride-height edits. CG Height has no ceiling (it was 1500 mm), and a tyre's radius alone clears the floor, so a real chassis no longer trips it |

**Only a hard bound is a flag** (`model.fit`). `HZ`, `MASS` and `TYRE` stay on the badge, because they are true
of nearly every street tune and leave nothing to change; `LIFT` has a flag of its own (`grip.lift`).

**Soft is not amber.** A soft flag says the model is behaving but unverified here; a
hard flag says it has stopped answering correctly. Only a hard flag colours the badge,
because a badge that is amber on a default build teaches people to ignore amber.

`HZ`/`MASS`/`TYRE` belong to the tyre-series display model, which only the Forza
modes run, so they are skipped for a physical game mode. `LIFT` and `CG` belong to
the LLT model, which runs in every mode, and are not.

**Tyre pressure is deliberately not a check.** The whole fit is pressure-conditional
in every state, so a flag that is always on would say nothing; that caveat lives in the
badge's `fit-badge` glossary entry (linked from its ⓘ) instead.

**Balance Target modes.** PRO's Balance Target picks what the Mech Balance Target
is measured from. `resolveFeEffective` turns each one into the absolute
`arbBalTarget` the solver reads:

| Mode (`arbBalTargetMode`) | Target |
|---|---|
| NATURAL (`'natural'`) | `natDisplayOf(ch, gameMode) + arbBalTarget` |
| RANGE (`'range'`) | middle of the Balance Guide RANGE below, `(lo + hi) / 2`, `+ arbBalDelta` |
| GRIP (`'grip'`) | `gripNeutralOf(ch, gameMode, K) + arbBalDelta` |
| PHASE (`'phase'`) | `phaseNeutralOf(ch, gameMode, K, ph) + arbBalDelta`: the split that centres ENTRY, MID and EXIT ([FORMULAS.md](FORMULAS.md), "PHASE target") |
| MANUAL (`'abs'`) | `arbBalAbs`, absolute |

All five are clamped to 0.05–0.95 (`clampBalTarget`, `BAL_TARGET_MIN`/`BAL_TARGET_MAX`). RANGE, GRIP and PHASE are grip-model splits carried into
display space (`splitDisplayOf`), which in a Forza mode moves with total roll stiffness K, so `solveTune` re-evaluates them at each
run's own K (`balTargetAnchoredOf`), not only at the probe springs. RANGE uses the
clamped band, the same numbers the RANGE row draws, so its target sits in the middle
of the band on screen.

**Balance Guide (E3).** PRO's Balance Guide measures everything in displayed mech balance, the
number the game shows, from two named zeros: NATURAL (`natDisplayOf`), "platform neutral", and
GRIP TARGET (`gripNeutralOf` at the tune's roll stiffness), "grip neutral". Its CHASSIS block gives
NATURAL, GRIP BIAS (`gripBiasOf`, grip margin at `natRsOf`; [FORMULAS.md](FORMULAS.md)) and
FOOTPRINT; its YOUR TUNE strip plots NATURAL, GRIP TARGET, RANGE (below) and CURRENT
(`tune.mechBalance`, what the springs and bars achieve), plus REQUEST (`feEffective.arbBalTarget`)
when a target solve misses it by more than `GUIDE_REQUEST_MISS` (0.01). The readouts are CURRENT
from NATURAL, CURRENT's MID grip margin (`phaseMargins(…).mid.total`) and its place against RANGE;
MOVE (`balanceMoveOf`) aims at RANGE's middle. When tyre stagger alone moves GRIP BIAS by more than
`GUIDE_STAGGER_WARN` (1.0%), measured by `staggerTermOf` (GRIP BIAS minus the margin with the rear
tyre as wide as the front, at the same split), a line under GRIP BIAS says its size is an estimate: its
size rests on `WIDTH_GRIP_EXP` ([KNOWN_ISSUES.md](KNOWN_ISSUES.md), "how large a tyre stagger reads").

**Balance Guide RANGE.** The PRO Balance Guide's recommended mech-balance
band is a band of **grip margin** per layout and build, carried to mech balance
the way GRIP TARGET is. Grip margin is `gripMargin`, PRO's Handling Balance unit:
the front axle's spare lateral grip over the rear's, in percent, `+` = the rear
runs out first. Margin 0 is grip-neutral, so the band sits a set amount of
at-limit understeer or oversteer either side of GRIP TARGET:

```js
[mLo, mHi] = balanceBandMargins(layout, build)          // BALANCE_BAND_MARGINS, %
edge(m)    = splitDisplayOf(ch, gameMode, K, gripMarginSplitOf(ch, m))
lo, hi     = edge(mLo), edge(mHi), clamped to 0.05-0.95
// under BAL_BAND_MIN_WIDTH (0.03) wide: widened about the middle, then kept inside 0.05-0.95
// all of the above is balanceBandOf(ch, gameMode, K, build)
```

`K` is the tune's total roll stiffness (`rollKOf(tune)`), as for GRIP TARGET, so
in a Forza mode the band moves slightly with springs and bar budget; `edge(0)` is
exactly `gripNeutralOf(ch, gameMode, K)`. The split for each edge depends only on
the chassis and the margin, so `bandSplitOf` remembers it per chassis object.

| Layout | OFFROAD | RALLY | STREET | DRAG | TRACK | RACE | DRIFT |
|---|---|---|---|---|---|---|---|
| FWD | −3.2 … −2.4 | −2.6 … −1.7 | −2.4 … −1.3 | −2.1 … −0.8 | −1.7 … −0.2 | −1.7 … −0.2 | −0.4 … +2.1 |
| RWD | −3.2 … −2.4 | −2.6 … −1.7 | −2.4 … −1.3 | −1.5 … +0.2 | −1.7 … −0.2 | −1.7 … −0.2 | −0.4 … +2.1 |
| AWD | −3.3 … −2.7 | −2.8 … −2.1 | −2.6 … −1.7 | −2.4 … −1.3 | −2.1 … −0.8 | −2.1 … −0.8 | −0.9 … +1.1 |

The table is ordered by rotation on every layout — OFFROAD < RALLY < STREET <
TRACK = RACE < DRIFT, DRAG between STREET and DRIFT — and since every band is measured
from the same point, that order holds on every chassis. DRIFT and RWD DRAG reach
past neutral on purpose.

**Why a margin.** The band used to be a fraction of the gap from NATURAL to
GRIP TARGET (`BALANCE_BAND_FRACS`). A fraction at or below 1 meant "cancel this
share of the chassis's own lean", which on a rear-biased chassis means *less*
rotation for a larger fraction, so the build table ran backwards there: at 38%
front RWD, OFFROAD's band sat furthest toward oversteer and DRIFT's nearly the
least ([HISTORY.md](HISTORY.md)). Measuring from grip-neutral removes the
chassis's lean from the definition. The unit is grip margin, not a fixed step of
mech balance, because one step of mech balance is not one unit of handling: a
−2% margin takes −0.026 on a 0.60 m CG car and −0.059 on 245/305 stagger, so a
fixed step would give one about twice the understeer of the other. Grip margin
leaves out `MECH_BAL_GAIN`, so the band claims nothing the uncalibrated gain adds.

The figures are the old gap-fraction bands converted on `DEF_CH` at 55% front,
where the natural sits at −3.75% margin: `(f − 1) × 3.75`, rounded to 0.1. A
front-engined car near 55% keeps the band it had (STREET 0.480–0.510 before,
0.479–0.509 after). Further from neutral either way, cars now get the same
at-limit balance instead of a share of their own lean: at 62% front STREET moved
from 0.459–0.521 to 0.537–0.567, at 38% from 0.463–0.524 to 0.331–0.362.

**Reach.** On a strongly rear-biased car the bands ask for a lot of front roll
stiffness. At 38% front on `DEF_CH`, ARB MECH bottoms out near 0.465 and RIDE
BALANCE MECH near 0.417; CO-SOLVE reaches the 0.33–0.36 STREET band by dropping the rear
springs to about 1.1 Hz. Measured in-game, though, GRIP TARGET is not where the game
is neutral, and on a rear-heavy car it is far too low, so much of that move is the
model's error ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)). Where a margin is beyond the grip model altogether,
`gripMarginSplitOf` saturates at the end of the split range and the edge lands on
the 0.05–0.95 clamp.

The Balance Guide's MOVE line (`balanceMoveOf`) aims at this band's middle in
every mode: with a target solve it gives the setting that aims the solve there
(Balance Offset in GRIP, PHASE and RANGE, the offset in NATURAL, the value in
MANUAL); with none, the distance and which bars. It replaced GRIP GAP, which gave
the Balance Offset in GRIP mode only. Tyre width cannot close the gap: the band
moves with GRIP TARGET.

**A negative `gap` is ordinary, not an edge case.** Its sign tracks front
weight bias almost exactly. With symmetric tyres and near-equal track
widths it turns negative below roughly 50% front — about 49.5% on `DEF_CH`
— so every mid- and rear-engined car sits on the negative side, as does
any chassis a wide front tyre stagger pushes there. Track width moves the
crossover a point or so either way (51.61% at 1500F/1600R track, 48.39% at
1600F/1500R); tyre stagger moves it several (44.34% front with 245F/295R,
54.71% with 295F/245R); CG height and total weight do not move it at all.
Code reading `gap` must treat both signs as normal inputs. The old
gap-fraction RANGE band failed this twice, first with its DRIFT overshoot and
then with its build ordering, which is why the band is now measured from
grip-neutral and never multiplies by `gap` (see [HISTORY.md](HISTORY.md)).

---

## VISUALS ghost rings (`visGhost`)

The RIDE Hz and ARB tracks in the VISUALS card
([VISUALS.md](VISUALS.md#ghost-rings)) draw hollow rings where the **derived**
axle would have to sit for that component alone to carry a given rear
roll-stiffness fraction `f`: grey for natural balance, green for the Balance
Target. The derived axle is the rear unless Ride Reference is REAR.

```js
f = clamp(frac, 0.05, 0.95)
// rsF, rsR = that component's own roll stiffness: rsSpF/rsSpR (springs) or rsAbF/rsAbR (ARBs)
k = rideRef==='rear' ? ((1-f)/f * rsR) / rsF    // front must scale by k
                     : (f/(1-f) * rsF) / rsR    // rear must scale by k
ghost = derivedValue * (springs ? √k : k)       // roll stiffness ∝ Hz², ∝ ARB clicks
```

`k` is the factor that makes the component's own rear share equal `f` with the
reference axle held fixed. Springs take `√k` because spring roll stiffness goes
as Hz²; ARBs take `k` because roll stiffness is linear in the setting. A ghost
off the track's scale is not drawn.

**It is an indicator, not a solve.** `frac` is a display-space balance
(`natMechBalance` from `natDisplayOf`, and `feEffective.arbBalTarget`), while
`rsSp*`/`rsAb*` are model-space stiffnesses, and each ghost moves one component
with the other held fixed, which is not what any stiffness mode does. The
rings show direction and rough distance: "the rear springs would need to be
about here". The actual solve is the one the stiffness modes run. These are the
formulas the retired dials' ghost rings used, carried over unchanged.

---

## Natural sag and bottoming risk (SAG vs LOAD)

```js
sag_1g      = 9.81 / (2π·hz)²          // m, per axle, using tune.fHz / tune.rHz
compression = (n − 1) · sag_1g          // from rest, at vertical load n g
bottomGOf   = 1 + rideHeight / sag_1g   // the n where compression reaches the ride height
```

Static suspension compression under the car's own weight is a direct
function of natural frequency alone — mass cancels out of the classic
`f = (1/2π)√(g/δ)` relation, leaving `δ = g/(2πf)²`. Softer springs (lower
Hz) sag more; no separate spring-rate solve is needed since `solveSpring`
already folds mass into Hz. Compression scales linearly with vertical wheel
load (mass cancels the same way at any load factor), so at load factor `n` the
spring sits `n × sag_1g` from unloaded.

**Ride height is the car at rest**, as the game shows it, so it is the travel
left *after* static sag. Further load only adds `(n − 1)·sag_1g`, and an axle
bottoms at `n = 1 + rh/sag_1g` (`bottomGOf(hz, rh)`, beside `landingTravel`
in `index.html`, the one place every reader takes it from). Earlier versions
bottomed an axle when *total* sag from the unloaded spring reached the ride
height (`rh/sag_1g`), counting static sag twice: the default Horizon car's
front bottomed at 1.6 g instead of 2.6 g, and a soft car sitting at its own
ride height could be graded BOTTOMED. Stored BOTTOM G's and LANDING targets
from then convert so the tune they printed stays put ([CODEC.md](CODEC.md),
[PERSISTENCE.md](PERSISTENCE.md)), except EQUAL CATCH's other axle and a LANDING
drop that converts past 600% ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

This feeds the SAG vs LOAD chart under VISUALS' WILL IT BOTTOM OUT? (INT/PRO mode,
with both ride heights entered, whatever the CG Height Source; see [VISUALS.md](VISUALS.md#sag-vs-load)): an inline SVG plotting each axle's compression from rest
against load (g) on the x-axis, starting at 1 g, with a dashed reference line at that axle's
entered ride height — where the line crosses the dashed one is the
load (in g) at which that axle bottoms out, also given as a plain number
and an at-a-glance badge (`bottomRiskOf`, on that g: ≤ 1 BOTTOMED, < 1.5 HIGH,
< 2.0 MED, otherwise LOW). BOTTOMED at or below 1 g is a car already on its
stops at rest, which a set ride height never is.

The main line is still uniform-vertical-load-only — it does not include
dynamic load transfer from cornering or braking, or bump loads. The chart
adds a second, fainter dashed line per axle that folds in *cornering*:
the outside wheel's extra spring compression as the body rolls.

```js
φ = tune.rollDeg · π/180                       // body roll per g (rad), the tune's own
dSag = φ · track / 2                           // outside wheel's rise into the body, per g lateral
outside_line(g) = dSag · g                     // from rest: 0 at 0 g lateral
outside bottoms at rideHeight / dSag           // g lateral
```

The body rolls about the roll axis, so the outside wheel moves `φ·track/2` into
it, and that is what the spring compresses: in wheel-rate terms the spring's
own share of the elastic transfer, `Ksp·φ/track` over the wheel rate
`k = 2·Ksp/track²`, is exactly `φ·track/2`. It once divided the axle's whole
lateral load transfer (`latLoadTransfer`'s `dW`) by the spring-only wheel rate,
but two parts of `dW` never pass through the spring: the bar's share of the
elastic transfer, and the geometric share that goes through the roll centre.
That read the line too steep — 43 mm per g where roll gives 26 mm at the
default car's front. `rollDeg` already comes
from the solved spring and bar stiffnesses, so the line still follows the
tune's roll stiffness, and both axles share one roll angle, as a rigid body
does; they differ by track and by ride height.

Its own hollow-ring marker and "outside ≈Ng lat" readout show the lateral g at
which the outside wheel bottoms from roll alone, independent of the vertical-g
bottom-out on the main line. The two answer different questions (g of
cornering against g of vertical load), so neither is expected to come first.
On the default car (ride heights 130/120 mm) the vertical one comes first:
front 2.6 g vertical, outside about 4.9 g lateral.

The top 12% of each axle's dashed ride-height line (`BUMP_STOP_ZONE`) is
shaded as a "bump stop zone" reminder — a real spring goes progressive well
before metal-to-metal contact, softer than either line's linear-rate
assumption shows near the top. No progressive-rate curve is modeled or
plotted, but BUMP MODE → LANDING treats the zone as off limits and catches
drops within the travel below it.

Braking-induced (longitudinal) load transfer and dynamic bump loads are
still not modeled by either line — treat HIGH/BOTTOMED, and any bottom-out
g figure here, as a prompt to double-check, not a certainty. See the
Calibration constants section above and [KNOWN_ISSUES.md](KNOWN_ISSUES.md)
for the same caveat as it applies to the CG-height estimate.

### BOTTOM G's stiffness mode

The INT/PRO RIDE panel's Ride Stiffness slider can also be driven in the
other direction — set a target vertical-g bottom-out and back-solve the Hz
that produces it — via a HZ / BOTTOM G's mode toggle next to RIDE REF.
(`index.html`, RIDE panel IIFE; BOTTOM G's is greyed until both ride heights are entered). It
inverts `bottomGOf` above for whichever axle RIDE REF. currently anchors:

```js
bottomG = bottomGOf(hz, rh)   = 1 + rh·(2π·hz)²/9.81       // forward, the SAG vs LOAD crossing
hz      = hzOfBottomG(g, rh)  = √(9.81·(g − 1)/rh) / 2π     // inverse — what the slider solves for
```

The slider's own min/max in g-space are just this formula evaluated at
`HZ_MIN`/`HZ_MAX` for the active axle's ride height, so the bounds shift per
axle and per chassis. It reads `ch.rideHeightF/R` directly (`null` = not set,
the default) whatever the CG Height Source — it doesn't require the SAG vs LOAD chart to be visible to work, though the
two are the same underlying model and should always agree.

This mode is also what makes the SHARED **Ride Balance mode** (as opposed to SHARED
RIDE REF.) meaningful — see [Rear/secondary Hz modes](#rearsecondary-hz-modes)
above. That Ride Balance mode only surfaces here, since it needs a per-axle bottom-out
g to equalise rather than a Hz ratio to hold.

Unlike RIDE REF., this is **not** a display-only toggle — `fe.rideStiffMode`
and the target `fe.rideBottomG` are real persisted fields (codec ids 63/123;
see [CODEC.md](CODEC.md)), because the target is meant to survive being
applied to a different chassis: copying a build/share-code tuned in BOTTOM
G's mode onto a chassis with a different ride height re-solves Hz to hit the
same target g, rather than carrying the raw Hz forward and letting the g
reading silently drift.

A single `useEffect` (`index.html`, directly after `tune`/`physics` are
computed) keeps this resolved, live — on ride-height edits, on a
build/share-code load landing a different target on the current chassis, and
on mount. It makes its decision through the pure `bottomGStep`, which
`tests-ride.js` drives directly. It also handles the cases that must go the
*other* direction, mirroring the stored target from the springs instead of
resolving Hz from it:

- **Switching RIDE REF.** (FRONT/SHARED/REAR) must never itself change the
  actual front/rear Hz (the RIDE REF. hint and its `ride-ref` glossary entry
  both promise this), so on an axle switch the target is mirrored to the
  newly-active axle's already-current g. The step tells this apart with a
  `prev` that remembers only the previous RIDE REF. value (not a float, so no
  rounding-drift false positives) — everything else (ride height, the target
  itself) is a genuine "resolve" trigger.
- **The target coming back into reach.** It is only live where its slider is:
  BOTTOM G's needs both ride heights (`hasRideHeights`), and BEG has no STIFFNESS toggle. While
  either hides it the target lies dormant — nothing resolves — and when it
  returns it is mirrored the same way. The mode used to be read alone, so a
  BOTTOM G's left on from INT/PRO kept resolving
  under the Hz slider shown in its place and pulled every drag straight back:
  the slider looked frozen.

The mirror reads the stored setting (`fe.rideStiffness`, the reference axle's
Hz or the average) and stores the g unrounded. The resolve on the next commit
turns that g straight back into Hz, so it has to land on the stiffness already
stored. The old 0.01 g rounding, or BeamNG's snapped `tune.fHz`/`rHz`, nudged
the springs on every switch. Reading the pre-snap Hz would undo the grid nudge
`rideRefSwitch` can make in BeamNG.

The sliders follow the same rule. Ride Stiffness (INT/PRO and BEG) shows
`fe.rideStiffness`, and Bottom-Out shows `fe.rideBottomG`, clamped to what
`HZ_MIN`–`HZ_MAX` gives at this ride height (not to its fixed 1.1–10 g ends), with its box rounded to 0.001 g. Neither
shows the Hz the tune delivers. FeelSlider's wheel steps from the value it is
bound to (`wheelStepOf`). Bound to BeamNG's snapped `tune.fHz`, which can sit
more than half a 0.01 step below the stored value at the soft end, a notch
rounded back onto the stored value and the wheel stalled. The two still differ
where the target is out of reach (a CO-SOLVE front pinned at a band edge), and
there the SPRINGS card shows what the car runs.

This started as two separate effects (a resolve effect and a mirror effect)
and shipped with a real bug: a single `fe` update that changes
`rideStiffness` *and* `rideBottomG` together (loading a build) made both
effects' dependencies fire in the same commit, both reading the same
pre-resolve `tune` snapshot — the mirror effect stomped the freshly-loaded
target with a value derived from the not-yet-resolved Hz, fighting the
resolve effect into converging on the wrong number instead of the loaded
target. One effect making one atomic decision per fire, using the ref above
to disambiguate, closed that race. If this logic is touched again, re-verify
by loading a build with a known target onto a chassis with a different ride
height and confirming the resolved Hz matches the target exactly (not a
value quietly re-derived from whatever Hz happened to be loaded).

### RIDE REF. switch (`rideRefSwitch`)

The three RIDE REF. buttons hand the slider the Hz the car is already on, read
**before** BeamNG's spring snap (`physics.frontHz`, and `tune.rHzTarget` for the
rear, which also carries CO-SOLVE's rear where `physics.rearHz` does not). Under
CO-SOLVE the bisection above makes that exact. Outside it, re-anchoring alone is
exact only while the Ride Balance mode can re-derive the other axle from the new reference.
A derived axle clamped at the band edge cannot be re-derived: FRONT 5.00 ×1.60 asks
for an 8.00 rear and runs 5.50, and anchoring the rear at 5.50 put the front at
5.50 / 1.60 = 3.44.

So `rideRefSwitch` solves each candidate and checks it lands within
`RIDE_REF_HOLD_TOL` (0.002 Hz) of both axles. When it misses, the Ride Balance mode is rehomed
to MULTIPLIER at the ratio the car is running, or — outside MULTIPLIER's
0.50–3.00 — INDEPENDENT holding the derived axle by hand. That's the same "only the
control changes, not the car" rule the INDEPENDENT ↔ SHARED and BOTTOM G's rehoming
already followed. A switch that holds keeps the user's Ride Balance mode. In the
physical-unit modes the car is the snapped springs, so the stiffness is also tried
a few ticks either way on its 0.001 Hz grid to find a value that seats both. When
none does (a SHARED stiffness moves both axles at once), the pre-snap check is
enough, and the Ride Balance mode is left alone. The ratio it seeds goes through
`holdHzMult`, as does `holdHzRatio`. That puts it on a 0.0001 grid rather than
0.01, a step worth up to ~0.01 Hz on the derived axle, rounded outward when the
derived axle sits on `HZ_MIN` / `HZ_MAX` (`hzStopDir`) so the clamp still binds.
An INDEPENDENT Hz goes through `hzToRs` onto the same 0.001 Hz grid as the
stiffness. The MULTIPLIER and INDEPENDENT buttons, and the other MECH →
MULTIPLIER paths, seed through `switchSeed` instead (see "Mode-switch seeds"
below). What still cannot hold is in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

### Mode-switch seeds

A mode button that has a control on the other side (ARB BASIC / ROLL ° / SHARE % / 1-WHEEL %,
Rebound Mode CHARACTER / SETTLE TIME, Ride Balance MULTIPLIER / INDEPENDENT) seeds
it with the value the car is on, through `switchSeed(to, ctx)`:

| Switch to | Seed | From |
|---|---|---|
| ARB BASIC | `100·(B/C − 1)/(lim.arb − 1)`, `C = arbClickRsOf F + R` | `B = tune.arbBudget`; under MAN, `rsAbF + rsAbR` |
| ARB ROLL ° | `rollMoment/(rsSp + B)` in degrees | the same `B` |
| ARB SHARE % | `100·B/(rsSp + B)` | the same `B` |
| ARB 1-WHEEL % | `100·max(rsAbF/(2·rsSpF), rsAbR/(2·rsSpR))`, the larger axle's r | the same `B` at its pre-click split (`tune.arbSplitRF`); under MAN, the bars |
| SETTLE TIME | `settleTimeFromZeta(baseZeta, settleRefHz(…))` | pre-CO-SOLVE physics Hz, as the back-solve |
| CHARACTER | `baseZeta` | the ζ in force |
| INDEPENDENT | the derived axle's Hz | physics Hz |
| MULTIPLIER | rear ÷ front | physics Hz; rounded per `hzStopDir` |

`B` is the budget the split was solved against before click rounding and pinning
(`computeTune` returns it as `arbBudget`). Seeding from the bars that came out
instead (the roll or share they give) re-solves a slightly different pair, and one
sitting on a 0.05-click tie rounds the other way. Each seed is then kept to the
fewest decimals, from the slider's own step up to six, for which the tune solved
with it prints the same springs, bars and dampers (`holdSeed`, `printSeeded`,
`printedTuneKey`), and to the value itself in the rare case only it holds. Where no
value holds the tune on screen (the switches [KNOWN_ISSUES.md](KNOWN_ISSUES.md)
lists, or a tier drop that turns Balance Mode MECH into WEIGHT as it seeds the
multiplier), the seed is the fewest decimals that print what the exact value
prints, so rounding adds nothing to the move. Clicking the mode already selected
seeds nothing.

Leaving FLAT RIDE (for MULTIPLIER, INDEPENDENT or MANUAL springs) also leaves its Target Speed, which LEAST ROCK is
solved at. Damping Bias is set to hold the split there (or STANDARD, when that would take it past ±50; `holdLeast`). With
Damping Bias already near ±50, neither may reach the split; the switch then lands as near as it can and a damper moves.

**Into MANUAL** (`'ride.man'`, `'damp.man'`, `'bump.man'`; `manualInSeed`) writes the group's solved
values, so that group prints what was on screen:

- Springs are rounded to the UNITS spring unit's decimals if that prints the same tune, else kept exact.
  From ARB Balance CO-SOLVE, which can't run on typed springs, ARB Balance becomes MECH: it aims at the
  same target, and moves the bars less often than the WEIGHT a stored CO-SOLVE is read as.
- Bump moves nothing. Under LEAST ROCK, which reads bump, Damping Bias is set to hold the split (or STANDARD, when that would
  take it past ±50).
- Rebound can move bump in another mode, since bump then follows the printed rebound, not the unrounded
  one. The switch tries the Bump Ratio, Bump ζ or Drop up to 4 either side in steps of 0.05 and takes the
  first that holds the tune; if none does the stored value stays and bump moves. TIME SYNC and HYBRID
  rebound with INDEPENDENT bump on SAME is the usual case.

**Out of MANUAL** (`manualOutSeed`) starts from the values nearest the typed ones (`manualExact`, on the
live solve) and tries these in order (`manualOutTries`), keeping the first that prints the same tune, at
the fewest decimals from 2 to 6 that do. If none does, it takes the last, which lands as close as the mode
goes.

| Switch to | Tries |
|---|---|
| HZ, BOTTOM G's | the stored Ride Balance; then INDEPENDENT, or MULTIPLIER under Ride Ref. SHARED. A stored SHARED counts only for BOTTOM G's on Ride Ref. SHARED, and INDEPENDENT only off it, as the buttons do |
| CHARACTER, SETTLE TIME | the stored Damping Balance Mode with the bias that gives the typed split (`dampBiasFor`); then STANDARD with its own |
| BUMP RATIO, INDEPENDENT, LANDING | the stored Bump Balance as it is; then with its own bias; then STANDARD with its own. EQUAL CATCH's bias and Drop come from the drop each axle catches |

`rearHzMult` is written whichever Ride Balance is kept, and a stored CO-SOLVE leaves as WEIGHT, which is
what ran. What a mode can't reach is in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

### MANUAL springs and dampers

`rideStiffMode`, `dampCharMode` and `dampingMode` can each be `'man'`: the solve then runs the typed
values and reads Hz and ζ off them, so everything downstream (roll stiffness, balance, settle time)
works as it does for a solved tune. `manualOf(fe)` is the only test for it. It returns
`{spring, reb, bump}`, each `[front, rear]` or `null`, and a group with a value missing is `null` and
runs its default mode (HZ, CHARACTER, BUMP RATIO).

**Units.** Springs are lb/in at the wheel in every game, floored at 1. Dampers are clicks, held to
1 up to the game's maximum, or N/m/s at the wheel in BeamNG, floored at 1. Each axle is held on its own:
the solved modes scale the pair to keep its ratio (`dampScale`), which would change a typed number.

| MANUAL | What runs |
|---|---|
| Springs | `Hz = √(rate / corner mass) / 2π` (`hzOfSpring`), outside `HZ_MIN`..`HZ_MAX` too. The rate is used as typed, not snapped. Ride Balance reads as INDEPENDENT and never reports a clamp. CO-SOLVE runs as WEIGHT, ARB Bias included, and Ride Balance MECH not at all, so neither counts as solving toward the Balance Target (`hasBalTargetSolve`). ARB Balance MECH still does: it moves the bars |
| Rebound | ζ per axle from `impliedZeta`; the anchor (`baseZeta`) is `refZeta`: the Ride Ref. axle's ζ, or the geometric mean of both under SHARED. Damping Balance Mode and Damping Bias split nothing |
| Bump | The same, with no BUMP BALANCE and no `catchUp` |

Bump in another mode, under MANUAL rebound:

| Bump | Result |
|---|---|
| BUMP RATIO, BUMP BALANCE on SAME | each axle's own typed rebound × the ratio, rounded to 0.1 click or 100 N/m/s and no lower than 1 click or 100 N/m/s, with no pair scaling (`bumpOfRebound`) |
| INDEPENDENT or LANDING, on SAME | the mode's usual anchor, split so rear ÷ front ζ equals rebound's, through `floorDampPair` (`bumpLikeRebound`) |
| BUMP BALANCE on a mode of its own | as without MANUAL; BUMP RATIO's anchor is `refZeta` of rebound × the ratio |

A typed damper's ζ depends on the Hz it sits on, so `computeTune` works it out again on the Hz the car
ends up with, after CO-SOLVE and BeamNG's spring snap.

### LANDING bump mode

BUMP MODE's third option solves bump ζ from a drop height instead of taking it
as a ratio or a typed number. The drop is stored as a percentage of the RIDE
REF. axle's ride height (`fe.landingPct`, 10–600%), and `feelToPhysics`
resolves it to metres (`physics.landingDrop`) for everything downstream. It is the dynamic
twin of BOTTOM G's: that mode asks how much steady load an axle takes before
it bottoms; this one asks how big a hit it absorbs. Same sag model, same
ride heights, same RIDE REF. axle.

```js
travel    = rideHeight·(1 − 0.12)                 // from rest, clear of the bump-stop zone
V         = √(2·9.81·drop)                        // landing speed
peak      = (V/ωn) · peakCompressionFactor(ζ)     // max compression after the hit
solve     : peak = travel  →  factor = travel·ωn/V  →  bisect ζ in 1..115
```

Why a percentage: with `drop = p·rh` and `B = rh·ωn²/9.81` (`bottomGOf − 1`), the solve
condition reduces to

```js
factor(ζ) ≤ 0.88 · √(B / (2·p))
```

Travel is measured from rest: static sag is already spent when the car sits
at its ride height, and the landing compresses from there. Earlier versions
took the 1 g sag off the travel as well (`0.88·rh − 9.81/ωn²`), counting it
twice: the default car's front caught drops with 1.3 in of travel instead of
4.5 in. Old LANDING targets convert so the solved bump stays put
([CODEC.md](CODEC.md)), except an EQUAL CATCH axle and a drop that converts past
600% ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

The 0.12 is `BUMP_STOP_ZONE`, the band the SAG chart shades: a drop is
caught when it stops short of the bump stops, not when it stops short of
metal. Treating the whole ride height as travel disagreed with the chart and
let the solve call a hit caught that ran into the progressive zone.

Ride height cancels. The solved ζ depends only on BOTTOM G's and the %, so
the same % asks the same severity of a lowered rally car and a long-travel
truck, and a share code carries a meaning that survives a different chassis.
The cost is that the absolute drop shrinks when you lower the car. ζ still
climbs, because B falls at the same Hz, but less than it would against a
fixed drop. The hint shows the absolute drop so it stays visible.

`peakCompressionFactor` is the closed-form peak of `x'' + 2ζωn·x' + ωn²·x = 0`
from `x=0, x'=V`: `exp(−ζ/√(1−ζ²)·atan(√(1−ζ²)/ζ))` underdamped, `e⁻¹` at
critical, and `e^(−ζτ)·sinh(sτ)/s` with `s=√(ζ²−1)`, `tanh(sτ)=s/ζ` overdamped.
Gravity is already carried by the static spring load at equilibrium, so the
linear equation about that point is exact *for the model*. `tests.js` checks
the factor against a brute-force integration.

The factor only runs from about 0.98 at ζ 1% (0.86 at 10%) to 0.33 at 115%, so damping
alone changes how far a hit compresses the suspension by about **2.9×** (2.6× from 10%).
Most of the answer is already set by Hz and ride height. That is why the
solve reports instead of pretending:

- `landingBumpZeta` returns the **softest** ζ that catches the drop, not
  just one that does. Forza's single bump coefficient also firms up every
  small hit, so more than needed has a cost.
- When even **1%** (`LANDING_ZETA_MIN`, the damper floor) catches the drop, it pins there (the
  readout says FLOOR); see [The 1% floor keeps the split](#the-1-floor-keeps-the-split). In Forza the 1-click
  minimum then sets the real bump, and the Catch row shows it catching more. Under EQUAL CATCH the
  game's floor is the solve's own floor instead (`catchFloorOf`), so the other axle matches it.
- When even **115%** bottoms it pins there and returns `reachable:false`.
  The readout says `⚠ MAX …%`, the biggest % that can be caught
  (`0.88²·B/(2·0.33²)`, so about 710% at 3 g bottom-out, past the 600% the
  slider allows), and the output's landing warning repeats it with the length.

The solve runs on the RIDE REF. axle's Hz and ride height (`landingRef`; for
SHARED, the average of both), exactly as SETTLE TIME back-solves on that
axle. Damping Balance Mode then splits the anchor front/rear like any
INDEPENDENT bump anchor, so only the reference axle is guaranteed to catch
the drop. The DAMPERS table's **Catch** row (shown under every BUMP MODE
whenever both ride heights are entered, since it needs real ones; under
BUMP RATIO and INDEPENDENT it is a reading with no target) shows `landingCatchDrop` for each axle's *final* bump ζ (after the split
and the click snap) on that axle's own Hz and ride height, as a % of the
reference ride height the target uses (`landingViewOf`'s figure, so it agrees with the chart), and under LANDING
turns amber when an axle falls short (`damp.landing`). The output panel uses the same test: catch under 99% of the drop, with half a damper step
allowed for rounding (`landingCaughtOf`), since the solve aims at the bump that only just catches it. That axle's Bump row reads `⚠ SHORT`, and the landing warning names each short axle with its cause: bump ζ pinned at 115%, or a split that gave it less than the drop needs (only the reference axle is solved for it, unless EQUAL CATCH, where Bump Bias can ask an axle to catch less). The flag is Missed when the
drop LANDING solves for is out of reach (either axle under EQUAL CATCH, else the ride reference), and a
Risk when only the split or Bump Bias leaves an axle short, which is not amber. Under EQUAL CATCH an axle
that rounding, or BeamNG's spring grid, left short takes one step more bump (`catchUp` in `computeTune`);
the other modes keep the nearest step, because their drop is often seeded from the bump on screen. The
row's tooltip gives peak bump force per
corner at the target drop, `c·V = 2·m·ωn·ζ·V`, in model kN rather than game
clicks.

Like `rideBottomG`, the drop is a stored target (codec id 124): load a
LANDING build onto a different chassis and bump ζ re-solves to catch the
same % of that chassis's ride height. The solve reads `ch.rideHeightF/R` regardless of the RIDE
HEIGHT → CG toggle, as BOTTOM G's does. The LANDING button is offered only
with the toggle on, but a tune already in LANDING keeps the button.
Switching in seeds the % that the current bump anchor already catches
(`landingSeedPct`, to five decimals, on the Hz the solve uses), so the tune doesn't move.

**The VISUALS picture of it.** The LANDING chart under WILL IT BOTTOM OUT? draws this same landing per axle
([VISUALS.md](VISUALS.md#landing)), but always for the test landing: a drop of 100% (`TEST_LANDING_PCT`, `landingDropOf`), whatever
BUMP MODE is on. `landingViewOf` works it out once for the chart, the pill, the header, the Catch row and the flags. Its peak is
`landingPeakOf = √(drop / landingCatchDrop)`, which follows from the formulas above (peak goes
as V, V as √drop) and reads exactly 1 at the drop a bump catches. The first stroke is drawn
from the closed form behind `peakCompressionFactor` (`landingTraceOf`), because it starts with
speed rather than from rest. At the peak the axle is displaced with
zero velocity, `computeOscillation`'s own starting state, so the rest of the trace is that
function's (the RIDE view's) scaled by the peak.

An axle that can't catch it reaches its stops part-way up that stroke (`landingContactOf`: when, and how fast). More bump makes
that later and slower, until it no longer gets there. What follows is drawn as if the stops took the speed that was left and let the axle go
from there: an assumption, since the model has no stop to bounce off. `landingStopsOf` judges a landing with half a damper step's allowance,
so an axle a click's rounding short still catches it, and `landingViewOf` prints it as 100%.

The model's limits are the same ones the bottoming badge has, plus one of
its own. They are listed in [KNOWN_ISSUES.md](KNOWN_ISSUES.md#open--landing-solves-one-linear-coefficient-against-a-rigid-floor).

---

## Test coverage

**Most of `tests.js` tests a hand-maintained *duplicate* of the physics
functions**, re-declared inside the test file. On its own that would prove
the formulas documented here are self-consistent and nothing about the app —
and it drifted silently more than once while that was the whole story. Its
final section, **mirror vs app**, closes the gap: it lifts the real definitions
out of `index.html` and requires every mirrored constant and function to agree
with its app counterpart across a spread of inputs, reporting the first
disagreeing input by name. A tripwire fails the run when a mirror exists that is
not compared, including one hidden inside a test block (found by sharing a name
with a top-level app definition). So a mirror can no longer drift silently. What
the suite still cannot prove is how `computeTune` composes those functions —
`tests-beamng.js` and `tests-dna.js` drive the real solver for that.

Given that, the reliable way to verify a change to `index.html` is the
browser: load it, check the console and `#pre-load`, and exercise the
affected tier. See [CODE_MAP.md](CODE_MAP.md) for the runtime bootstrap that
makes compile and runtime failures visible.

`tests.js` mirrors `flatRideRearHz`, `solveSpring`, `solveDamp` (a shape the
app no longer has — see the note above its definition there), the damping
model (`dampRate`, `rateToZeta`, `settleTimeFromZeta`, `settleZetas`,
`balancedZetas`, `forceZetas`, `solveDampRaw`, `impliedZeta`,
`migrateDampBalMode`), `computeDiff`, `computeAlignment`,
and `mechBalanceLLT`/`balanceFromRsBal` (settle-mode ride-reference
anchoring in particular has a dedicated test section, since it was the site
of a prior legacy-formula regression guard). The Hz-mode dispatch inside
`feelToPhysics` is not tested from `tests.js` — only the underlying functions
each mode calls into — but `tests-ride.js` drives the real `feelToPhysics` and
`computeTune` through every Ride Balance mode and Ride Reference: the CO-SOLVE inversion,
`rideRefSwitch` holding both axles, and `bottomGStep`. React UI has no coverage
beyond the source-text checks those suites make on its wiring.
