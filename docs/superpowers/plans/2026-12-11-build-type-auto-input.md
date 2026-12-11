# Plan — Build Type as an AUTO input, named where it acts (revised after the rethink)

Status: done 2026-12-11. Steps 1–2 landed in SoloCandy/susp-os#82, Step 3 (the camber target) in #83, Step 4 (the clickable TYPICAL bracket) in #84; the helper re-synced after each in SoloCandy/susp-os-beamng-helper#7 and #8. Two deviations in Step 3: the target is not seeded at load (null means the build's default, so old codes stay byte-identical), and its SLIDERS.md row carries no @range marker (the clamp rounds to 0.1°, which tests-docs.js cannot parse).

## Context

The first brief proposed making build type an action that holds no hidden state. The evidence
report (checked at susp-os `main` c2ecbf2) found the premise wrong: build type drives about ten AUTO
tables, and the cards already name it. The developer accepted the report and chose a different
model.

**Build is an AUTO input, like layout, and is honest because it is named wherever it acts:**
- Bases (toe, caster, diff lock centres, the REC brake centre) stay keyed by build. They get named
  where they are used, not stored.
- Only the dynamic camber target is promoted to a settable control, because the balance bar and
  VISUALS grade against it.
- The DRIFT lock ceiling and the RANGE band stay part of what a build means.
- A build pick that writes a value carries the user's nudge.

The plan also includes a Beginner wording fix and clickable TYPICAL brackets. No printed tune may
move for any existing save or code. The only new stored state is the camber target.

## Disagreements with the follow-up brief (code wins)

- **★ is already clickable.** `SliderTrack` draws a labelled ref as a `sli-ref` button that sets the
  slider (its "Set to ★" title). ★ exists only on Beginner's FEEL sliders (`point()` in the BEG
  panel); INT/PRO sliders have no ★.
  - Point 6 is therefore new work only for the **TYPICAL bracket**.
  - Adding ★ to INT/PRO sliders is not planned, since the brief didn't ask for it.
- **"Next free id 127" is confirmed.** CODEC.md says "Next available id: 127". 127 is absent from
  `CODEC_FIELDS`, and the retired ids are 45, 48/49 (still decoded), 64, 70/71 and 84.
- **The helper re-sync is already in flight:**
  - helper PR **SoloCandy/susp-os-beamng-helper#6** (branch `claude/admiring-knuth-0gi3c5`) re-syncs
    `solver.js` from c2ecbf2 and adds RACE/RANGE parity tests. It changes `node --test tests/` to
    `tests/*.test.js`. It is mergeable and CI is green.
  - the manager-repo branch of the same name changes `parity.sh`'s CI line to match. It is pushed,
    with no PR seen yet.
- **MODE_GUIDE `build.type` is wrong under RANGE.** It says the build "does not touch springs,
  dampers or bars". Under Balance Target RANGE with a target solve (MECH, CO-SOLVE, Rear Hz MECH),
  the build's band does move them. Fixed in Step 2.
- **Every susp-os step that edits a sliced region makes the helper stale again.** The sliced regions
  are `// ── colour meanings ──`..`const arbRowMeta=`, `const DEF_CH=`..`const BRAKE_BIAS_SCALE=`,
  and the codec regions. The helper's daily CI would go red, so a helper sync follows each such
  susp-os merge (Steps 1 and 3), per manager Rule 1.

## Step 0: parity baseline first (helper bug, separate from the redesign)

1. Review and merge helper PR #6. Run `npm test` locally there for the Lua half; the cloud has no
   LuaJIT.
2. Open and merge the manager PR for `claude/admiring-knuth-0gi3c5` (the `parity.sh` test glob).
3. `./parity.sh` → **PARITY OK** on susp-os `main`. This is the baseline. No golden is recorded until
   it holds.

## Step 1: pure refactor + goldens (susp-os PR A, no printed change)

**1a. Pull the REC brake centre out of App.** It is inline: `_brakeWtMod`, `_brakeBuildMod`,
`_brakeGripAdj`, `recBrakeBias`.
- Move it verbatim into `brakeRecOf(ch, build, tier)` → `{bias, why}`, placed next to
  `gripBrakeBiasOf` (sliced region 1).
- `why` is `[['weight',…],['transfer',…],[BUILD,mod],['grip',…]]`, with the grip term in PRO only.
- App calls it. No other change.

**1b. Prove 1a moves nothing in the page.**
- A one-off Playwright script (scratch, not committed) reads the BRAKES card value on c2ecbf2 and on
  1a.
- Cases: 7 builds × 3 layouts × 3 tiers × 2 chassis = 126 page states. All must be equal.

**1c. Goldens.**
- `tests/fixtures/build-golden-cases.js` holds the grid and a loader that slices `index.html` as
  `arb-golden-cases.js` does.
- `tests/fixtures/make-build-golden.js <ref>` writes `tests/fixtures/build-golden.json`, recorded at
  the 1a commit.
- Grid: 7 builds × 3 layouts × 3 tiers × 3 games × 2 chassis (default, tall narrow) × 3 alignment
  states (AUTO, AUTO + offsets, MANUAL) × 2 ride (1.5 Hz; 2.8 Hz ×1.15) = **2,268 rows**.
- Each row records:
  - `printedTuneKey`
  - the five printed alignment values in game units (`alignOut` → `alignInGame`)
  - `target` and `alignBalanceOf`
  - `computeDiff`'s printed locks and centre
  - `brakeRecOf(...).bias`
  - a share code encoded at that ref
- Cross-check that every column except brake, recorded at c2ecbf2, equals the 1a fixture. This shows
  the fixture also pins pre-refactor `main`.

**1d. Add `tests/tests-build.js` §1.** Every row re-solves bit-identically on the current code, and
every fixture code decodes to the same printed values.

Then run the helper sync (`./parity.sh --sync`, commit `solver.js`) as its own helper PR after
merge.

## Step 2: naming, and the Beginner wording (same PR A, display only, goldens unchanged)

The standard is what ALIGNMENT already does: the header names the build (`AUTO · RACE`), and the
hint lists "Built from: RACE −2.00, roll …, adjust …".

| Item | Today | Change |
|---|---|---|
| #4 diff lock centres, #5 DRIFT ceiling | DIFF header names AUTO/MANUAL and type; hint generic; EXIT hint "Centre is the build's own lock" | `computeDiff` returns `why` per lock: `[[BUILD base,…],['EXIT',…],['ENTRY',…],['weight',…]]`, plus `[DRIFT ceiling, 100]` when it binds. Header `AUTO · TRACK · RACE diff`; card hint "Built from: …". BeamNG diffF/diffR cards too. |
| #6 REC brake centre | header `REC`, "centred on the recommended bias" | header `REC · TRACK`; hint "Built from: weight 52, transfer +8, TRACK +3 [, grip +1]" from `brakeRecOf().why`; shift slider hint names it |
| #2/#3 toe, caster | already in "Built from" | none |
| #7 RANGE | Balance Guide row reads `RWD · TRACK`; target sliders `TYPICAL · TRACK` | none; MODE_GUIDE text fixed (below) |
| #8 AWD centre, #9 diff type, #10 TYPICAL, #11 ★ | each already names the build | none |
| #12 `_camberStr` ×2 | third copy of the camber table | read `autoAlign.target` (Step 3 makes that the one source) |
| #12 `HINT_BUILD_TYPE`, glossary `build-type`, MODE_GUIDE `build.type` | "does not touch springs, dampers or bars" | name every AUTO input it steers, and RANGE's springs/bars under a target solve |

**Beginner note.** Today it reads "Picking a build moves nothing by itself."
- New text: "Picking a build moves the recommended alignment, diff locks, brake balance and AWD
  centre split, not these sliders. The ★ marks are the {PRESET} preset; USE ALL loads it."
- The AWD clause shows only on AWD.

Docs to update: HINTS.md (MODE_GUIDE rows, the BEG note, the hints), TUTORIALS.md step 5 and the
INT/PRO "Chassis & Build" text, glossary output-cards text, HISTORY.md.

## Step 3: camber target control (susp-os PR B, the only new stored state)

**Field.**
- `dr.alignCamberTarget`: the dynamic target in degrees, range −3.5…0.0, step 0.1.
- The FWD +0.3 front term stays a layout term in `why`, so the front target = field + 0.3.
- Codec id **127**, `group:'dr'`, raw number.
- `CAMBER_TARGET_BY_BUILD` replaces the `optimalCamber` ternary and is the one table.
- `computeAlignment(ch, tune, layout, buildType, camberTarget)` labels the term `TARGET` in `why`.
  It still names the build in the header, and the term reads `RACE` while the target sits on RACE's
  default.

**Seeding, so no printed tune moves.**
- The default in `DEF_DR` is `null`, so `encodeTune` always writes 127.
- A missing or non-finite value takes `CAMBER_TARGET_BY_BUILD[dr.buildType]` at every entry point:
  - `sanitizeTune` (codes, garage, the helper)
  - the `usePersist('suspos_dr_v8')` migrate
  - `PRESET_SAVES` (written out)
  - `loadPreset`
- `camberTargetOf(dr)` keeps the same fallback for any bypassing path. CODE_MAP records why.
- No `CODEC_VERSION` bump: absence keeps meaning "the build's camber", seeded from the code's own
  id 19.
- Older apps ignore 127 and print the build's camber, the precedent of ids 91–95.
- The helper prints no alignment, so its menu values cannot move.

**Offsets, lane, ON TARGET.**
- AUTO static camber = target (+FWD) − roll × gain + Camber F/R offset. The offsets keep their
  meaning: a deliberate deviation from the target.
- `alignBalanceOf` and VISUALS "IS THE TYRE FLAT ON THE ROAD?" grade the dynamic camber against the
  stored target. Moving the target therefore moves the aim, and AUTO lands back ON TARGET.
- Only offsets, or MANUAL values, read as off target. That closes the "off a target you can't set"
  gap.
- The 0.25° ON TARGET tolerance is unchanged. Text changes from "the build's target" to "the camber
  target".

**Control.**
- Placed in the ALIGNMENT section, INT and PRO, as the first row, in both AUTO and MANUAL. Under
  MANUAL it is still the grading reference.
- Label "Camber Target", LESS ← → MORE, drawn flipped like Camber F, with readout `F −1.2° · R −1.5°`
  on FWD.
- TYPICAL bracket: new `BUILD_TYPICAL.camberTarget` row, src "C table values, widths E", about ±0.3°
  around each build's default. It joins the KNOWN_ISSUES E table.
- Hide id `align.camberTarget`. The key is added to the ALIGNMENT section fields, the share part,
  and the HOLD key lists.
- Direction rule: it moves both axles equally, so it has no balance direction. It is added to
  SLIDERS.md's "Left alone" list with that reason, and pinned in `tests-direction.js`.
- **Beginner** keeps pure AUTO: it prints with the build's default target. A hand-set target is kept
  but not applied there, like the alignment offsets and the brake shift.

**Pick-time write: carry the nudge.**
- `setBuildType` is shared by every tier.
- Applies to:
  - `diffCenter` (existing: AWD, not `diffManual`)
  - `alignCamberTarget` (new, in AUTO and MANUAL alike)
- The write is new = new build's default + (current − old build's default), clamped.
- **Must not touch:** `alignOfs*`, `alignMan*`, every diff intent and manual lock, `diffType`, every
  brake field, all of `fe`, all of `ch`.
- An untouched tune follows the build exactly as today. The tests-build §3 grid checks every build
  pair.
- Undo: the pick is one `setDr`, so one ↩ step.
- A dismissible note in the `begNote` style, in BUILD (INT/PRO) and WHAT IT'S FOR (BEG), names what
  moved: "Build → RACE: camber target −1.5° → −2.0°, centre split 64 → 69%. ↩ undoes it."
- The existing blue changed-value edges mark the cards.

**tests-build.js:**
- §1 still holds: no row uses 127.
- §2: every old fixture code prints identically.
- §3: a pick from untouched equals today's camber for all 7 × 7 pairs; a nudged target carries;
  BEG ignores a hand-set target.
- §4: 127 round-trips; a missing 127 seeds from id 19.
- `tests-typical.js` and `tests-docs.js` cover the new row and range marker.

**Docs:**
- ALIGNMENT.md: the target's home, seeding, nudge carry, BEG.
- PHYSICS.md: a pointer only.
- SLIDERS.md: the row with `<!--@range dr.alignCamberTarget-->`.
- CODEC.md: id 127, and id 19 reworded as "the build the tune was made for: its bands, preset, AUTO
  bases, RANGE band and the camber target's default".
- PERSISTENCE.md, PRESETS.md.
- TUTORIALS.md "What each tier adds" (INT/PRO: Camber Target).
- KNOWN_ISSUES.md: RACE −2.0° is now a default, the bases stay build-keyed by design, and the new E
  row.
- HISTORY.md, CODE_MAP.md, VISUALS.md (the dashed line is the stored target).

Then run the helper sync PR (`sanitizeTune` and `CODEC_FIELDS` changed). Add a helper test that id
127 passes through `sanitizeTune`.

## Step 4: clickable TYPICAL bracket (susp-os PR C, its own PR)

This is a separate PR because it is a `SliderTrack` change that touches every slider with a band,
and it has nothing to do with build semantics.

**Behaviour.**
- The bracket row (today `aria-hidden`) becomes a `tabIndex={-1}` button, as `sli-ref` is, titled
  "Move inside TYPICAL".
- Click: value < lo → lo; value > hi → hi; inside the band → no-op. Edges are rounded inward to the
  slider's `step`.
- It goes through the slider's own `onChange`, so it carries the same side effects as a drag and is
  one undo step.
- Disabled when `locked`.

**Composition.**
- Bands are in stored units and the snap compares stored values, so `flip` (Settle Target, Decel,
  Camber F) only mirrors the drawing.
- Mapped bands (BEG Damping's `map`, AUTO Offset's `neg`) arrive already in slider units, so they
  compose too.
- BEG FEEL sliders get it. The ★ stays as it is.
- Where it must not apply:
  - no bracket is drawn (BeamNG Hz bands; Target Roll's hint-only band)
  - the balance-target sliders' RANGE bracket under NATURAL/MANUAL/Offset. There it would write a
    target value, which is a real choice, not a snap. Recommend leaving those un-clickable.
- Discoverability: TYPICAL hint texts gain "click the bracket to move inside it".

**Tests and docs.** A `tests/browser/smoke.mjs` case clicks a bracket outside and inside the band.
Docs: SLIDERS.md "Typical bands", VISUALS.md, HINTS.md.

## Verification

- Each PR runs the full suite loop and `node tests/tests-docs.js`. PR A and PR B also run
  `node tests/tests-build.js`.
- Run `node tests/browser/smoke.mjs`, plus a Playwright look (screenshots) at BUILD/ALIGNMENT/BRAKES/DIFF in each tier
  and game.
- After each merge: `./parity.sh --sync` and the helper PR, then `./parity.sh` → PARITY OK.
- `/code-review` on PRs A, B and C before merging.
- Order: 0 → A (1+2) → helper sync → B (3) → helper sync → C (4). C is independent and can go any
  time after 0.

## Stop conditions

Stop and report, rather than design around it, if any of these happen:
- the 1b page check or any golden row differs after a refactor
- seeding cannot reach a load path without moving a printed camber
- carrying the nudge would need to touch a field on the must-not list
