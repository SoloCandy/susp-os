# VISUALS rebuild — design

Status: step 1 (the regroup) built, merged in SoloCandy/susp-os#55. "Later steps" is a list for later PRs, not
a record of what shipped; `docs/VISUALS.md` has the charts that exist. Research behind it:
[2026-12-04-visuals-value-sources.md](../research/2026-12-04-visuals-value-sources.md).

## Intent

Rebuild the VISUALS column from the ground up. Lose nothing it shows today, get more out of
the values it already has, and chart mechanics the app computes but never draws.

The column today is organised by mechanism: each group draws one part of the model, and
`VIS_FOR_SEC` opens groups by the sidebar section being edited. You see the part you are
changing (a dot moves on the ARB track), not what the change does to the car (balance and grip
are in other groups, or in the balance bar). Nothing states a conclusion.

The rebuild organises the column by the questions a player asks while tuning. Each group
answers one question, states the answer in a short line at the top, and draws its charts
against one reference line, the way DYNAMICS → LANDING already does with the bump stops.

## Goals

- Six question groups, agreed with the user:

  | Group | Question |
  |---|---|
  | lean | Which way will it lean? |
  | grip | Where is the grip going? |
  | brake | How will it brake? |
  | ride | How does it ride and settle? |
  | bottom | Will it bottom out? |
  | tyre | Is the tyre flat on the road? |

  DNA MATCH stays as a seventh group while a DNA is linked.
- Every value VISUALS shows today keeps a home.
- Each group has an answer line, always visible, which is also its collapsed summary.
- New charts from the research doc land one at a time, each replacing or joining a chart in its group.

## Non-goals

- No new physics in step 1. Later charts sweep existing functions. The one chart that needs
  new math, ride frequency response, is parked.
- No app-wide restyle. The user chose to keep the app's look (below). A typography pass across
  the whole app is a separate decision for later.
- No change to any tune value, solve, share code or garage backup. VISUALS is display only.

## Anti-goals

- An answer line that claims more than the model knows. The grip model has no friction
  coefficient: it can say which axle lets go first, never at what g.
- An answer line that disagrees with the balance bar or a card about the same figure. Each
  reads the variable the bar or card already reads, never a recomputation.
- A user's saved layout or pins silently losing what they hid or pinned.

## Constraints

- One `index.html`, inline React and Babel, no build step.
- Colour grammar stays: front blue, rear orange, NAT grey, target green, amber warning, the
  `── colour meanings ──` constants. Text never under 10 px; no text quietened by `opacity`.
- BEG still hides VISUALS. Tier and game gates follow the data each chart needs.
- Layout hide ids and pins are stored per user, so renamed ids need an explicit migration.

## Approaches considered

| Approach | Trade-off | |
|---|---|---|
| **A. Regroup first, then replace charts one at a time** | Each step ships and is checked in the browser on its own; ids migrate once; answer lines arrive first. For a while old charts sit under new headings. | **Picked** by the user |
| B. Build a second column beside the old one, switch when complete | No half state, but two columns in one file and one large PR at the end, with the migration last. | rejected |
| C. New charts in today's groups, regroup at the end | New mechanics soonest, but new parts get old ids and the migration and section map are done twice. | rejected |

## Decided by the user

- The six questions above.
- Approach A.
- **Look: keep the app's existing look.** JetBrains Mono, capitals for labels and readouts.
  Questions and answer lines are capitals too. Normal case in VISUALS alone would look out of
  place; if it comes, it comes as a pass across the whole app.

## Step 1 — the regroup

The current charts move into the question groups unchanged, apart from the fixes listed
under "Presentation fixes". No new chart is drawn in step 1.

### Groups, contents and gates

| Order | Group | Header | Contains (moved from) | Shown when |
|---|---|---|---|---|
| 1 | DNA | DNA MATCH | the DNA table (DNA MATCH) | `dnaLink`, as now |
| 2 | lean | WHICH WAY WILL IT LEAN? | ROLL SPLIT; ARB track (both from RIDE · ROLL · DAMPING) | always (above BEG) |
| 3 | grip | WHERE IS THE GRIP GOING? | LOAD TRANSFER's sketch, tables and fore-aft; GRIP USE with its phase toggle | PRO |
| 4 | ride | HOW DOES IT RIDE AND SETTLE? | RIDE Hz track; REBOUND ζ / BUMP ζ tracks (RIDE · ROLL · DAMPING); DYNAMICS with RIDE / ROLL views | always |
| 5 | bottom | WILL IT BOTTOM OUT? | SAG vs LOAD; the LANDING view, now its own chart rather than a DYNAMICS toggle | always; its charts need RIDE HEIGHT → CG (see answer line) |
| 6 | tyre | IS THE TYRE FLAT ON THE ROAD? | CAMBER vs ROLL; RANGES (ALIGNMENT) | Forza modes (`!physMode`) |

The brake group has no chart until the ideal brake curve lands, so it does not appear in
step 1. DYNAMICS' RIDE / ROLL / LANDING toggle becomes RIDE / ROLL; `dynView` loses `'landing'`.

Ghost rings stay on the RIDE Hz and ARB tracks. They describe the derived axle's share of a
balance, which now lives in a different group from the RIDE Hz track; the track's ⓘ says so.

### Answer lines

Capitals, at most about four words plus a figure, right-aligned in the header, amber when
the group has a warning. Each reads an existing value:

| Group | Answer line | Source |
|---|---|---|
| lean | `NEUTRAL`, `PUSH −2.1%`, `STRONG LOOSE +6.0%` (PRO); the same words with `PTS` in INT | `balWord(hbVal, hbBand, strong)` and `hbVal`: the balance bar's MID headline figure, the same variable. App's own vocabulary (PUSH = understeer, LOOSE = oversteer) |
| grip | `{PHASE} · FRONT FIRST · R 12% SPARE`, or `{PHASE} · EVEN` within 2% | `gripUseOf` for the selected phase: spare is `1 − min(use)`, and under 2% reads EVEN, GRIP USE's existing rule |
| ride | `SETTLES 0.7 S`, the slower axle; `· BUMP > REB` in amber when bump crosses above rebound | `measureSettle`, the DYNAMICS RIDE readout (`SETTLES >4 S` when it runs past the window); the existing CROSSED margin |
| bottom | worst of: `F BOTTOMS`, `LANDING INTO STOPS`, `R HIGH RISK`, `F MED RISK`, `LOW RISK`; `NEEDS RIDE HEIGHT` when the CG source is not RIDE HEIGHT | SAG's risk per axle and `landingPeakOf` |
| tyre | `ON TARGET` when both axles' dynamic camber is within 0.25° of target; otherwise the worse axle, `F 0.6° OFF`; amber when `align.limit` holds a value | CAMBER vs ROLL's `dyn` figures and `computeAlignment`'s target |
| DNA | `ALL MATCH` or `3 CHANGED` | the table's ✓ / ≠ |

The old collapsed summaries (RIDE · ROLL · DAMPING's `R … · × … · …°`, LOAD TRANSFER's front
share) are dropped from the headers; every figure in them is still printed in its chart.

Without RIDE HEIGHT → CG, the bottom group stays visible with its answer line and one line
in place of the charts saying where to switch it on, rather than vanishing as SAG does today.

### Opening by section

`VIS_FOR_SEC` maps each section to the questions its controls change:

| Section | Opens |
|---|---|
| ANTI-ROLL BARS | lean, grip |
| RIDE (springs) | lean, ride, bottom |
| DAMPERS | ride, bottom |
| CHASSIS | bottom, grip |
| BUILD | lean |
| BALANCE | lean, grip |
| BRAKES | grip (phase → ENTRY) |
| DRIVETRAIN | grip (phase → EXIT) |
| ALIGNMENT | tyre |

PIN, the tracking rules and `activeSec` work as now.

### Ids and migration

New group and part ids use a fresh namespace, so no old id changes meaning:

- Group keys: `visDna`, `visLean`, `visGrip`, `visBrake` (reserved), `visRide`, `visBottom`, `visTyre`.
  `visRide` keeps its name but changes contents, so pins migrate through the map below rather
  than by name.
- Hide ids: `visuals.q.lean`, `visuals.q.lean.split`, `visuals.q.lean.arb`, `visuals.q.grip`,
  `visuals.q.grip.wheels`, `visuals.q.grip.table`, `visuals.q.grip.foreAft`, `visuals.q.grip.use`,
  `visuals.q.grip.notes`, `visuals.q.ride`, `visuals.q.ride.hz`, `visuals.q.ride.damp`,
  `visuals.q.ride.dynamics`, `visuals.q.bottom`, `visuals.q.bottom.sag`, `visuals.q.bottom.landing`,
  `visuals.q.tyre`, `visuals.q.tyre.camber`, `visuals.q.tyre.strips`. DNA keeps `visuals.dna`.

**Hidden ids.** A hidden old group maps to its parts' new ids, not to a new group, since no
new group holds the same set:

| Old hidden id | New hidden ids |
|---|---|
| `visuals.ride` | `…lean.split`, `…lean.arb`, `…ride.hz`, `…ride.damp` |
| `visuals.ride.split` / `.arb` / `.hz` / `.damp` | `…lean.split` / `…lean.arb` / `…ride.hz` / `…ride.damp` |
| `visuals.dynamics` | `…ride.dynamics`, `…bottom.landing` |
| `visuals.sag` | `…bottom.sag` |
| `visuals.align` | `visuals.q.tyre` |
| `visuals.align.camber` / `.strips` | `…tyre.camber` / `…tyre.strips` |
| `visuals.load` | `…grip.wheels`, `…grip.table`, `…grip.foreAft` |
| `visuals.load.wheels` / `.table` / `.foreAft` | `…grip.wheels` / `…grip.table` / `…grip.foreAft` |
| `visuals.grip` | `…grip.use`, `…grip.notes` |
| `visuals.grip.notes` | `…grip.notes` |

The map runs in `repairLayout` **before** the `hideIdKnown` filter, which would otherwise drop
every old id. That one place covers stored layouts, the legacy build, and imported layout
files (`importLayouts` repairs each layout through `repairLayout`). Old ids are retired
and never reused.

**Pins** (`suspos_visuals_ui_v1`): `visRide` → lean, ride; `visDynamics` → ride, bottom;
`visSag` → bottom; `visAlign` → tyre; `visLoad`, `visGrip` → grip; `visDna` stays. The map runs
in the pins repair before the `VIS_KEYS` filter. `visRide` and `visGrip` are both old and new keys,
so the stored value gains `v: 2`; only a value without it is migrated, so a new `visRide` pin is
never mapped again on the next load.

### Guide, hints and glossary

- The three tutorial steps that spot VISUALS ids get the new ids and body text naming the
  questions.
- Existing glossary terms for charts stay (`ride-roll-damping` is retitled for the lean group,
  `dynamics-chart`, `sag-vs-load`, `load-transfer`, `grip-use`). Each group gets one new term
  whose ⓘ says what its answer line reads and the thresholds above.

### Presentation fixes in step 1

From the earlier review, the ones that are presentation only:

- Zone bands at 0.28 opacity are too faint to see. Draw them so the band reads against the
  track, staying within the `CAT_RAMP` greys.
- ROLL SPLIT prints NAT as `nat 0.47` beside `F 47 · R 53`. Print NAT and target in the same
  F/R form as the divide.

Deferred, because they touch measurement or the model's explanation rather than layout:
DYNAMICS' 1.5 s window floor (`measureSettle` is shared with the DAMPERS table), and GRIP
USE's EXIT reading against the balance bar's (pitch included vs excluded; the answer line
names the phase, which the note already explains).

### Docs and tests

- Docs in the same commit: VISUALS.md (restructured by question; each chart's reference moves
  under its group), CODE_MAP.md (`VIS_KEYS`, components, hide ids), PERSISTENCE.md (pins and
  hidden-id migration), TUTORIALS.md, HINTS.md, HISTORY.md (the behaviour change).
- Tests: the `open` keys and `VIS_KEYS` check in `tests-docs.js` follows the new keys. New checks:
  every old hide id and pin key maps only to known new ids; a layout holding every old id comes
  back from `repairLayout` with exactly the mapped set; no new id equals a retired one.
- Browser check of every group in INT and PRO, Forza and BeamNG, docked and phone.

## Later steps

Each is its own PR with its own short design before it is built. The chart specs are in the
research doc, part 3. Order:

| Step | Chart | Group | Replaces or joins |
|---|---|---|---|
| 2 | Balance curve (A) | lean | replaces ROLL SPLIT's ticks; PRO first, INT's unit open |
| 3 | Roll stiffness stack (B) | lean | replaces the ARB track and the split bar's shading |
| 4 | Tyre load-sensitivity curve (C) | grip | replaces LOAD TRANSFER's tables; the top-down sketch stays |
| 5 | Friction circle per axle (F) | grip | joins GRIP USE; the meters' figures stay printed |
| 6 | Corner timeline (G) | lean | new |
| 7 | Ideal brake curve (H) | brake | new group appears |
| 8 | Travel budget (research table, SAG row) | bottom | replaces SAG vs LOAD's lines |
| 9 | Damper force–velocity (D) | ride | joins the ζ tracks; whether they retire is decided then, since their zones are tested |
| 10 | Pitch over a bump (E) and the flat-ride marker | ride | new |
| 11 | Contact-patch angle | tyre | replaces CAMBER vs ROLL's absolute camber |
| 12 | Car elevation (I) | lean, as a hideable part | new |
| — | Ride frequency response (J) | ride | parked: needs new math and approximates split ζ |

## Left to the builder

- Exact header layout of question plus answer at the narrowest sidebar, within the 10 px floor.
- Band drawing that reads in the `CAT_RAMP` greys.
- Component names and where the new group components sit under the VISUALS banners.
- Which suite each new test lives in.

## Calls I made (check these)

- Answer-line wording and thresholds: PUSH / LOOSE from `balWord`, 0.25° for the tyre, the
  bottom group's order of severity.
- DNA stays first; the order of the six follows the user's list.
- Fresh `visuals.q.*` id namespace rather than reusing old ids.
- The bottom group stays visible with a direction line when its data is missing.
- Brake group waits for its chart rather than appearing empty in step 1.
- LANDING leaves DYNAMICS for the bottom group.
