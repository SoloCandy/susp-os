# SUSP.OS — Share Codec Field Reference

The SHARE / LOAD CODE feature encodes tune state as a compact, sparse
`id:value` list, Base64-wrapped. Every field gets a permanent numeric `id`
in `CODEC_FIELDS`. This table exists so a new field
never accidentally reuses an old id and breaks existing share codes.

> **Rule: ids are permanent.** Once assigned, an id must never be reused for
> a different field, even if the original field is removed. If a field is
> deleted, move its id to the "Retired — never reuse" list below (and in
> the code comment) instead of deleting the row outright.

Fields not present in a code default to `DEF_GROUPS[group][key]` (or `def`
for tyre sub-fields) — this is what makes old codes forward-compatible with
new fields added later, and new codes backward-compatible with fields a
future version might not carry.

The one exception is a field marked `always` (only id 128, `diffCenterOfs`): it is written
even at its default, and an absent one decodes to `null`, because its absence has to mean "a
code from before the field" rather than "the default". `mergeTune` then turns the code's id 28
into a nudge on the chassis the tune lands on, so the code applies exactly the split it carried.

## Version

A code starts with its codec version (`CODEC_VERSION`, now **4**). `decodeTune`
accepts versions 1, 2, 3 and 4 and refuses anything else as "Outdated or invalid tune
code". An older app refuses a newer code the same way, which is the honest answer:
before version 2 it would read absent ride heights as 130/120 mm, before
version 3 it would read a LANDING drop at the default 75% and lose a BOTTOM G's target,
and before version 4 it would solve AUTO's bars on the old 7 %/° curve.

Not every change bumps the version. Since December 2026 the car facts (ids 1–6, 34–39's tyre sizes
aside, 58/59, 65/66, 68/69, 98–115), the alignment offsets (91–95), the Camber Target (127) and a
physical MAN ARB (46/47) may carry values past the old limits.

An app from before TERRAIN (ids 129/130) ignores both ids: a TERRAIN code opened in an older cached
page lands on that page's CORNER AUTO plus the code's offsets, with no warning. An older app reads such a code and
clamps them to its old range without a word: a 60,000 lb weight lands on 18,000 lb.

- **v1 → v2 (ride height can be not set).** `DEF_CH.rideHeightF/R` became `null`,
  so ids 65/66 are absent when ride height is not set. A v1 code omitted them at
  the old 130/120 mm default. Decoding a v1 code fills absent 65/66 with
  `RH_LEGACY_F/R` (0.13/0.12 m) and runs `migrateRideHeights` with the code's own
  `fe`: the heights stay when one of its modes reads them (RIDE BALANCE SHARED,
  BUMP MODE → LANDING, BUMP BALANCE → EQUAL CATCH, BOTTOM G's) and become not set
  otherwise, so the code prints the same tune it always did. A v2 code's absent
  65/66 are simply not set.
- **v2 → v3 (the static travel model).** Ride height is now read as the travel left
  at rest ([PHYSICS.md](PHYSICS.md#natural-sag-and-bottoming-risk-sag-vs-load)), so
  BOTTOM G's and LANDING targets mean something new and moved to new ids: 123
  `rideBottomG` and 124 `landingPct`. Ids 64 and 84 are retired (below). A v1/v2
  code's 64/84 (`CODEC_LEGACY_FE`) are read and converted by `migrateFeTargets`,
  on the code's own chassis, so the code prints the tune it always did: the BOTTOM
  G's target `+ 1` exactly, and the LANDING drop by `legacyLandingPct`, the drop that
  gives the same bump ζ at the Hz the solve reads. An absent 84 meant the old 75%,
  which converts too. One exception since the damper ζ floor fell from 10% to 1%: a drop whose
  old solve sat on that floor now solves softer, since the drop converts exactly but the floor
  no longer holds the bump ([HISTORY.md](HISTORY.md), "the damper ζ floor is 1%"). A v3 code ignores 64/84. The decoded `fe` carries
  `schemaV: FE_SCHEMA` either way. Because the conversion runs on the code's
  chassis, loading only the DAMPERS part of an old LANDING code onto a different
  car keeps the sender's bump, not the bump the old % would have given on the
  reader's car ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)). EQUAL CATCH keeps the RIDE REF.
  axle's bump only; see "Retired" for the one case where that moves too.
- **v3 → v4 (ARB AUTO on the natural roll).** ARB Stiffness AUTO became a roll target
  anchored to the chassis's natural roll, offset by id 125 `arbAutoOffset`
  ([PHYSICS.md](PHYSICS.md#arb-auto-natural-roll)). A v1–v3 code on AUTO solved its bars on
  the old 7 %/° curve, so `decodeTune` converts it, on the code's own chassis, after the
  conversions above: `legacyAutoOffset` finds the offset at which the new share equals the
  old one at the springs the tune solves to, and the code prints the tune it always did.
  Only when the code carries its `fe` (a chassis-only code stays a pure decode), and only on
  AUTO (`arbMode` after `sanitizeTune`). Two limits, in [KNOWN_ISSUES.md](KNOWN_ISSUES.md):
  where the springs depend on the share (Rear Hz MECH, CO-SOLVE) the tune can move by one
  display step; NEUTRAL CANCEL on Rear Hz MECH can move further. The offset's range reaches
  every old AUTO tune the app's spring and chassis limits allow (about −62 % at worst).
  Loading only the ARB part onto a different car keeps the sender's offset.

Bump the version only when a field's absence changes meaning; a new id or enum
value needs no bump (see "Extending an enum").

## Field table

| ID | Group | Key | Encoding |
|---|---|---|---|
| 1 | ch | weight | raw number |
| 2 | ch | frontBias | raw number |
| 3 | ch | wheelbase | raw number |
| 4 | ch | cgHeight | raw number |
| 5 | ch | trackF | raw number |
| 6 | ch | trackR | raw number |
| 7 | fe | rideStiffness | raw number |
| 8 | fe | arbBias | raw number. A Mech Balance step of 0.002 per unit from the Balance Mode's centre (`ARB_BIAS_GAIN`); until 2026-12 it was 0.4 points of bar split per unit. Old codes keep the number and take the new reading, with no migration ([HISTORY.md](HISTORY.md)) |
| 9 | fe | targetSpeed | raw number |
| 10 | fe | gameMode | enum (`GAME_MODE_ENC/DEC`) — `beamng:2` appended; see note below |
| 11 | fe | dampingMode | enum (`DAMPING_MODE_ENC/DEC`); `man` = MANUAL bump, see [MANUAL and older versions](#manual-springs-and-dampers-and-older-versions) |
| 12 | fe | reboundZeta | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 13 | fe | bumpRatio | raw number — whole percent from the slider, up to 3 decimals when seeded by a BUMP MODE switch |
| 14 | fe | bumpZeta | raw number — whole percent from the slider, up to 3 decimals when seeded by a BUMP MODE switch |
| 15 | fe | arbMode | enum (`ARB_MODE_ENC/DEC`) |
| 16 | fe | arbTargetRollMan | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 17 | fe | arbShareMan | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 18 | ch | layout | enum (`LAYOUT_ENC/DEC`) — moved from `dr` group; see note below |
| 19 | dr | buildType | enum (`BUILD_ENC/DEC`) — the build the tune was made for: its bands, preset, AUTO bases, RANGE band and the camber target's default (id 127 absent) |
| 20 | dr | diffManual | bool |
| 21 | dr | diffBiasExit | raw number |
| 22 | dr | diffAccel | raw number |
| 23 | dr | diffDecel | raw number |
| 24 | dr | diffFrontAccel | raw number |
| 25 | dr | diffFrontDecel | raw number |
| 26 | dr | diffRearAccel | raw number |
| 27 | dr | diffRearDecel | raw number |
| 28 | dr | diffCenter | raw number — the absolute AWD centre split, % rear: MANUAL's typed split, or under AUTO the split the sender's car runs (REC plus id 128's nudge, on the sender's chassis), so an app from before id 128 loads what the sender saw |
| 29 | dr | diffBiasEntry | raw number |
| 30 | fe | rearHzMode | enum (`REAR_HZ_MODE_ENC/DEC`) |
| 31 | fe | rearHzMan | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 32 | fe | rearHzMult | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 33 | fe | dampingBias | raw number. Under STANDARD it moves the non-reference axle by 2^(value/50) (every other mode already did); until 2026-12 STANDARD read it as a linear `× (1 ± value/100)`. Old codes keep the number and take the new reading, with no migration ([HISTORY.md](HISTORY.md)) |
| 34 | tyre F | width | tyre sub-field, default 265 |
| 35 | tyre R | width | tyre sub-field, default 265 |
| 36 | tyre F | aspectRatio | tyre sub-field, default 35 |
| 37 | tyre F | rimDiameter | tyre sub-field, default 18 |
| 38 | tyre R | aspectRatio | tyre sub-field, default 35 |
| 39 | tyre R | rimDiameter | tyre sub-field, default 18 |
| 40 | fe | arbBalTarget | raw number — semantics changed to "delta from natural mech balance" (see note) |
| 41 | fe | arbBalMode | enum (`ARB_BAL_MODE_ENC/DEC`) |
| 42 | dr | diffFrontExitBias | raw number |
| 43 | fe | springShare | raw number |
| 44 | fe | rideRef | enum (`RIDE_REF_ENC/DEC`) |
| 46 | fe | arbManF | raw number — **units depend on id 10**, see note |
| 47 | fe | arbManR | raw number — **units depend on id 10**, see note |
| 48 | fe | settleBias | raw number — **decode-only**, see semantic-change note below |
| 49 | fe | settleMode | bool — **decode-only**, see semantic-change note below |
| 50 | fe | settleTarget | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 51 | fe | dampCharMode | enum (`{zeta:0,settle:1,man:2}`); `man` = MANUAL rebound |
| 52 | dr | diffType | enum (`DIFF_TYPE_ENC/DEC`) |
| 53 | fe | arbBalTargetMode | enum (`{natural:0,grip:1,range:2,abs:3,phase:4}`; a legacy `manual` also encodes as 0) — see note |
| 54 | fe | arbBalDelta | raw number |
| 55 | fe | springShareAuto | bool |
| 56 | fe | arbSplitOpposite | bool |
| 57 | fe | arbBasicMan | raw number — up to 6 decimals (rarely unrounded) when seeded by a mode switch (`switchSeed`) |
| 58 | ch | motionRatioF | raw number |
| 59 | ch | motionRatioR | raw number |
| 60 | ch | useMeasuredNatBal | bool |
| 61 | ch | measuredNatBal | raw number |
| 62 | fe | dampBalMode | enum (`DAMP_BAL_MODE_ENC/DEC`) |
| 63 | fe | rideStiffMode | enum (`'hz'`:0, `'bottomG'`:1, `'man'`:2); `'man'` = MANUAL springs |
| 65 | ch | rideHeightF | raw number |
| 66 | ch | rideHeightR | raw number |
| 67 | fe | arbNeutralEqual | bool |
| 68 | ch | arbMotionRatioF | raw number |
| 69 | ch | arbMotionRatioR | raw number |
| 72 | ch | measuredNatBalHz | raw number |
| 73 | ch | useMeasuredArbClick | bool |
| 74 | ch | measuredArbClick | raw number |
| 75 | ch | measuredArbNat | raw number |
| 76 | ch | measuredArbNatHz | raw number |
| 77 | meta | tier | enum (`TIER_ENC/DEC`) |
| 78 | ch | measuredNatBalRef | raw number — staleness reference, see note |
| 79 | fe | arbBalAbs | raw number — MANUAL Balance Target's absolute mech balance |
| 80 | dr | brakeBiasShift | raw number — BRAKES' Brake Bias shift from its centre, + = rearward; see note |
| 81 | dr | brakeCentre | enum (`{rec:0,grip:1,entry:2}`, `BRAKE_CENTRE_DEC`) — PRO's BRAKES Centre |
| 82 | dr | brakeDecel | raw number — the g GRIP's brake bias is solved at |
| 83 | dr | brakeEntryTarget | raw number — ENTRY Centre's ENTRY BRK target, grip-margin %, + = looser |
| 85 | meta | carries | raw number — bitmask of the groups the sender ticked under INCLUDE (`CARRY_BIT`: ch 1, fe 2, dr 4); omitted when all three were. See note |
| 86 | fe | bumpBalMode | enum (`BUMP_BAL_MODE_ENC/DEC`) — BUMP BALANCE; `same` (0, the default) follows the rebound's `dampBalMode`. See note |
| 87 | fe | bumpDampingBias | raw number — Bump Bias, −50..+50, stored sign as id 33 (+ = FRONT), and the same 2^(value/50) reading under STANDARD; read only when id 86 is not `same` |
| 88 | fe | phaseExitG | raw number — PHASE Balance Target's EXIT Load, g; read only in PHASE (id 53 = 4) |
| 89 | dr | brakeStock | bool — BRAKES on STOCK (no race brakes): the brakes leave every calculation; INT+ only, see note |
| 90 | ch | measuredArbClickR | raw number — MEASURE ARB's rear click scale; absent/null = same as id 74, see note |
| 91 | dr | alignOfsCamberF | raw number — ALIGNMENT intent: front camber offset from AUTO, any value (the slider spans ±2.0°); see note |
| 92 | dr | alignOfsCamberR | raw number — rear camber offset from AUTO, any value (slider ±2.0°) |
| 93 | dr | alignOfsToeF | raw number — front toe offset from AUTO (Turn-in), any value (slider ±0.3°) |
| 94 | dr | alignOfsToeR | raw number — rear toe offset from AUTO (Rear stability), any value (slider ±0.3°) |
| 95 | dr | alignOfsCaster | raw number — caster offset from AUTO (Steering feel), any value (slider ±1.5°) |
| 96 | dr | diffSplitMode | enum `{set:0, exit:1}` — POWER SPLIT's Split Mode (PRO, AWD); `exit` = SOLVE EXIT, applied only in PRO |
| 97 | dr | diffExitTarget | raw number — SOLVE EXIT's Exit vs MID target, grip %, −5…+10 |
| 98 | ch | damperMotionRatioF | raw number — 0 = SAME (follows id 58), else 0.2 or more |
| 99 | ch | damperMotionRatioR | raw number — 0 = SAME (follows id 59), else 0.2 or more |
| 100 | ch | jbScaleSpringF | raw number — JBEAM ADJUST scale, 0.05–20 |
| 101 | ch | jbOffsetSpringF | raw number — JBEAM ADJUST offset, whole number, signed |
| 102 | ch | jbScaleSpringR | raw number — JBEAM ADJUST scale, 0.05–20 |
| 103 | ch | jbOffsetSpringR | raw number — JBEAM ADJUST offset, whole number, signed |
| 104 | ch | jbScaleArbF | raw number — JBEAM ADJUST scale, 0.05–20 |
| 105 | ch | jbOffsetArbF | raw number — JBEAM ADJUST offset, whole number, signed |
| 106 | ch | jbScaleArbR | raw number — JBEAM ADJUST scale, 0.05–20 |
| 107 | ch | jbOffsetArbR | raw number — JBEAM ADJUST offset, whole number, signed |
| 108 | ch | jbScaleBumpF | raw number — JBEAM ADJUST scale, 0.05–20 |
| 109 | ch | jbOffsetBumpF | raw number — JBEAM ADJUST offset, whole number, signed |
| 110 | ch | jbScaleBumpR | raw number — JBEAM ADJUST scale, 0.05–20 |
| 111 | ch | jbOffsetBumpR | raw number — JBEAM ADJUST offset, whole number, signed |
| 112 | ch | jbScaleRebF | raw number — JBEAM ADJUST scale, 0.05–20 |
| 113 | ch | jbOffsetRebF | raw number — JBEAM ADJUST offset, whole number, signed |
| 114 | ch | jbScaleRebR | raw number — JBEAM ADJUST scale, 0.05–20 |
| 115 | ch | jbOffsetRebR | raw number — JBEAM ADJUST offset, whole number, signed |
| 116 | ch | measuredTyreHzF1 | raw number — SPRING SPLITS row 1's front Hz, 0.5–6.0 (`HZ_MIN`–`HZ_MAX`); see note |
| 117 | ch | measuredTyreHzR1 | raw number — row 1's rear Hz, 0.5–6.0 |
| 118 | ch | measuredTyreBal1 | raw number — row 1's mech balance reading, 0.05–0.95 |
| 119 | ch | measuredTyreHzF2 | raw number — row 2's front Hz |
| 120 | ch | measuredTyreHzR2 | raw number — row 2's rear Hz |
| 121 | ch | measuredTyreBal2 | raw number — row 2's mech balance reading |
| 122 | ch | measuredArbTyreHz | raw number — the tyre Hz a measured ARB scale was fitted on; absent/null = `TYRE_HZ`; see note |
| 123 | fe | rideBottomG | raw number — BOTTOM G's target, bottom-out g from rest (`1 + rh/sag`); replaces retired 64, see Version |
| 124 | fe | landingPct | raw number — BUMP MODE → LANDING's drop height, % of the RIDE REF. axle's ride height, caught within the travel left at rest; a target that re-solves bump ζ, see note. Whole percent from the slider, up to 5 decimals when seeded by switching into LANDING. Replaces retired 84, see Version |
| 125 | fe | arbAutoOffset | raw number — ARB Stiffness AUTO's offset, % of the natural-roll target (−75…+50, step 1 from the slider). Up to 6 decimals when seeded by a mode switch or converted from an old AUTO code (v1–v3, see Version) |
| 127 | dr | alignCamberTarget | raw number — ALIGNMENT's dynamic camber target, any value (the slider spans −3.5…0.0°), step 0.1; absent = the applied base's default (id 137, else 19), see note |
| 128 | dr | diffCenterOfs | raw number — AUTO's AWD centre split as points rear of the recommended split (`recommendedCenterOf`), −45…45; always written; absent = a code from before it, whose id 28 is converted on the reader's chassis (see the `always` rule above). A DRIVETRAIN loaded alone onto another car keeps the sender's distance from REC |
| 129 | dr | alignAuto | enum (`ALIGN_AUTO_ENC/DEC`: `corner` 0, `terrain` 1) — which AUTO alignment: CORNER (flat mid-corner) or TERRAIN (flat at rest, docs/ALIGNMENT.md); absent = `corner`; an unknown index reads `corner` (`sanitizeTune`) |
| 130 | dr | alignRestTarget | raw number — TERRAIN's Rest Camber, any value, step 0.1; absent = the applied base's default (`TERRAIN_REST_BY_BUILD`; id 137, else 19) |
| 126 | fe | arbWheelMan | raw number — ARB Stiffness 1-WHEEL %'s one-wheel coupling r, in % (0…50, step 0.5 from the slider): the cap rsAb ≤ 2r·rsSp on each axle. Up to 6 decimals when seeded by a mode switch. Absent from older codes, so it repairs to 10 |
| 131 | fe | rideManF | raw number — MANUAL front spring, lb/in at the wheel in every game; absent/null = never typed |
| 132 | fe | rideManR | raw number — MANUAL rear spring, as 131 |
| 133 | fe | rebManF | raw number — MANUAL front rebound — **units depend on id 10**, see the ids 46/47 note |
| 134 | fe | rebManR | raw number — MANUAL rear rebound, as 133 |
| 135 | fe | bumpManF | raw number — MANUAL front bump, as 133 |
| 136 | fe | bumpManR | raw number — MANUAL rear bump, as 133 |
| 137 | dr | alignBase | enum (`ALIGN_BASE_ENC/DEC`: `baseline` 0, `street` 1, `track` 2, `race` 3, `drift` 4, `rally` 5, `offroad` 6, `drag` 7) — whose alignment is applied; always written; absent = a code from before it, which takes its own build (id 19), see note; an unknown index reads `baseline` |

**Next available id: 138.**

Ids 116–121 are MEASURE NAT BAL's optional **SPRING SPLITS**: up to two readings at bars 1/1
with the springs split front/rear, each stored as its front Hz, rear Hz and the mech balance
the game showed. They are `group:'ch'` with ids 60/61 because they are part of step 1, and
`sanitizeTune` keeps them only on top of a MEAS. NAT BAL reading and only as whole rows: a
balance without the springs it was read on measures nothing. What travels is the readings,
not their result. The car's tyre Hz and a refined natural are derived from them on read
(`tyreFitOf`, see [PHYSICS.md](PHYSICS.md#per-car-tyre-stiffness-spring-splits)), so a reader
always fits them against the reading that came with them and they cannot go stale against
it. A code without these ids decodes to no splits, which means `TYRE_HZ`, so every older code
decodes unchanged. An app older than them skips them as unknown ids and displays the code on
the default tyre.

Id 122 (`measuredArbTyreHz`) is the third fingerprint a measured ARB scale carries, next to
ids 75/76. The scale is fitted through the car's tyre, so `arbTyreStale` flags it RE-MEASURE
once `tyreHzOf` has moved from this value by more than `TYRE_HZ_STALE_TOL` (0.05 Hz). Absent
or null means the scale was fitted on `TYRE_HZ`, true of every scale from before the id, so
those are flagged only once splits are added. `sanitizeTune` nulls it unless id 73 is on.

Ids 98–115 are BeamNG display fields, `group:'ch'` like 58/59 and 68/69 because they describe
the car rather than the tune: the damper's own motion ratio, and JBEAM ADJUST, the car's jbeam
expression between the menu value and the physics (`actual = menu × scale + offset`, one scale
and one offset for each of Spring, Arb, Bump and Reb, front and rear). Two things to keep:

- **0 is a sentinel in 98/99, not a ratio.** It means SAME: the damper follows the spring's
  Motion Ratio (`dampMr`). It is the default, so a code from before these ids, or one that never
  set them, prints exactly the damping it did. A default of 1.0 instead would change the damping
  of every tune with a spring Motion Ratio other than 1. `sanitizeTune` holds it to 0.2 or more and
  then restores 0 for a 0, missing, junk or negative value.
- **The identity (scale 1, offset 0) is the default for 100–115**, so it is never written and an
  older code decodes to unadjusted output. Offsets keep the jbeam's own sign: `- 1000` is −1000.

Ids 91–95 carry the alignment as **intent**, not angles: offsets that the reader's own AUTO
recommendation takes on top. Like the BRAKES shift (id 80), a code lands on the reader's car
as that car's recommendation plus the sender's preference. A sender in MANUAL doesn't send
MANUAL: `alignDrOut` translates the MANUAL values to the offsets that bring the sender's AUTO
closest to them (exact within the game's span: the slider ranges no longer bound an offset), and those go out. An older app clamps an offset past its slider range to that range's end. They ride their own
ALIGNMENT part, and applying it puts the reader in AUTO (`mergeTune`). An app older than these
ids skips them and shows plain AUTO.

Id 127 is the dynamic camber target AUTO aims at and the balance bar grades against. Its default
is null, meaning the applied base's own (`CAMBER_TARGET_BY_BUILD`; id 137, else 19), so a tune that never
set it writes no 127 and every code from before it prints as it did: no version bump. A set target
is an absolute angle and travels in the ALIGNMENT part. An app older than 127 skips it and prints the
build's camber, as with 91–95. Beginner aims at the applied base's default whatever 127 says.

Id 137 says whose alignment the offsets and AUTO start from: the baseline, or the build whose
suggestion was applied ([ALIGNMENT.md](ALIGNMENT.md)). It is written even at its default, like 128: a code
without it is from before the field and printed its build's alignment, so `decodeTune` reads the base from
id 19. That happens before the parts are picked, so taking ALIGNMENT without DRIVETRAIN still lands on the
sender's. An app older than 137 skips it and prints the build's alignment.

Id 124 is a target, like `rideBottomG` (123): a code carries the drop the sender wanted
caught, and bump ζ re-solves against the reader's Hz and ride heights. Because the drop is a
% of ride height, the solved ζ depends only on the reader's BOTTOM G's and that %.

**Id 84 (now retired) was the one deliberate reuse.** It first shipped as `landingDrop` in metres and was
live for about half an hour before becoming `landingPct`. The owner chose to reuse the id
rather than retire it, judging that no codes from that window were in circulation. A stray
one decodes its metres value (0.02–1.50) as a % and clamps to the 10% floor: a valid, softer
tune, not an error. The key was renamed too, so a locally saved `landingDrop` is ignored and
falls back to the default. Do not take this as precedent: every other id stays retired. Its mode, `landing`,
is index 2 of `DAMPING_MODE_DEC` (id 11), appended the same way `beamng` was appended to id
10: an older client decodes it to nothing and `sanitizeTune` falls back to `ratio`.

Id 80 is new, not a revival: the brake fields pruned in the v1 sparse-table redesign
(`brakeManual`/`brakeBias`/`brakePressure`) were never individually numbered. It stores a
shift, not a bias, so a code carries the sender's intent and lands on the reader's car as
that car's recommendation plus the shift. It rides with the DRIVETRAIN part.

Id 89 is a fact about the car, not an intent: the sender had no race brakes. A code with it lands
on the reader as STOCK whatever their own brakes are, which is right for the same car and easy to
switch back for another; BEG ignores it, as it ignores the shift. An older client skips the id
and reads RACE, with the sender's kept bias settings.

Ids 81–83 follow the same reasoning: they carry the Centre, the Decel and the ENTRY target,
never a resolved bias, so a GRIP or ENTRY code lands on the reader's car as that car's own
solve. INT reads a `grip` or `entry` Centre as REC, as BEG ignores the shift.

Id 77 is the complexity tier (`BEG`/`INT`/`PRO`) the code was written in. It is the
first field in the `meta` group, and, like id 85 after it, not an input to any solve
— nothing reads it back into the tune. It records how much of the tune was hand-set
versus left to the lower tiers' automatic modes, and it is **shown, never applied**:
switching tier runs the BEG/INT fallback effects, which rewrite `arbBalMode` and
`rearHzMode`, and `canAccessMode` can lock a tier outright, so applying a sender's
tier could both rewrite the tune being loaded and demand a tier the reader cannot
reach.

`DEF_META.tier` is `null`, which `TIER_ENC` cannot encode. That is deliberate: the
encoder's "skip anything still at its default" test can therefore never fire for a
real tier, so every new code carries id 77 — including `beginner`, which encodes to
`0` and would otherwise be indistinguishable from an omitted field. Codes written
before id 77 existed simply lack it and decode to `null`, which the UI reads as
"not recorded" rather than guessing a tier.

Ids 86/87 give the bump stroke its own Damping Balance Mode and bias (BUMP BALANCE).
`bumpBalMode`'s default, `same`, is the behaviour every code before id 86 had: bump
split with `dampBalMode` (62) and `dampingBias` (33). So an old code carries neither id
and decodes unchanged, and a new code whose bump follows rebound omits both. Id 87 is
kept even while 86 is `same`, so switching back to a mode restores the bias the sender
had set. Both live in the `damp` part.

Id 85 is the second `meta` field: which groups the sender ticked under INCLUDE on COPY
CODE, as a `CARRY_BIT` mask (`ch` 1, `fe` 2, `dr` 4). SHARE's COPY CODE always sets the `ch`
bit: the chassis is the reference LOAD CODE solves the sender's tune on, to match modes to the
reader's car, so INCLUDE offers only FEEL and DRIVETRAIN. A code without the `ch` bit (written
before that, or by a garage build with no `madeOn`) loads as an old code, with no matching. `encodeTune` always writes all
three groups, filling an unticked one with its defaults, so before id 85 a reader could
not tell "the sender left FEEL out" from "the sender's FEEL is the default one" — and
LOAD CODE opens with every part ticked, so APPLY reset the reader's own values to
defaults and the picker labelled them "from the code". The garage's COPY CODE (`recordCode`)
writes the mask from what the record holds. A build sends the chassis it was made on (`madeOn`)
with all three bits, so a code from the garage is matched like one from SHARE; a build without
`madeOn` (a v2 build-only entry) sends `fe` and `dr` only, an old code. A car sends its chassis
with its newest build **made on that chassis** (`madeOn` equal to the car's `ch`), all three bits,
or its chassis alone (`ch` only) when it has none: after UPDATE CAR, or a MOVE of a build from
elsewhere, the newest build may be made on another chassis, and the receiver would match it as
if it had been made on this one.
Each payload is filled from its defaults first (`{...DEF_DR, ...build.dr}`), so a field the record
predates goes out as its default (omitted) rather than as `id:undefined`.

LOAD CODE's TO GARAGE saves the merged tune (what APPLY SELECTED would leave) into the garage
(`importAsRecords`): with CHASSIS ticked, a new car from the code's chassis, holding the build when
a feel or drivetrain part was ticked; without, a build under BUILDS. The build is made on the merged
chassis — the one its matched modes were solved for. It never changes the car you're on.

`DEF_META.carries` is `null`, meaning every group, and `encodeTune` writes `null` when
the mask is 7. So a whole-tune code carries no id 85 and reads exactly as every code
before it did. `carriesOf` reads anything that is not an integer 0–7 as 7. On LOAD
CODE, `carriedSel(importSel, carries)` is the selection APPLY, TO GARAGE and the ARB
units warning use: a part the code does not carry is shown disabled ("Not in this
code") and counts as unticked. `importSel` itself is never moved, so the next code that
does carry the part gets the reader's tick back. A SHARE code is never empty, since the
chassis always goes.

`decodeTune` returns `meta` as a fourth key beside `ch`/`fe`/`dr`. `sanitizeTune`
takes only the three tune groups, so the extra key is inert for callers that do not
ask for it.

Ids 63/123 are the Ride Stiffness slider's BOTTOM G's mode (a target
vertical-g bottom-out load factor, alternative to entering Hz directly — see
[PHYSICS.md](PHYSICS.md#bottom-gs-stiffness-mode)). `rideBottomG` is
intentionally a *stored target*: it's meant to actively re-solve
`rideStiffness` (id 7) against whatever chassis it's applied to, not just
describe how the sender arrived at their number.

Ids 68/69 (`arbMotionRatioF`/`arbMotionRatioR`) are the anti-roll bar's drop-link
arm as a fraction of track. They are deliberately separate from the spring/damper
motion ratio (ids 58/59): the spring mount and the drop link are independent
geometry, so one value cannot stand for both. Like ids 58/59 they are display-only
— they scale the N/m the ARB rows print and the MAN-mode entry that inverts it, and
never reach the solve — so a code carrying them describes the same tune to a
recipient whose own ratio differs, just printed against their geometry.

Ids 65/66 (`rideHeightF`/`rideHeightR`) are `group:'ch'` — see the
semantic-changes note below for why they moved from excluded to codec fields.

Ids 58/59 are `group:'ch'` because a motion ratio describes the car's suspension
geometry, so it travels with a chassis entry rather than a tune — same reasoning
as id 18 (`layout`). They are display-only (physical-unit game modes divide the
shown rate by `mr²`) and inert in the Forza modes, but they still belong in the
codec so a shared BeamNG tune reproduces the numbers the sender saw.

Ids 60/61 (`useMeasuredNatBal`/`measuredNatBal`) are `group:'ch'` for the same
reason. They used to be excluded from the codec entirely (see the removed note
below) until it became clear that exclusion was actively wrong: `arbBalTarget`
(id 40) and `arbBalDelta` (id 54) both store *deltas* from a natural the reading
feeds — `natDisplayOf(ch)` and `gripNeutralOf(ch, gameMode, K)` — so if the measured-override baseline itself doesn't
travel, a receiver decoding with `useMeasuredNatBal` defaulted to `false`
silently re-expands the sender's delta against a different (geometry-only)
baseline — producing a different absolute Mech Balance Target than the sender
actually tuned toward. See the semantic-change note below.

Id 53 (`arbBalTargetMode`) grew from two values to four, then five. Index 0 was stored as `'manual'`
and always meant an offset from natural, so it is now `'natural'` and keeps index 0; GRIP
keeps 1; RANGE (2) and MANUAL (3, stored as `'abs'`) are new. The name `manual` could not be
reused for the new raw-target mode: persisted state skips `sanitizeTune`, so an old
`'manual'` in localStorage has to go on meaning NATURAL, and `balTargetModeOf` reads it that
way. The encoder keeps `manual:0` as an alias for that stored value. Older readers decode 2
or 3 to their own default. MANUAL's target is id 79 (`arbBalAbs`), an absolute mech balance
rather than a delta, so unlike ids 40 and 54 it does not depend on the reader's natural.
RANGE reuses id 54 (`arbBalDelta`) as its offset from the middle of the Balance Guide RANGE.

PHASE (4) came later and also reuses id 54, as its offset from PHASE TARGET. Its EXIT Load is
id 88 (`phaseExitG`, g of drive, 0.05..0.60, default 0.2), omitted at the default like any
field. A reader older than PHASE has no index 4, so it falls back to NATURAL and takes its target from
id 40 instead: the same fallback 2 and 3 had. PHASE also reads the brake bias and drive split, which travel
in the `dr` part; a code without it is solved against the receiver's own brakes and diff.

Id 72 (`measuredNatBalHz`) travels with ids 60/61: the tyre-series balance
display's equal-Hz natural moves slightly with Hz, so a MEASURE NAT BAL reading
only anchors correctly at the Hz it was taken. Absent (older codes) means 2.5.

Ids 73/74 (`useMeasuredArbClick`/`measuredArbClick`) are `group:'ch'` like
60/61: a calibration of this car's Forza ARB slider. A shared build's ARB clicks
only mean the sender's stiffness against the sender's scale, so it travels with
the chassis.

Id 90 (`measuredArbClickR`) is the rear axle's click scale, set only when MEASURE
ARB's four readings found the axles differ (see [PHYSICS.md](PHYSICS.md), "ARB
click scale"). With id 90 set, id 74 is the front scale; without it, id 74 is the
scale for both axles, exactly as before id 90 existed. So every older code decodes
unchanged, and a one-scale car never emits the id at all. The front keeps the
unsuffixed `measuredArbClick` key rather than being renamed `…F`: it is persisted
and shared, and for every value already stored it still means what it meant.
`sanitizeTune` nulls id 90 unless id 73 is on and id 74 is set — a rear scale with
no front one is a split of nothing.

An app older than id 90 skips it as an unknown id and runs the front scale on both
axles. That reads a split car's rear bars at the front's stiffness, off by the
front/rear ratio. Readers on the hosted page are always current, so this only
bites a stale cached copy; the alternative, storing a pooled scale in id 74 for old
readers, would have made id 74 mean something different on new codes than on old
ones.

Ids 75/76 (`measuredArbNat`/`measuredArbNatHz`) record the MEAS. NAT BAL and Hz a
click scale was measured against. `arbScaleStale` flags the scale (RE-MEASURE)
when the chassis's current reading differs. Absent (older codes, scales applied
before these ids) means unknown and is never flagged.

Id 78 (`measuredNatBalRef`) is the same idea one level up: the model's own
prediction — `natGeomOf(ch) + tireCorrOf(ch)`, the geometry estimate plus the
tyre-width term — at the moment the MEAS. NAT BAL reading was taken. That is
exactly the quantity the reading replaces, so `natBalStale` is one subtraction
against the live prediction. It travels with the chassis because the prediction is
a property of the chassis, and a reading without its reference would arrive
permanently unflaggable.

`NAT_BAL_STALE_TOL` is **0.01**, the resolution the reading is entered and shown
at: a predicted-balance move smaller than that cannot be distinguished from the
precision of the measurement it would invalidate. Exact equality is right for
75/76 because those compare two stored readings; 78 compares against a live
floating-point model that any weight edit perturbs. Absent (older codes, readings
taken before this id) means unknown and is never flagged.

## Parts — how a decoded code is applied

A code is **staged, not applied**. Decoding produces a `pending` tune that nothing on
screen reads; the SHARE panel's LOAD CODE tab shows a tickbox per part and only
APPLY SELECTED (or DISCARD) resolves it. `SHARE_PARTS` / `mergeTune` / `partDiffers`
in `index.html` are the whole mechanism, and they sit beside `encodeTune`/`decodeTune`
as pure functions — no React, no DOM — so `tests-share.js` can reach them.

**Parts are not part of the wire format.** A code still carries every field, at the
same ids, under the same version. Which of them reach the live tune is the reader's
choice, decided after the code is read.

| Part | Group | Fields |
|---|---|---|
| `ch` (CHASSIS) | `ch` | weight, frontBias, wheelbase, cgHeight, trackF, trackR, layout, tyreF, tyreR, rideHeightF, rideHeightR, motionRatioF, motionRatioR, arbMotionRatioF, arbMotionRatioR, damperMotionRatioF, damperMotionRatioR, jbScaleSpringF, jbOffsetSpringF, jbScaleSpringR, jbOffsetSpringR, jbScaleArbF, jbOffsetArbF, jbScaleArbR, jbOffsetArbR, jbScaleBumpF, jbOffsetBumpF, jbScaleBumpR, jbOffsetBumpR, jbScaleRebF, jbOffsetRebF, jbScaleRebR, jbOffsetRebR, useMeasuredNatBal, measuredNatBal, measuredNatBalHz, measuredNatBalRef, measuredTyreHzF1, measuredTyreHzR1, measuredTyreBal1, measuredTyreHzF2, measuredTyreHzR2, measuredTyreBal2, useMeasuredArbClick, measuredArbClick, measuredArbClickR, measuredArbNat, measuredArbNatHz, measuredArbTyreHz |
| `ride` (SPRINGS) | `fe` | rideStiffness, rideStiffMode, rideBottomG, rideManF, rideManR, rideRef, rearHzMode, rearHzMan, rearHzMult, gameMode, targetSpeed |
| `damp` (DAMPERS) | `fe` | dampingMode, dampCharMode, dampBalMode, dampingBias, bumpBalMode, bumpDampingBias, reboundZeta, bumpRatio, bumpZeta, landingPct, settleTarget, settleBias, settleMode, rebManF, rebManR, bumpManF, bumpManR |
| `arb` (ARB) | `fe` | arbBias, arbMode, arbTargetRollMan, arbShareMan, arbBasicMan, arbAutoOffset, arbWheelMan, arbBalMode, arbBalTarget, arbBalTargetMode, arbBalDelta, arbBalAbs, phaseExitG, arbManF, arbManR, arbSplitOpposite, arbNeutralEqual, springShare, springShareAuto |
| `dr` (DRIVETRAIN) | `dr` | buildType, diffType, diffManual, diffSplitMode, diffExitTarget, diffBiasEntry, diffBiasExit, diffFrontExitBias, diffAccel, diffDecel, diffFrontAccel, diffFrontDecel, diffRearAccel, diffRearDecel, diffCenter, diffCenterOfs, brakeStock, brakeBiasShift, brakeCentre, brakeDecel, brakeEntryTarget |
| `align` (ALIGNMENT) | `dr` | alignOfsCamberF, alignOfsCamberR, alignOfsToeF, alignOfsToeR, alignOfsCaster, alignCamberTarget, alignAuto, alignRestTarget, alignBase — applying it also sets the reader's `alignManual` to false |
| `tier` (TIER) | `meta` | tier — **`applies:false`**: listed so the reader sees what the code records, never merged |
| `carries` (CARRIES) | `meta` | carries — **`applies:false`**: decides which of the parts above can be ticked at all (`partCarried` / `carriedSel`), never merged or shown as a row |

> **Rule: every codec field belongs to exactly one part.** A field added to
> `CODEC_FIELDS` without a part fails `tests-share.js` (coverage), and a field named in
> two parts fails it too (disjointness). The tyre sub-fields (ids 34–39) count as their
> container keys `ch.tyreF` / `ch.tyreR`.

**Why this split.** `ch` and `dr` are the codec's own groups and split no further — a
chassis is one car, a drivetrain is one build. `fe` is split three ways because it is
the only group where a reader plausibly wants half of it: springs, dampers and bars are
the three things tuners trade separately, and they are the three sections the sidebar
already shows. The split also keeps every `sanitizeTune` migration inside a single
part, so no partial apply can land half of one:

- ids 48/49 (`settleBias`/`settleMode`) → `dampBalMode` + `dampingBias` is entirely
  within `damp`. Those two ids are decode-only and have no `DEF_FE` entry; they are
  still part members, and `tests-share.js` names them as the only keys allowed to lack
  a default.
- id 41's `arbBalMode:'man'` → `arbBalMode:'manual'` + `arbMode:'man'` is entirely
  within `arb`.

Two judgement calls inside `fe`:

- **`gameMode` and `targetSpeed` ride with `ride`.** `targetSpeed` feeds nothing but the
  flat-ride rear-Hz solve, and `gameMode` picks the limits and units the frequency solve
  is expressed in. Neither is a damper or a bar setting.
- **`springShare`/`springShareAuto` ride with `arb`.** The SHARE % slider splits roll
  stiffness between springs and bars, lives in the ARB section, and is meaningless
  without the `arbMode` it qualifies.

**`meta.tier` rides with nothing.** It is a part so that coverage stays total, but it is
marked `applies:false`: no tickbox, and `mergeTune` never writes it. Applying a sender's
tier would rewrite the tune being loaded (switching tier runs the BEG/INT fallback
effects) and could demand a tier the reader cannot reach — see id 77 above. It is shown
in the picker as a line of text, which is the same "shown, never applied" contract the
field has always had.

### Matching — what LOAD CODE does with SPRINGS, ARB and DAMPERS

The parts still decide *which fields* are taken. For a code with id 85's `ch` and `fe` bits, LOAD
CODE also decides *which mode* each taken part lands in (`matchCode` / `mergeMatched`, under
`── Share mode matching ──`): it solves the code on the sender's chassis, reads what the tune did
(front Hz, Hz ratio, bar share, balance offset, ζ and splits), and lists every mode the reader can
run, set to hit those on the reader's car. Each pick other than AS SENT is a patch applied after
`mergeTune`, in dependency order. A mode the sender's MANUAL left unused, sent as a
stand-in for older versions, is never listed as AS SENT (`MATCH_SELECTORS`' `hiddenBy`), and a MANUAL
pick writes the mode and its pair (131–136). The row MAN bars leave unused isn't listed as AS SENT either: it holds
the sender's own mode, but one that did nothing on their car. With every pick AS SENT the result is `mergeTune`'s, except
for the game rule:

- **The reader keeps their game** unless CHASSIS and SPRINGS are both ticked (then the sender's car
  arrives as sent, game included). The code's MAN bars (ids 46/47) are converted from the sender's
  game into the reader's with `crossArbUnits`, on the chassis the bars land on (the code's when
  CHASSIS is ticked, the reader's otherwise), and its MANUAL dampers (133–136) with `crossDampUnits`.
  This applies to every code, old ones included.
- **A code without the `ch` bit is an old code:** no matching, the plain picker (a garage COPY CODE
  of a build with no `madeOn`, or a SHARE code from before SHARE always wrote the chassis whose CHASSIS
  was unticked). Without `fe`, or at Beginner, there is nothing to match either.
- **A code with no id 85 at all is matched.** Mask 7 is written as no id 85, so today's code with
  FEEL and DRIVETRAIN ticked has none, and neither has a v1–v4 code from before id 85. The two
  cannot be told apart, and both carry their chassis. A code from before id 85 whose sender
  unticked CHASSIS carries the default chassis and is matched on it; its AS SENT, the default
  pick, is still exactly the code.

Nothing about the match is in the code or stored: it is worked out on read, from fields every code
already has. `mergeTune` itself is unchanged, because the BeamNG helper's `solveCode` relies on
SPRINGS bringing `gameMode` with it. The picker's words are in
[HINTS.md](HINTS.md#load-code-matching).

## Integrity — the `~` checksum

A code has no length marker, `atob` accepts unpadded input, and unknown or broken pairs
are skipped, so before the checksum a code cut short in transit decoded without complaint:
the cut fields fell back to their defaults, or a number cut mid-digit (`12:95` → `12:9`)
was clamped. Every code now carries `~sum` as its **second** pair, right after the
version: `codecSum` (32-bit FNV-1a, base 36) of everything after it.

- **Second, not last**, so a cut can never remove the checksum and leave something that
  passes for a legacy code. A cut anywhere fails the comparison.
- **Not an id.** It describes the string, not the tune, and ids are permanent. An older
  client skips it as it skips any pair without a `:`.
- **Legacy codes** (no `~` pair) are accepted unchecked, as before. The one exception is a
  code with nothing after its version (`2` or `2|`), which is what a new code cut down to
  its version looks like. The only legacy code that ever read that way was an all-default
  tune with no recorded tier, which carried nothing.
- Errors `decodeTune` raises on purpose carry `codec:true` (`codecError`), so `stageCode`
  shows their own wording: DNA code, outdated version, damaged or cut short. Anything
  else gets the generic "Invalid code — make sure you pasted the full string."

DNA codes carry the same checksum under the same rules — see
[The DNA codec](#the-dna-codec--a-second-separate-code). `codecSum` and `codecError` are
declared with the DNA codec, which sits earlier in `index.html`, and both codecs use them.

## Links (`#t=`)

COPY LINK is COPY CODE's output wrapped in `location.origin + location.pathname + '#t=' +
encodeURIComponent(code)`. Opening such a link **stages** the code exactly as pasting it
does — the SHARE panel opens on LOAD CODE with the parts picker showing the link's
values, and nothing moves until APPLY SELECTED. The hash is cleared with
`history.replaceState` immediately after it is read, so a reload cannot restage an old
link over edits made since. The same reader also runs on `hashchange`: a link opened in a
tab that already shows SUSP.OS (pasted into its address bar) is a same-document
navigation with no reload, and used to do nothing at all. Nothing about the link is persisted; see
[PERSISTENCE.md](PERSISTENCE.md).

Pasting a whole link into the LOAD CODE box works too: everything after `#t=` is read as
the code.

Both paths decode through `safeDecodeURI`, not bare `decodeURIComponent`: a link whose
`%`-escapes were cut in transit falls back to its raw text and fails as an ordinary
"Invalid code", rather than throwing.

## Retired — never reuse

- **70/71** — `useMeasuredArbScale`/`measuredArbScale`. MEASURE ARB's click
  scale as first shipped, fitted without the tyre-series term, so a value means
  about half what ids 73/74 mean. Removed from `CODEC_FIELDS`, so decoding skips
  them as unknown ids and `sanitizeTune` does not carry the old keys over: read as
  the new scale they would halve every bar. The user re-measures.

- **45** — `diffComplement`, MATCH CHASSIS. It biased the AUTO diff intents by the Mech Balance
  Target's gap from natural while the springs and bars were already solving to that target, so
  it pushed the car past it. Removed from `CODEC_FIELDS`, so decoding skips it as unknown and a
  code that carried it loads without the bias; `sanitizeTune` does not carry the key over.
  POWER SPLIT's SOLVE EXIT (ids 96/97) took over its job for AWD.

- **64/84** — `rideBottomG`/`landingPct` in the travel model before codec v3, which
  bottomed an axle when *total* sag from the unloaded spring reached its ride height,
  counting static sag twice. Their values mean something else in the static model, so
  they moved to 123/124 rather than change meaning in place. Never written; a v1/v2
  code's 64/84 are read through `CODEC_LEGACY_FE` and converted (see Version), and a
  v3 code ignores them. The conversion keeps every printed tune except EQUAL CATCH's
  non-reference axle, and, on a FRONT reference at a drop small enough that the rear
  catches it at the 1% ζ floor, the front too (the floor scales both drops;
  `tests-share.js` lists these). A converted drop past LANDING's 600% ceiling clamps
  there and its bump softens: tall ride heights with large old drops (KNOWN_ISSUES).

(No other field has been deleted since the codec's v1 sparse-table redesign;
ids that predate it were never individually numbered.)

## Extending an enum (id 10 / `gameMode`, and the general rule)

Appending a value to an existing enum needs **no version bump**, because three
independent mechanisms already make it safe:

1. `encodeTune` omits any field still at its default, so a `horizon` code carries
   no `10:` pair at all. Only non-default modes emit one.
2. `decodeTune` ignores ids it doesn't recognise and pre-fills defaults first.
3. `sanitizeTune` gates the result through `GAME_MODE_DEC.includes(...)`, so an
   out-of-range index falls back to `horizon`.

`gameMode` gained `beamng:2` for the physical-unit output mode. An older client
handed a `10:2` code decodes it to `horizon` rather than throwing — verified, not
assumed. The same reasoning applies to any future enum append.

Id 19 (`buildType`) gained `race:6`, appended, for the RACE build (a race car on slicks and aero;
TRACK became a road car on a circuit). `track` keeps index 1, so a saved or shared TRACK tune reads
as before. An older app, or a BeamNG helper not yet re-synced, handed a `19:6` code reads it
through `sanitizeTune`'s `BUILD_DEC.includes(...)` as STREET: the springs, dampers and bars in the
code are unchanged, but the alignment, diff, brake and Balance Guide band it recommends are
STREET's, not RACE's.

Id 62 (`dampBalMode`) gained `least:4`, appended, for LEAST ROCK. An older app reads a `62:4` code as STANDARD with
the code's own Damping Bias, so the axle Ride Ref. doesn't set gets STANDARD's split, up to about 23% off.

### MANUAL springs and dampers, and older versions

`man` was appended to ids 11, 51 and 63 with no version bump. An app from before it skips ids 131–136,
reads the unknown index as the default, and so runs HZ, CHARACTER and BUMP RATIO on whatever those
modes last held. To give it a close tune instead of a stale one, `encodeTune` overwrites those modes'
fields for each group on MANUAL (`manualEquivalents`, solved on the code's own chassis and build type,
rounded to 0.001); a code with no MANUAL mode on is unchanged.

| MANUAL group | Fields sent as the tune's equivalents |
|---|---|
| Springs | `rideStiffness`, `rearHzMult`, `rearHzMan`; `rearHzMode` as `multiplier` and `arbBalMode` `coSolve` as `weight`, since an older version would solve the springs again with them. INDEPENDENT is sent as it is, except on Ride Ref. SHARED, where it runs FLAT RIDE |
| Rebound | `reboundZeta`, `dampingBias` under the stored Damping Balance Mode. On Ride Ref. SHARED, `dampBalMode` `sync` or `hybrid` is sent as `standard` with STANDARD's bias: neither can put both axles past critical damping there. `least` is sent as `standard` on any Ride Ref., as an older version reads it so |
| Bump | `bumpRatio`, `bumpZeta`, and `bumpDampingBias` when Bump Balance has a mode of its own; `bumpBalMode` `sync` or `hybrid` on SHARED is sent as `standard` the same way, and `catch` on any Ride Ref.: BUMP RATIO runs EQUAL CATCH as SAME, which would lose the typed split. SAME itself is sent as it is, with no bias, so an older version splits the bump as it splits rebound |

So a code from a MANUAL tune does not carry the sender's stored values of those fields. This version
prints the same tune either way. They cannot always be exact for the older one: springs outside
0.5–6 Hz, a damper split past the mode's reach (2:1 under STANDARD), bump above rebound, bump split
unlike rebound with Bump Balance on SAME, or an axle on the 200% ζ ceiling land as near as the mode
goes. Solved rebound at the click ceiling is no such case: `bumpRatio` is taken from the rebound ζ before
the pair is scaled down, as BUMP RATIO takes it. EQUAL FORCE on SHARED lands
near the pair, not on it: the split is held, but both axles read firmer by the arithmetic over the
geometric mean of the axles' mass × Hz (13% where one is 2.7 times the other).

`sanitizeTune` holds the values to what the code's own game runs (springs at least 1, dampers 1 to the
click ceiling, at least 1 in BeamNG), reads anything that is not a number as `null`, and turns a MANUAL
mode without both its values into its default (`repairManual`).

### ids 46/47 (`arbManF`/`arbManR`) and 133–136 have units that follow id 10

Everything else the codec carries means the same thing in every game mode. The typed
dampers (133–136, `rebMan{F,R}` / `bumpMan{F,R}`) are clicks in a click mode and N/m/s at the
wheel in a physical one, 1 click to 1,000 N/m/s (`crossDampUnits`, called wherever `crossArbUnits`
is: they convert whether or not their mode is on); the typed springs (131/132) are lb/in at the wheel
in every mode. The rest of this note is the bars: they are **Forza clicks** (1..that mode's ceiling) when `gameMode` is
a click mode, and **roll stiffness** when it is a physical one. The game-mode
selector converts between the two by each axle's `arbClickRsOf(ch, axle)` — its click
scale times its own track² (`crossArbUnits`), so
20 clicks becomes roughly 26,000 on a default chassis. A load never converts: a code
brings its bars in its own mode's units, except that ticking SPRINGS (which carries
`gameMode`) without ARB converts the reader's own bars the way the selector would.

`sanitizeTune` therefore resolves `gameMode` **before** clamping them, and picks
bounds from it: `1..GAME_LIMITS[mode].arb` in a click one, and in a physical mode
`0` up, with no ceiling. The MAN entry field shows BeamNG's menu N/m with no ceiling either
(`ARB_MAN_LIN_MAX` is `Infinity`: BeamNG has none), while the code stores N·m/rad
(`k·track²·amr²/2`, `k` the rate at the bar after JBEAM ADJUST). A code can therefore carry
anything the UI can type. (Until December 2026 the field stopped at 200000 N/m and the stored
ceiling, `ARB_MAN_STORED_MAX`, was that at the widest track, ratio and adjust the UI allowed.)

It did not always. A hardcoded `1..65` clamp — Horizon's ceiling, applied to every
mode — crushed every shared BeamNG MAN tune to 65 and let a MOTORSPORT code keep a
value above its real 40-click limit. See [HISTORY.md](HISTORY.md).

**A consequence worth knowing when editing `SHARE_PARTS`:** `gameMode` rides with
`ride`, ids 46/47 ride with `arb` and 133–136 with `damp`, so neither part is self-describing —
taking one alone from a code written in a different kind of mode would import numbers
in the wrong units. The split is unchanged; LOAD CODE lands the code in the reader's
game first and converts the code's MAN bars and MANUAL dampers (`matchIncoming`,
see [Matching](#matching--what-load-code-does-with-springs-arb-and-dampers)), so the
combination that bit (the `arbUnitClash` warning) no longer arises in the picker. If
you move either field between parts, that conversion is what to revisit. See
[KNOWN_ISSUES.md](KNOWN_ISSUES.md).

**Enum indices are as permanent as ids.** Renumbering `GAME_MODE_DEC` would
silently reinterpret every code already in circulation. Append only.

The full index registry, which is what "append only" is a promise about. Every
value below is load-bearing at the position shown: a share code stores the index,
never the string, so moving one reinterprets codes already in the wild.
`tests-docs.js` checks that each of these values is written somewhere in `docs/`
as a quoted or backticked literal, so a newly appended value cannot slip in
undocumented.

| Array | Index → value |
|---|---|
| `DIFF_TYPE_DEC` | 0 `race` · 1 `sport` · 2 `rally` · 3 `offroad` · 4 `drift` |
| `GAME_MODE_DEC` | 0 `horizon` · 1 `motorsport` · 2 `beamng` |
| `DAMPING_MODE_DEC` | 0 `ratio` · 1 `independent` · 2 `landing` · 3 `man` |
| `REAR_HZ_MODE_DEC` | 0 `flatRide` · 1 `independent` · 2 `multiplier` · 3 `mech` · 4 `shared` |
| `ARB_MODE_DEC` | 0 `auto` · 1 `roll` · 2 `share` · 3 `auto` · 4 `man` · 5 `basic` · 6 `wheel` (UI: 1-WHEEL %) |
| `ARB_BAL_MODE_DEC` | 0 `weight` · 1 `mech` · 2 `coSolve` · 3 `man` · 4 `neutral` · 5 `chassis` · 6 `manual` |
| `RIDE_REF_DEC` | 0 `front` · 1 `rear` · 2 `shared` |
| `DAMP_BAL_MODE_DEC` | 0 `standard` · 1 `sync` · 2 `neutral` · 3 `hybrid` · 4 `least` (UI: five peer buttons — STANDARD, TIME SYNC (`sync`), HYBRID, EQUAL FORCE (`neutral`), LEAST ROCK (`least`)) |
| `LAYOUT_DEC` | 0 `FWD` · 1 `RWD` · 2 `AWD` |
| `BUILD_DEC` | 0 `street` · 1 `track` · 2 `drift` · 3 `rally` · 4 `offroad` · 5 `drag` · 6 `race` |
| `ALIGN_AUTO_DEC` | 0 `corner` · 1 `terrain` |
| `ALIGN_BASE_DEC` | 0 `baseline` · 1 `street` · 2 `track` · 3 `race` · 4 `drift` · 5 `rally` · 6 `offroad` · 7 `drag` |
| `TIER_DEC` | 0 `beginner` · 1 `intermediate` · 2 `pro` (UI labels: BEG / INT / PRO) |
| `BUMP_BAL_MODE_DEC` | 0 `same` · 1 `standard` · 2 `sync` · 3 `neutral` · 4 `hybrid` · 5 `catch` (UI: SAME, STANDARD, TIME SYNC, HYBRID, EQUAL FORCE, EQUAL CATCH — the last offered only under BUMP MODE LANDING, and read as `same` under any other) |
| `BRAKE_CENTRE_DEC` | 0 `rec` · 1 `grip` · 2 `entry` (UI labels: REC / GRIP / ENTRY) |

`ARB_MODE_DEC` carries `auto` twice on purpose — index 3 is a retired `balance`
value decoding to `auto` rather than throwing. (`ALIGN_MODE_DEC`, the old alignment-mode
list, was never a codec enum and is gone; `migrateLegacyAl` reads the old strings directly.)

## Notes on semantic changes (id kept, meaning changed)

Changing what a raw number *means* without changing its `id`/`group`/`key`
is technically safe for the codec (it just moves bytes), but it silently
reinterprets old codes under new rules. Two examples so far:

- **id 18 (`layout`)** — moved from `group:'dr'` to `group:'ch'` so it would save
  and load with the chassis rather than the tune. (At the time those were two
  separate systems, Garage and My Builds; they have since merged into one garage
  where an entry can carry either or both — but the grouping still decides which
  payload `layout` travels in, so the move stands. See
  [PERSISTENCE.md](PERSISTENCE.md).) Old codes still decode correctly (the wire
  value is unchanged, only which in-memory object it's written into changed).
- **id 40 (`arbBalTarget`)** — changed from an absolute mech-balance value
  (0.20-0.90) to a delta from `naturalMechBalanceOf(ch)`. Old codes/saved
  builds with an explicit (non-default) target will be reinterpreted under
  the new delta semantics and will likely need re-tuning. (The natural it is a delta from
  is now `natDisplayOf(ch, gameMode)` — see the next bullet.)
- **id 40 (`arbBalTarget`) again — the natural became display space.** The delta used to be
  taken from `naturalMechBalanceOf(ch)`, which was geometry on an unmeasured car and the
  display reading on a measured one. It is now `natDisplayOf(ch, gameMode)` in both cases.
  The wire value is unchanged and nothing was migrated: measured builds resolve to exactly
  the same target, unmeasured ones move by up to ~0.024 on staggered tyres (inside the
  geometry estimate's own error). GRIP's `arbBalDelta` (id 54) moved only on measured,
  staggered cars, by ~0.011, because `gripNeutralOf` now takes `natRsOf`. See
  [HISTORY.md](HISTORY.md).
- **id 54 (`arbBalDelta`) — the GRIP reference became grip-neutral.** It was an offset from
  `1 − natGripBalance`, a mirror of the natural's grip reading that missed neutral by up to
  0.064 in grip balance. It is now an offset from `gripNeutralOf`, the mech balance at which the
  grip model reads exactly 0.5 — in the Forza modes taken at the tune's own roll stiffness. The
  wire value is unchanged and nothing was migrated; a shared GRIP tune on a staggered or measured
  car resolves to a different absolute target than it did. See [HISTORY.md](HISTORY.md).
- **id 41 (`arbBalMode`) `'man'`** — MAN moved from Balance Mode to Stiffness
  Mode (id 15, `arbMode`), since it bypasses the budget/split system
  entirely rather than choosing a split within it. `'man'` stays in
  `ARB_BAL_MODE_DEC` at its original index purely so old codes still decode
  the string correctly, but `sanitizeTune` immediately rewrites it: any
  decoded `arbBalMode:'man'` becomes `arbBalMode:'manual'` + `arbMode:'man'`.
  A matching one-time migration effect in `App()` does the same for plain
  persisted state (pre-move saves loaded without going through a share
  code). `arbManF`/`arbManR` (ids 46/47) are untouched by the move.

  This said `'weight'` until an audit caught it — the destination is the
  `'manual'` placeholder (index 6, below), not WEIGHT, and the difference is
  user-visible: landing on WEIGHT would light up a Balance Mode button the
  user never chose, which is the exact thing the placeholder exists to avoid.
  [CODE_MAP.md](CODE_MAP.md)'s retained-legacy section had it right.
- **id 41 (`arbBalMode`) `'manual'`** — index 6, the deliberately invisible
  placeholder. Behaves exactly like `'weight'` everywhere in `feelToPhysics`
  and `computeTune`, but is not one of the Balance Mode buttons, so nothing
  lights up while Stiffness Mode is MAN and switching Stiffness Mode away from
  MAN doesn't look like a WEIGHT selection the user never made. Live producers:
  `sanitizeTune`'s `'man'` migration above, the `App()` migration effect, and
  TUNE CHECK's import. Being set by no visible control is the design, not an
  oversight — see [CODE_MAP.md](CODE_MAP.md). Its index is as permanent as any
  other; it was appended after `'chassis'` (index 5) for exactly that reason.
- **id 41 (`arbBalMode`) `'chassis'`** — new PRO-only mode (index 5), added
  alongside the MAN migration. Same split formula as WEIGHT, but anchored to
  the natural balance (now `natRsOf(ch)`: track-width geometry, or the MEASURE NAT BAL
  reading with its tyre-width term removed) instead of raw `ch.frontBias` — see
  [HISTORY.md](HISTORY.md) for why WEIGHT itself was deliberately
  left on the simpler raw-weight formula rather than switched over.
- **ids 48/49 (`settleBias`/`settleMode`) → id 62 (`dampBalMode`)** — the
  boolean "Settle Sync" toggle (id 49) plus its own bias field (id 48) were
  replaced by a 3-way Damping Balance Mode (STANDARD/SYNC/NEUTRAL, id 62;
  now five modes, STANDARD / TIME SYNC / HYBRID / EQUAL FORCE / LEAST ROCK) that shares the existing `dampingBias` field (id 33) instead of a second
  one. Both old ids stay in `CODEC_FIELDS` purely so old codes still decode
  the raw values — `sanitizeTune` immediately migrates them: a decoded
  `settleMode:true` becomes `dampBalMode:'sync'`, and its `settleBias` value
  (sign-flipped to the unified field's storage convention — the slider
  displays `-dampingBias`) overwrites whatever `dampingBias` (id 33) the code
  also carried, since the Settle Bias value was the one actually driving the
  car at save time. A matching one-time migration effect in `App()` does the
  same for plain persisted state. New codes never emit ids 48/49 — `dampBalMode`/
  `dampingBias` are the only fields written going forward. See
  [SLIDERS.md](SLIDERS.md) for the modes and [FORMULAS.md](FORMULAS.md)
  for how `bDampBias` reads the result.
- **id 15 (`arbMode`) `'basic'`** — new mode (index 5), added alongside new
  id 57 (`arbBasicMan`). Sets an ARB roll-stiffness budget directly as a
  0–100% level (0%≈1 click, 100%≈`lim.arb` clicks, at a neutral front/rear
  split), independent of spring stiffness — unlike SHARE %, whose budget is
  a fraction of the *current* spring roll stiffness. Old codes are
  unaffected: `'basic'` is a brand-new enum index, not a reinterpretation of
  an existing one.
- **id 15 (`arbMode`) `'wheel'`** (1-WHEEL %) — new mode (index 6), added alongside new id 126
  (`arbWheelMan`), on the BASIC precedent: a new enum index and a new field, so nothing converts
  and `CODEC_VERSION` stays 4. It caps the bar budget at the largest one whose split keeps each
  axle's bar under 2r times its springs' roll stiffness ([PHYSICS.md](PHYSICS.md#arb-1-wheel-one-wheel-coupling)).
  Old codes carry neither id, so `arbWheelMan` repairs to its default of 10. The one gap runs the
  other way: a build of the app from before this change, still open in a tab, decodes index 6 as
  no mode, and `sanitizeTune` falls back to AUTO without a warning.
- **ids 60/61 (`useMeasuredNatBal`/`measuredNatBal`) added** — previously
  excluded entirely (see the removed section this replaced, below). id 40's
  delta-from-natural semantics (above) turned out to depend on the baseline
  travelling too: without it, a receiver always resolves the natural
  from its model, which can differ substantially
  from what the sender measured in-game, silently reinterpreting the
  delta against the wrong absolute value. Unlike `useRideHeightCG` (below,
  still excluded), whose output `ch.cgHeight` is a self-contained absolute
  value that already travels via id 4, `useMeasuredNatBal`'s output only ever
  fed a *delta*-based target, so nothing carried its effect. Old codes
  without ids 60/61 decode `useMeasuredNatBal:false` (the default) exactly as
  before — no behavior change for codes that never had a measured reading.
- **ids 65/66 (`rideHeightF`/`rideHeightR`) added** — previously excluded (see
  the removed "Fields deliberately excluded" text below) on the reasoning
  that they were pure calibration inputs to `cgHeight` (id 4), which already
  travels as a self-contained absolute value. That reasoning held for the CG
  consumer, but missed a second one added later: ids 63/64 (BOTTOM G's mode)
  re-solve `rideStiffness` (id 7) from `rideBottomG` against
  `ch.rideHeightF/R` *directly* — and that resolve effect runs regardless of
  whether the RIDE HEIGHT → CG toggle is on (see
  [PHYSICS.md](PHYSICS.md#bottom-gs-stiffness-mode)). Without these two ids,
  a BOTTOM G's-mode code decoded on a device with different local ride
  heights re-solved to a different Hz than the sender tuned, even though the
  g-target read identically — the exact "output isn't actually
  self-contained" trap the ids 60/61 note above already flagged. Old codes
  without ids 65/66 decode to `DEF_CH.rideHeightF/R` (130mm/120mm) exactly as
  before — no behavior change for codes that predate this fix, since none of
  them could have carried a different value anyway.
- **ids 65/66: absent means not set (codec v2).** Ride height became optional:
  `DEF_CH.rideHeightF/R` are `null` and nothing reads a ride height that is not
  set. From version 2 an absent 65/66 is not set; a v1 code keeps its 130/120 mm
  only where its modes read them (see "Version" above). A decoded chassis also
  sets the local `cgHeightSet` when it carried a CG (id 4), and loading that
  chassis switches CG Height Source to MANUAL so the loaded CG is the one in force.

When making a change like this, note it here so future debugging of "why
did my old share code load weird" has a paper trail.

## The DNA codec — a second, separate code

**Read-only: Vehicle DNA is retired.** No DNA code is written any more (`encodeDNA` is gone); one
pasted into LOAD CODE is read by `decodeDNA` and converted into a build (below). The ids stay
retired, never reused.

A Vehicle DNA travelled on its **own** code, and none of the above applies to it.
`decodeDNA` has its own version, its own ids and its own prefix, and shares no
table with `CODEC_FIELDS`.

**Why not a DNA group in `CODEC_FIELDS`.** Ids here are permanent and a tune codec entry means
threading a group through `DEF_GROUPS`, `encodeTune`, `decodeTune` and `sanitizeTune` — for an
object no solver reads. A DNA is not a tune. It also does not want the tune codec's lifecycle: an
axis is free to change meaning under its own version without touching a single tune code.

**Why it exists at all.** Without it a personality cannot be shared. The stamped tune a share code
carries is chassis-specific, which is the exact thing a DNA exists to escape — see
[DNA.md](DNA.md).

| ID | Field | Encoding |
|---|---|---|
| 1 | `axes.platformHz` | raw number |
| 2 | `axes.pitchRatio` | raw number |
| 3 | `axes.arbShare` | raw number |
| 4 | `axes.balanceOffset` | raw number |
| 5 | `axes.reboundZeta` | raw number |
| 6 | `axes.bumpRatio` | raw number |
| 7 | `axes.dampBias` | raw number |
| 8 | `axes.diffExit` | raw number |
| 9 | `axes.diffEntry` | raw number |
| 10 | `name` | `encodeURIComponent`, so it can never contain `\|` or `:` |
| 11 | `keep` | the axis's index in `DNA_YIELDABLE`, one digit each, in keep order |
| 21–29 | `slack.<axis>` | raw number — an axis's slack id is its axis id + `DNA_CODEC_SLACK` (20) |

**The same rules as the tune codec, for the same reasons.** Ids are permanent — retire, never
reuse. Fields still at their default are omitted, so a DNA at every default encodes to just its
version and checksum. Unknown ids are ignored, so a code from a newer app carrying an axis this one has never
heard of still loads.

**The prefix is load-bearing.** Every code starts `DNA-`. LOAD CODE checks for it first
(`isDnaCode`, any case) and converts the code (`dnaCodeAsPending`): `decodeDNA` reads it,
`dnaAsBuild` solves it on the default car, and it is staged as a build made on `DEF_CH`, from
`'dna'`, CHASSIS unticked, so each mode is matched to the live car as for a garage build. A
damaged DNA code shows `decodeDNA`'s own error. Anywhere else a tune is decoded, `decodeTune`
checks for the prefix before anything else and names it ("That is a DNA code — paste it into
LOAD CODE, which converts it.") rather than reporting corruption.

**Integrity: the same `~` checksum.** Every DNA code carries `~sum` as its second pair, right
after the version: `codecSum` of everything after it, exactly as in
[Integrity](#integrity--the--checksum) and for the same reasons — second rather than last, not an
id, legacy codes without it accepted unchecked, and a code with nothing after its version refused
as cut short (the only legacy code that read that way was an all-default DNA). Every error
`decodeDNA` raises carries `codec:true`, including a broken base64 body or a name that no longer
URI-decodes, so LOAD CODE shows the codec's wording and never a browser's.

`decodeDNA` returns a `sanitizeDNA` shape, so a decoded DNA is the same object a saved one is —
out-of-range axes clamp, slack clamps to `dnaSlackMax`, and a damaged `keep` is repaired into a
permutation.

## Fields deliberately excluded from the codec

Not every `ch`/`fe`/`dr` field needs an id. `useRideHeightCG` is local-only:
it's a UI mode toggle whose only effect — auto-deriving `ch.cgHeight` (id 4)
from ride height — already produces a self-contained absolute value that
travels via that id. A share code carries the *resulting* physics value, not
the calibration-toggle UI state used to arrive at it — `usePersist` still
remembers the toggle locally across reloads on the same device, it just
doesn't travel with a shared code. `rideHeightF`/`rideHeightR` themselves
used to be excluded on the same reasoning but are now ids 65/66 — see the
semantic-changes note above for why that turned out to be wrong once a
second consumer (BOTTOM G's mode) needed the raw inputs, not just their
`cgHeight` output.

`schemaV` and `cgHeightSet` are local-only too. `schemaV` is the record version
`migrateRideHeights` writes (see PERSISTENCE.md); a code's own version is the
codec version, so the decoder sets it. `cgHeightSet` records that CG was typed
or measured so CG Height Source → ESTIMATE never overwrites it; a decoded code
sets it when it carries id 4 at a value other than the default.

`useMeasuredNatBal`/`measuredNatBal` used to follow the same excluded pattern
too, on the (incorrect, as it turned out) assumption that they were
"computed-locally, shared-as-output" like ride-height CG. They're now codec
ids 60/61 — see the semantic-changes note above for why. If a future field
looks like it should have an id but doesn't, check here first before
assuming it's an oversight, but note this list has been wrong twice now:
verify the field's output is genuinely self-contained — an absolute value
with exactly one consumer, not a delta or an input feeding some other field
too — before excluding it.

**ALIGNMENT's MANUAL state is excluded:** `alignManual` and the MANUAL values
`alignManCamberF`/`alignManCamberR`/`alignManToeF`/`alignManToeR`/`alignManCaster`. The
alignment travels as the intent offsets (ids 91–95), and MANUAL is translated into them on the
way out, so a code is always AUTO + intent. This is the owner's rule: MANUAL translates to its
closest AUTO setting, so a received alignment keeps following the reader's own car. These
fields used to sit in a separate `al` group that travelled nowhere at all; see
[HISTORY.md](HISTORY.md). `alignToeV2` is excluded too: a local migration marker
(`migrateToeSign`), meaningless on another device.

The toe offsets (ids 93/94) are in the model's convention, + = toe-in, in every game mode. The
game's own sign is applied only on screen (`alignInGame`), so the Forza toe-sign fix changed no
code already shared.

Garage entries' `notes` and `tags` are excluded for the same reason, one level up:
they describe *your* relationship to a tune ("needs work", "Nordschleife"), not the
tune's physics. A share code carries the setup; your private note about it stays on
your device. The whole garage is likewise outside the codec — a code is one tune,
not a collection. Use BACKUP/RESTORE to move a garage between devices (see
[PERSISTENCE.md](PERSISTENCE.md)).
