# Flags panel and flag rules: design

Date: 2026-12-23. Status: built, merged in SoloCandy/susp-os#102, SoloCandy/susp-os#103, SoloCandy/susp-os#104, SoloCandy/susp-os#105. Written and inventoried against `main` at 90422e1.

## Summary

Every warning about a tune moves into one **FLAGS** panel, built from one list. Each flag links to the control that fixes it and to the figure it is about, and each flagged figure links back to its flag. Rows, charts and cards stop deciding for themselves what is amber.

The same spec covers eight bug fixes. Five come from the new system; three are separate commits.

**No solver changes.** Every printed tune value, share code and saved build must be identical before and after.

## Owner decisions

1. The panel is its own surface, opened from a button highlighted like the update notice. Links work in both directions.
2. Full warning text moves out of the cards and sidebar into the panel.
3. Beginner sees the same wording as other tiers, but only flags a Beginner control can fix.
4. With nothing flagged, the panel says `No flags`.
5. A Risk is quieter than a Missed.

Made after the phase 1 inventory:

6. Five missed problems join the catalogue as Missed: `arb.shareTarget`, `diff.exitTarget`, `damp.settleTarget`, `out.belowZero`, and a wider `arb.balTarget` that covers RIDE BALANCE MECH.
7. The OFFROAD preset's `damp.clicks` flag stays. The preset test lists it as a known exception.
8. `susp.bumpStops` is raised only in LANDING mode.
9. A typed alignment value outside the game's range is its own Risk, `align.reach`, separate from `align.limit`.
10. Near-limit figures and the WILL IT BOTTOM OUT? answer go neutral. Bands drawn on a chart's scale keep their amber.
11. `grip.lift` uses `balanceEnvelope`'s test only.
12. A held Power Split, diff lock or REC brake bias is a row tag, not a flag.

Everything else here is a design call, open to change. The main ones are listed at the end.

## Today

- `outWarns` builds the warnings for ARB, springs and dampers. Forza shows them at the foot of each card, plus a title-only summary (`outWarnSummary`). BeamNG lists them in full in a box above its cards.
- Other flags are made where they are drawn: `arbView.pin`, `springView`'s `flag`, `dampView`'s row notes, `brakeView.note`, `alignView.note`, `mechReachBanner`, slider readouts, the DAMPERS table's `mis`, VISUALS' `warn` props and `balanceEnvelope`'s FIT? badge.
- A missed balance target can appear in the BALANCE section, the ARB section, the Balance Guide, the ARB card and the summary at once.

## The flag list

Add a pure function, `flagsOf(ctx)`, outside `App` so the suites can slice it. `ctx` holds already-computed values (`ch`, `fe`, `dr`, `physics`, `tune`, limits, tier, game, `entrySolve`, `alignReach` and so on). It solves nothing itself.

| Field | Meaning |
|---|---|
| `id` | Stable and unique, such as `ride.hzClamp`. One per problem, not one per place it shows |
| `level` | `missed`, `risk` or `check` |
| `axle` | `F`, `R`, `both` or `null` |
| `title` | Short name. Required: a test fails without it |
| `detail` | What was asked, what was achieved, why |
| `fix` | What to change, naming controls the current tier has |
| `control` | Target for GO TO CONTROL, chosen per tier; `null` if none |
| `sources` | Every figure the flag is about, for SHOW RESULT and row markers |
| `fp` | Fingerprint of the values behind it, used by dismiss |

`detail` and `fix` are data (strings plus glossary term ids), not JSX, so tests can read them. Reuse today's wording, including `mechReachNote`. `App` calls `flagsOf` once per render. Everything else reads the result by `id` or source.

### Levels

| Level | Means | Look |
|---|---|---|
| **Missed** | You asked for something and the tune could not deliver it | Filled `!` badge, `C_WARN` amber |
| **Risk** | Delivered as asked, but it may cause trouble | Outlined `!` badge, grey text |
| **Check** | An input is stale, unusual or outside what was calibrated | Outlined `?` badge, grey text |

Shape carries the level, so it never depends on colour alone. Flags stop using `#f97316`, which is too close to the oversteer orange. Amber on a tune figure now means Missed and nothing else.

Two things lose their amber under that rule:

- **Near-limit figures** (`warnOver`, above 88% of the ceiling): output rows, the phone strip, and the VISUALS ARB dots and summary become neutral.
- **WILL IT BOTTOM OUT?'s answer line** ("F BOTTOMS", "HIGH RISK") becomes neutral.

Bands and labels that are part of a chart's scale keep theirs: SAG vs LOAD, the ARB track's top band, GRIP USE's last 5%, and LANDING's BUMP STOPS zone and labels.

### Rules

1. A mode is only judged on what it aims at. A front/rear difference is not a flag in itself.
2. One cause, one flag. If a clamp causes a missed target, raise the target flag and name the clamp in `detail`.
3. A bar at its floor or ceiling is a row tag, not a flag, unless it blocks something the user asked for. The same goes for a held Power Split, diff lock or REC brake bias.
4. A value the user typed on purpose is at most a Risk.

## Catalogue

Checked against the code in phase 1.

| Id | Level | Raised by today |
|---|---|---|
| `arb.rollTarget` | Missed | `tune.rollClamped` |
| `arb.wheelCap` | Missed | `tune.arbWheel.clamped` in 1-WHEEL % |
| `arb.balTarget` | Missed | `tune.mechBalClamped` and REQUEST in the Balance Guide. **Widened:** see below |
| `arb.shareTarget` | Missed | **new:** `tune.shareClamped`, computed today but never shown |
| `arb.biasStep` | Missed | `tune.arbBiasClamped` |
| `arb.neutral` | Missed | `tune.neutralClamped` |
| `arb.balEdge` | Risk | `mechReach` with `missed` false (today's untitled `mechedge`) |
| `ride.hzClamp` | Missed | `physics.rearHzClamped` |
| `ride.liftRisk` | Risk | `tune.coSolveLiftRisk` |
| `ride.flatRatio` | Risk | `flatRideRatioHigh` |
| `damp.clicks` | Missed | `tune.dampClamp` `ceil` / `floor`, with today's LANDING exceptions |
| `damp.crit` | Missed | `tune.dampClamp` `crit` |
| `damp.landing` | Missed | `dampView.landingWarn` |
| `damp.settleTarget` | Missed | **new:** Settle Target is faster than critical damping (100% ζ) allows; nothing today |
| `damp.over`, `damp.under`, `damp.crossed` | Risk | `dampView` row notes; also slider readouts and VISUALS |
| `brake.entry` | Missed | `entrySolve.clamped` |
| `brake.limit` | Missed | `brakeView.note` under REC and GRIP |
| `align.limit` | Missed | `align.limit`: a solved value held at the game's range |
| `align.reach` | Risk | `alignReach`: a value typed in MANUAL outside the game's range. Never occurs with `align.limit` |
| `diff.exitTarget` | Missed | **new:** `exitSplit.limit`, today only `· LIMIT` on the SOLVE EXIT readout. PRO, AWD |
| `out.belowZero` | Missed | **new:** the JBEAM ADJUST menu value would be below 0 (`below`), today the `NEEDS <0` tag. BeamNG |
| `susp.bumpStops` | Risk | the LANDING chart's INTO BUMP STOPS, in LANDING mode only |
| `grip.lift` | Risk | `balanceEnvelope` LIFT. LOAD TRANSFER and GRIP USE judge lift differently, so they stay readings and raise nothing |
| `model.fit` | Check | `balanceEnvelope` HZ, MASS, TYRE and CG, as one flag |
| `model.stagger` | Check | the Balance Guide's tyre-width line (`GUIDE_STAGGER_WARN`) |
| `cal.natBal`, `cal.arbScale` | Check | `natBalStale`, `arbScaleStale` |
| `car.unusual` | Check | each Field's `usual` range and Beginner's weight and bias box, one flag per field |
| `car.tyres` | Check | tyre sizes that cannot be read while CG comes from ride height |

**`arb.balTarget`.** Raise it whenever `hasBalTargetSolve(fe)` is true and the achieved balance is more than 0.01 from the target. `mechBalClamped` covers only the bar solvers. RIDE BALANCE MECH tries only spring ratios that keep the springs alone within 0.05 to 0.95, and can stop short with no clamp set: 279 of 1,440 combinations in a phase 1 sweep, mostly at extreme offsets. If the derived Hz clamped too, raise only this flag and name the clamp in `detail` (rule 2).

**`ride.hzClamp`.** `rearHzClamped` does not say which axle clamped. Work it out in `flagsOf` from values it already has: the axle opposite the Ride Reference, or under SHARED whichever axles sit at the Hz limit.

**`damp.settleTarget`.** Work it out from the settle time that 100% ζ gives on the reference Hz, compared with Settle Target. The default car asked for 0.10 s gives 0.21 s.

None of these needs a new solver field. Keep it that way: the BeamNG helper's `solver.js` is generated from that code.

**`susp.bumpStops`.** Outside LANDING mode the chart's drop is the one the reference axle can just catch, so the softer axle passes 100% by design (all 48 setups tried under a REAR reference and all 48 under SHARED). So outside LANDING mode the chart's ring and readout and the answer line also drop their "INTO BUMP STOPS" and "LANDING INTO STOPS" warnings.

`susp.bumpStops` is dropped when `damp.landing` covers the same axle. Keep each flag's current tier gate: `model.fit` stays PRO, because only PRO shows the figures it is about.

**Not flags, unchanged:** storage full, corrupt garage entries, unsaved car edits, RESTORE and delete confirmations, HOLD notes, `balSwitchBanner`, Tune Check's own fit marks, and scale bands such as SAG vs LOAD. `raised for Balance Target`, `raised for ARB Bias` and the `NEUTRAL CANCEL` version become plain muted text, since nothing was missed.

## The panel

**Desktop:** a drawer from the right, like GARAGE, sharing its slot so only one is open. It does not block the page, so flags clear live while a slider moves. **Phone:** a full-screen view with its own FLAGS tab in `phoneTabs`, using a flag alongside `garagePanelOpen` that `mobileView` and `goView` both know about.

**Button.** `FLAGS`, before the `?` menu, with the live count when above zero. It borrows the update notice's treatment (tinted border and background, plus the corner dot), in amber instead of green:

| State | Button |
|---|---|
| Any Missed | Amber tint and dot, with count |
| Only Risk or Check | Normal button with count, no tint or dot |
| None | Normal button |

**Contents.** Three groups in order: MISSED, RISK, CHECK, each with a count and skipped when empty. Inside a group, order follows the sidebar sections. Each entry shows badge, title, axle, `detail`, `fix`, then its buttons. With no live flags it reads `No flags`.

**Dismiss.** Risk and Check have a ×; Missed does not. A dismissed flag leaves the count and its marker turns faint but still works. It returns when its `fp` changes. `N dismissed · SHOW` sits at the bottom. This lasts for the session only, so there is no new storage key, and stale calibrations remind you next visit.

**Beginner.** Drop any flag whose `control` is `null` in Beginner. `fix` must then name Weight, Front Weight Bias, Layout, Build, Stiffness, Balance, Damping or Throttle. The wording is otherwise the same.

**Guides.** Close the panel when a guide starts, as the layout panel does.

## Links

**Flag to page.** Each entry has two buttons:

- **GO TO CONTROL** opens the setting that fixes it. Hidden when `control` is `null`.
- **SHOW RESULT** goes to the first visible entry in `sources`.

**Page to flag.** Each flagged figure gets a small badge button. Tapping it opens the panel, scrolls to that flag and highlights it.

One helper, `goToSpot(target)`, handles the page side:

1. Open what holds the target: sidebar section, VISUALS group, balance panel or phone view. Build on `jumpTo`, including its zoom correction.
2. Scroll the correct container. Do not use `scrollIntoView`; the tutorial code already avoids it because it can pick the wrong scroller on phones.
3. Outline the target for about 2 seconds and move keyboard focus to it. With reduced motion on, use a static outline.
4. The drawer stays open for sidebar targets on desktop, so several flags can be fixed in a row. It closes for results, VISUALS and phones, where it would cover the target.

**Anchors are missing today.** `Hide` draws its children unwrapped in the normal view, so most controls and output rows have no `data-hid` on the page. Give `Field`, `FeelSlider`, `Toggle` and `OutRow` roots a `data-flag-spot` id (`HideIdCtx` already carries it). Use a new attribute: reusing `data-hid` would let guide and edit-view styles match in the normal view.

**Hidden and pinned targets.** For a hidden control, the button reads `SHOW IN LAYOUT` and unhides it only when tapped. For a control pinned to MY CONTROLS, open that section instead. A hidden output card must not hide its flag, so the panel ignores layout hiding.

## What is removed

- `outWarns`, `OutWarn`, `outWarnSummary`, `OUT_WARN_TITLE`, BeamNG's warnings box and `mechReachBanner`
- The warning boxes and lines in the sidebar for flags in the catalogue
- The FIT? badge's own logic; it becomes the marker for `model.fit`

Short row tags stay (`CLAMPED`, `FLOOR`, `CEILING`, `LIMIT`). When one belongs to a flag, it becomes that flag's marker. Remove `Keep` if nothing else uses it.

## Bug fixes

### Part of the revamp

| # | Bug | Fixed when |
|---|---|---|
| 1 | VISUALS' RIDE Hz track marks the rear row whichever axle clamped. The SPRINGS card tags any axle sitting at a limit, and the RIDE sidebar marks both under SHARED | Only the clamped axle is marked, in all three places: front under a REAR reference, rear under FRONT, and only the clamped one or both under SHARED |
| 2 | The DAMPERS table turns amber on rows the mode does not aim at | A row is amber only when a Missed flag names it in `sources`. The ◄ ► arrows stay, in grey |
| 3 | An out-of-reach ENTRY brake target is not shown on the BRAKES card | `brake.entry` exists and the card's row carries its marker, in both games |
| 4 | VISUALS draws the Balance Target when nothing solves toward it | ROLL SPLIT and the RIDE Hz and ARB tracks draw target marks only when `hasBalTargetSolve(fe)` is true |
| 5 | `mechedge` has no title, so Forza's summary says "Warning" | `arb.balEdge` has a title, and a test requires one for every flag |

Bugs 1 and 2 were reproduced by running the app's own functions. For bug 1: REAR reference, Ride Stiffness 5.5 Hz, multiplier 0.5 gives front 6.00 (clamped) and rear 5.50. At Ride Stiffness 6.0 both axles read 6.00 and the SPRINGS card tags both, though only the front clamped. For bug 2: the default car on STANDARD, multiplier 1.2, settles in 0.30 s front and 0.25 s rear by design. For bug 3, a test case that clamps is 35% front weight, 0.40 m CG height, Entry vs MID +3, which stops at 40%.

Bug 2 needs the flag rule, not `damperTargets` alone. HYBRID aims between two figures, so its highlighted rows differ by design, and so does any mode with a bias set.

### Separate commits

**6. RESET with Tutorials ticked can lock the tier you are on.** `canAccessMode` should allow the current tier and every tier below it, as well as unlocked ones. RESET still marks the guides unseen. KNOWN_ISSUES says the current guide reopens after RESET, but that effect only runs when `uiMode` changes or the page loads. Check both the state right after RESET and after a reload.

**7. A full browser storage loses new garage entries.** Before SAVE, TO GARAGE, DECODE's save or RESTORE changes the list, try to write the new list first. If the browser refuses it for space, leave the garage as it was, keep the typed name, and say: `Not saved: browser storage is full. Back up and delete some entries, then try again.` A failed write leaves the old stored value intact, so no size estimate is needed. Keep the banner for other writes. Notes already stop at `NOTES_MAX`, so correct the KNOWN_ISSUES line that says they have no cap.

**8. Bad saved modes survive a reload.** Check each saved mode in `fe`, `dr`, `ch` and `uiMode` against the values its control accepts, using the existing `*_DEC` tables where there is one. A bad value falls back to its default; everything else in the record is kept.

- Run it **after** the existing migrations.
- Keep legacy values those migrations or solvers still read. `arbBalMode: 'manual'` is valid, and `'man'` is a legacy value.
- `uiMode` falls back to `beginner`.

## Out of scope

- The three brake-bias models. Reconciling them could change the recommended bias, so they need their own spec. BRK may still read as understeer on the app's own recommendation.
- Any calibration constant, threshold or balance model.
- BeamNG fast damping, slider track thickness and phone number-box width.

## Build order

One PR per phase. Each must pass on its own.

1. **Inventory. Done and reviewed;** its results are in this spec.
2. **The list.** Add `flagsOf` and its tests. Point the existing summary, cards and BeamNG box at it. The new and widened flags are in the list and tested, but these surfaces skip them until phase 3. Visible change: the `arb.balEdge` title only.
3. **Panel and links.** Add the drawer, phone tab, button, anchors, `goToSpot` and markers, then remove the old boxes in the same PR.
4. **Rules.** Apply the levels, the amber changes, dismiss, Beginner filter and bugs 1 to 4.
5. **Bugs 6, 7 and 8**, one commit each. These can also go first; nothing above depends on them.

## Tests

Add `tests/tests-flags.js`, which reads the real `index.html` like the other suites:

- Each catalogue flag has one case that raises it and one that does not
- Every flag has a title, detail, level and at least one source, and ids are unique
- Every `control` and `sources` target exists for that tier and game
- In Beginner, no flag appears without a Beginner control
- Default car and all factory presets raise no Missed flag in any game, with one named exception: OFFROAD raises `damp.clicks` in Horizon and Motorsport, because its bump dampers are scaled up off the 1-click floor. The test expects exactly that flag, so it also fails if the exception stops being needed. If another appears, report it; don't change the preset or hide the flag
- RIDE BALANCE MECH stopping short raises `arb.balTarget`, and only that flag when the Hz clamped too
- `susp.bumpStops` is never raised outside LANDING mode
- `fp` stays the same when unrelated settings change

Also add cases for bugs 6 to 8. Bug 7 needs a storage stand-in that throws a quota error; `tests-history.js` already runs `usePersist` against a fake one.

**Unchanged output:** compare printed tunes before and after across the existing golden fixtures. Any difference stops the work.

**In a browser:** extend `smoke.mjs` to open the panel in every tier and game, follow one link each way, and check there are no errors. Then check by eye at 320, 768 and 1440 px. Five phone tabs at 320 px with a two-digit garage count is the tightest fit.

## Docs

Update in the same PR as the change: CODE_MAP (components, never-hideable list, `outWarnSummary` note), HINTS (warning summary), VISUALS (colours, target marks), PERSISTENCE (bugs 7 and 8), TUTORIALS (bug 6 and any step that mentions warnings), and the glossary entry `output-warnings`. Move fixed entries from KNOWN_ISSUES to HISTORY.

If a slice marker or a function the BeamNG helper uses moves, run `../parity.sh --sync`, or say so in the PR if the helper isn't checked out.

## Calls to confirm

These are my picks, cheapest to change before phase 3:

1. A side drawer on desktop, not a centred pop-up, so sliders stay usable while it is open.
2. Dismissals last for the session, not permanently.
3. `damp.over` is a Risk, not Missed, because the user sets rebound directly.
4. The name FLAGS.
