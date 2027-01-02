# SUSP.OS — Known Issues & Limitations

Things that are still true: open gaps, deliberate limitations kept with their
reasoning, and designs considered and rejected. Everything here is live — if an
entry is in this file, it still describes the app as it stands.

> **Resolved incidents live in [HISTORY.md](HISTORY.md).**
> This file ran to ~1900 lines with only a handful of open items, which meant
> nobody read it end to end — and a contradiction survived undetected deep inside
> it for months because of that. Splitting the two keeps the open set small enough
> to actually review. Inline `docs/KNOWN_ISSUES.md` pointers elsewhere in the
> codebase may refer to a resolved incident; those are one hop away in HISTORY.md.

---

## Limitation — the Hz band stops at 6.0 Hz, because old saves stored 0–100

`HZ_MIN`–`HZ_MAX` is 0.5–6.0 Hz. The ceiling can't simply go higher: `rideStiffness` once stored a
0–100 slider position, and `rsToHz` and `sanitizeTune` still read any stored value above 6 as that
old scale (`0.8 + rs/100·2.7`), so a 7 Hz target would load back as about 1 Hz. Going past 6 needs
that migration keyed on something other than the value, such as the codec version or the record's
`schemaV`, and it is not worth guessing which old saves and codes still carry the old scale.

## Documented — car facts have floors, not ceilings, and some old-limit text is gone

Weight, front bias, wheelbase, track widths, CG height, ride heights and motion ratios take any
value the maths allows (`CH_MIN`, `CH_FRONT_BIAS_MAX`). Outside where road cars sit (`CAR_USUAL`,
the old limits) the box says the value is unusual and keeps it. The physics was never fitted out
there: a bus or a kart computes, and the numbers follow the same formulas, but nothing has checked
them in a game. The calibration constants still come from road cars ([PHYSICS.md](PHYSICS.md)).

## Open — most TYPICAL bands per build are estimates, to check in game

The TYPICAL bracket under an input slider (`BUILD_TYPICAL`, see
[SLIDERS.md](SLIDERS.md#typical-bands-per-build)) is guidance, not a limit, and most of its numbers
have not been tried in game. Each row's `src` says where its numbers come from: C anchored on values
in the code, D worked out from them, E estimated, R from published damper research. These rows are
estimates in whole or part (E), or derived with low confidence (D), and are the ones to check:

| Row | Slider | What is estimated |
|---|---|---|
| `hz` | Ride / Rear / Avg Stiffness, BEG Stiffness, Bottom-Out (as g) | The centres follow the presets; every width, and all of DRAG, is E. The bands are front-reference figures (the presets are), drawn unchanged when Ride Ref. is REAR or SHARED. In BeamNG they are Forza's figures, shown with no BeamNG run behind them |
| `hzMult` | Rear / Front Multiplier, F/R Ratio | DRAG's band |
| `arbBias` | ARB Bias (WEIGHT, CHASSIS), BEG Balance | Every number (DRAG's is a step either side of its preset's 0). Only the order (OFFROAD < RALLY < STREET < TRACK < DRIFT) comes from `BALANCE_BAND_MARGINS`. Converted to the 0.002 Mech Balance step in 2026-12 on each build's preset, so they inherit the old step's unevenness: STREET's and TRACK's are a step or two wide. Under CHASSIS the band is WEIGHT's, drawn about a different centre |
| `arbShare` | ARB Share | The widths around the code's defaults |
| `arbRoll` | Target Roll Angle (in its hint) | The widths around the code's defaults |
| `autoOffset` | AUTO Offset | Every number; the default is 0 |
| `arbBasic` | ARB Stiffness (BASIC) | Every number; the default is 50 |
| `arbWheel` | One-Wheel Coupling | The per-build split of the documented 5–30% |
| `bumpRatio` | Bump Ratio | DRAG's band |
| `landingPct` | Drop (LANDING) | RALLY's and OFFROAD's bands. The rest are D, low confidence: the drop that gives the build's usual Bump ζ at one assumed Bottom-Out g per build (in the row's `src`), so a car that bottoms at another g catches a different drop. They say what the damping catches, not what a road car meets |
| `brakeShift` | Brake Bias shift | Every number |
| `brakeDecel` | Decel (GRIP) | Every number |
| `brakeEntry` | Entry vs MID (ENTRY) | Every number |
| `diffExit` | diff EXIT | The widths, and DRIFT's band (on RWD, only the small ease left of 0: the lock is at its cap) |
| `diffFrontExit` | AWD FRONT AXLE Exit | Every number |
| `camberTarget` | Camber Target | The widths (±0.3° around each build's default, held to 0) |
| `restCamber` | Rest Camber (TERRAIN) | Every number: OFFROAD's and RALLY's from desert and gravel practice, the rest ±0.3° around each build's default |
| `diffExitTarget` | Exit vs MID (SOLVE EXIT) | Every number but DRAG's, worked out from its recommended split. The others disagree with their own: on the default AWD car REC puts EXIT at about +2.3% (STREET), +3.2% (TRACK, RACE), +5.1% (DRIFT), +1.4% (RALLY) and +0.5% (OFFROAD), so STREET's, TRACK's and RACE's REC marks sit outside their TYPICAL brackets. One of the two is wrong; see "the AWD split's recommendation and SOLVE EXIT" below |
| `targetSpeed` | Target Speed (FLAT RIDE) | Worked out from each build's `hzMult` band on a 2.7 m wheelbase, then rounded. FLAT RIDE always runs the rear faster than the front, so RACE's and DRAG's bands sit at the OFF end: their usual ratio is ×1.00 or less |
| `springShare` | Spring Share (CO-SOLVE) | The rounding: the figures are what AUTO picks for each preset on four cars, which varies widely with the car |
| `exitLoad` | EXIT Load (PHASE) | Every number; the default is 0.20 g |
| `alignOfsCamberF`, `alignOfsCamberR` | Camber F, Camber R (ALIGNMENT) | The ±0.3° width, Camber Target's |
| `alignOfsToeF`, `alignOfsToeR` | Turn-in, Rear stability (ALIGNMENT) | The ±0.1° width, one step |
| `alignOfsCaster` | Steering feel (ALIGNMENT) | The ±0.5° width |

DRAG's bands on the bars, brakes, ENTRY and SOLVE EXIT were added in 2026-12 and are the
least sure: before that DRAG had none there.

OFFROAD's bump bands (`bumpRatio`, `bumpZeta`) are kept below what Forza can do on most cars: 1 click
is about 25% ζ on a 3,200 lb car at 0.9 Hz, over the 10–22% band. The band is the damping the build
wants and the limit is the game's, so the app says so under the slider instead of moving the band.

`tests-typical.js` fails if a row whose `src` marks it E, or low confidence, is missing from this
table. The factory presets are chosen inside these bands (`tests-presets.js`), so an estimate
here moves a preset too when it is corrected. The 70% Rebound ζ default sits above STREET's 40–60%;
that is left alone.

## Open — the MANUAL diff's FWD ranges are worked out, and two AWD edges miss by a point

FWD's MANUAL typical ranges (`DIFF_TYPE_RANGES`' `fwdAccel` / `fwdDecel`: Race 10–30% accel,
0–10% decel, the other types divided by their scale) come from AUTO's own FWD table, not from
published FWD tunes: an estimate to check in game. The type bands are the type's, not the build's,
so OFFROAD's and DRAG's AUTO locks sit outside them by design. Two AWD edges miss by a point or so
and are left alone: an AWD rear on a Rally diff starts AUTO at 10% decel against Rally's 11% floor
(AWD's rear decel base is lower than RWD's, and the band is RWD's), and on Offroad AUTO's rear
accel can reach 92% against the band's 90% cap (see "AUTO diff locks saturate at 100% on an
Offroad diff" below). `tests-typical.js` holds every FWD build and type, and the STREET, TRACK,
RACE and DRIFT builds on their ◆ type and Race, inside the bands.

## Open — some build-mode marks are estimates, and presets don't load them

The ◆ on a mode selector (`BUILD_MODE`, see [HINTS.md](HINTS.md#build-mode-marks-int--pro)) is
guidance, not a switch. Most entries restate MODE_GUIDE's own `use:` text, which names the build;
these are estimates (`est`), to check in game:

- `arb.mode` TRACK, `arb.mode` RACE: ROLL ° rather than SHARE %. MODE_GUIDE's `use:` names TRACK
  and RACE for both; ROLL ° was chosen because both builds' TYPICAL roll bands are tight.
- `ride.ref` OFFROAD: SHARED, for OFFROAD only. Its `use:` names BOTTOM G's tunes, not a build;
  RALLY was left out because rally cars are road cars on gravel.
- `align.mode` OFFROAD: TERRAIN. OFFROAD covers rock crawlers as well as desert trucks; the ◆ follows
  the fast desert truck TERRAIN was made for.
- `balance.targetMode` DRIFT: RANGE. Its `use:` says "any build"; DRIFT's band sits far from most
  cars' natural lean, which RANGE aims past.

**Considered and rejected: presets adopting their build's ◆ modes.** The factory presets run AUTO
bars, WEIGHT split, MULTIPLIER rear Hz and STANDARD damping, exactly Beginner's locked modes
(`BEG_LOCK`), which is why a preset loads the same tune in every tier. Loading the ◆ modes instead
would move every affected preset's printed tune (TIME SYNC at RALLY's −5 Damping Bias prints
different dampers), would make a preset load differently in Beginner, and couldn't reach LANDING,
BOTTOM G's or SHARED, which need ride heights no preset sets. So the ◆'s WHY FOR <BUILD> says what
the preset loads instead ("The RALLY preset loads STANDARD; TIME SYNC is the step after it.").

**DRIFT diff on FWD.** DIFF TYPE's ◆ (and the recommendation behind it, `DIFF_TYPE_BY_BUILD`)
names DRIFT for a DRIFT build on every layout, though DRIFT's own `avoid:` says "FWD cars". Not
changed by the marks; a follow-up for the recommendation itself.

## Open — the alignment baseline is a choice, and the builds' figures are estimates

The baseline every car starts from ([ALIGNMENT.md](ALIGNMENT.md), "The baseline, and a build's suggestion") is dyn −1.0°, toe 0.0
and caster 5.2°. None is calibrated: 5.2° is STREET's old base and 0.0 is the plain zero to measure from. The builds'
tables, now suggestions, are general setup convention, as they always were. Camber runs at several targets on one car,
timed or read off tyre temperatures, would settle both.

**A build pick can still move camber by 0.1°.** It writes nothing in the alignment, but with BALANCE on RANGE the build's band
moves the bars, the car's roll moves with them, and AUTO's camber follows roll.

## Open — TERRAIN's alignment figures are estimates

TERRAIN ([ALIGNMENT.md](ALIGNMENT.md)) takes its Rest Camber defaults (`TERRAIN_REST_BY_BUILD`), the
rear's share of it (`TERRAIN_REAR_SHARE`), its 0.1° toe-in (`TERRAIN_TOE_F`/`_R`) and its 6.5° caster
base (`TERRAIN_CASTER`) from desert builders' and rally practice, not from a run in either game. No
published trophy truck alignment sheet exists; the sources were forum builders and rally setup guides.
Move a figure only with a calibration run.

## Open — RALLY and OFFROAD camber assume a loose surface's grip, an estimate

AUTO aims their camber at the roll of 0.7 g (RALLY) and 0.6 g (OFFROAD) of cornering rather than the
model's 1 g (`ALIGN_SURFACE_G`, [ALIGNMENT.md](ALIGNMENT.md)), because gravel and dirt don't give more.
The two figures are typical loose-surface grip, not measured in either game; a RALLY build driven on
tarmac stages gets a little less camber than the roll asks for. Move a figure only with a calibration run.

## Open — RACE is TRACK with more camber

RACE (a race car on slicks and aero) copies TRACK in every table keyed by build — toe, caster, the
FWD, RWD and AWD diff bases, `AWD_SPLIT_BIAS`, the brake offset, `BALANCE_BAND_MARGINS`, the
recommended diff type — except the camber target's default, −2.0° against TRACK's −1.5°. That
−2.0° is an estimate (slicks run more camber), not checked in game; from INT the Camber Target slider
sets it per tune. Only RACE's TYPICAL bands, drawn on the
sliders, differ more from TRACK's; they are in the table above.

## Open — the slider track paints as a 23 px bar, not the 3 px line its CSS describes

`.sli` sets a 3 px track with 10 px of vertical padding and `background-clip:content-box`, so
only a thin line would paint and the padding would be touch area. Every slider then sets its
fill with an inline `background:` shorthand, which resets the clip to `border-box`, so the
whole padded box paints. The thick bar is how every slider has looked since the file was
first committed, so it is the design users know, and `SliderTrack`'s marker ticks (8–10 px)
and active-region underline are sized to sit inside it. Setting `backgroundImage` instead of
`background` would restore the thin line, and would need the markers re-sized with it.

## Open — the phone width for number boxes never applies

The `@media(max-width:480px)` rule that narrows `.num` to 62 px sits earlier in the stylesheet
than the base `.num{width:80px}`, and both have the same specificity, so the base rule wins and
every number box is 80 px on a phone too. Most rows have the room. Tune Check's MEASURE tables did
not (three boxes and a row tag), so they get their own, more specific `.ck-reads .num` rule rather
than a fix to the global one: moving the media rule after the base would narrow every box in the
app at once, and each row it touches would need checking on a phone.

## Limitation — with browser storage full, edits are reported, not prevented

A new garage entry or a RESTORE that doesn't fit is refused and nothing changes (`trySet`, see
[PERSISTENCE.md](PERSISTENCE.md)). Every other change still lands on screen only, under the
storage-full banner: tune edits, and edits to a saved entry (rename, notes, tags, ↺, UPDATE CAR). The
banner can't say which are unsaved. Notes stop at `NOTES_MAX` characters where they are typed, but the
origin (`solocandy.github.io`) shares its allowance with every other GitHub Pages project on that
account, so the garage can run out of room however small it is.

## Limitation — two open tabs share the garage, not the tune or the layouts

Garage changes made in two tabs are both kept (`usePersist`'s `shared`, [PERSISTENCE.md](PERSISTENCE.md)). The live tune, the
layouts and every other key are last-write-wins: each tab writes its own copy whole. For the tune that is what you
want, since each tab is a tune of its own and only a reload picks one. A layout made in one tab can be lost to a layout
edit in another.

One gap is left in the garage. A tab whose last garage write was refused for space keeps its own list, so the
edits on screen aren't dropped, and its next write that fits stores that list over anything another tab saved since. That
tab shows the storage-full banner, unless it was dismissed.

## Limitation — a tab still on the previous version keeps saving to the old garage

The car-folder garage moved to `suspos_garage_v3`, migrated once from `suspos_garage_v2` on the
first load of the new version (guarded by the v3 key, so it never runs again). A second tab left
open on the previous version through that update still reads and writes `suspos_garage_v2`, so
what it saves afterwards never reaches the new garage. Reloading that tab fixes it from then on.
The saves it made in between sit in `suspos_garage_v2` only until the new version's next load,
which removes that key once the new garage holds it (`dropGarageV2`, so the garage isn't stored
twice); a BACKUP from the old tab before reloading restores them into the new garage (RESTORE
migrates v2 files). Not handled because it needs two tabs across a deploy, and merging the two
lists again would risk duplicating everything.

## Decided — a decoded tune's TO GARAGE keeps the typed values where layout HOLDs would not

APPLY SELECTED goes through `commit`, so a held section keeps its value on the live tune. TO GARAGE
saves the decoded tune itself, holds aside: the holds apply again when the build is loaded, so a
held value is still kept then. The cost: with holds on, the saved build is not the tune APPLY
SELECTED would have left on screen, nor the one the table shows. A line above the buttons says so.

## Limitation — holding only a blank MANUAL spring box lets a DECODE import end CO-SOLVE

A layout can hold Front Spring (MANUAL) or Rear Spring (MANUAL) alone. If that box is blank on the tune, an import of
typed springs keeps the blank, and MANUAL needs both numbers, so neither spring lands. Stiffness Mode itself was not held,
so ARB Balance still goes from CO-SOLVE to MECH and the bars move. The table shows it before the import: the springs read
✗, *Held in your layout*, though the bars' line gives typed springs as the cause. Left alone because it takes a box held
while MANUAL was on and then a tune that never used MANUAL. ↩ takes the import back; releasing the hold avoids it.

## Limitation — an app older than codec id 90 reads a split ARB scale as the front scale on both axles

A car whose MEASURE ARB found the axles differ shares its rear click scale as id 90
(`measuredArbClickR`). An app from before that id skips it and applies id 74, the front scale,
to both axles, so it reads the rear bars off by the front/rear ratio. Readers of the hosted page
are always current, so this only reaches a stale cached copy. Storing a pooled scale in id 74
for old readers was rejected: it would make id 74 mean one thing on new codes and another on old
ones. See [CODEC.md](CODEC.md).

## Documented — STOCK brakes are assumed ideal, and loads put RACE back

BRAKES on STOCK (`dr.brakeStock`) is for a car without race brakes, whose real bias Forza
neither shows nor lets you set. The model can't know it, so STOCK reads the brakes as sitting
at the entry-load ideal: BRK 0, no brakes row, GRIP USE's ENTRY at that split. A stock car
that is really front- or rear-heavy on the brakes is not modelled.

STOCK is part of the tune (`dr`), so a FACTORY preset, a build saved on RACE or a code without
id 89 sets it back to RACE. HOLD the Brakes control (or BRAKES) in your layout to keep it.

## Documented — what undo / redo does not cover

History holds the tune (`ch`, `fe`, `dr`, `al`), nothing else:

- **Garage entries are outside it.** Saving, renaming, tagging, deleting and RESTORE
  aren't undoable. Undoing a tune edit and losing a saved entry with it would be a
  surprise, and delete is already behind a two-tap confirm.
- **The UI tier isn't in it.** Undo can restore a snapshot taken in PRO while you're
  in BEG or INT. The tier fallbacks re-run, so the tune stays valid for the tier.
- **History doesn't survive a reload.** Persisting it would add a storage key, a
  migration story and stale snapshots after any `DEF_*` change, for little gain.

---

## Limitation — the ARB share part is not self-describing; LOAD CODE converts, `mergeTune` alone does not

`SHARE_PARTS` puts `gameMode` in the **`ride`** part (labelled SPRINGS) and
`arbManF`/`arbManR` in the **`arb`** part. Their *units* depend on `gameMode` — clicks
in a click mode, roll stiffness in a physical one (see [CODEC.md](CODEC.md) ids 46/47).
So the ARB part carries values that cannot be read without another part. The same goes
for MANUAL dampers (`rebMan{F,R}`, `bumpMan{F,R}`) in the **`damp`** part, and everything
below holds for them too, with `crossDampUnits` in `crossArbUnits`' place.

The LOAD CODE picker no longer meets this: `mergeMatched` lands the code in the
reader's game first and converts the code's MAN bars with `crossArbUnits` on the
chassis they land on (`matchIncoming`), unless CHASSIS and SPRINGS are both ticked.
APPLY SELECTED and TO GARAGE both take that merge. Until December 2026 the picker
only warned (`arbUnitClash`); see [HISTORY.md](HISTORY.md).

**`mergeTune` on its own still copies the ARB part's keys as they are.** Taking
`arb` without `ride` through it, across a click/physical boundary, lands the
sender's bars in the wrong units (a BeamNG MAN 25947 read as Horizon clicks prints
65 / 65, the ceiling). It is left that way on purpose: the conversion needs to
know which chassis the bars land on and which game the reader stays in, which is
the picker's decision, and the BeamNG helper's `solveCode` calls `mergeTune` with
SPRINGS ticked and relies on `gameMode` coming with it. A new caller of
`mergeTune` that can take ARB without SPRINGS should go through `matchIncoming`
first. `mergeTune` does convert in the reverse case, SPRINGS without ARB, because
there the bars are the reader's own on the reader's car, exactly what the game-mode
selector does. `tests-share.js` pins both directions; `tests-match.js` pins the
picker's conversion (**man bars cross games**).

---

## Limitation — old AUTO codes on Rear Hz MECH or CO-SOLVE can move a step; NEUTRAL CANCEL on Rear Hz MECH more

An AUTO code, stored record or garage entry from before codec v4 / fe schema 3 converts to the
offset that prints its old bars (`legacyAutoOffset`, [CODEC.md](CODEC.md#version)). Where the
springs do not depend on the bar share it prints exactly as before. Where they do (Rear Hz MECH,
CO-SOLVE) the solver reads the share at two spring pairs, the rear solve's and the final one, and
one offset can make the new curve meet the old at only one of them: of the 600 codes in
`tests/fixtures/auto-golden.json`, about a fifth move, by at most one display step (0.1 click,
3 lb/in; in BeamNG one bar and two spring snaps). NEUTRAL CANCEL on Rear Hz MECH can move much
further, because that solve jumps between spring solutions as its inputs change, before this
change too: on the default car the old app's rear spring went 218 → 50 lb/in between 1.755 and
1.76 Hz. There is no offset to land on there; the conversion takes the one whose share is closest.

Loading only the ARB part of an old AUTO code onto a different car keeps the sender's offset, not
the bars old AUTO would have given on the reader's car, the same limit the LANDING conversion has.

## Open — ARB AUTO's natural-roll reference and its 0 % default are not calibrated

AUTO aims at the chassis's natural roll, the roll of equal 2.5 Hz springs and no bars
(`AUTO_ROLL_REF_HZ`), offset by `fe.arbAutoOffset`, default 0 ([PHYSICS.md](PHYSICS.md#arb-auto-natural-roll)).
Neither number was fitted to in-game behaviour; they replaced the old 7 %/° curve, which was not
either. At the default, springs at 2.5 Hz and stiffer leave AUTO no bar budget of its own: the bars
rest on their floor unless a Balance Target grows the budget, or the offset goes negative. To settle
it: in-game handling runs at a few spring rates, against the offset that feels neutral.

## Documented — ARB 1-WHEEL %'s one-wheel Hz is an index, and r a budget

1-WHEEL % prices a bar by `r = rsAb/(2·rsSp)`, what it adds to a wheel moving alone against its
springs, and reports `Hz·√(1+r)` ([PHYSICS.md](PHYSICS.md#arb-1-wheel-one-wheel-coupling)). That holds
the body still, keeps the other wheel on the ground and ignores the tyre, as the ride Hz does, so it is
not a frequency the car will ring at. Nor does it model surface grip: r is how much compliance the bars
are allowed to take away, not a prediction of how gravel or a broken road will feel. Its 10% default and
the 5–10% gravel / 30% tarmac orientation come from the design discussion, not from in-game runs. In
Horizon and Motorsport the 1-click floor can sit above a small cap on a light or soft car; the readout
and a warning say FLOOR, and the bar stays at 1 click.

The largest budget under the cap is found by a 64-step scan of `[0, 2r·rsSp]` and a bisection
(`arbCapBudget`). Where the split moves with the budget (ARB Bias off centre, in any mode) a stretch over
the cap narrower than one scan step (1/64 of that range) could be stepped across; the overshoot would be
under a step's worth of bar.

## Open — GRIP TARGET misses the game's grip-neutral, by a different amount on each car

GRIP TARGET (`gripNeutralOf`) is the mech balance at which the grip model reads
neutral. It was checked in Forza Horizon 5 on 2026-11-17, on four cars, against
the balance at which the front and rear tyres actually reach their limit together:

| Car | Front weight | Natural (measured) | GRIP TARGET | In-game neutral |
|---|---|---|---|---|
| 1993 Nissan 240SX (RWD, 215/45R17 square) | 52% | 0.49 | 0.510 | **0.534 ± 0.015** |
| 1982 Porsche 911 Turbo 3.3 (RWD, 225/50R16 square) | 44% | 0.57 | 0.496 | **0.637 ± 0.010** |
| 1993 Ford Mustang SVT Cobra R (RWD, 245/45R17 square) | 56% | 0.41 | 0.495 | **0.456 ± 0.007** |
| 2011 VW Scirocco R (FWD, 235/35R19 square) | 65% | 0.36 | 0.64–0.67 | **not reached**: still understeering at 0.51 |

**Method.** Each car was tuned with CO-SOLVE to four to six MANUAL targets, with the
bars nudged where needed until the game displayed each one, and driven at a steady
35–40 mph on a fixed circle, both directions, just under the limit. Forza's Data Out telemetry gives
each tyre's normalized combined slip (0 = full grip, 1 = at the limit). The balance
index `rear ÷ (front + rear)`, taken at the busier axle at 80% of its limit, was
fitted against the displayed balance; neutral is where it crosses 0.5. Which axle led
each slide past the limit was a second, independent measure. It agreed away from
neutral; close to it, on the RWD cars, it ran slightly ahead (below).

**What it shows.**
- **The error is not one constant, nor one sign.** +0.02 on the 240SX, +0.14 on the
  930, −0.04 on the Mustang. On the 930 the model puts neutral *below* natural (0.496
  against 0.57); the game needed it well *above*.
- **Not `TIRE_LOAD_SENS`.** GRIP TARGET barely moves across 0.01–0.15 (the 930:
  0.495–0.499); the diagnosis below shows why it cancels.
- **Not the display model, where it matters.** On the 930 the app's tunes read within
  0.01 of their targets in-game, against a 0.14 miss, so that miss is in the grip
  model. The display model did drift on the Scirocco's stiffest rear-bar tunes: 0.51
  needed 38.0 rear bar clicks in-game against the app's 21.1.
- **Not drive force.** Holding speed on the circle used about 8–9% of the rear tyres'
  grip on the RWD cars and 2–3% of the fronts' on the Scirocco (normalized slip
  ratio). The model's MID phase has none, but measuring the game on cornering slip
  alone moves the RWD neutrals the wrong way to close the gap.
- **The community 0.60 baseline** (`MECH_BALANCE_TARGET`) is not neutral either: it is
  loose on the 240SX and the Mustang, and short on the 930. Natural understeers on all
  four cars (by 0.044–0.067 on the RWD three), so an untouched target now aims at natural.
- **Slides lead B on RWD.** On all three RWD cars the slides turned rear-led before the
  balance index crossed 0.5 (on the Mustang already at 0.43, B 0.447), which fits drive
  force using rear grip at the limit.

**Diagnosis: a static load-sensitivity term.** `axleGrip` scores each axle's grip per
unit of its own weight, with load sensitivity measured against the *car-average*
wheel load (`FzRef`). For small `TIRE_LOAD_SENS`, grip-neutral is where

    tF²/wF − tR²/wR = wR − wF        (t = lateral transfer per wheel, w = static wheel load)

`TIRE_LOAD_SENS` cancels, which is why it never moves GRIP TARGET. The right side is
a static term: the heavier axle's tyres count as weaker before the car turns, which
on the 930 drags neutral below natural. Varying the model one assumption at a time
against the measured cars:

| Model change | Scirocco | 240SX | 930 |
|---|---|---|---|
| None (the app) | 0.657 | 0.510 | 0.499 |
| Transfer at the measured 1.4–1.5 g | 0.778 | 0.516 | 0.464 |
| Roll centre 0 / 0.40 × CG height | 0.587 / 0.820 | 0.505 / 0.519 | 0.511 / 0.478 |
| **Static term removed** (each axle against its own wheel load) | 0.365 | 0.483 | 0.568 |

Only removing the static term moves the 930 the right way. It puts neutral at about
natural on every car, too low, and with it one constant front-grip shortfall fits both
fitted RWD cars (2.9% and 4.2%); with the static term kept, no single value does (1.4%
against 8.7%). The static term is the one structural error this test identified. The
remaining bias has no identified cause: camber, steering geometry and Forza's own tyre
model all lie outside the grip model.

**A candidate fix failed a pre-registered test.** The candidate removed the static
term and cut front lateral capacity by 3.55% (the mean of the two fitted values). It
was frozen before a fourth car was chosen, its prediction for the Mustang (0.478,
pass within ±0.02) was recorded before driving, and the pass rule was fixed in
advance. The Mustang measured 0.456 on the registered line fit and 0.450 between the
two tunes either side of 0.5, so it failed. It was closer than the app (−0.022
against −0.039) but missed its own band, and it never explained the Scirocco (0.422
against more than 0.51).

**What depends on it.** Everything measured from grip-neutral: GRIP target mode, the
RANGE bands ([PHYSICS.md](PHYSICS.md) "Balance Guide RANGE"), PHASE (which starts
from `gripNeutralSplitOf`), Vehicle DNA's balance axis, and the CHAS contributor's
reference. GRIP USE, BRAKES' GRIP centre (`gripBrakeBiasOf`) and SOLVE EXIT's phase
terms run on the same `axleGrip`, static term included. On the 930 every RANGE band,
DRIFT included, falls on the understeer side of the measured curve (balance index
about 0.41–0.43 at their middles). The build *ordering* the bands fixed is unaffected;
their *position* is only as good as GRIP TARGET.

**Not fixed.** Removing the static term alone lands every car too low, and the one
correction fitted on top of it did not carry to a car it had not seen. A fix needs a
cause for the remaining bias, or enough cars to fit one honestly; either way it should
be judged on a car it was not fitted to. One pattern was noticed only after the data
were in and is untested: on all three RWD cars the game's neutral sat 0.04–0.07 above
the measured natural balance (+0.044, +0.067, +0.046). The Scirocco breaks it.

---

## Open — the model has no suspension travel limit, so balance saturates before its LIFT warning

The grip model caps lateral load transfer at the axle's static load
(`mechBalanceLLT`), and `balanceEnvelope` flags LIFT when an inside wheel would leave
the ground. Real suspension runs out of extension travel first. On the Scirocco R
above (65% front, rear springs up to 3.8 Hz), the inside rear's normalized suspension
travel fell from 0.17 at a 0.31 balance to 0.04 at 0.51, nearly fully extended, and
the car's balance stopped responding: the balance index rose to 0.40 at 0.46 and
fell back at 0.51. The app put LIFT at 0.56 and showed nothing at 0.46–0.51. More
rear bar past that point changes the displayed balance and little else; reaching
0.51 took 38.0 rear bar clicks against the app's 21.1.

---

## Open — RANGE bands on strongly rear-biased cars need CO-SOLVE to reach

The Balance Guide RANGE band is a grip-margin band about GRIP TARGET
([PHYSICS.md](PHYSICS.md) "Balance Guide RANGE"), so every build asks for the same
at-limit balance whatever the chassis's own lean. On a tail-heavy car that means a
large move away from natural toward the front: at 38% front on `DEF_CH` natural is
0.595 and the STREET band 0.331–0.362. ARB MECH bottoms out near 0.465 there and
RIDE BALANCE MECH near 0.417; only CO-SOLVE reaches the band, by dropping the rear springs to
about 1.1 Hz. The bands are what the grip model says those builds want, so the
limit is reach, not direction — the old gap-fraction band avoided it only by
leaving most of the natural oversteer in place, which is what ranked its builds
backwards ([HISTORY.md](HISTORY.md)).

The band figures themselves are judgement: the old fractions converted on `DEF_CH`
at 55% front, and nothing in-game has confirmed them. GRIP TARGET, which every band
sits on, has now been measured against the game and misses by a different amount on
each car (the entry above): on a 44%-front 911 Turbo the game's neutral was 0.14
above it, so there the "large move toward the front" is the model's error, not what
the car needs.

---

## Documented — in Beginner, TUNE CHECK cannot give back every tune typed

INT and PRO import into MANUAL springs and dampers, which hold the typed numbers themselves. There, in
Forza, only a damper or bar outside the game's range, or a setting a layout holds, prints something else.
BeamNG prints on its slider's steps.

Beginner has no MANUAL, so DECODE converts the springs and dampers to the simple modes it runs
(`decodeFe`). These can't land as typed:

- A spring outside the app's 0.5–6 Hz, or a rear frequency outside 0.5–3× the front.
- A damper below the 1% ζ floor, or rebound above 200% ζ.
- Bump above rebound.
- Dampers that need a different damping ratio front and rear. Beginner has one ratio for both, so the axle
  Ride Reference names is matched and the other moves; on SHARED both do. An import with springs always
  matches the front.

**Why it stays.** Beginner's one Damping slider is the point of the tier, and widening a range would change
what every existing tune's slider means. DECODE's table names each limit under the row that misses (`decodeLimits`,
words in `DECODE_LIMIT_COPY`). A damping ratio split of up to 0.03 in log2 (2.1%) is not named, because
rounding typed clicks to 0.1 makes one that small on most tunes.

**In Forza the matched axle can move too.** Where the other axle would land past the click floor or
ceiling, the solve scales both axles of that stroke to fit. One ratio for both axles asks more clicks of
the stiffer one, so it happens on ordinary numbers: in Horizon on the default car, 15/15 rebound on 400/900
lb/in springs lands at 13.9/20.

---

## Documented — RESPONSE's damping terms saturate above ζ 115%

Found during a physics review, kept as-is, written down so the next audit doesn't
read the bare constant as a typo.

`responseFactors` normalises both damping terms as `(ζ − DAMP_ZETA_FLOOR) / (115 − DAMP_ZETA_FLOOR)`,
so they reach 1 at **ζ = 115%** and clamp there. 115 is the INDEPENDENT bump ζ input's
ceiling — but these two terms read `tune.zetaF`/`tune.zetaR`, which are
**rebound** and run to 200%. Consequence: a rebound ζ of 120% and one of 200%
produce an identical RESPONSE score. Together the two terms are 20% of the
weighting, pinned at zero contribution for any tune above 115%. The bottom follows the
damper floor (1%), so there is no saturation there.

Every other normalisation in that block uses a named or derived span
(`HZ_MIN`–`HZ_MAX`, `TOE_MIN`–`TOE_MAX`, the 3.5° caster span). This one's 115 is a
bare literal, which is what made it look accidental.

**Why it stays.** Widening the denominator to 190 would not just unclamp the top
end — it re-slopes the term across its *whole* range, so every saved build's
RESPONSE score moves, not only the few sitting above 115%. RESPONSE is a feel
score with nothing downstream of it, so the saturation is cheaper than silently
reshuffling every stored build's bar. Revisit only with that trade in view.

## Considered and rejected — damped FLAT RIDE and a least-pitch damper mode

Both were checked against the app's pitch model (2.6 m wheelbase; 50/70/110 mph;
ζ 35/55/70%; bump ratio 56%; FRONT, REAR and SHARED ride reference).

**Damped FLAT RIDE** — matching damped periods, fd = fn·√(1−ζ²), instead of
undamped ones. It lowers the rear Hz (up to 1.26 Hz with FRONT reference, 0.36
REAR, 0.58 SHARED) and pitched more in every case under all three references.
Worst increases: FRONT +7% equal ζ / +20% TIME SYNC; REAR +9% / +28%; SHARED
+8% / +48%. The pitch-optimal rear Hz was always *above* FLAT RIDE's, often at
the 5.5 Hz ceiling, so the metric has no interior optimum to target either.

**Least-pitch rear-ζ mode** — with FLAT RIDE Hz fixed, solve rear ζ for minimum
pitch. At best 1% better than the better of TIME SYNC and equal ζ, and the
optimum sat at about the TIME SYNC value. Not worth a fifth mode.

Result: FLAT RIDE + TIME SYNC is effectively the lowest-pitch pairing; the
glossary and [SLIDERS.md](SLIDERS.md) say so.

## Considered and rejected — a grade for rock-back, or a total-pitch figure

DYNAMICS' BUMP view prints rock-back (`rockBackOf`) as plain text. It has no band, grade or target, because
damping moves it as much as the rear Hz does. On most tunes more damping lowers it, so a target would push damping up for
the wrong reason; near critical, equal Hz reads lower than FLAT RIDE ([PHYSICS.md](PHYSICS.md#rock-back-what-dynamics-bump-view-measures)).

The experimental damper pill shades where a car rocks and draws a line at 10%. It also outlines where a car rocks under 1%. That is a map, not a grade: for the
reason above it has no verdict or flag, and nothing points at the calm part, which more damping always finds.

LEAST ROCK is a target, but only for the front/rear split. It never moves the rebound you set, so it can't push damping up. A target
over the whole pill stays rejected: on every setup mapped the least rock was at the top, about 90% rebound.

Total pitch, the obvious other figure, always favours a stiffer rear, even past FLAT RIDE, so it can't show FLAT
RIDE working. Plotting pitch against speed shows no dip at Target Speed either. A rounded bump was tried in place of a
step: the car rocks back coming down its far side whatever the springs do, which hides the difference.

## Considered and rejected — a META tier for wide-rear-tyre builds

Meta builds (very wide rear tyres for cheap PI, paired with near-floor front / near-ceiling
rear ARBs to win the rotation back) use a fraction of PRO's surface, so a fourth tier that
assumed the build and hid the rest was considered. Rejected: tiers are an ordered superset
(BEG ⊂ INT ⊂ PRO), and roughly a hundred `uiMode` checks, the tier guides, the unlock chain and
the codec's tier field all assume that order. A side-branch tier would need every one of them
revisited, for what is really a display preference. What shipped instead is layouts: INT
and PRO, per game, hide whatever they don't use, down to a single control or output row,
without the tune or the physics knowing
— see [CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Limitation — output figures are set from the layout panel, not on the page

The on-page edit view makes each output row one click target that hides the whole row (its body is
inert under `Hide`'s cover button), so a figure inside it has no click of its own. Giving figures
their own targets there would put two overlapping toggles on every row. FIGURES in the panel's TUNE
tab sets them instead, and a setting covers a figure front and rear together.

## Documented — an output figure's kind follows which setting drives which axle, not the numbers

AUTO decides by role: the Ride Ref axle's Hz is set by Ride Stiffness in Hz, so it is left out; the
other axle's is solved, so it shows even when a 1.00 multiplier makes the two equal. Likewise the
rear rebound ζ under STANDARD at 0 Damping Bias reads as solved though it matches the front. A
figure a balance mode evens (TIME SYNC settle, EQUAL FORCE force) counts as set on the other axle
only at 0 bias, where it is exactly equal; with a bias it is the bias's result, so it shows.

## Open — BeamNG's output has the row figures but not the card lines

BeamNG's suspension, alignment and brakes rows read the same view builders, so their figures follow
AUTO and the layout's settings, but the card lines (balance effect, front roll share) are Forza's
only, and its BRAKES row no longer carries ENTRY BRK, now on the Forza card's line. Left for the
BeamNG output pass, which reworks those cards as a whole.

## Open — a pinned control shows in MY CONTROLS only while its mode is selected

MY CONTROLS draws a pinned control by moving the one its home section builds (a portal), so it
follows the same render conditions: Target Roll Angle shows only under ROLL °, the MANUAL diff
locks only under MANUAL. A pin whose mode isn't selected leaves an empty slot. Drawing a second
copy that ignores the mode was the alternative; it would mean duplicating each control's props
and closures outside its section, the drift the portal exists to avoid. The panel lists every
pin, so the ones not on show are still visible there.

## Open — HOLD keeps values after the fact; unit changes don't plan around it

HOLD writes held settings back once a load or RESET has run (`holdWrite`). Nothing upstream
knows about them.
- **Switching game mode** converts MAN anti-roll bar values between Forza clicks and BeamNG
  N/m (`crossArbUnits`), and MANUAL dampers between clicks and N/m/s (`crossDampUnits`), which is not
  a commit, so a held 1 / 65 becomes the BeamNG equivalent.
  That is deliberate: holding the raw numbers across the switch would hold the wrong stiffness.
- **A held setting can sit in a combination the load never meant.** For example, a held ARB MAN
  under a build that expected AUTO. The tune is still valid, since every combination the
  controls can produce is, but it is not the build that was saved. The HOLD line warns only when
  the load changed the held value's own mode (`HOLD_DEPS`, which pairs each value with the mode
  control in its section that decides what it means); a held mode, like the MAN above, or a pairing
  across sections, gets no warning.

## Open — a guide step's spots can be absent, or off screen

A tutorial step's `spot` list names parts that only render in some modes, layouts or games:
the Balance Target controls need MECH, CO-SOLVE or RIDE BALANCE MECH, the track widths disappear once
NAT BAL is measured, and Forza and BeamNG have different output cards. An absent spot is
skipped, and with none left the step lights its whole zone as before spots, so the card never
points at nothing. A step whose controls hang on a mode carries an `absent` note saying how to
reach them, and the AWD Centre Diff step is skipped off AWD (`skip`); a step without either
can still describe a control the reader can't see until they switch mode. Spots that
are present can still be partly off screen: BEG's "Reading the Results" spots every card, and
on a phone or in BeamNG they run above and below the screen. The card says so ("▼ 2 more highlighted
below — scroll to see") and the line follows the scroll, but the reader has to scroll; no
single scroll position shows them all on a short window, and the card does not move with
them.

On phones a card often has room on neither side of its target (a tall sidebar section, the
expanded balance panel, the garage list): it then docks to the bottom or top edge, and covers
part of the section. The sidebar and results are scrolled to put the spots at the top first,
but a section near the end of the sidebar (ALIGNMENT) can't scroll that far. At 1440 the
expanded PRO balance panel is taller than the window, which is the footer's layout, not the
guide's; the card there docks over the middle of the rows' lower half.

The fade inside a zone uses `:has()`, to dim only in a zone where a spot rendered and to
leave a card holding a spotted row lit. A browser without it drops that rule and keeps the
outline, so the spotted parts are still marked but the rest of their zone isn't faded.
`:has()` shipped in Safari 15.4 (2022), Chrome 105 (2022) and Firefox 121 (2023). A
fallback would mean working out containment in script after every render, since a part can
appear or vanish while a step is open (switching a mode under the guide), and keeping it in
step with the CSS by hand; for a fade on browsers that old, that was judged not worth it.

## Open — the damper click scale is unmeasured on impact, in Motorsport and past 3.5 clicks

`DAMPING_CALIBRATION` was measured in Forza Horizon 6 from the bounce after speed bumps, at 1 to 3
clicks, and 3.5 on rebound ([PHYSICS.md](PHYSICS.md#damper-click-scale)). Three uses go past that:

- **Hard landings.** Checked on one car and one drop, not calibrated. The light car was driven off a
  12 in step at 15–18 mph, five times with bump at 3 / 3 and seven at 1 / 1. Share of travel used:

  | Bump | Axle | LANDING predicts | Measured |
  |---|---|---|---|
  | 3 | Front | 64% | 51% |
  | 3 | Rear | 58% | 63% |
  | 1 | Front | 99% | 95% |
  | 1 | Rear | 82% | 95%, probably on the stops |

  So LANDING was about right here, and a little optimistic at the rear. Three ways of working out
  N·s/m per click from these landings disagreed, so they support neither 1,000 nor 741. Bigger drops
  and other cars are untested.
- **Motorsport** shares the constant. All the data is from Horizon.
- **More than 3.5 clicks** assumes each click adds the same again.

## Open — LANDING solves one linear coefficient against a rigid floor

BUMP MODE → LANDING (see [PHYSICS.md](PHYSICS.md#landing-bump-mode)) is a guide figure,
like BOTTOM G's, and shares its assumptions:

- **Travel ends at a hard line**: ride height less the SAG chart's top 12% "bump stop
  zone", against a rigid floor. There is no tyre flex, no progressive bump-stop rate and no
  packer; the zone is simply kept clear. Real cars catch somewhat more than the figure says.
- **Travel is taken from ride height, not from the game.** Forza Horizon 6 reports less: 112 / 110 mm
  from rest to full compression on the light car, where LANDING uses 185 / 210 mm, and 257 mm on the
  heavy one, where it uses about 621 mm. On the 12 in step above this mostly cancelled out, probably
  because the wheels hang down before they land and the axles land one at a time. It may not cancel on
  other cars or bigger drops, so the travel is left as it is.
- **The hit starts at static ride height.** A car landing from a jump arrives with the
  suspension at droop, so it has more travel than the model gives it but also more
  energy. The model treats the drop as a hit at the landing speed `√(2g·drop)` from rest
  position. That is closer to a square-edged bump than to a true landing.
- **One coefficient for every shaft speed.** Forza has a single bump value, so the bump
  that catches a big landing also stiffens the car over small chatter. Rally setups want
  soft low-speed bump for exactly that reason. The solve picks the softest ζ that works,
  which limits the cost but can't remove it. The same limit is why bump stays out of
  RESPONSE (below).
- **Only the RIDE REF. axle is guaranteed** to catch the drop. Damping Balance Mode
  splits the anchor, so the other axle catches whatever its share gives it. (When the split
  would put an axle under the 1% floor, both rise to keep the ratio, so the reference
  axle then catches more than the target.) The Catch row
  shows that honestly instead of forcing it, the same way the DAMPERS table treats the
  non-reference axle's settle time under SETTLE TIME.
- **The game's click range can undo the solve.** When `dampScale` scales dampers down to
  fit `lim.damping`, the final bump is softer than solved. The Catch row reads the final ζ,
  so it shows the shortfall. EQUAL CATCH caps each axle at the ceiling on its own instead, so only
  the capped axle is short and the car no longer lands level.

## Limitation — coming back off the bump stops is a drawing

The model says when an end reaches its stops and how fast. It has nothing for what happens then: a stop's own spring, its rebound, the tyre. The LANDING chart and
the pill's car take the stops to absorb the speed that is left and let the axle go from there (`landingTraceOf`), and the car's jolt is only a sign of the hit. Read the
line up to the burst; past it, only the direction means anything.

## Decided — bottoming out on the test landing raises no flag outside LANDING

The test landing is a yardstick, the same for every car, not a landing you said you wanted. Most road and track tunes are under 100% on purpose, so a flag for it
would be up nearly always and say nothing. Under RATIO and INDEPENDENT the app doesn't know which drop you care about. To have one checked, pick BUMP MODE → LANDING: its
Drop is what you asked for, and `damp.landing` and `susp.bumpStops` judge that.

## Limitation — entering LANDING firms a bump that catches less than 10% of ride height

Entering BUMP MODE → LANDING seeds Drop with the drop the current bump already catches, so the tune
doesn't move (`landingSeedPct`, kept to five decimals so the clicks come back exactly). Drop's floor is
10% of the RIDE REF. axle's ride height, though. A soft bump on short travel (the default car's
rear at a REAR ride reference catches under 10%) seeds the floor, and LANDING solves a firmer bump
for it. The pill and the LANDING chart show what the bump catches before the switch, so the change can be seen. Lowering the floor would let LANDING express
drops too small to mean a landing; it stays.

## Limitation — an old LANDING code converts on its own chassis, even when only its DAMPERS load

A share code from before codec v3 holds its LANDING drop (id 84) in the old travel model, which
took static sag off the travel. `decodeTune` converts it to the drop that gives the same bump ζ,
solved on the code's own chassis (its ride heights and Hz), as the spec asks: that is the bump the
sender printed. Loading only the DAMPERS part onto a different car therefore brings the sender's
bump intent, where the same old % read on the reader's car would have given a different ζ. Every
whole-code load prints exactly what it did. Converting on the reader's car instead would need the
merge result inside the decoder, and the helper's `solveCode` would have to follow. CODEC.md, Version.

Two relatives of this have no chassis to convert on at all, so the old % is kept as it is:

- **An old LANDING code without ride heights** (a v2 code that leaves out ids 65/66). There is no
  travel to solve on, so `decodeTune` keeps its drop and marks it current (`schemaV`). Loading only
  its DAMPERS part onto a car with ride heights then reads that old % in the static model, and the
  bump comes out softer than the sender's would have on that car (the converted drop is larger).
- **A garage build with its own chassis (`madeOn`) converted against that chassis.** It converted
  on read (`migrateEntry`), so its DAMPERS carry that chassis' bump. Loaded on the same chassis
  that is exact; on another it goes through LOAD CODE's matching like a code, whose DAMPERS rows
  re-solve the bump for the live car. A build with no `madeOn` (a v2 build-only entry) converts on
  the live car instead (`buildFeOnLoad`).

## Limitation — EQUAL CATCH builds from before the static travel model move one axle's bump

One drop value cannot keep both axles' bump when the travel model changes, because each axle's
travel changes by its own ratio (its own Hz and ride height). The conversion (`legacyLandingPct`)
keeps the RIDE REF. axle's bump; the other axle re-solves to catch the converted drop, which is what
EQUAL CATCH asks. Where the other axle catches the drop at its floor (1 click in Forza, one 100 N·s/m step in BeamNG), `catchZetas` scales both
drops until the floored axle's catch is its target, so the RIDE REF. axle moves too: on the test
grid, a FRONT reference at 10% of ride height. `tests-share.js` lists them.

## Limitation — an old LANDING drop that converts past 600% clamps, and its bump softens

The conversion to the static travel model (`legacyLandingPct`) scales an old drop by
`(T_new / T_old)²`, the square of how much travel each axle gained. On tall ride heights with
stiff springs, where static sag was a large share of the old travel, a large old drop converts
past LANDING's 600% ceiling and clamps there (`clampLandingPct`), so the solved bump comes out
softer than before: at the default 1.75 Hz on 0.30 m, an old 400% loads as 600%. These are
the rally and trophy-truck builds LANDING exists for. Raising the ceiling would let the slider
show drops no landing needs; the move was accepted instead. `tests-share.js` pins one.

## Limitation — leaving RATIO under SYNC / HYBRID moves bump when a rebound is at the 100% cap

BUMP MODE's switches seed the next mode from the bump anchor, so the clicks hold (`bumpAnchorOf`).
One case can't: SYNC's settle split stops at 100% (`rateToZeta`, the fastest settle in its
envelope model), so with a firm rebound on a stiffer ride-reference axle the other axle's rebound
sits at the cap rather than where the split's proportion would put it. RATIO's bump is the ratio
times each axle's rebound, so it inherits the cap; INDEPENDENT and LANDING split one anchor by the
proportion, so no anchor gives both axles. Example: REAR ride reference, SYNC, rebound 90%, ratio
56% — RATIO's front bump is 56% (100 × 0.56), any anchor splits to 60.5% front for 50.4% rear, and
the front moves 3.9 → 4.2 clicks. HYBRID averages SYNC in, so it shares this. The one-anchor
model is the point of INDEPENDENT, so it stays.

## Limitation — a few mode switches still move the tune

A mode button seeds its control at the value the car is on, and `switchSeed` keeps the fewest
decimals that leave every printed click and lb/in where it was (`tests.js` runs ARB AUTO / BASIC /
ROLL ° / SHARE %, `tests-wheel.js` 1-WHEEL %, Rebound Mode and Ride Balance MULTIPLIER / INDEPENDENT across games, balance
modes and ride references). These cases move anyway, by construction:

- **A seed past its slider's range.** ROLL ° 0.3–5.0°, SHARE % 0–80%, 1-WHEEL % 0–50%, BASIC 0–100% (bars at their
  1-click floor sit below BASIC's 0%), AUTO Offset −75…+50%, Settle Target 0.10–4.00s: the seed clamps,
  and the solve follows the clamped value. AUTO also caps the bars at half the roll stiffness, so
  a switch into AUTO from bars carrying more than that has no offset to hold them.
- **Into AUTO under a Balance Target AUTO's budget can't reach.** A target under MECH, CO-SOLVE or
  NEUTRAL CANCEL grows AUTO's budget and no other mode's (`autoReachBudget`), so a switch into AUTO
  from bars short of the target lands on the grown budget, and the offset line reads 'raised for
  NEUTRAL CANCEL' (or 'raised for Balance Target').
- **SETTLE TIME from a rebound ζ above 100%.** A settle time names two ζ roots and the back-solve
  takes the underdamped one, clamped at 100%; see the Settle Target row in
  [SLIDERS.md](SLIDERS.md).
- **Into 1-WHEEL % under Balance Mode MECH or CO-SOLVE.** The cap's budget follows the split, and
  MECH's split follows the target, so the budget moves with the target `solveTune`'s secant iterates;
  every other mode's budget doesn't. The secant then takes another path to the same balance and stops
  inside its 0.0005 tolerance somewhere else: a bar a click step away (rarely two), a BeamNG grid step,
  or CO-SOLVE's rear spring 1 lb/in. The balance stays within MECH's 0.01, and a target the old mode
  reached is still reached (`tests-wheel.js`). A wider search for a seed that holds found one for
  about 60% of these and was left out.
- **Into 1-WHEEL % with ARB Bias off centre.** In Forza, ARB Bias runs its own secant in `solveTune`
  (`arbBiasCorr`) so the step holds on the displayed Mech Balance. It can stop a bar step away by
  another path, as MECH's does: the balance stays within one 0.1-click step on two bars (0.006), and a
  bias the old mode met is still met (`tests-wheel.js`). From AUTO where the budget grew for the step
  (the offset line reads 'raised for ARB Bias'), the two land further apart: AUTO measures the step
  from the bias-0 split at AUTO's own budget, 1-WHEEL from the bias-0 split at its cap. Under 5% of
  the switches the test runs.
- **Out of MANUAL past the new mode's reach.** Springs outside 0.5–6 Hz (or, under Ride Ref. SHARED, a
  rear ÷ front outside 0.5–3); a damper split past 2:1 or a ζ over 200%; for bump, an anchor over 115%,
  above rebound under BUMP RATIO, or outside LANDING's 10–600% Drop; SETTLE TIME as above. Each lands at
  the mode's limit. A BeamNG value typed off the grid the solver snaps to at the wheel (any motion ratio
  other than 1 makes one) lands on that grid.
- **Rebound into MANUAL** can move bump that follows it (PHYSICS.md, "Mode-switch seeds"): by more than a
  step in under 2% of tunes at ordinary settings, and 6–7% over the sliders' whole range
  (`tests-manual.js` measures both).
- **BUMP BALANCE out of SAME under MANUAL rebound.** Bump Bias starts at the nearest value that prints the
  same bump (`sameBumpBias`). In about 1 switch in 100 at ordinary settings no bias on the slider does; it then
  starts at the one that puts the bumps least out in total, among those within 3 of the bias that gives bump the
  typed rebounds' own ζ ratio, and one axle's bump moves by a single step. Most of those are on Ride Ref. SHARED outside STANDARD, where the mode's own anchor can put
  both axles a little higher than SAME does and one bias can't bring both back (`tests-manual.js`). Typed rebounds
  whose ζ is more than 2:1 apart are past Bump Bias's reach: it starts at or near the end of the slider, and bump can move further, on both axles.
- **BUMP MODE under MANUAL rebound.** BUMP RATIO, INDEPENDENT and LANDING start at a value that prints the same bump
  (`bumpModeSeed`), wherever their slider has one (`tests-manual.js` scans it). It has none where bump is above
  rebound going to BUMP RATIO, where LANDING's Drop would pass 10–600% or Bump ζ 115%, or where BUMP RATIO
  holds each axle at 1 click on its own: INDEPENDENT and LANDING scale the pair up instead, which keeps its ratio.
- **MANUAL springs into BOTTOM G's, then a reload.** Holding the tune can need a stiffness finer than the
  0.001 Hz grid, and `bottomGStep` puts a stored target back on that grid the next time it resolves (a page
  load, a ride height edit), which can move a spring a step (about 1 switch in 40).
- **An ARB mode from MAN.** MAN's two bars are typed; BASIC, ROLL °, SHARE % and 1-WHEEL % size a budget and
  let Balance Mode split it. The seed carries MAN's total, so the split moves to wherever Balance
  Mode puts it.
- **An ARB mode switch under Ride Balance MECH or CO-SOLVE.** Both solve the springs around the
  Stiffness Mode's own budget model (`mechSpringSplit`'s `shareOf`, `resolveCoSolveSpringShare`),
  and each mode's budget answers a spring change differently: AUTO's share and ROLL's budget follow
  the springs, SHARE's and BASIC's don't. The seed matches the budget at the springs the car is on,
  but the solve that put them there, Balance Target refinement included, now runs on the new
  mode's response. It usually lands 1 lb/in away, and further where AUTO had grown its budget
  (`autoReachBudget`).
- **Balance Mode MECH with a bar pinned** at 1 click or the game's ceiling. The target is out of
  reach, and the secant that refines it stops "as close as the bars allow", where each Stiffness
  Mode's budget leads it. A seeded budget doesn't reproduce that path.
- **INDEPENDENT under Balance Mode MECH with Ride Balance MECH.** Both chase the Balance Target.
  INDEPENDENT holds the derived axle at the Hz it was on, but the secant that refines the target
  moved that axle at every step under MECH and no longer can, so it settles on a different target
  and the bars follow, usually by a few tenths of a click.

## Considered and rejected — a bump mode that works in force at a reference speed

Raised alongside LANDING: set bump as a force (N at some shaft speed) instead of a ζ.
With the app's linear damper, force at speed `v` is just the coefficient times `v`, so the
choice of `v` is arbitrary and the control would only relabel the number. It would also
duplicate EQUAL FORCE, which already balances damping by `ζ·m·Hz`. LANDING gives the speed
a meaning (the landing speed from a drop height), so force comes out as a result on the
Catch row's tooltip instead of being typed in.

## Considered and rejected — a bump mode that solves bump ζ from a cycle residual

Raised after DYNAMICS gained CYCLE 2 (`cycleResidual`): a BUMP MODE that takes a target for
what one cycle leaves and solves bump ζ against the current rebound. It was not built. A
cycle keeps rebound's share times bump's (`exp(−πζ/√(1−ζ²))` each), and rebound's share is
the steep one, so the bump that hits a fixed target swings across its whole range for a
small rebound move. For 1.2%:

| Rebound ζ | Rebound keeps | Bump ζ solved |
|---|---|---|
| 60 | 9.5% | 55 |
| 65 | 6.8% | 48 |
| 70 | 4.6% | 39 |
| 75 | 2.8% | 26 |
| 80 | 1.5% | 7 |

Bump can only lower what rebound leaves, so a target above rebound's own share is out of
reach. At 2.0% rebound 80 can't get there, and at rebound 80 bump's 1–115% reaches only
1.5% down to 0. The mode would sit clamped or unreachable much of the time.

Three more reasons. Asking for faster decay would raise bump, the harshness `bump-zeta`
warns about above about 40%, when body control is rebound's job. At a given rebound a
residual target is just one BUMP RATIO reached by a steeper mapping, so it adds no
capability; LANDING earned a mode because it solves against a physical limit, the bump
stops, that a ratio can't express. And it would need a permanent codec id, `sanitizeTune`
bounds, switch seeding and a front/rear split rule for that relabelling. If the residual
should steer tuning, show it beside the inputs (the DAMPERS table's Bump ζ tooltip, say)
rather than solve for it.

## Open — bump's catch against drop size has no curve

VISUALS grades bump's value (the BUMP ζ track) and, in the LANDING chart, shows one landing, the 100% test
landing, against the bump stops, with the biggest drop each axle catches. What it doesn't show is how that moves
with the size of the drop, and the drop can't be changed from the chart. One idea is left:

- **A catch curve**: peak compression (% of usable travel) against drop %, per axle at the
  current bump ζ, with faint curves at ζ 1% and 115%. Damping spans only about 2.9× in peak
  compression, while springs move the whole curve. It belongs under WILL IT BOTTOM OUT? as a companion to
  the LANDING chart, not in SAG vs LOAD (load in g is a different question). Build it only if the
  LANDING chart, used for a while, still leaves the drop question hard to read.

## Considered and rejected — a wheel-hop figure for bump ζ

A draft of the `bump-zeta` glossary entry said a bump ζ of 39% is "roughly 0.65–0.75 against
wheel hop", as the reason bump never needs big numbers. It was left out. The app models no
unsprung mass or tyre rate, so it can't compute that figure or show it. The figure isn't general
either: a quarter-car estimate, ζ_wheel / ζ_body = √(k·m_s / ((k + k_t)·m_u)), gives about
0.9–1.3 on a road car (2 Hz, sprung/unsprung mass ≈ 8, tyre rate ≈ 8× wheel rate). It only
reaches about 1.8 on a stiff, roughly 3 Hz track car. The entry explains bump sitting below
rebound with the bump/rebound ratio and with how the two strokes combine over a cycle (they
multiply, the `cycle-residual` entry), both of which the app does compute. Don't put a wheel-hop number back without an unsprung model to back it.

## Considered and rejected — putting bump damping into the RESPONSE bar

Left here so the next audit doesn't "fix" the omission again. It was built,
measured, and reverted in the same session.

**The gap is real.** `responseFactors` normalises its two damping terms from
`tune.zetaF`/`tune.zetaR` — rebound only — so the Bump Ratio slider moves the
PLANTED↔REACTIVE bar by exactly zero. Demonstrated with two runs identical but
for Bump Ratio (15% → 60%, rebound ζ held at 30%): the DYNAMICS chart's rear
settle moved 0.74s → 0.58s while RESPONSE sat at −7 BALANCED in both, and the
US/OS bar at +11.4 in both. A quarter-second of real behaviour that neither
character readout noticed.

**The implementation worked.** Effective ζ = `reb + 0.5·(bmp − ref·reb)` with
`ref = DEF_FE.bumpRatio/100`, so the term collapsed to rebound ζ at the default
ratio and shifted no existing tune's score. Measured at ζreb=70%: +2 at Bump
Ratio 15%, −1 at 56%, −4 at 100%.

**Why it was reverted.** The sign is not determinable from the inputs the app
has. Bump damping pulls transient feel two opposite ways:

- **Low shaft speed** — resists roll initiation on turn-in (the outside wheel
  compresses, the inside extends, both strokes resist). Firmer bump → planted.
  This is what the implementation assumed.
- **High shaft speed** — stops the wheel absorbing an impact, so the car gets
  deflected instead of the suspension moving. Firmer bump → skittish, less
  contact, the opposite of planted. This is the rally/baja case, raised by a
  user against exactly this change.

`bumpZetaF`/`bumpZetaR` are single low-speed damping ratios; they cannot
separate the two regimes, and the app has no surface or shaft-speed axis in
RESPONSE to arbitrate. So the term is right on smooth tarmac and backwards on
rough ground, with no way to tell which the user is on. A feel bar that is
confidently wrong for a whole class of builds is worse than one that stays
silent, and the gap that prompted the audit is already closed by the DYNAMICS
chart, which measures the trace rather than asserting a feel direction.

Two things worth carrying forward. First, the same criticism applies to the
**rebound** terms that remain: heavy rebound packs the suspension down over
rough ground for the same reason, so RESPONSE has always been a smooth-surface
model. Second, a build-type-aware version (flip or damp the term for
`rally`/`offroad`) is the physically honest fix, and was rejected only because
it needs both a coefficient and a sign flip with no telemetry behind either.
That is the same trap as `DIFF_BIAS_SCALE`: the direction is arguable, the
magnitude is unknown, and only the magnitude matters once it is wired into
something anyone reads.

Bump is likewise absent from `bDampBias`, the damping contributor to the US/OS
balance bar — there for a stronger reason still. That number is what every
other recommendation in the app is calibrated against, so an invented bump
coefficient would move the balance figure on every tune anyone has saved.

## Open — Handling Balance bar's five contributors aren't on a comparable scale (BEG/INT)

BEG and INT only. PRO reads Handling Balance as grip-margin percent by phase
(`phaseMargins`, [FORMULAS.md](FORMULAS.md) "Phase margins"), where springs, ARBs, chassis,
brakes and drive all come out of one grip model in one unit, and diff and damping — the two with
no defensible size — show a direction only. The point bar below is still what BEG/INT show. The headline is only NET (car, springs, bars) now; diff, brakes
and damping sit in the bar's ENTRY / EXIT lanes, so the mismatch shows as lane length rather than
as a shift in the headline. Nothing sums them into one figure any more.

[FORMULAS.md](FORMULAS.md) documents each contributor's *sign* (oversteer
vs understeer direction) but never claims they're comparable in
*magnitude* — and they aren't. Springs/ARB can swing the bar roughly an
order of magnitude further than diff, brakes, or damping can, even when
those are pushed to their own slider maximums.

`bSp`/`bAb` aren't scaled by an arbitrary constant
at all — they're derived directly from real roll-stiffness shares
(`spShare`/`abShare`), self-normalizing against `rsTotal`. Because Rear
Multiplier (0.50–3.00×) can push the spring-only front/rear split far from
the weight-neutral point, `bSp` alone can reach roughly **±35** at
realistic, in-slider-range settings — worked example: RWD, front weight
52%, `rearHzMult=3.00`, spring share ≈87% → `bSp ≈ (0.52−0.10)×100×0.87 ≈
36.5`. By contrast `bDiffAccel`/`bDiffDecel`/`bBrakeEntry`
are each `<input>% × <weight
fraction> × <flat scale constant>` (`DIFF_BIAS_SCALE=0.14`,
`BRAKE_BIAS_SCALE=0.20`) — maxing the EXIT slider on a RWD Track car tops
out around `bDiffAccel ≈ 3.0`, maxing brake bias around `bBrakeEntry ≈
-3.6`, and `bDampBias` tops out around **±10.7** at Damping Bias's ±50
extreme — a fixed ceiling regardless of the Rebound ζ value the bias is
applied to (the ratio in `bDampBias`'s formula cancels ζ out algebraically).
Diff and brakes are close to invisible on the bar's own scale. Concrete
consequence: `HandlingVerdict`'s dominant-contributor sort
(sorts by `Math.abs(val)`) will pick springs or ARB
as the "dom" contributor almost any time Ride Stiffness/Rear
Multiplier/ARB Bias have been touched at all, even mildly — the actionable
tip can essentially never recommend adjusting diff/brakes unless
spring/ARB sit at *exact* neutral defaults.

Unlike `ARB_RS_SCALE`, `DAMPING_CALIBRATION`, `TIRE_LOAD_SENS`, and
`TIRE_MECH_SCALE` — all tied in [PHYSICS.md](PHYSICS.md) to game telemetry or Stage 2
testing on real cars — `DIFF_BIAS_SCALE` and `BRAKE_BIAS_SCALE`
have no documented calibration methodology at all. `tests.js` only asserts
*sign* for `bDiffAccel`/`bDiffDecel`, never magnitude; `BRAKE_BIAS_SCALE`
has zero references anywhere in `tests.js`. Git history confirms neither
constant has ever been empirically recalibrated: `BRAKE_BIAS_SCALE` has
exactly one commit (its introduction, `7932982`); `DIFF_BIAS_SCALE` has
one substantive change (`fdc4361`, 0.12→0.14), and that commit's own
message says the bump "compensates for AWD split-by-center" — a
structural fix for the center-fraction math introduced in that same
commit, not a recalibration against real game behavior.

This scale gap is **not** coordinated with the separately-known issue that
RWD Track's diff accel ceiling (`accelBase`) caps out
well below community-typical lock settings. Git confirms `accelBase` has
never been touched since the file's earliest tracked commit — not once,
let alone in tandem with `DIFF_BIAS_SCALE`'s later bump. These are two
independently-evolved numbers that happen to compound (a capped input
*and* a low-visibility scale multiplying it), not a deliberate "keep diff
modest" design.

If either gets addressed, they need independent treatment — no single
constant fixes both, and they carry different risk. Raising `accelBase`
changes the actual differential recommendation entered into Forza; it
should get the same real-car validation rigor as the existing three-car
protocol before changing. Raising `DIFF_BIAS_SCALE`/`BRAKE_BIAS_SCALE`
only changes how loud diff/brakes read on the bar and the
dominant-contributor tip — it doesn't touch `mechBalance`
(a separate roll-stiffness-only calculation) or any
value the user enters into the game, so it's lower blast radius. But
there's no telemetry-backed target to raise either constant *to* — any new
number would be another guess unless someone runs the same kind of
structured test SUSP.OS already has a protocol for. Not fixed here since
it's a calibration question, not a code bug — out of scope for a
documentation pass.

## Open — Ride-height-derived CG height and bottoming risk are unvalidated heuristics

The INT/PRO CHASSIS section's CG Height Source toggle (RIDE HEIGHT, the
default, vs MANUAL) estimates CG height as
`tyreRadiusAvg + weight-weighted rideHeightAvg`, and the accompanying
SAG vs LOAD chart derives static sag purely from ride Hz (`g/(2π·hz)²`),
plotted linearly against a vertical load factor. Unlike `ARB_RS_SCALE`, `DAMPING_CALIBRATION`,
`TIRE_LOAD_SENS`, and `TIRE_MECH_SCALE` — all tied in [PHYSICS.md](PHYSICS.md) to real
telemetry/testing — neither formula has been validated against actual
Forza CG-height behaviour or real bottoming events. Both are geometric
plausibility checks, not measured physics:

- CG height genuinely depends on engine position, body height, and mass
  distribution — none of which are available inputs. The formula sanity
  checks against the existing manual-entry hint's ballpark ranges (a
  typical sports car lands ≈450mm, in the middle of the 400–460mm
  guidance) but that's a single spot-check, not a validated model across
  vehicle classes.
- The estimate is no longer capped: CG Height lost its 1500mm ceiling (December 2026), so the
  tallest ride heights keep moving CG. Above ~1500mm the inside wheels of a typical-track car
  unload at around half a g; `mechBalanceLLT` stays monotone through lift (its transfer cap, see
  [HISTORY.md](HISTORY.md)), but an axle whose inside wheel is airborne has stopped responding to
  roll stiffness at all, so the balance output says little there. `balanceEnvelope` flags that
  case directly (`LIFT`).
- Bottoming risk (and the LOW/MED/HIGH/BOTTOMED badge specifically) is
  still static-vertical-load-only — sag vs. entered ride height at a plain
  g multiplier. The chart's second, fainter line adds *cornering* from the
  tune's body roll (`rollDeg × track / 2` of spring compression per g, see
  [PHYSICS.md](PHYSICS.md#natural-sag-and-bottoming-risk-sag-vs-load)),
  so outside-wheel bottoming under a given lateral g is now covered — but
  braking-induced (longitudinal) load transfer and dynamic bump loads are
  still not modeled by either line. A car flagged LOW could still bottom
  out under hard braking or a big compression, and a car flagged
  HIGH/BOTTOMED may never actually touch down if driven gently. The
  LOW/MED/HIGH/BOTTOMED thresholds (0.5/0.8/1.0 sag-to-ride-height ratio)
  are round numbers chosen for intuitive spacing, not derived from any real
  bottoming-incident data. The chart's "bump stop zone" shading (top 12% of
  each axle's travel) is a reminder that real springs go progressive
  before contact — it is not a modeled progressive-rate curve. LANDING keeps
  drops out of that zone but does not model its rate either.

The CG Height Source toggle (`useRideHeightCG`) and `cgHeightSet` stay out of
`CODEC_FIELDS` — the resulting `ch.cgHeight` travels as id 4, a self-contained
absolute value. The ride heights themselves do travel (ids 65/66, absent = not
set since codec v2), because BOTTOM G's, LANDING and EQUAL CATCH read them
directly; see [CODEC.md](CODEC.md).

## Resolved — BeamNG anti-roll output reads soft; ARB Motion Ratio input added

The BEAMNG mode converts the solver's roll stiffness to BeamNG's linear
Anti-Roll Spring Rate by inverting `rs = k·track²/2`, the same relationship the
spring side uses. On the default chassis that yields ≈10,300 / 9,800 N/m front and
rear. A stock vehicle's own defaults, read off the tuning menu, were **40,000 /
60,000 N/m** — roughly 4–6× stiffer.

This entry originally listed three candidate causes with none established. The
research settled it — **one eliminated, one confirmed as the cause, one weakened**
— and the specified fix has since landed as the **ARB Motion Ratio F / R** chassis
input. The research below is kept because it is the whole argument for why the
input exists and why no constant was invented; the two genuine unknowns it names
are still unknown, and are now the user's to supply rather than the app's to guess.

### 1. `ARB_RS_SCALE` doesn't transfer from Forza — ELIMINATED

Verified in `index.html`: under `physUnits`, `clk` is `rs => Math.max(0, rs)`. The
constant is not in the path at all. Every reachable physical-mode budget is
physics-derived — ROLL inverts roll moment / target angle, AUTO and SHARE take a
fraction of the *spring* roll stiffness (`rsSp * share/(1-share)`). The only
`ARB_RS_SCALE` budget path is BASIC, which is hidden in physical modes. The Forza
click constant cannot be causing this.

### 2. The rate is specified at the bar, not at the wheel — CONFIRMED, this is the cause

- BeamNG's docs define `torsionbars` `spring` as **N·m/rad** (torsional) and name
  sway bars as their use case — but the vehicle's tuning slider reads **N/m**, a
  *linear* rate, so that vehicle drives a linear beam rather than a torsionbar.
- The BeamNG forum states the relationship directly: *"the stiffness you get would
  equal the beamSpring you put in multiplied by length of the arm to the power of
  2"* — so the N/m figure is at the bar's own lever and reaches roll stiffness via
  **arm²**.
- The same thread warns *"the motion ratio… definitely means that you shouldn't use
  real life values"* — the identical caveat that motivated the spring/damper Motion
  Ratio input already in the app.

`arbOut`'s `k = 2·rs/track²` assumes the bar's lever arm **is the full track**, i.e.
that the bar acts at the wheels. Any real anti-roll bar attaches inboard on the
control arm, so its arm is shorter and the N/m needed is larger by `(track/arm)²`.
The observed 4–6× implies an arm ratio of ~2.0–2.4×; on a 1.55 m track that puts the
effective arm at roughly 0.63–0.78 m, entirely ordinary drop-link geometry.

### 3. The test vehicle just runs stiff bars — WEAKENED

The gap is systematic across *both* axles rather than one-off, and its magnitude
matches ordinary geometry rather than an outlier setup. Not excluded on a single
vehicle, but no longer the leading explanation.

### Still genuinely unknown

- **The exact coefficient** — whether the relationship is `K = k·arm²` or
  `2·k·arm²`. The two conventions differ by 2× and the forum post is informal prose,
  not a spec. Not something to guess at.
- **The arm length for any given vehicle** — BeamNG does not expose it, and it
  differs per vehicle and per axle, exactly like the spring motion ratio.

### The fix, as implemented

`ch.arbMotionRatioF`/`arbMotionRatioR` (PRO CHASSIS, physical modes only, range
0.20–1.50, default **1.0** so an untouched tune's output is unchanged and no
constant is invented), applied through the existing `mrDiv()` helper as:

```
k = 2·rs / (track² · mr²)
```

Both constraints the specification set were met:

- Applied at **every** N/m ↔ roll-stiffness site — `arbOut` (the ARB rows and the
  VISUALS ARB track), MAN-mode entry, and the TUNE CHECK import. Display and entry were checked
  to invert each other exactly across track widths, ratios and rates, because an
  asymmetry between them caused a real bug during the spring motion-ratio work.
- A **separate** field from `motionRatioF`/`motionRatioR`, on codec ids 68/69.

Like the spring motion ratio it is display-only: nothing in `computeTune` reads it,
so Hz, roll stiffness, mech balance and the handling-balance figures do not move
when it is set. At 0.45 on the default chassis the front bar prints 49,000 N/m
instead of 10,000 — a 4.9× correction, inside the 4–6× the sampled vehicle showed.

While an axle's ratio is 1.0 its Anti-Roll row also prints a `≈` figure, the rate at
`ARB_MR_TYPICAL` (0.45), so BEG and INT, which cannot set the ratio, see a usable number.
That is a display figure and not a new default: changing `DEF_CH` would have moved every
share code that omits ids 68/69 (omitted because they sat at 1.0) while leaving every saved
tune, which stores 1.0 explicitly, unchanged.

**No fudge factor has been applied** — inventing a multiplier to close the gap is
exactly what the physical-unit approach exists to avoid, and one sampled vehicle is
not a calibration. The default stays at 1.0 for that reason: the app still ships the
unscaled number and lets a user who knows their geometry supply the arm ratio. A
second and third vehicle would confirm the arm-ratio range and settle the
coefficient question (`K = k·arm²` vs `2·k·arm²`), which the input does not decide.

**The in-app caveat is per axle and written once.** One amber note under both
suspension cards states the lever-arm assumption and explains the `≈` figure, naming the
axle when only one still reads soft; in PRO it names the ARB Motion Ratio field to set. It
is absent when no axle reads soft: a ratio moved off 1.0, or a bar at 0 N/m.

---

## Open — how large a tyre stagger reads rests on an uncalibrated exponent

The Handling Balance bar's CHASSIS contributor (`bChassis`, see [FORMULAS.md](FORMULAS.md))
has the grip model's sign by construction and does not depend on `MECH_BAL_GAIN`. Its
**size** on a staggered car, though, is set almost entirely by `WIDTH_GRIP_EXP = 0.4` — how
much grip a wider tyre adds — and that exponent has no documented calibration. On the default
chassis a 235/305 stagger reads about −37; a 255/285 one about −19. The direction is the
textbook one (wider rears add rear grip, so understeer); whether a 70 mm stagger is worth 37
points of stiffness bias or 20 is not something the app has measured. PRO's MID CAR STARTS row,
in grip-margin percent, comes out of the same grip model and rests on the same exponent, as does
the Balance Guide's GRIP BIAS. The guide says so on screen: when the stagger alone moves GRIP BIAS
by more than 1.0% (`staggerTermOf`, `GUIDE_STAGGER_WARN`; [PHYSICS.md](PHYSICS.md) "Balance Guide
(E3)"), a line under GRIP BIAS says how much of it is stagger, and that the size is an estimate. Whether 1.0%
is the right threshold waits on the same calibration.

It matters more now than it did: before the chassis term, `WIDTH_GRIP_EXP` only reached the
PRO-only GRIP BIAS readout. It now moves the headline OS/US figure every tier sees. Calibrating
it needs at-limit data — a skidpad balance or slip-angle comparison with only tyre width
changed — which the three-car protocol does not collect.

## Open — PRO's ENTRY and EXIT figures are read at chosen loads

`phaseMargins` reads ENTRY at `ENTRY_G = 0.3` g of braking and EXIT at `EXIT_G = 0.2` g of drive.
Neither is measured; they are stated beside the figures because how hard someone trail-brakes or
feeds in throttle is the driver's, not the tune's. BRK and DRIVE scale with them roughly
linearly, and PITCH — the car's own weight transfer — scales faster and is larger than any
setting at any realistic load, which is why it is shown but left out of both totals. Diff lock and
damping have no size in PRO at all: `DIFF_BIAS_SCALE` is uncalibrated (see the BEG/INT entry
above), and damping acts in transients a steady-state model cannot size. Sizing either needs
at-limit data the three-car protocol does not collect.

The bar's TOTAL line in PRO adds BRK and DRIVE to MID, so it sums terms read at two different
chosen loads, and leaves diff and damping out for want of a size. It says where the sized terms
land together, not what the car does at any one moment.

## Open — PHASE inherits the chosen loads, and balances a model, not a lap

PHASE (Balance Target) centres MID, ENTRY and EXIT, so it inherits everything in the entry above:
its distance from GRIP is roughly proportional to the EXIT Load and to how far the brake bias
sits from the ENTRY ideal, and both reference loads are the driver's, not the tune's. The EXIT
Load is a setting for that reason; ENTRY stays at `ENTRY_G`. Diff lock and damping are not
counted, so a locked diff that tames a loose exit does not pull the target back toward GRIP.

Under BRAKES' ENTRY Centre PHASE reads the ENTRY target as BRK. When `entryBrakeBiasFor` clamps at
`BRAKE_BIAS_MIN`/`MAX`, the BRK the car actually gets differs from the target, and PHASE balances
the target. The bias cannot be read instead: it is solved from the tune, which would loop.

**DRIVE outgrows the bars quickly.** The driven axle's lateral capacity is what is left after
the drive force (`Fy = √(Fy² − Fx²)`), so DRIVE grows much faster than the EXIT Load. On the
default RWD chassis it is about 2% at 0.1 g, 9% at 0.2 g, 22% at 0.3 g and 45% at 0.4 g, and
PHASE's split falls from 49% rear roll stiffness to 37%, 17% and 0. A 63% front-weight FWD car
already saturates at the default 0.2 g. Low-CG cars get there sooner, because their split moves
grip balance least. Past that point no split balances the phases: PHASE TARGET falls outside
0.05–0.95, the Balance Guide marks it out of reach, the target stops at the band edge and the
bars run to their limit. The EXIT Load range (0.05–0.60) allows this deliberately rather than
hiding it. PHASE has no in-game data behind it yet, so treat it as a hypothesis to drive.

## Open — the AWD split's recommendation and SOLVE EXIT rest on the same unmeasured grip model

The recommended centre split starts from the traction-neutral split (`idealDriveFOf`), and SOLVE
EXIT solves the split against `phaseTermsAt`'s DRIVE. Both come from the friction-circle model PRO's
phase margins use, which has no in-game data behind it (above). The traction-neutral split is plain
statics and should hold; how far a given grip % of EXIT-vs-MID feels on track is not measured, and
each build's rotation bias (`AWD_SPLIT_BIAS`) is a choice of character set so the default chassis
lands where the old fixed bases did, not a reading.

## Open — GRIP USE predicts shares, not the limit itself

GRIP USE says which axle runs out of grip first and how much the other has spare, but not at
what lateral g: the grip model has no tyre friction coefficient, so its capacities are relative.
It also reads load transfer at the model's 1 g reference rather than at the limit itself, and
treats both tyres on an axle as using the same share of their grip (one slip angle, force in
proportion to capacity); a real tyre pair at different loads and cambers will not match exactly.
ENTRY and EXIT carry the chosen loads above. Treat it as a ranking of where grip runs out, and
check it against the car on track.

## Open — three brake-bias models disagree

Brake bias is read three ways, and they do not share a neutral point:

- **BRAKES card** (every tier and game): `recBrakeBias` is the front weight plus
  `cgHeight/wheelbase × 50`, a build-type mod and, at PRO only, a grip-balance adjustment,
  clamped to 40–68. Its note reads FRONT above 55, REAR below 50.
- **BEG/INT Handling Balance** (the BRK segment and its correction tip): `bBrakeEntry` measures
  that same value against a fixed 50%. The card's own recommendation is usually front of 50, so
  the bar almost always counts it as understeer.
- **PRO ENTRY** (`PhaseVerdict`): `phaseMargins` measures it against `idealBrakeF`, BRAKES' GRIP
  bias at `ENTRY_G` (0.3 g of braking), close to the front weight plus `ENTRY_G ×
  cgHeight/wheelbase`. The card counts more weight
  transfer than that, so the recommendation normally sits forward of the PRO ideal and ENTRY
  reads BRK as understeer too.

So the app recommends a value that two of its own readouts call understeer-biased. The hints no
longer tell the user to move it, and the ENTRY line says the card usually reads this way, but
the models are unreconciled. Picking one reference is a model decision with no telemetry behind
it (see the scale entry above for `BRAKE_BIAS_SCALE`).

At INT and PRO, BRAKES' Brake Bias can shift `brakeBias` up to 10 points from `recBrakeBias`; at
its default and in BEG they are equal. PRO's GRIP Centre (`gripBrakeBiasOf`) is the
same solve as ENTRY's reference at a chosen decel, so at 0.3 g the two PRO readings agree; the
card and the BEG/INT BRK segment still do not. PRO's ENTRY Centre solves against that same
reference, and leaves the off-throttle diff and damping out of the solve because PRO does not size
them ([FORMULAS.md](FORMULAS.md) "ENTRY brake target"). So the BRK segment mostly shows how far the app's own
recommendation leans, and today most of
that is the weight transfer the card adds on purpose. The card's `cgHeight/wheelbase × 50` is the
load-proportional split at 0.5 g of braking; PRO's `idealBrakeF` is GRIP's split at `ENTRY_G`,
0.3 g, within about a point of the load-proportional one. On the default chassis (h/L ≈ 0.167) that is +8 against +5, and BEG/INT counts all +10
above 50.

**Proposal — one reference, `brakeRefF(ch) = frontBias + 100 × ENTRY_G × cgHeight / wheelbase`.**
PRO's `phaseMargins` uses its grip-model form (`idealBrakeF = gripBrakeBiasOf(ch, ENTRY_G)`,
within about a point of this), and `ENTRY_G` is the load the grip model sizes ENTRY at, so it is the only choice that is consistent with the model reading it. Then:

- BEG/INT: `bBrakeEntry = −(brakeBias − brakeRefF) × BRAKE_BIAS_SCALE`, replacing the fixed 50.
- The card: `recBrakeBias = brakeRefF + BRAKE_STABILITY_MARGIN + build mod (+ PRO grip term)`,
  with the margin a named `100 × (0.5 − ENTRY_G) × cgHeight / wheelbase` — the gap between the
  two loads, made explicit instead of hidden in a different constant.

That keeps every recommended number the same (to rounding), and makes both readouts show what the
recommendation *deliberately* adds on top of neutral: the stability margin and the build mod
(TRACK +3 reads slightly understeer, DRIFT −5 slightly oversteer), which is what the BRK row
should mean.

Trade-offs, and why it is not done here:

- **Every BEG/INT balance total moves toward oversteer**, by `(brakeRefF − 50) × 0.20`: +1.4 on
  the default chassis, more on tall or front-heavy cars. The verdict band, the factory presets'
  "reads neutral" state and the `tests-balance.js` fixtures were all set with the old offset in
  place and would need re-baselining.
- **The alternative, moving the card to 0.3 g** (no margin), is simpler but shifts every
  recommended value — the one number users type into the game — about 3 points rearward (5–6 on
  tall SUVs). Rearward bias raises rear lock-up under threshold braking, where the true
  load-proportional split (≈1 g) is well forward of both figures.
- **Moving ENTRY_G to 0.5** instead would reconcile PRO with the card, but it also scales PITCH,
  BRK and every ENTRY margin, and 0.5 g of sustained trail-braking overstates typical entry load.
- None of the three has telemetry behind it; the margin option is the only one that changes no
  output, only what the readouts measure from.

## Open — the diff-type scale factors have no source

`DIFF_TYPE_SCALE` (Race 1.00, Sport 0.88, Rally 0.76, Offroad 0.52, Drift 1.10) says the same
lock % locks a different amount on each diff type. The code calls the values community-estimated,
but no source or in-game measurement for them is on record, and a search of published Forza tuning
guides (October 2026) found none. Those guides describe the five Horizon diffs as differing in
which sliders they unlock, not in how hard a given % locks. Several give the same tuning advice for
every adjustable type.

What is confirmed, and matches the app:

- Horizon's adjustable diffs are Sport, Race, Rally, Off-Road and Drift. Rally and Off-Road are
  offered only on some cars.
- Sport unlocks acceleration lock only: no deceleration, and no centre balance on AWD, where it
  unlocks front and rear accel.
- Race, Rally, Off-Road and Drift unlock every diff slider.

What is not:

- **The scale itself.** It sets real outputs, not just a readout. AUTO divides by it, so on the
  default chassis a TRACK RWD asks for 35% accel on Race, 46% on Rally and 67% on Offroad, and an
  AWD rear accel goes from 48% to 92%. If the types in fact lock the same at the same %, a Rally or
  Offroad AUTO tune locks 1.3× or 1.9× harder than intended. The Offroad saturation entry below
  exists only because of the 0.52.
- **Wording that rests on it.** The DIFF TYPE hint ("the same lock % locks harder on RACE or DRIFT
  than on RALLY or OFFROAD"), the `diff-type` glossary entry, the Diff Type tutorial step, the
  higher MANUAL typical ranges for Rally and Offroad, and DIFF TYPE's ◆ reasons in COMPARE
  (`DIFF_REC_REASON`: "sharpest, most predictable lock", "softer lock curve", "most compliant", "most
  aggressive engagement"). Forza exposes one lock % per slider, and no source found describes an
  engagement curve that differs by type. [HINTS.md](HINTS.md) quotes the hint as the app shows it.

Measuring it is possible: Forza's Data Out telemetry streams each wheel's rotation speed. The
same car, at the same lock %, with Race, then Rally, then Off-Road fitted, run through the same
power-on corner, gives the wheel-speed split each type allows. Until then the safe neutral is every
scale at 1.00. That would change every non-Race AUTO output, so it waits for a decision.

## Open — a SPORT diff's decel lock is assumed to be 0

Sport has no decel slider in-game, so `computeDiff` writes 0 for every decel lock on a Sport diff
and the balance counts no decel term. The game must use some fixed decel value it does not show,
and nothing here says what that value is. It is the same gap as the Sport centre split below,
which at least has a stated stand-in.

## Open — BeamNG's diffs are output as one plain lock-% diff

BeamNG's differentials are a different set from Horizon's (open, LSD, locked, viscous), set per
vehicle with their own parameters such as preload. The app gives BeamNG one plain diff at Race's
scale (`DIFF_TYPES_BY_GAME`) and prints accel and decel lock % for it, the same model as Forza. How
those numbers map onto a given BeamNG LSD's settings is not measured, and an open, locked or
viscous diff has nothing here that matches it.

## Open — BeamNG's fast-speed damping has no output

Many BeamNG cars with adjustable dampers expose two damping stages per direction: the
Bump and Rebound Damping the app prints, plus Fast Bump and Fast Rebound Damping above a
per-vehicle velocity split (`beamDampFast`, `beamDampReboundFast`, `beamDampVelocitySplit`
in the jbeam). The app's damper model is one linear coefficient per axle and direction, so it
prints only the low-speed pair and says nothing about the fast stage or the split. A car whose
fast sliders sit far from the low-speed ones will not behave as the app's ζ figures describe
over kerbs and landings. Supporting it needs a second damper stage in the model, not just
another output row.

## Open — BeamNG output has no per-car slider range

BeamNG builds each car's tuning sliders from its own jbeam `variables` block, so every car has
its own min and max. `GAME_LIMITS.beamng` has no ceiling (`damping`/`arb` are `null`), and the
app has no field for a car's range, so the spring, damper and anti-roll outputs can print a
number the car's slider cannot reach. A JBEAM ADJUST offset or scale makes that likelier, since
it shifts the printed menu value away from the physical one. The only end the card knows is 0: a
row that would need a negative menu value prints 0 with NEEDS <0. Past the top of a car's slider
nothing warns; the game silently stops at its end.

## Limitation — a motion ratio is one constant per axle

Motion Ratio F / R and ARB Motion Ratio F / R each take a single number and divide the output
by its square. Real linkages are often progressive or regressive: the ratio changes through the
travel, so the rate the wheel feels changes with ride height and load. The app treats the
ratio as fixed at the ride height you tune at. Enter the ratio at static ride height; the
output is right there and drifts as the suspension compresses or extends.

## Open — AUTO diff locks saturate at 100% on an Offroad diff

AUTO solves in effective (Race-equivalent) lock and divides by `DIFF_TYPE_SCALE`, then
`lockPct` caps the result at 100%. Offroad's 0.52 puts anything above 52 effective past
that cap: RWD accel tops out at 65 effective (125%) and AWD rear accel at 70 (135%), both
entered as 100%, and a DRIFT build's 100-effective accel and 90 decel saturate at any EXIT. Two things then stop holding at those extremes: the diff balance reads
100 × 0.52 = 52 effective, less than the same intent on Race, and the % can sit above
Offroad's `DIFF_TYPE_RANGES` typical top of 90. It takes an EXIT far toward LOOSE, or MATCH
CHASSIS push to get there. No higher % exists in the game, so the cap itself is right; the
open question is only whether the balance should say the diff is out of lock instead.

## Open — a DRIVETRAIN loaded alone from a code keeps the sender's distance from REC

LOAD CODE with DRIVETRAIN ticked and CHASSIS not applies the sender's nudge (id 128) on your car,
so the split lands as far from *your* REC as theirs sat from their own, not at their rear %. That is
the point of the nudge: the sender's intent was "3 points rear of recommended", and your car's
recommendation differs. Someone who wants the sender's exact rear % takes CHASSIS too, or asks for the
number and types it in MANUAL: LOAD CODE does not show the code's split on its own. An old
code (no id 128) applies its id 28 exactly, as before.

## Open — a SPORT AWD diff's centre split is a stand-in

A Sport diff has no centre lock: CENTRE POWER SPLIT and MANUAL's Centre Split hide and the card
reads N/A. The DIFF balance terms and PHASE's drive split still need a front/rear split, so
`awdCenterOf` uses `SPORT_AWD_CENTER` (65% rear, the app's default split) for every Sport AWD tune.
What Forza actually splits a Sport AWD diff at is not known; 65 is a placeholder, not a reading.

## Open — the unmeasured natural reads low against Forza

In-game measurement on three cars found the geometric estimate (`natGeomOf`) reads
0.017–0.028 lower than Forza with the tyre term out of the picture. MEASURE NAT BAL
covers this per car; the geometric formula does not, so `natDisplayModelOf` — the
unmeasured natural every target is a delta from — inherits the same bias.

This is a calibration gap in the geometry model, not the space confusion that used
to share this entry: "natural" now has one definition per space (`natRsOf`,
`natDisplayOf`), which is recorded in [HISTORY.md](HISTORY.md). Closing this one
needs more than three cars' worth of readings to say whether the bias is a constant,
scales with track width, or depends on something the model does not take as input.

## Open — the tyre-series model's reach

`displayRsBalance` is fitted to three cars (MX-5 Cup, Ultima Evo, Scirocco R) at
2.5–3.5 Hz. Untested: ride frequencies outside that band, very light or heavy
cars (the √load scaling is extrapolated from 269–476 kg corners), and whether
tyre compound or profile matters (widths 215–335 showed no effect).

Outside that band the default tyre can be measurably wrong for a car. A 315/360-tyred car read
0.013 above the model on 3.19/3.94 Hz springs, which only a 4.2–5.5 Hz tyre explains, against the
default 3.94. That moved its ARB solve by 13 front clicks. MEASURE NAT BAL's optional SPRING
SPLITS now fit a car its own tyre, so a car that has them measured is calibrated at the stiffness
it actually runs (see [PHYSICS.md](PHYSICS.md#per-car-tyre-stiffness-spring-splits)). A car
without them still runs on the global value. Still open: whether the stiffer tyre on that car
comes from its width, its profile or its pressures. Each car measured with SPRING SPLITS is a
data point toward a width or profile law for unmeasured cars. The fit keeps the √load scaling
and gives both axles one tyre. Separate front and rear tyre stiffnesses would need a third split
reading to check against, and no car has yet needed them. It governs
only the displayed balance and the target solves: roll angle, GRIP BIAS, the
Handling Balance contribution bars and `coSolveAbCorr` are still suspension-only,
so near a big spring split they no longer describe the same stiffness the balance
readout does. BeamNG has no displayed balance to calibrate against and stays
suspension-only.

## Open — ARB scales measured before the bars-at-1 anchor are not flagged

MEASURE's anchor now counts the 1-click bars every reading is taken with (`natAnchorRsOf`, see
[HISTORY.md](HISTORY.md)). A click scale stored before that was fitted on the old anchor, and
nothing records which anchor a scale was fitted on, so `arbScaleStale` cannot tell it apart. On
most cars the difference is within the readings' rounding. On a light car it is a few percent of
the scale: the Ultima refits 377/408 → 369/394. Retaking step 2 refits it. A fingerprint for this
would mark every existing scale RE-MEASURE at once, including the many it barely moves.

## Open — tyre pressure moves Forza's balance, and the app has no pressure input

Changing tyre pressure in Forza's tuning menu moves the displayed mech balance.
The app has no pressure control. `tyreRollStiffness` gives every tyre one
stiffness (`TYRE_HZ` on a `TYRE_REF_MASS` corner, scaled by √ corner mass), and
that stiffness was fitted at whatever pressures the three calibration cars ran,
which weren't recorded. So a tune whose pressures differ from those gets a
displayed balance and target solves that the game won't match. The same goes for
anything else fitted through the tyre: the per-car MEASURE ARB click scales,
MEASURE NAT BAL readings and SPRING SPLITS' fitted tyre are only valid at the pressures they
were measured at. SPRING SPLITS fit the tyre at the pressures the car is on, which absorbs a
pressure change into the fit for that car, but only for as long as the pressures stay there.

Not yet known: whether pressure acts through the tyre's stiffness (the series
model predicts a bigger shift on stiffer suspension) or as a flat offset, and
whether it scales with tyre width or compound. A calibration run is planned: a
pressure sweep at two spring stiffnesses, front and rear separately, then with
bars, on the same three cars. Until it's done, keep pressures at stock while
measuring or comparing against the game.

## Limitation — rehydration checks modes, not numbers, units or garage records

On load, every mode in `ch`, `fe` and `dr` and the saved tier is checked against what its control
accepts (`PERSISTED_MODES`, `repairUiMode`; see [PERSISTENCE.md](PERSISTENCE.md)). Still unchecked:

- **Numbers.** `mergeDefaults` fills missing keys only, so a stored number out of its slider's range,
  or not a number at all, is used as stored. Only `sanitizeTune` clamps, and only what comes through a
  share code.
- **`suspos_units_v2`.** An unknown unit is used as stored.
- **Garage records.** `normalizeRecord` migrates `madeOn`, `fe` and `dr` but doesn't check their modes,
  so a LOAD BUILD can put a bad one on the live tune; the next page load repairs it.

Related but separate: writing records straight into `suspos_garage_v3` from a running
page bypasses `normalizeRecord` until the next reload and can crash the garage cards.
That one is expected — see [PERSISTENCE.md](PERSISTENCE.md) — and is a reason not to
hand-edit the key, not a hole in rehydration.

## Open — mode suggestions' thresholds outside the ±50 sliders, and CANCEL's ratio, are judgement

A mode suggestion needs the user's bias at least ±20 out and the new mode's within ±10 (half or
less). Those numbers fit the ±50 bias sliders. Brake Bias's shift runs ±10 and the Balance Target's
offsets live in hundredths of mech balance, so they use ±4 / ±2 and 0.02 / 0.01, scaled by eye, not
from use. CANCEL's "springs well off ×1" is ×1.25 / ×0.8, chosen so the default ×1.20 never
qualifies. All live in `SUGGEST_LIM` and `arbSuggestion`, and `tests-suggest.js` pins them.

## Accepted — ↩ inside Beginner can't undo the switch into it

Entering Beginner locks its simple modes (`BEG_LOCK`: WEIGHT bars with Spring Share 50,
MULTIPLIER rear Hz, CHARACTER damping, STANDARD damping balance with Damping Bias 0, bump
balance SAME with Bump Bias 0) and turns MANUAL springs and dampers into HZ, CHARACTER and BUMP RATIO
at the nearest values (`begLockFe`; bump as a % of the rebound Beginner then runs), so an uneven
damper split is lost. When that changes anything, the switch is an undo step of its
own and Beginner's note names what changed. Back in Intermediate or Pro, ↩ returns it. Inside
Beginner, ↩ restores the old modes for an instant and the tier effect locks them again, so the
step looks like it did nothing. It also uses the step up, so ↩ back in Intermediate or Pro can no
longer return the old modes. Not lifting the lock for an undo is deliberate: Beginner's
sliders assume those modes (Balance writes WEIGHT's ARB Bias, Damping writes rebound ζ).

## Open — a build from INT or PRO loaded in Beginner locks its modes only on a reload

`garageLoadBuild` writes the build as saved, and the tier effect that applies `BEG_LOCK` runs on a tier
change, an undo or a page load, not on a garage load. So a build with a front/rear damper split shows that
split in Beginner until the page reloads, then the lock zeroes Damping Bias and the rear dampers change.
A build on MANUAL springs or dampers is the exception: the effect also runs when a MANUAL mode turns on in
Beginner, so that build is converted and locked at once.

## Accepted — Beginner's Balance can't round-trip a spring ratio at its clamp

Balance moves the rear/front Hz ratio by recovering the ratio at centre from the current one
(`begBalMult`), so the same slider position always gives the same ratio. The ratio is clamped to
0.50–3.00 as everywhere else. A ratio the clamp has cut can't give back what it lost: from 0.50
at centre, moving to −50 holds 0.50, and returning to centre gives 0.57. It needs a car already
within 12% of a limit, which no preset or typical band comes near.

## Accepted — the update notice watches `#app-source` only

`useDeployCheck` lights the GitHub button only when the live file's `#app-source`
differs from the tab's. A push that changes only what sits outside it — the CSS in
`<head>`, the loader script at the end — never reaches an open tab or a downloaded
copy until it reloads or is downloaded again for another reason. The rest of the file
can't be compared: React and Babel rewrite the DOM around it, so the tab has no clean
copy. Those parts change rarely, and nearly every feature lives in `#app-source`.

## Accepted — a downloaded copy that differs from live reads as out of date

Off file://, "different from the Pages site" is taken to mean "older". A copy edited
by hand, or downloaded from a branch ahead of `main`, shows the ↓ download state too.
Telling newer from older would need a version stamp that a push without a build step
would have to keep updated by hand. A local copy also checks only while online; offline it
stays quiet, which is the intended degradation.

---

## Limitation — three RIDE REF. switches cannot hold the car exactly

The RIDE REF. hint promises "Switching never changes the actual Hz", and
`rideRefSwitch` keeps that promise by solving each candidate and rehoming the Hz
mode when re-anchoring alone would miss (see [PHYSICS.md](PHYSICS.md#ride-ref-switch-riderefswitch)).
Three states have no exact form on the new axle, and the switch does the nearest
thing instead:

- **CO-SOLVE with the rear clamped at the band edge.** CO-SOLVE derives the rear
  from the front, so there is no Ride Balance mode to rehome. Under FRONT the rear can ask
  for more than `HZ_MAX` and run at it; anchored on the rear at `HZ_MAX`, the front
  is re-solved to the one that asks for exactly `HZ_MAX`, which is softer (5.00 →
  3.73 Hz on a heavy FWD car). The clamp itself is not flagged under CO-SOLVE
  either: `rearHzClamped` is forced false there, and `mechBalClamped` only fires if
  the balance misses as a result.
- **INDEPENDENT → SHARED with a front/rear ratio outside 0.50–3.00.** SHARED has no
  INDEPENDENT, and MULTIPLIER's range ends at 0.50–3.00, so 5.0 / 2.0 Hz (0.40)
  becomes 4.67 / 2.33 Hz at a ratio of 0.50.
- **BeamNG, on the 0.001 Hz stiffness grid.** The switch also tries the stiffness a
  few ticks either side to keep both snapped springs. Sometimes no grid point does:
  a state reached from REAR can sit off the FRONT grid between two snap boundaries.
  One spring then moves a single 500 N/m step (about 0.004–0.007 Hz). The pre-snap
  Hz still hold within 0.002 Hz, and the Ride Balance mode is left alone.

Widening the multiplier's 0.50–3.00 would close the second case, but it is
`sanitizeTune`'s clamp, the slider's range and the DNA `pitchRatio` axis at once,
for a ratio no real setup runs.

## Accepted — Ride Stiffness can read 3 decimals after a BOTTOM G's edit

The Hz sliders step by 0.01 and the BOTTOM G's slider steps by 0.01 g, but the
stored value lands on the 0.001 Hz grid `hzToRs` imposes (see
[PHYSICS.md](PHYSICS.md)'s "The 0.001 Hz grid"). Because `Hz ∝ √g`, one g step is
worth well under 0.01 Hz over most of the range, so a tune resolved from BOTTOM
G's keeps a third decimal — the Ride Stiffness number box shows `2.446`, not
`2.45`, and `NumBox.fmt` widens `dp` to the value's own precision rather than
truncating it.

This is deliberate. Two alternatives were considered and rejected:

- **Round the stored value back to 0.01 Hz.** That is the grid the dead steps came
  from: two to five consecutive g steps, and closer to ten near the ceiling,
  produced no change in the tune at all.
- **Format the box to 2dp and keep the 0.001 grid.** Two readings that look
  identical would then export different spring rates, which is worse than an
  extra digit.

Typing into the Hz box, or stepping either Hz slider, still lands on 0.01 — the
third decimal only appears when BOTTOM G's put it there, or when a RIDE REF.
switch hands the slider the Hz the car is on. The same goes for every value a
mode switch seeds: a RIDE REF. rehome's MULTIPLIER ratio can read four decimals
(`holdHzMult`'s 0.0001 grid), and a mode button's seed (MULTIPLIER, INDEPENDENT,
the ARB modes, Rebound Mode) up to six (`holdSeed`), because rounding to the
slider's step moved the printed tune. `holdSeed` keeps no more decimals than that
needs, so most seeds still read at the slider's own step or one past it.
