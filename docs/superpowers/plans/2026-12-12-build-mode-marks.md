# Build-mode marks (◆) Implementation Plan

**Status: done** (all four tasks; see the PR for the rulings made while executing it).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mark with ◆ the mode that suits the current Build Type on INT/PRO selectors, add a budgeted
nudge line and a WHY FOR <BUILD> section in COMPARE, and remove the DIFFERENTIAL card's two
RECOMMENDED boxes.

**Architecture:** One data block after `MODE_GUIDE` in `index.html` contains:
- `DIFF_TYPE_BY_BUILD`, `DIFF_REC_REASON`, `BUILD_MODE`, `BUILD_MODE_NONE`;
- the pure helpers that read it.

App provides a `BuildModeCtx`. OptionSeg draws the ◆, and GuideLine and ModeCompare draw the nudge
and the WHY. Nothing is stored and no printed value moves.

**Tech Stack:** One `index.html` file (React, with Babel in the browser). The tests are Node
scripts in `tests/*.js`, plus Playwright smoke tests in `tests/browser/smoke.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-11-build-mode-star-design.md`. Read it first: the table,
the WHY texts and the rendering rules are there and are not repeated here.

## Global Constraints

- **INT and PRO only.** BEG renders no ◆, nudge or WHY. BEG's ★, USE ALL and preset ★ stay as they
  are.
- **The ◆ is a CSS `::after` on the option button, not a control.** It has no click handler, and a
  Build pick writes no mode field (`buildPickOf` is unchanged).
- **No new stored state, codec id, layout field or migration.** `tests-build.js` goldens,
  `tests-presets.js` and the helper's `solver.js` stay as they are.
- **Placement:**
  - New constants go after `MODE_GUIDE`'s closing `};` and before `SLIDER_PHASE`. That is inside
    tests-sections' `'// ── Section visibility'`…`'// Every preset authors damping'` slice, and
    outside the helper's four extract regions.
  - Don't touch anything between `// ── colour meanings ──`…`const arbRowMeta=`,
    `const DEF_CH=`…`const BRAKE_BIAS_SCALE=` or the codec.
- **Colour:** the ◆ is `#a78bfa`. On `balance.targetMode` only, it is C_TAG if the visual check
  shows a clash with PHASE TARGET's violet diamond.
- **Copy:**
  - Nudge: `◆ {OPTION} suits {BUILD}.` followed by the ◆ button's `title` when that button is
    disabled, then `See why ▸`.
  - WHY heading: `◆ WHY FOR {BUILD}`.
  - Button title: `Suits {BUILD}: see COMPARE`.
  - `{BUILD}` comes from `buildLabelOf` and `{OPTION}` from `guideLabelOf`.
- **Retired hide ids:** `out.diff.rec` and `out.diff.recCenter` are never reused.
- **Docs go in the same commit as the code** (AGENTS.md). Run `node tests/tests-docs.js` after any
  docs change.
- **Before each commit:** `git fetch origin main` and check you're not behind. Commit trailers as in
  AGENTS.md.

## Review Focus

1. **A Build pick while a #76 suggestion shows in that section:** the section shows the suggestion,
   never the build nudge too. Tested in Task 1 (`buildNudgeOf` precedence).
2. **A layout that hides the ◆ option** (`dampers.balMode:sync`): no ◆ and no nudge, and the next
   nudge entry in the section takes the line. COMPARE still lists the option with its WHY. Tested
   in Task 1 (`isHidden`) and Task 2 (smoke).
3. **A game without DIFF TYPE** (Motorsport, BeamNG): DRIVETRAIN shows no diff nudge, and nothing
   else in the section takes the budget unless it is a nudge entry. Tested in Task 1.
4. **No ride heights:**
   - BOTTOM G's and LANDING are greyed but still nudge, with "Enter ride heights in CHASSIS".
   - EQUAL CATCH and Ride Balance SHARED are not offered, so they show no ◆ or nudge.
   - Tested in Task 1 (`buildModeOffered`).
5. **A stored layout hiding a retired id loads cleanly** (`repairHidden` drops it). PRO-only ◆
   options (GRIP brakes, SOLVE EXIT, GRIP target) never show in INT. Tested in Task 3 (sections)
   and Task 1.

---

### Task 1: The data and the pure helpers

**Files:**
- Modify: `index.html`
  - new block after `MODE_GUIDE`;
  - App's `recommendedDiffType` reads `DIFF_TYPE_BY_BUILD`;
  - move `DIFF_REC_REASON` from beside `DiffTypeRec` into the block.
- Modify: `index.html`, a `buildModePresetNote` placed directly after `buildPresetOf`.
- Create: `tests/tests-build-mode.js`.
- Modify: `docs/HINTS.md` (the BUILD_MODE table), `tests/tests-docs.js` (check it field by field),
  `docs/KNOWN_ISSUES.md` (the estimates, rejected option (b), DRIFT diff on FWD).

**Interfaces (produces):**
- `DIFF_TYPE_BY_BUILD = {street:'sport',track:'race',race:'race',drift:'drift',rally:'rally',offroad:'offroad',drag:'race'}`
- `DIFF_REC_REASON`: unchanged text, moved.
- `BUILD_MODE: {[gKey]: {src: string, [build]: {opt, nudge, why, est?: true, def?: true}}}`
  - Keys are in UI order within each section.
  - Rows are exactly the spec's table.
  - The `drive.diffType` row is generated from `DIFF_TYPE_BY_BUILD` and `DIFF_REC_REASON`, with
    `nudge:true` for every build and `def:true` on `street`.
- `BUILD_MODE_NONE: {[gKey]: string}`: the reason for each of `arb.splitDir`, `align.mode`,
  `drive.diffMode`, `dampers.reboundMode`, `chassis.cgSource`, `brakes.stock`, `arb.springShare`,
  `build.type`, `beg.balMode`.
- `SUGGEST_SEC = {arb:'arb', damp:'dampers', bump:'dampers', brake:'brakes', target:'balance'}`
- `buildModePickOf(gKey, st) → string`: the base option picked now. `st = {ch, fe, dr}`; it reads
  the same defaults the selectors render with:
  - `arb.mode`: `fe.arbMode ?? 'auto'`
  - `arb.balMode`: `fe.arbBalMode ?? 'weight'`
  - `arb.neutralMethod`: `fe.arbNeutralEqual ? 'equal' : 'cancel'`
  - `ride.ref`: `fe.rideRef ?? 'front'`
  - `ride.stiffMode`: `'bottomG'` only when `fe.rideStiffMode==='bottomG' && hasRideHeights(ch)`
  - `ride.hzMode`: `fe.rearHzMode ?? 'multiplier'`
  - `dampers.balMode`: `fe.dampBalMode` if valid, else `'standard'`
  - `dampers.bumpMode`: `fe.dampingMode ?? 'ratio'`
  - `dampers.bumpBalMode`: `ownBumpBalMode(...) ?? 'same'`
  - `brakes.centre`: `dr.brakeCentre ?? 'rec'`
  - `drive.diffType`: `diffTypeOf(dr, fe.gameMode)`
  - `drive.splitMode`: `dr.diffSplitMode ?? 'set'`
  - `balance.targetMode`: `balTargetModeOf(fe)`
  - Check each default against `DEF_FE`/`DEF_DR` and the selector's render code.
- `buildModeOf(gKey, build, tier) → entry | null`: `null` in `beginner`, or where there is no
  entry.
- `buildModeOffered(gKey, base, st, tier, game) → boolean`. All of these must hold:
  - `hideIdApplies(`${gKey}:${base}`, tier, game)`;
  - the control's `HIDE_BY_ID[gKey].live?.(st, tier) ?? true`;
  - the render conditions:
    - `catch` only under `dampingMode==='landing'`;
    - `ride.hzMode:shared` only when `rideRef==='shared' && rideStiffMode==='bottomG'`;
    - `ride.hzMode:mech` only in PRO;
    - `drive.diffType` only where `diffTypesOf(game).length>1`.
  - A disabled button still counts as offered.
- `buildNudgeOf(sec, st, tier, game, {isHidden, modeNotes, suggested}) → gKey | null`:
  - takes the first `BUILD_MODE` key with `HIDE_BY_ID[key].sec===sec` whose entry for
    `st.dr.buildType` is `nudge:true`, offered, not hidden (`isHidden(key)` or
    `isHidden(`${key}:${base}`)`), and whose pick ≠ the entry's base;
  - returns `null` if `!modeNotes`, `tier==='beginner'`, `suggested==null` (a stale snapshot) or
    `suggested.has(sec)`.
- `buildModePresetNote(gKey, build, ch) → string | null`. It returns null when the build's preset
  picks the ◆ base. Otherwise:
  - `drive.diffType`: `The {BUILD} preset loads {P}.`
  - every other selector: `The {BUILD} preset loads {P}; {O} is the step after it.`
  - `{P}`/`{O}` are `guideLabelOf` labels.
  - The preset's pick is `buildModePickOf(gKey, {ch, fe:{...DEF_FE,...p.fe}, dr:{...DEF_DR,...p.dr}})`.

- [ ] **Step 1: Write `tests/tests-build-mode.js`.** It loads `index.html` with the same `slice` /
  `new Function` loader as `tests/tests-sections.js`, adding the new names to its return list, plus a
  slice to past `buildPresetOf` for the preset note. Tests:
  - `coverage`: every BUILD_MODE key is in `MODE_GUIDE` and `HIDE_OPTS`; every build key is a
    `build.type` choice; every `opt` is a `MODE_GUIDE[g].options` key whose `guideBase` is a
    HIDE_OPTS value.
  - `left alone`: every `MODE_GUIDE` key is in exactly one of `BUILD_MODE` or `BUILD_MODE_NONE`.
  - `no ◆ on a default`: `guideBase(opt) !== guideBase(MODE_GUIDE[g].def)` unless `def:true`; the
    only `def:true` is `drive.diffType.street`.
  - `agrees with the guide`:
    - for each non-`est` entry, `/\bBUILD\b/` (upper case) matches `options[opt].use`;
    - for every entry, it doesn't match `options[opt].avoid`;
    - every `est` entry's `selector + BUILD` appears in KNOWN_ISSUES.md.
  - `diff type is one table`: for all 7 builds, `opt === DIFF_TYPE_BY_BUILD[b]` and
    `why === DIFF_REC_REASON[opt]`; the `recommendedDiffType` source text contains
    `DIFF_TYPE_BY_BUILD`.
  - `beginner gets nothing`: `buildModeOf(g, b, 'beginner') === null` for all g and b, and
    `buildNudgeOf` returns null for every section.
  - `one nudge per section`, over 7 builds × `intermediate`/`pro` × games horizon/motorsport/beamng
    × `ch` with and without ride heights × `dampingMode` ratio/landing × `rideRef` front/shared ×
    `rideStiffMode` hz/bottomG: `buildNudgeOf` returns a key in that section or null, and its entry
    is `nudge:true`.
  - `precedence`: RALLY, horizon, ride heights, STANDARD damping:
    - `buildNudgeOf('dampers', …, {suggested:new Set()}) === 'dampers.balMode'`;
    - with `suggested:new Set(['dampers'])` → null;
    - with `suggested:null` → null.
  - `hidden ◆ option`: same state with `isHidden = k => k === 'dampers.balMode:sync'` →
    `'dampers.bumpMode'`.
  - `game gate`: TRACK, AWD, PRO → `buildNudgeOf('drivetrain')` is `'drive.diffType'` in horizon
    when the diff isn't RACE, and null in beamng.
  - `ride heights`:
    - without them, RALLY's `ride.stiffMode` is offered (greyed) and nudges;
    - `dampers.bumpBalMode:catch` is not offered unless LANDING + ride heights;
    - OFFROAD's `ride.hzMode:shared` is not offered under `rideRef:'front'`.
  - `PRO-only stays PRO`: `buildModeOffered` is false in `intermediate` for `brakes.centre:grip`,
    `drive.splitMode:solve` and `balance.targetMode:grip`.
  - `preset note`:
    - `buildModePresetNote('dampers.balMode','rally',DEF_CH)` ===
      `'The RALLY preset loads STANDARD; TIME SYNC is the step after it.'`;
    - `buildModePresetNote('drive.diffType','street',DEF_CH)` === `'The STREET preset loads RACE.'`;
    - `buildModePresetNote('drive.diffType','rally',DEF_CH) === null`.
- [ ] **Step 2: Run `node tests/tests-build-mode.js`.** Expected: it throws "cannot find" / fails on
  the missing names.
- [ ] **Step 3: Implement the block, the `recommendedDiffType` change and `buildModePresetNote`**
  as the Interfaces describe. The `why` texts and `src` strings are the spec's table, word for word.
- [ ] **Step 4: Run `node tests/tests-build-mode.js`.** Expected: all pass.
- [ ] **Step 5: Docs.**
  - HINTS.md: a "Build mode marks" section with a table `| Selector | Build | ◆ | Nudge | Why |`,
    one row per entry (Nudge `✱` or `—`), plus the left-alone list.
  - tests-docs.js: a check that reads BUILD_MODE as data, as it does `MODE_GUIDE_DATA` (slice from
    `const DIFF_TYPE_BY_BUILD=` to the end of `BUILD_MODE_NONE`), and requires each row.
  - KNOWN_ISSUES.md: one entry listing the `est` entries, rejected option (b) with the spec's three
    reasons, and DRIFT diff recommended on FWD.
- [ ] **Step 6: Run the whole suite loop from AGENTS.md.** Expected: every suite passes, including
  tests-build, tests-presets and tests-docs.
- [ ] **Step 7: Commit** with the subject `Build-mode marks: the BUILD_MODE table and its helpers`.

### Task 2: Render the ◆, the nudge and WHY FOR <BUILD>

**Files:**
- Modify: `index.html`: CSS, `BuildModeCtx`, `OptionSeg`, `GuideLine`, `ModeCompare`, and App's
  provider around the sidebar, inside `LayoutCtx.Provider`.
- Modify: `tests/browser/smoke.mjs`: a new case.
- Modify docs:
  - glossary: new `build-mode`; `build-type` [INT]; `factory-presets`;
  - `MODE_GUIDE['build.type'].decides`, `HINT_BUILD_TYPE` and their HINTS.md quotes;
  - TUTORIALS.md INT row;
  - PRESETS.md;
  - CODE_MAP.md;
  - HISTORY.md.

**Interfaces:**
- Consumes everything from Task 1.
- Produces:
  - `BuildModeCtx = React.createContext(null)`;
  - App's value is `uiMode==='beginner' ? null : {build: dr.buildType ?? 'street', tier: uiMode, ch, nudges: Set<gKey>}`.
    `nudges` is `buildNudgeOf` over the six sections. Its inputs:
    - `isHidden` and `modeNotes`: the ones App gives `LayoutCtx`;
    - `suggested`: `null` unless the `suggest` snapshot is current (the same test as `suggestLine`:
      `suggest.fe===fe && suggest.dr===dr && suggest.ch===ch && suggest.uiMode===uiMode`), and
      otherwise the set of `SUGGEST_SEC[k]` for each `k` whose `suggestLine(k)` would render.
- [ ] **Step 1: Write the smoke case "intermediate · horizon · build ◆ and nudge".**
  - Setup: RALLY, AWD, ride heights set, STANDARD damping.
  - Assert:
    - `button[data-opt="sync"][data-build-mode="RALLY"]` exists;
    - `[data-build-nudge="dampers.balMode"]` is visible;
    - clicking its "See why" shows `[data-mode-compare="dampers.balMode"] [data-guide-opt="sync"] [data-guide-why]`;
    - clicking TIME SYNC removes `[data-build-nudge="dampers.balMode"]`;
    - after switching to BEG, `document.querySelectorAll('[data-build-mode]').length === 0`;
    - on STREET with SPORT diff, no `[data-build-nudge]`.
  - Use JS `evaluate` clicks and open collapsed sections first, as the earlier smoke cases do.
- [ ] **Step 2: Run `node tests/browser/smoke.mjs`.** Expected: the new case fails.
- [ ] **Step 3: Implement.**
  - CSS: `.tog[data-build-mode]{position:relative}` and
    `.tog[data-build-mode]::after{content:'◆';position:absolute;top:1px;right:3px;font-size:8px;line-height:1;color:#a78bfa;pointer-events:none}`.
  - OptionSeg:
    - with the context, `buildModeOf(gKey, build, tier)` and MODE NOTES on, clone the shown button
      whose `data-opt` is the entry's base. Add `data-build-mode={buildLabelOf(build)}` and the
      title, unless that choice is layout-hidden; the edit view's faded button keeps it.
    - Pass GuideLine `bm={entry, label, disabledTitle}`, where `disabledTitle` is the ◆ button's
      `title` when `disabled`, and `nudge={ctx.nudges.has(gKey)}`.
  - GuideLine:
    - owns COMPARE's `open` state and passes `open`/`setOpen` to ModeCompare;
    - draws the nudge (`data-build-nudge={gKey}`, 10 px, T_FAINT, ◆ in violet) between the picked
      line and COMPARE;
    - "See why" is `<button type="button" className="guide-tog">`. It opens COMPARE and asks it to
      scroll the ◆ block into view (`scrollIntoView({block:'nearest'})` in an effect).
  - ModeCompare:
    - in the ◆ option's block, before GUIDE_PARTS, a `data-guide-why` div:
      `borderLeft:'2px solid #a78bfa'`, a faint violet background, the heading, `why`, then
      `buildModePresetNote(gKey, build, ch)` when non-null;
    - the tag list gets `◆ {BUILD}`; the table row header gets a ◆;
    - the variant rule: `arb.balMode`'s entry `neutral.equal` lights the `neutral.equal` block and
      the NEUTRAL button.
  - No props change for callers outside OptionSeg. Spring Share's hand-drawn GuideLine passes no `bm`.
- [ ] **Step 4: Run `node tests/browser/smoke.mjs`.** Expected: every case passes. Then run the
  suite loop: all pass, with tests-sections unchanged.
- [ ] **Step 5: Docs** as listed under Files, then run `node tests/tests-docs.js`. Expected: pass.
- [ ] **Step 6: Commit** with the subject `Build-mode marks: ◆ on the option, the nudge line and WHY FOR <BUILD>`.

### Task 3: Remove the RECOMMENDED boxes

**Files:**
- Modify `index.html`:
  - Delete:
    - the Forza DIFFERENTIAL card's recommendation row (the IIFE after `<CardFigs figs={cardFigs.diff}/>`);
    - BeamNG's `diffRec` and its three uses;
    - the CENTRE SPLIT card's `CenterSplitRec`;
    - `DiffTypeRec`, `CenterSplitRec`;
    - the HIDE_ITEMS rows `out.diff.rec` and `out.diff.recCenter`.
  - Add `HIDE_RETIRED` beside `HIDE_ITEMS`.
  - Change:
    - POWER SPLIT's and MANUAL Centre Split's `hint`;
    - the AWD Centre Diff tutorial step: drop the `out.diff.recCenter` spot and reword `body` and
      `absent.text`;
    - the "Differential" step's body gains the ◆ clause;
    - the comments that name the boxes (`AWD_CENTER_MIN`, `recommendedCenterOf`, `RowGroup`, the
      DEF_DR `diffType:'sport'` note, the `diffTypePick` comment);
    - the glossary entries `diff-output`, `diff-type`, `build-type` and `power-split`;
    - `MODE_GUIDE['drive.diffType'].decides`: "The RECOMMENDED box names the type for your build" →
      "◆ marks the type for your build".
- Modify: `tests/tests-sections.js` (retired ids) and `tests/browser/smoke.mjs`.
- Modify docs:
  - HINTS.md: the RECOMMENDED / CENTRE SPLIT entry, the DIFFERENTIAL card text, the POWER SPLIT
    hint and the decides quote;
  - TUTORIALS.md: step 12's row;
  - CODE_MAP.md: drop the two component rows, add `HIDE_RETIRED`, reword the
    `out.diff.recCenter` spotlight note;
  - KNOWN_ISSUES.md: the Rally/Offroad line;
  - SLIDERS.md: the REC refs line and the POWER SPLIT row;
  - HISTORY.md.

**Interfaces:**
- Produces `HIDE_RETIRED = ['out.diff.rec','out.diff.recCenter']`.
- The POWER SPLIT hint, built in App:
  - `` `Share of drive sent to the rear; toward REAR = more oversteer. REC ${recommendedCenter}% rear for a ${BUILD} build: ${CENTER_REASON[build]}. Click REC to set it.` ``
  - PRO adds `` ` Traction-neutral ${_neutralCenter}% · ${BUILD} bias +${_centerBias}%.` ``
  - The MANUAL Centre Split field uses the same text.
- [ ] **Step 1: Tests first.**
  - tests-sections, `retired hide ids`:
    - no HIDE_ITEMS id is in `HIDE_RETIRED`;
    - no TUTORIALS step's `spot` names one;
    - `repairLayouts` on a layout whose `hidden` holds both returns `hidden` without them.
  - tests-build-mode, `boxes gone`: the app source has no `DiffTypeRec` or `CenterSplitRec`, and
    `out.diff.rec` appears only inside `HIDE_RETIRED`.
  - Smoke "intermediate · horizon · AWD: no RECOMMENDED boxes, REC sets the split":
    - TRACK, AWD, RACE diff, `diffCenter` 50;
    - the output column has no text `RECOMMENDED` or `→ USE`;
    - clicking POWER SPLIT's `REC` ref sets the box to `recommendedCenter` (read from the hint's
      `REC n%`).
  - Smoke "intermediate · beamng · AWD centre card": the CENTRE SPLIT card shows Base Torque Split
    and no `RECOMMENDED`.
- [ ] **Step 2: Run tests-sections, tests-build-mode and smoke.** Expected: the new checks fail.
- [ ] **Step 3: Implement the deletions and changes under Files.**
  - `recommendedDiffType` stays (Task 1 and the Build pick note read it), and so do
    `recommendedCenterOf`, `recExitDrive` and `buildPickOf`.
  - Remove `CENTER_REASON` only if nothing reads it. The POWER SPLIT hint does, so it stays.
- [ ] **Step 4: Run the suite loop, `node tests/tests-docs.js` and the smoke tests.** Expected: all
  pass; tests-build's goldens are unchanged.
- [ ] **Step 5: Docs** as listed under Files. Grep docs and index.html for `RECOMMENDED`,
  `→ USE`, `recCenter` and `CENTRE SPLIT box`, and fix every remaining mention of the boxes.
- [ ] **Step 6: Commit** with the subject `DIFFERENTIAL output: remove the RECOMMENDED boxes; the ◆ and POWER SPLIT's REC carry them`.

### Task 4: Look at it, review, land

**Files:** none new. Screenshots go in the scratchpad only.

- [ ] **Step 1: Playwright screenshots** at deviceScaleFactor 1:
  - INT and PRO × RALLY and TRACK × a 375 px phone and desktop;
  - MODE NOTES off (no ◆, no nudge);
  - a layout hiding `dampers.balMode:sync`;
  - PRO BALANCE with the Balance Guide's PHASE TARGET diamond beside `balance.targetMode`'s ◆. If
    the two read as one, switch that selector's ◆ to C_TAG and note it in HINTS.md;
  - the Horizon DIFFERENTIAL card and the BeamNG CENTRE SPLIT card without boxes.
  - Check that no selector row reflows when the ◆ appears.
- [ ] **Step 2: `/code-review`** on the branch, then fix the findings.
- [ ] **Step 3: `../parity.sh`.** Expected: PARITY OK with `CI=1`, and no `solver.js` drift. No
  extract region was touched, so no `--sync` is needed. Locally, only the LuaJIT step fails.
- [ ] **Step 4:** Set the spec's status line to "implemented" and this plan's to done. Open the PR
  using the repo template, then merge once CI is green and the owner approves.
