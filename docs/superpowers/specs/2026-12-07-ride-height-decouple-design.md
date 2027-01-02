# Ride height: its own input, a "not set" state, and a static-ride-height travel model

Date: 2026-12-07. Status: built, merged in SoloCandy/susp-os#61, SoloCandy/susp-os#62. Approved 2026-12-07. Reviewed once by a builder read; the
decisions that came back are folded in (marked *owner's decision* or *my call*).

## Why

`ch.rideHeightF/R` does two jobs and the app ties the second to the first:

1. **CG input.** With CHASSIS → CG Height Source on RIDE HEIGHT, `cgEstMmOf` estimates CG as tyre
   radius + ride height.
2. **Travel budget.** SAG vs LOAD, BOTTOM G's, BUMP MODE → LANDING, BUMP BALANCE → EQUAL CATCH,
   RIDE BALANCE SHARED (bottom g), the DAMPERS table's Catch row, the LANDING chart and the
   garage's bottom-out g all measure against it.

Job 2 is gated on job 1 (`useRideHeightCG`). The BeamNG helper now measures CG directly (codec id
4) and tells users to switch CG Height Source to MANUAL so SUSP.OS uses it. On MANUAL every travel
feature switches off, and the ride heights that remain are DEF_CH's 130/120 mm, which nobody
entered. A user with the best CG data loses the travel features, and a user without ride heights
gets verdicts on invented numbers.

The travel model also counts static sag twice. The glossary, the CG estimate and the input
itself all treat ride height as the car **at rest** ("as Forza shows it"; "the travel available
before bottoming"), but the model bottoms an axle when **total** sag from the unloaded spring
reaches it: `bottom g = rh/sag₁g`, LANDING travel `0.88·rh − sag₁g`. At rest the static sag is
already spent, so further load only adds `(n − 1)·sag₁g`. On the default Horizon car the front
bottoms at 1.6 g by the current model and 2.6 g by the static one, and LANDING's front travel is
1.3 in against 4.5 in. Soft springs are hit hardest: a car sitting at its own ride height can be
graded BOTTOMED.

## Goals

- Ride Height F/R is an input of its own: always shown (INT/PRO CHASSIS), always used for travel,
  whatever CG Height Source says.
- Ride height can be **not set**. Not set is honest: nothing that needs ride height runs on a
  made-up value.
- Every control, mode and readout that needs ride height is greyed out while it is not set, and
  says what to enter.
- CG Height Source chooses only where CG comes from: ESTIMATE (from ride height and tyre size) or
  MANUAL (typed, or measured by the helper).
- The travel model reads ride height as the travel left at rest: bottom-out
  `g = 1 + rh/sag₁g`, LANDING travel `rh·(1 − BUMP_STOP_ZONE)`.
- Existing saved tunes keep their springs and bump. Where the model change alters what a stored
  target means, the target is converted so the car stays the same and the readout reports the
  corrected figure.

## Non-goals

- Measuring ride height or bump-stop travel in the BeamNG helper. A later helper feature; this
  design only makes it possible (ride height becomes a pure travel input).
- A progressive bump-stop model. `BUMP_STOP_ZONE` (12%) stays a hard line.
- Braking load transfer or dynamic bump loads in SAG vs LOAD (KNOWN_ISSUES, unchanged).
- A codec field for CG Height Source (the helper's open proposal). Decoupling makes switching to
  MANUAL harmless, which removes most of its reason. Left open.

## Anti-goals

- **No silent defaults.** If ride height is not set, no solve, chart, answer line or garage figure
  may read a number for it. A tune whose springs or bump depend on an invented 130 mm is the
  failure this work exists to remove.
- **No surprise tune changes.** Loading an existing build, share code or garage entry must give
  the same printed springs, bars and dampers as before, in both PRs. *Owner's decision:* this
  wins over "not set" for builds that already used ride heights (see Migration and Codec). The one
  accepted exception is EQUAL CATCH in PR 2, below.
- **No reused codec ids.** Retire, never reuse (CODEC.md).

## Constraints

- Single-file `index.html`, no build. Docs change in the same commits (AGENTS.md table): SLIDERS,
  PHYSICS, CODEC, PERSISTENCE, VISUALS, HINTS, TUTORIALS, KNOWN_ISSUES, HISTORY, README as touched.
- Ride height is codec ids 65/66 (`group:'ch'`). `encodeTune` omits fields at their default, and a
  missing field decodes to its default.
- The BeamNG helper slices `index.html` for its solver (`../beamng-helper`, "The SUSP.OS coupling")
  and its `solveCode` runs `decodeTune → sanitizeTune → mergeTune → resolveFeEffective →
  solveTune`. Any change in that path needs `../parity.sh --sync` and a committed `solver.js` in
  the helper.
- BOTTOM G's target (`fe.rideBottomG`, id 64) is resolved to Hz by an App effect (`bottomGStep`),
  not by the solver; the build also carries the Hz itself (`fe.rideStiffness`, id 7). The LANDING
  drop (`fe.landingPct`, id 84) is solved inside `solveTune` (`landingBumpZeta`).
- The existing "dormant target" rule (PHYSICS.md, BOTTOM G's): a stored target whose control is
  hidden does not resolve, and the plain control applies.

## Approaches

**Representing not set.**

- **A. `null` in `ch.rideHeightF/R` — chosen.** One source of truth. Not set travels as an absent
  field. One predicate gates every consumer; tests can assert no solve reads a null.
- B. A separate "ride heights set" flag beside the numbers. Every reader keeps working, but two
  sources of truth can disagree, and a reader missed by the gate silently uses 130 mm: the very
  bug being removed. Also needs a codec id. Rejected.

**Landing.**

- **Two PRs — chosen.** PR 1 decouples and adds not set, with no physics change: every saved tune
  solves exactly as before. PR 2 changes the model, adds the converted codec ids and re-syncs the
  helper. A regression in printed values can be pinned to one change.
- One PR. Fewer handoffs, but a large diff mixing UI gating with a physics and codec change.
  Rejected.

## Design

### PR 1 — ride height decoupled, with a not-set state

**State.**
- `DEF_CH.rideHeightF/R` become `null`. A new tune starts with ride heights not set (decided).
- `sanitizeTune` accepts `null` (and absent) as not set; a number is clamped to the existing
  0.0127–1.22 m as now.
- One predicate, `hasRideHeights(ch)`: both axles are finite numbers. Not set is all-or-nothing:
  one axle entered and the other not counts as not set. *(Builder's call recorded below: the UI
  can still hold one entered axle while the other is blank.)*
- `useRideHeightCG` keeps its name and storage key (renaming means a persistence migration for
  no gain); its meaning narrows to "CG Height Source = ESTIMATE".

**Gates.** Every travel consumer moves from `useRideHeightCG` to `hasRideHeights(ch)`:
SAG vs LOAD and the LANDING chart (`sagAvail`), the VISUALS guide's `cg` need, BOTTOM G's
(`ride.stiffMode` live, `bottomGStep`'s `live`, the RIDE panel's toggle and slider), RIDE BALANCE
SHARED's g (`gAvail`), BUMP MODE → LANDING's button and Drop, BUMP BALANCE → EQUAL CATCH, the
DAMPERS Catch row, the answer line (`visBottomAnswer`), and the garage's bottom-out g
(`entrySummary`). The CG estimate is gated on both: ESTIMATE source **and** `hasRideHeights`.

**Not set, on screen.**
- CHASSIS shows Ride Height F/R in every CG source, as empty fields with a placeholder (e.g.
  "not set") when null. Clearing a field sets that axle back to null. Ride Height R's `= F` copy
  stays.
- CG Height Source: ESTIMATE is greyed while ride heights are not set (it needs them), and the
  CG Height field is the one in force. *(My call: the CG Height field shows whenever ESTIMATE is
  not in force, so a fresh tune shows CG Height with its 450 mm default.)*
- **ESTIMATE never overwrites a CG someone set** (*owner's decision*). Entering ride heights turns
  the estimate on by itself only while CG Height is still untouched at its default. Once CG has
  been typed, or loaded from a code or the helper (codec id 4), entering ride heights leaves it
  alone and the source switches to MANUAL; ESTIMATE then takes a click. This needs a record of
  whether CG was set (a `ch` flag, local like `useRideHeightCG`, set by the CG field and by any
  decode carrying id 4). The sync effect that writes the estimate into `ch.cgHeight` checks it.
- Every greyed control keeps its place, greyed (not hidden), with its ⓘ / title naming what to
  enter: "Enter ride heights in CHASSIS". BOTTOM G's, LANDING and EQUAL CATCH buttons greyed; the
  Catch row shows the same line; WILL IT BOTTOM OUT? shows one line in place of its two charts
  (as it does today without RIDE HEIGHT CG) and its answer reads `NEEDS RIDE HEIGHT`.
- A build whose stored mode is greyed (BOTTOM G's, LANDING, EQUAL CATCH, loaded or left on)
  keeps the mode stored, dormant, and runs on the plain control, per the existing dormant rule:
  - BOTTOM G's dormant: the Hz slider (`fe.rideStiffness`) applies. No resolve.
  - LANDING dormant: *open — see "Left to the builder", item 1.*
  - EQUAL CATCH dormant: bump balance falls back to SAME, as other modes already do outside
    LANDING (`ownBumpBalMode`).
  Entering ride heights brings the mode back with its stored target, through the existing
  "target coming back into reach" path.

**Migration (local).** For persisted `ch` and every garage entry's `ch`:
- CG Height Source RIDE HEIGHT: keep the stored ride heights. They were entered, or at least
  shown and accepted.
- CG Height Source MANUAL: keep the ride heights if the build's active modes read them
  (RIDE BALANCE SHARED, BUMP MODE → LANDING, BUMP BALANCE → EQUAL CATCH, BOTTOM G's), since
  those numbers shaped the printed tune (*owner's decision*). Otherwise they become `null`: the
  user never saw them.
- **Versioned per record, not a one-time flag** (*my call*). Each `ch`/`fe` record carries a
  schema version, written by `sanitizeTune`; a record without it is pre-change and migrates when
  read, wherever it comes from (local state, garage, `normalizeEntry`, a backup imported later).
  A record migrates exactly once because the version is written with the result.

**Codec.** Not set encodes as absent (the default is now `null`), so ids 65/66 appear only when set.
The tune codec's version is bumped so old codes can be told apart (*owner's decision*, to keep old
tunes stable). An old-version code that omits 65/66 meant 130/120 mm: it decodes as 130/120 when
the code's active modes read ride heights (the list under Migration), and as not set otherwise.
New-version codes: absent is not set. Helper chassis codes do not carry 65/66 and decode as not
set, which is correct; the helper's encoder writes the new version. CODEC.md gets a
semantic-changes note and the version rule.

**Helper.** `solveCode` must cope with null ride heights (LANDING dormant behaviour in
`solveTune`). Re-sync `solver.js`; the helper's `tests/solver.test.js` grid adds a chassis with
null ride heights. Its PLAN.md CG caveat is updated: MANUAL no longer costs the travel features.

### PR 2 — static-ride-height travel model

**Model.** All in one place, beside `landingTravel`, so every consumer reads the same functions:
- Static sag stays `sag₁g = g/ωn²`.
- Bottom-out load: `g_bottom = 1 + rh/sag₁g` (was `rh/sag₁g`).
- Travel to the bump stops from rest: `landingTravel = rh·(1 − BUMP_STOP_ZONE)` (was
  `rh·(1 − BUMP_STOP_ZONE) − sag₁g`). It can no longer be ≤ 0 for a set ride height, so
  `⚠ SAG IN BUMP STOPS` and the null-peak path go away.
- SAG vs LOAD: compression **from rest** against load. The line runs from 0 at 1 g, slope
  `sag₁g` per g, and the ride-height line is reached at `1 + rh/sag₁g`. The badge rates static
  sag against the travel available at rest. *Left to the builder, item 3: the exact badge
  metric and thresholds.*
- The outside-wheel line starts from rest (0 at 0 g lateral) and climbs `φ·track/2` per g; it
  bottoms at `rh/(φ·track/2)` g lateral.
- BOTTOM G's slider range, `bottomGToHz` and the RIDE BALANCE SHARED solve invert the new
  formula: `hz = √(g_n·(g_bottom − 1)/rh)/2π` with g_n = 9.81 m/s².

**Stored targets.** Both keep the car the same and report the corrected figure:
- **BOTTOM G's.** New id **123** `rideBottomG` (new meaning: bottom-out g by the static model).
  Id **64** retired. On decode, an old id-64 value converts exactly: `g_new = g_old + 1`
  (independent of ride height and Hz). Persisted `fe` and garage entries convert the same way,
  once. `sanitizeTune`'s envelope moves by +1.
- **LANDING drop.** New id **124** `landingPct` (new meaning: % of ride height under the static
  model). Id **84** retired. Local `fe` and garage entries convert the same way, through the same
  per-record version as PR 1's migration (the version bumps again in PR 2). On decode, an old id-84 value converts so the solved bump ζ is
  unchanged on the code's own chassis: `drop_new = drop_old · (T_new/T_old)²` on the RIDE REF.
  axle, where `T_old` is the old `landingTravel` at the Hz the old code solved. When `T_old ≤ 0`
  (old SAG IN BUMP STOPS) the old solve pinned ζ at 115 (MAX); convert to the drop that pins it
  there. The converted % is clamped to `LANDING_PCT_MIN..MAX`; a clamp moves the bump, and is
  flagged in tests. *Left to the builder, item 2: where this conversion runs.*
- **EQUAL CATCH, the accepted exception** (*my call*). One drop value cannot keep both axles' bump
  when their static sag differs, since each axle's travel changes by a different ratio. The
  conversion keeps the RIDE REF. axle's bump; the other axle re-solves to catch the same drop,
  which is what EQUAL CATCH means. Its printed bump moves; tests list these builds explicitly.
- CODEC.md: 64 and 84 go to "Retired — never reuse" with the reason; 123/124 are listed.

**Garage.** Car entries with a chassis show the bottom-out g by the new formula. Entries'
stored targets convert as above.

**Helper.** Re-sync `solver.js`. The helper's chassis codes never carried 64 or 84, but
`solveCode` decodes user codes that do, so its grid adds old-id codes and checks the printed
values are unchanged.

## Testing

- PR 1: every existing build, share code and garage fixture prints the same springs, bars and
  dampers (`printedTuneKey`) before and after, including MANUAL builds in SHARED, LANDING, EQUAL
  CATCH or BOTTOM G's, and old-version codes that omit 65/66. Migration and decode run twice give
  the same result as once. Entering ride heights never changes a CG that was typed or decoded. A tripwire: with ride heights null,
  no solve or readout path calls a ride-height consumer with a non-number.
- PR 2: old-id codes (64, 84) decode to the same `printedTuneKey` as before (EQUAL CATCH builds:
  the RIDE REF. axle's bump only, the listed exception); the closed forms
  (`1 + rh/sag`, `0.88·rh`) and their inverses round-trip; the LANDING chart and Catch row agree
  with `landingCatchDrop` under the new travel.
- Both: `tests-docs.js`, the browser smoke test, a browser check in Horizon, Motorsport and
  BeamNG at INT and PRO, and `../parity.sh` green with the helper re-synced.

## Left to the builder

1. **LANDING dormant.** With ride heights not set, LANDING cannot solve. Which bump ζ applies?
   Proposal: the bump anchor LANDING last solved, kept in `fe.bumpZeta` (seeded when entering
   LANDING and refreshed on each LANDING solve), so the bump does not move when ride heights are
   cleared. Check this does not change the printed bump of any build that never left LANDING.
2. **Where id-84 conversion runs.** It needs the code's own chassis and the Hz the old model
   solved on: decode alone does not have it. Likely after `mergeTune` with a solve, or a
   self-contained closed form from `fe.rideStiffness` and the ride-ref axle. Must give the same
   result in SUSP.OS and the helper's `solveCode`.
3. **SAG vs LOAD's badge** under the static model: the metric (e.g. bottom-out g bands) and
   thresholds, keeping LOW/MED/HIGH/BOTTOMED. BOTTOMED becomes "bottoms at or below 1 g", which
   no longer happens at rest.
4. Whether one axle set and the other blank shows a hint naming the missing axle.
