# AWD centre split follows the car — design

Date: 2026-12-11. Status: built, merged in SoloCandy/susp-os#86. Approved 2026-12-11. Plan: `docs/superpowers/plans/2026-12-11-awd-split-follows-car.md`.

A record without the field (stored tune, garage entry, old code) reads `diffCenterOfs` as null,
and AUTO then applies its clamped absolute `diffCenter` as before: a path that misses a conversion
can never move a split, only fail to follow the car until converted.

## Intent

On an AWD car, the owner wants to see at a glance what centre split suits this car and whether
theirs is on it. Since the DIFFERENTIAL card's RECOMMENDED CENTRE SPLIT box (→ USE) was removed,
the only signs are POWER SPLIT's small REC tick and its hint.

It is worse than a missing readout. The recommendation (`recommendedCenterOf`) follows the
chassis: weight bias, CG height and wheelbase set the traction-neutral split, and the build adds
its rotation bias. The stored split (`dr.diffCenter`) is an absolute rear %, and only a Build Type
pick moves it (`buildPickOf` carries the nudge). So after a chassis edit, REC moves and the split
stays put, with nothing to say so. A factory preset load writes `DEF_DR`'s 65 on every build, and a
fresh AWD tune starts 1 point off REC (65 against 64).

The split is also the one drivetrain input the physics can aim: the lock sliders' effect has no
calibrated size (docs/KNOWN_ISSUES.md), while the split's drive term is modelled (`phaseTermsAt`).

## Goals

- AUTO's split is stored as a distance from REC, so it follows the car: change the chassis or the
  build and the split moves with the recommendation, keeping any nudge.
- At a glance, in the sidebar and on the output, the split says whether it is on REC and by how
  much it is off.
- A fresh tune, a factory preset and DRIVETRAIN's RESET all land on REC.

## Non-goals

- Bringing SOLVE EXIT to INT (option C). It can come later and would just write the same nudge.
- The lock sliders (EXIT, ENTRY, FRONT AXLE EXIT) and MANUAL's typed locks.
- SPORT's fixed stand-in split (`SPORT_AWD_CENTER`), and the 45–90% range.

## Anti-goals

- Any tune whose applied split moves on load: an existing saved tune on first load after the
  update, a garage entry, a backup, an old share code. The applied split before and after must be
  identical; only what it is stored as changes.
- Giving share-code id 28 a new meaning. Ids are permanent.

## Approaches considered

- **A. Store a nudge from REC (picked by the owner).** The split follows the car; costs a new
  field, a share-code id, a storage migration and a helper re-sync.
- **B. Keep the absolute split, show REC beside it.** Cheap, no data change, but the owner still
  re-matches it by hand after every chassis edit — the problem stays, it is only easier to see.
- **C. Aim it (SOLVE EXIT in INT).** Most automatic, but INT has no grip-% figures to state the
  target in. Compatible with A later.

## Design

### The field

`dr.diffCenterOfs`: AUTO's centre split in whole points rear of REC. Range −45..+45, step 1,
default 0. AUTO applies `clamp(REC + diffCenterOfs, AWD_CENTER_MIN, AWD_CENTER_MAX)`, REC being
`recommendedCenterOf(ch, dr.buildType).center` (already clamped to 45–90). So `awdCenterOf` needs
the chassis; `computeDiff` already has it.

`dr.diffCenter` stays, as MANUAL's typed split (0–100) only. AUTO no longer reads it.

### What writes the nudge

| Event | Today (absolute) | New |
|---|---|---|
| Drag POWER SPLIT or type its box | writes rear % | writes `rear % − REC` |
| Click REC | writes REC | writes 0 |
| Chassis edit (bias, CG, wheelbase, MEASURE) | split stays | split follows REC (nothing written) |
| Build Type pick | `buildPickOf` re-bases the nudge | nothing to do: the nudge is kept as is |
| Factory preset load | 65 on every build | 0 → REC |
| DRIVETRAIN RESET | REC (as of this branch) | 0 (and the build's diff type) |
| ⟲ RESET of the tune | 65 | 0 |
| AUTO → MANUAL | copies the applied split into `diffCenter` | same |
| MANUAL → AUTO | AUTO reads the typed `diffCenter` | nudge = `clamp(diffCenter) − REC`, so the typed split carries over |
| SOLVE EXIT → SET | keeps the solved split | nudge = `solved − REC` |
| SOLVE EXIT | solved split replaces the stored one | same; the stored nudge is untouched |

### What the owner sees

- **POWER SPLIT** looks as today: rear %, 45–90, 50/50 and REC ticks, the box in rear %. The
  thumb moves when REC does. Its readout says where it sits: `ON REC`, `REC +3`, `REC −4`, and
  `→ 90%` when REC plus the nudge passes a limit (the nudge is kept, so it returns when the car
  moves back).
- **Its hint** adds that the split follows the car: weight bias, CG height and wheelbase move REC,
  and the slider keeps your distance from it.
- **The DIFFERENTIAL card's Centre Split row** (and BeamNG's centre card) gains a small text tag
  beside the figure: `REC` when on it, `REC +3` otherwise, under AUTO only. Text, no → USE: the
  output still never changes an input.
- **Build Type's note** keeps reporting the split it moved ("split 64 → 69% rear").

### Share codes

- New id **128**, `dr`, `diffCenterOfs`, raw number, **always written**, even at its default 0:
  the codec leaves out fields at their default, so without this a new code on REC would look like
  an old code. `CODEC_VERSION` stays 4, since an older app or helper rejects any other version.
- Id 28 keeps its meaning, the absolute split. The encoder writes the split the sender's car
  runs: MANUAL's typed value, or under AUTO the applied `REC + nudge` on the sender's chassis. An
  older app reading a new code therefore loads the split the sender saw.
- Decoding a code **with** 128: the nudge applies to the car the tune lands on. A DRIVETRAIN-only
  load onto a different car lands the same distance from that car's REC.
- Decoding a code **without** 128 (every code made before this): the nudge is worked out from 28
  against the chassis the tune lands on (the code's, if CHASSIS is taken, else the reader's), so
  the loaded split is exactly the code's 28. This is a special case of "absent fields take the
  default", like ids 65/66, and docs/CODEC.md says so.

### Stored tunes, garage, backups

- `suspos_dr_v8` gains `diffCenterOfs`. A stored `dr` without it is converted once against the
  stored chassis: `clamp(diffCenter) − REC`, so the first load after the update applies the same
  split. `usePersist` repairs each key alone, so the conversion has to run where both are known.
- Garage entries and backups convert the same way in `migrateEntry`, against the entry's own
  chassis, or the live one for an entry without a chassis.
- `sanitizeTune` clamps it to −45..+45, default 0.

### Coupling

- The codec changes, so the helper's chassis-code tests (which slice the real `decodeTune`) need
  `./parity.sh --sync` and its `solver.js` committed. The helper writes chassis ids only and does
  not read the split, so no helper code changes.
- The helper exports `decodeTune` and `mergeTune`, not `computeDiff` or `awdCenterOf`, so the
  `awdCenterOf` signature change stays inside susp-os. But if the absent-128 conversion lives in
  `mergeTune`, `recommendedCenterOf` (and `idealDriveFOf`, `EXIT_G`) must sit inside a region the
  helper extracts, or the helper's `solver.js` throws on an old code; the parity run catches it.

### Tests

- `computeDiff` / `awdCenterOf`: the applied split is REC + nudge, clamped; a chassis edit moves
  it; SPORT and MANUAL ignore the nudge.
- No-jump: a stored `dr`, a garage entry and an old code (no id 128) each apply exactly the split
  they did before.
- Codec: round trip of 128; 28 written as the applied split under AUTO; an old app's view.
- Transitions in the table above, including MANUAL → AUTO and SOLVE EXIT → SET.
- Factory presets and both RESETs land on REC.
- `tests-docs.js`: the new field's `<!--@range dr.diffCenterOfs-->` in SLIDERS.md, CODEC.md's
  id row, PERSISTENCE.md's key row.

### Docs

SLIDERS.md (POWER SPLIT row), CODEC.md (id 128 and the absent-128 rule), PERSISTENCE.md,
the `power-split` glossary entry and the AWD Centre Diff tutorial step (TUTORIALS.md), HINTS.md,
CODE_MAP.md (`awdCenterOf`), HISTORY.md.

## Calls made in writing this (owner to check)

1. A DRIVETRAIN-only load of a new code onto a different car keeps the sender's **distance from
   REC**, not their absolute %. It follows from "the split follows the car"; the absolute would
   be the other reading.
2. MANUAL → AUTO carries the typed split over as a nudge, as AUTO reads the typed split today.
3. The REC tag goes on the output card as text only.
4. A nudge that pushes past 45 or 90 is kept, not trimmed, so the split returns when the car moves
   back; the readout shows `→`.

## Left to the builder

Where the stored-`dr` conversion runs; the readout's exact wording and width on narrow sidebars;
the tag's styling on the output cards; test file placement.
