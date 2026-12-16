# SUSP.OS — Factory Presets Reference

The seven factory presets in `PRESET_SAVES`, one per Build Type and named after it, loaded via the
FACTORY cards pinned at the top of the GARAGE drawer (all tiers). Each preset sets `fe` and `dr`
fields on top of the defaults (`{...DEF_FE, ...}` / `{...DEF_DR, ...}`) — any field not listed
below stays at its `DEF_FE`/`DEF_DR` default.

Every value a preset sets lies inside its build's TYPICAL band (`BUILD_TYPICAL`, the table in
[SLIDERS.md](SLIDERS.md#typical-bands-per-build)), read the way its slider draws it, on every
layout. `tests/tests-presets.js` checks that, and the rest of this page's rules.

Loading a preset does **not** touch the alignment either: presets carry none, so `loadPreset`
keeps the live `dr` alignment fields (`alignFieldsOf`) — MANUAL, its values and the intent offsets.
A set Camber Target carries its nudge to the preset's build, as a Build Type pick does
(`camberTargetCarry`); an unset one stays unset and follows the preset's build.

Loading a preset does **not** touch `ch` (chassis) or `layout` — both are
treated as sticky, car-specific state that a preset shouldn't override (see
`loadPreset`, and the `layout` migration in
[CODEC.md](CODEC.md) for why layout in particular is excluded).

That rule is now **structurally enforced**: presets are deliberately not garage
entries, and each factory card exposes a single LOAD and no chassis button, so
there is no affordance that could violate it. The user's own cars are a separate
concept: LOAD CAR *does* touch `ch`, which is the point of saving a car, and a build
made on another chassis loads through LOAD CODE with CHASSIS unticked. See
[PERSISTENCE.md](PERSISTENCE.md) for the entry model.

## Factory builds

Below the seven presets, the FACTORY section lists **FACTORY BUILDS**: the four Vehicle DNA
archetypes (`DNA_ARCHETYPES`: MOMENTUM, RALLY / B-ROAD, GT3, TAIL-HAPPY RWD), kept when DNA was
retired. `factoryBuilds()` solves each on the default car (`dnaAsBuild`, which runs `applyDNA` on
`DEF_CH`) and makes it a build made on `DEF_CH`, described by `FACTORY_BUILD_DESC`. They are
computed when FACTORY is first opened, never stored, never in counts, search or backups, like the
presets. LOAD BUILD goes through `garageLoadBuildRec`: on the default car in Horizon (`DEF_FE`'s game)
it loads directly; on any other car, or in another game, it opens LOAD CODE with CHASSIS unticked and, at PRO and INT, each mode matched to your
car (what the build does on the default car, hit on yours). Every tier can load them; Beginner's
LOAD CODE takes the numbers as they are.

Loading a preset also keeps the game mode. Presets spread `DEF_FE`, so each one carries
`gameMode:'horizon'`; `loadPreset` writes the current `fe.gameMode` over it, so
loading a preset in BeamNG or Motorsport stays in that game.

Keeping presets out of the entry list also keeps them out of entry counts, search,
sort and — most importantly — backup files, where six identical read-only entries
would ride along in every export and multiply on every restore.

**The same tune in every tier.** Every preset uses ARB AUTO with an AUTO Offset, WEIGHT bar
balance (`arbBalMode:'weight'`), MULTIPLIER rear Hz, CHARACTER damping (`dampCharMode:'zeta'`) and
STANDARD damping balance. Those are the modes **Beginner locks** (`BEG_LOCK`) — Beginner doesn't
expose the mode toggles, its Balance slider's mechanism assumes WEIGHT (see the Balance row in
[SLIDERS.md](SLIDERS.md)), and its Damping slider writes rebound ζ under CHARACTER — so loading a
preset in Beginner changes nothing except **Damping Bias**, which the lock still sets to 0 (and
`bumpBalMode:'same'`, `bumpDampingBias:0`, which no preset changes). Beginner's USE ALL loads the
build's preset (`BUILD_PRESET_MAP`), and the ★ on each FEEL slider is that preset's value. Until the rebuild,
four of the six presets used another ARB mode (ROLL or SHARE) and lost it in Beginner.

**Presets don't load the build-mode marks, on purpose.** In INT and PRO a ◆ marks the mode option
that suits the build ([HINTS.md](HINTS.md#build-mode-marks-int--pro)), and for some builds that is
not a Beginner mode (RALLY's TIME SYNC, OFFROAD's BOTTOM G's). The presets stay on the modes above:
loading the ◆ modes would move their printed tunes and make them load differently in Beginner
([KNOWN_ISSUES.md](KNOWN_ISSUES.md)). COMPARE's WHY FOR <BUILD> says what the build's preset
loads instead (`buildModePresetNote`).

The AUTO Offset matters for the stiff builds. AUTO sizes the bars from the springs' natural roll
against a 2.5 Hz reference ([PHYSICS.md](PHYSICS.md#arb-auto-natural-roll)); above it, offset 0
leaves the bars almost nothing. A negative offset asks for less roll, which gives the bars back:
TRACK runs −10%, RACE −30%. The loose-surface builds run positive offsets (RALLY +15%, OFFROAD
+35%) for softer bars and more articulation.

Damping is authored as rebound ζ, never as a Settle Target: Beginner forces CHARACTER mode, so a
SETTLE preset would fall back to `DEF_FE`'s 70% there. Four presets did exactly that until they
were converted — see [HISTORY.md](HISTORY.md). STREET and OFFROAD run 45%: they kept 30.3% and
40.7%, what their old Settle Targets back-solved to, until the DAMPERS card's UNDERDAMPED flag
(rebound below 40%) turned out to greet everyone who loaded ★ STREET first. No Rebound ζ band starts
below 40% now, and `tests.js` checks every preset loads with no rebound flag, on every layout and game.

**EXIT is stored as intent.** `diffBiasExit` in a preset is what the EXIT slider should read
(right = more rotation), not the stored field. `loadPreset` converts it for the car's layout —
negated on FWD, as the slider's own `onChange` does — through `presetExitOf`, which also takes a
`{FWD, RWD, AWD}` value for a preset whose EXIT differs by layout. Until the rebuild presets stored
the raw field, so ★ STREET's GRIP (−10) loaded as LOOSE on a FWD car.

Each column is the value as its slider reads it; the stored field is in brackets where it differs.

| # | Name | Build | Diff Type | Ride Stiffness | Rear Mult | Rebound ζ | Bump Ratio | Damping Bias | AUTO Offset | ARB Bias | EXIT | ENTRY |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | STREET | street | race | 2.20 Hz | 1.15× | 45% | 52% | 0 | 0% | −1 | −10 GRIP | −10 STABLE (`+10`) |
| 2 | TRACK | track | race | 2.50 Hz | 1.05× | 45% | 58% | −3.7 FRONT (`3.7`) | −10% | 0 | +5 | 0 |
| 3 | RALLY | rally | rally | 1.55 Hz | 1.05× | 58% | 38% | +3.52 REAR (`−3.52`) | +15% | −6.5 | −5 | +15 LOOSE (`−15`) |
| 4 | DRIFT | drift | drift | 1.80 Hz | 1.30× | 60% | 40% | −14.32 FRONT (`14.32`) | 0% | +5 | FWD/AWD +20, RWD 0 | +18 LOOSE (`−18`) |
| 5 | RACE | race | race | 3.20 Hz | 0.92× | 65% | 64% | −7.6 FRONT (`7.6`) | −30% | 0 | +10 | +5 LOOSE (`−5`) |
| 6 | OFFROAD | offroad | offroad | 0.90 Hz | 1.00× | 45% | 38% | −3.7 FRONT (`3.7`) | +35% | −18 | 0 | 0 |
| 7 | DRAG | drag | race | 1.80 Hz | 0.92× | 45% | 50% | +10.08 REAR (`−10.08`) | 0% | 0 | −10 GRIP | 0 |

What changed in the rebuild, slot by slot:

- **TRACK** — Rebound ζ 36.6 → 45% (TRACK's band is 40–60%); ARB ROLL 1.5° → AUTO −10%. The 1.5°
  target was out of reach at its own spring rate, so both bars sat on the floor.
- **RACE** (was MOTORSPT, which stored a TRACK build) — Rebound ζ 45.8 → 65% (RACE's band is
  55–75%); ARB ROLL 0.8° → AUTO −30%; build TRACK → RACE.
- **RALLY** — ARB SHARE 8% → AUTO +15%; ARB Bias 0 → −15 (−6.5 since 2026-12, below).
- **DRIFT** — EXIT +22 → 0 on RWD (the rear accel lock already sits at `DRIFT_LOCK_MAX`, so it did
  nothing) and +20 on FWD/AWD; its MANUAL locks (`diffRearAccel` 65, `diffRearDecel` 15), unused
  under AUTO, are gone; ARB Bias 0 → +20 (+5 since 2026-12, below).
- **OFFROAD** (was X COUNTRY) — ARB SHARE 5% → AUTO +35%; ARB Bias 0 → −20 (−18 since 2026-12, below).
- **STREET** — ARB Bias 0 → −10 (−1 since 2026-12, below); the rest unchanged.
- **DRAG** — new. DRAG's ★ used to point at TRACK.

**ARB Bias refit (2026-12).** ARB Bias became a Mech Balance step of 0.002 a unit (it was 0.4 points
of bar split, which moved the balance far less on most presets). Each preset's value was refit, to
0.5, to the one that prints the same Mech Balance on the default car in Horizon, its bars within a
click: STREET −10 → −1, RALLY −15 → −6.5, DRIFT +20 → +5, OFFROAD −20 → −18 (`tests-bias.js`,
"presets hold their tune"). OFFROAD barely moves because its old step was already near the new one.

> **STREET's bars halved when AUTO moved to the natural roll.** On the default car its 2.20 Hz
> front and 1.15× rear sit just under AUTO's 2.5 Hz reference, so at offset 0 the bars carry
> about 6% of the roll stiffness, not the 11% the old 7 %/° curve gave (Horizon 9.3 / 8.9 →
> 4.4 / 4.3 clicks; BeamNG 10000 → 5000 N/m). Springs and dampers don't move. A saved STREET
> tune keeps its old bars: it converts to the offset that prints them (about −6% on the default car). See
> [PHYSICS.md](PHYSICS.md#arb-auto-natural-roll).

> **STREET's diff type is `race`, not `sport`.** It was changed from `sport`
> in `3960b38`, a commit whose message is entirely about surfacing the diff
> type in the output card and marking N/A fields for Sport — the preset edit
> is not mentioned. It is very likely deliberate rather than a slip: Sport is
> accel-only in-game, so its decel fields render N/A, and STREET sets
> `diffBiasEntry:+10`, a decel-lock intent that a Sport diff cannot express.
> `DEF_DR`'s own default is still `sport`. This doc said `sport` until an
> audit caught the drift.

## Reading the columns

- **Ride Stiffness** — `fe.rideStiffness`, the front spring frequency (Hz)
  before layout/build-specific derivation.
- **Rear Mult** — `fe.rearHzMult` under `rearHzMode:'multiplier'`; ratio
  of rear to front spring frequency.
- **Damping Bias** — the slider reads `-dampingBias` in *every* mode (`value={-(fe.dampingBias??0)}`,
  `leftLabel="FRONT"` / `rightLabel="REAR"`), so a stored `dampingBias:18` reads as **−18, FRONT**
  and leaves the front firmer. Every preset is STANDARD with a FRONT reference, so the rear is
  `baseZeta / 2^(dampingBias/50)`. The stored values were refitted in 2026-12 when STANDARD moved to
  that rule from the linear `× (1 − dampingBias/100)`, so each preset prints the dampers it did:
  `-50·log2(1 − old/100)` to two decimals, 5 → 3.7, −5 → −3.52, 10 → 7.6, 18 → 14.32, −15 → −10.08.
  The negation is a display
  convention only: `9eca491` swapped the slider's end labels and negated the value in the same edit,
  so the physical side a stored value lands on never changed. See [SLIDERS.md](SLIDERS.md).
- **AUTO Offset** — `fe.arbAutoOffset` in its stored sign: negative asks for less roll, so stiffer
  bars. The slider draws it negated (right = stiffer), so −30% reads +30 there.
- **ARB Bias** — `fe.arbBias` under WEIGHT bar balance, right = OVERSTEER.
- **EXIT** — the slider reading, which the preset stores (see *EXIT is stored as intent* above).
  The stored `dr.diffBiasExit` is positive = more accel lock on the driven axle: ROTATE on RWD/AWD,
  GRIP on FWD, where the lock lands on the front axle — see [FORMULAS.md](FORMULAS.md)'s
  `bDiffAccel` signs. `computeDiff`'s FWD accel term is deliberately the *same* sign as RWD's
  because the slider flip carries the inversion — see [HISTORY.md](HISTORY.md)'s MATCH CHASSIS
  entry before touching either site.
- **ENTRY** — the slider reads `-diffBiasEntry` on every layout (`leftLabel="STABLE"` /
  `rightLabel="LOOSE"`). Stored positive = more decel lock = STABLE; `computeDiff`'s own comment
  states it: `// entry intent (−50=loose, +50=stable)`.

## Build-type → recommended presets

The "★ FOR YOUR BUILD" recommendation (`BUILD_PRESET_MAP`) maps build type to
preset numbers. It shows at **all tiers** — it was Beginner-only when the presets
lived in two duplicated drawers, which read as an accident of which copy got the
feature rather than a deliberate gate:

| Build Type | Recommended preset |
|---|---|
| street | 1 (STREET) |
| track | 2 (TRACK) |
| rally | 3 (RALLY) |
| drift | 4 (DRIFT) |
| race | 5 (RACE) |
| offroad | 6 (OFFROAD) |
| drag | 7 (DRAG) |

One each, and `tests-presets.js` fails if a build has none or two, or if its preset stores
another build.

## The frozen legacy presets

`LEGACY_PRESET_SAVES_V9` is a copy of the six presets as they stood before the rebuild (STREET,
TRACK, RALLY, DRIFT, MOTORSPT, X COUNTRY). Only the one-time `suspos_saves_v9` → MY BUILDS
migration reads it, and it is that key's default: the migration decides whether an old browser's
preset slot was customised by comparing it with these. Comparing with today's `PRESET_SAVES`
would make every untouched old slot look customised and import it. Never edit it; see
[CODE_MAP.md](CODE_MAP.md)'s intentionally-retained legacy and [PERSISTENCE.md](PERSISTENCE.md).

Saved tunes are unaffected by the rebuild: a preset is copied when it is loaded, and garage
entries and share codes are copies.

## Adding a new preset

- Presets are one per build: a new one comes with a new Build Type (and its `BUILD_TYPICAL`
  column), or replaces that build's preset.
- Add a numbered entry to `PRESET_SAVES` through its `fe()` helper, which sets the modes every
  preset shares, and spread `DEF_DR`. Pick every value inside the build's TYPICAL bands.
- Author damping as an explicit `reboundZeta`, never as a `settleTarget`.
- Store EXIT as the slider should read it; `loadPreset` converts it for FWD.
- Add its `PRESET_DESC` `tag` (the build's job) and `sub` (what the preset does about it), and its
  `BUILD_PRESET_MAP` entry. The FACTORY grid draws every `PRESET_SAVES` slot.
- Never touch `LEGACY_PRESET_SAVES_V9`.
- Update this file; run `node tests/tests-presets.js`.
