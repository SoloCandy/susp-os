# Build-mode marks (◆) on INT/PRO mode selectors — design

Date: 2026-12-11. Status: **implemented** (PR on `claude/quirky-dijkstra-3msvlu`); **approved by the owner on 2026-12-12**, with one addition: the
DIFFERENTIAL card's two RECOMMENDED boxes (diff type, AWD centre split) are removed from the
output (see "Removing the RECOMMENDED boxes"). No plan or code yet. Decided
with the owner before writing: presets stay on Beginner's modes (option (a)), and the mark is ◆,
not ★, so ★ keeps its one meaning (the build's factory preset). The file name keeps the brief's
"star".

## Context

The app already gives per-build guidance in several places:
- **Slider ranges:** BUILD_TYPICAL draws TYPICAL brackets.
- **Preset values:** BEG's ★ points and the garage's ★ FOR YOUR BUILD.
- **The diff type:** DIFFERENTIAL's RECOMMENDED box, with → USE (removed by this design; see below).

What's missing is which **mode** a build lives in. MODE_GUIDE's `use:` text already names builds
for most selectors, but only inside COMPARE, where nobody looks unless they already suspect the
mode.

This feature adds a display-only mark ◆ on the option that suits the current Build Type. A nudge
line points into COMPARE only where the reason is strong. COMPARE gets a highlighted WHY FOR
<BUILD> section on that option.

Nothing is stored, nothing is switched, and nothing printed moves.

## Rules (from the brief, plus decisions)

- **INT and PRO only.** In BEG nothing renders: no ◆, nudge or WHY. BEG's ★ and USE ALL are
  untouched.
- **◆ is a mark, not a control.** It is part of the option button's face. Clicking the button picks
  the option, as it always has. Clicking the ◆ itself does nothing extra.
- **A Build Type pick never switches a mode** and never writes a field. `buildPickOf` is unchanged.
- **◆ only where a build has a real reason.** There is no ◆ on a default that is just the default.
  One exception, explained below: DIFF TYPE on STREET.
- **No new stored state, codec id, layout field or migration.**
  - `printedTuneKey` doesn't change for any save, code or preset.
  - tests-build goldens, tests-presets and the helper's `solver.js` stay as they are.
  - Every new table sits outside the four sliced regions. MODE_GUIDE is at about the 5.6k line,
    after `BRAKE_BIAS_SCALE` and before `GAME_MODE_ENC`, so no helper re-sync is needed.
- **Presets stay on BEG_LOCK modes (decision (a)).**
  - The WHY section says so honestly when the build's preset loads a different option.
  - The rejected option (b) goes to KNOWN_ISSUES with its reasons:
    - it moves preset prints;
    - it breaks the "same tune in every tier" rule, which holds because presets run exactly
      BEG_LOCK;
    - LANDING, BOTTOM G's and SHARED need ride heights that presets never set.

## The table: `BUILD_MODE`

`BUILD_MODE[selector][build] = {opt, nudge, why, est?}`.

- `opt` is a MODE_GUIDE option key and may carry a variant (`'neutral.equal'`). The ◆ goes on the
  button whose `data-opt` is its base.
- `nudge:true` means a strong affinity: it gets the nudge line. Otherwise the option gets only the
  ◆ and the WHY.
- `est:true` means the choice is an estimate, not a statement of MODE_GUIDE's `use:` text. Each
  estimate is listed in KNOWN_ISSUES, as BUILD_TYPICAL's E rows are.
- `src` per selector, BUILD_TYPICAL style:
  - **G:** MODE_GUIDE `use:` names the build.
  - **C:** a code table.
  - **E:** estimate.
- A build that isn't listed has no ◆.

Builds are STREET, TRACK, RACE, DRIFT, RALLY, OFFROAD and DRAG. ✱ marks a nudge entry.

| Selector (tier, gate) | Build → ◆ option | Why (draft; the WHY text) | Src |
|---|---|---|---|
| **arb.mode** Stiffness Mode | RALLY → 1-WHEEL % ✱ | Gravel and broken roads hit one wheel at a time. 1-WHEEL % caps the bars by what they add to that hit, so each wheel follows the ground (RALLY runs 5–10%). | G (`wheel` use: "RALLY and OFFROAD (5–10%)"), C BUILD_TYPICAL.arbWheel |
| | OFFROAD → 1-WHEEL % ✱ | Rocks and ruts lift one wheel at a time. A low 1-WHEEL % keeps the bars out of the way (OFFROAD runs 2–8%). | G, C |
| | TRACK → ROLL ° | A circuit car is tuned to a lean figure. ROLL ° holds it while the springs change (TRACK runs 1.2–2.0°). | G (`roll` use: "TRACK and RACE…"); **E** for ROLL over SHARE %, which use: also names |
| | RACE → ROLL ° | As TRACK; RACE runs 0.6–1.2°. | G, **E** as above |
| **arb.balMode** Balance Mode | TRACK → NEUTRAL (EQUAL ROLL variant) | Circuit tunes set balance with the Rear/Front Multiplier. NEUTRAL then adds roll stiffness without moving it. | G (`neutral.equal` use: "TRACK and RACE, once the balance is set…") |
| | RACE → NEUTRAL | As TRACK. | G |
| **arb.neutralMethod** (shown under NEUTRAL) | TRACK, RACE → EQUAL ROLL | Flatter and quicker to respond, at the balance the springs already give. | G |
| **ride.ref** Ride Ref. | DRAG → REAR | A drag tune is the rear's squat on launch, so the rear spring is the one you set. | G (`rear` use: "DRAG builds…"). No nudge: its avoid: says FRONT is easier for a first tune |
| | OFFROAD → SHARED | With BOTTOM G's, both axles bottom out on the same hit, and RIDE BALANCE SHARED unlocks. | G (`shared` use: "BOTTOM G's tunes…"), **E** for OFFROAD only (not RALLY) |
| **ride.stiffMode** (INT, live with ride heights) | RALLY → BOTTOM G's ✱ | Rally cars run out of travel before they run out of Hz. BOTTOM G's sets the springs by the hit they take before bottoming. | G (`bottomG` use: "RALLY and OFFROAD builds") |
| | OFFROAD → BOTTOM G's ✱ | Trucks and buggies land jumps; set the springs by the landing they survive. | G |
| **ride.hzMode** Ride Balance | RALLY → FLAT RIDE | Fast, bumpy stages: FLAT RIDE times the rear to the front, so the car doesn't pitch over crests. | G (`flatRide` use: "STREET and RALLY on fast, bumpy roads") |
| | OFFROAD → SHARED ✱ (offered only under RIDE REF. SHARED + BOTTOM G's) | Both ends take the same hit before bottoming, so neither axle bottoms first on a landing. | G (`shared` use: "OFFROAD and RALLY trucks and buggies") |
| **dampers.balMode** Damping Balance Mode | RALLY → TIME SYNC ✱ | Stage roads hit both axles in quick succession. TIME SYNC settles both ends at the same moment, so the car stays level over crests and ruts. | G (`sync` use: "STREET and RALLY on bumpy roads") |
| **dampers.bumpMode** Bump Mode | RALLY, OFFROAD → LANDING ✱ | Bump set from a drop height, so the car takes a landing without bottoming. | G (`landing` use: "RALLY…; OFFROAD") |
| **dampers.bumpBalMode** (offered under LANDING) | RALLY, OFFROAD → EQUAL CATCH ✱ | Under LANDING, both axles catch the same drop, so the car lands level. | G (`catch` use: "RALLY, OFFROAD…") |
| **brakes.centre** (PRO) | TRACK, RACE → GRIP | Braking zones into hard stops reward stopping distance. GRIP centres the bias on the grip each axle has. | G (`grip` use: "TRACK and RACE builds with heavy braking zones") |
| **drive.diffType** (Horizon) | every build → `DIFF_TYPE_BY_BUILD[build]` ✱ | `DIFF_REC_REASON[rec]`, the text the RECOMMENDED box printed | C (`recommendedDiffType`'s table, see below) |
| **drive.splitMode** (PRO, AWD, AUTO, not SPORT) | TRACK, RACE → SOLVE EXIT | Once mid-corner is set, the split is set by how loose exit should be against it. | G (`solve` use: "AWD TRACK and RACE cars…") |
| **balance.targetMode** (PRO) | TRACK, RACE → GRIP | A circuit tune is judged neutral at the limit mid-corner, which is what GRIP aims for. | G (`grip` use: "TRACK and RACE cars") |
| | DRIFT → RANGE | A drift car's balance sits far from most cars' own lean. RANGE aims at the DRIFT band instead of a step off natural. | **E** (`range` use: says "any build") |

**No ◆ for any build, deliberately.** Each of these goes in `BUILD_MODE_NONE` with its
reason, as SLIDERS.md does for the direction rule.
- **arb.splitDir:** chosen by the car's weight, not the build. The #76 ARB suggestion already covers
  it.
- **align.mode, drive.diffMode:** AUTO is every build's answer. MANUAL is for copying a tune.
- **dampers.reboundMode, chassis.cgSource, brakes.stock:** about the data or the car, not the
  build.
- **arb.springShare:** a CO-SOLVE detail.
- **build.type:** the build itself.
- **beg.balMode:** BEG.
- **STREET, DRIFT** get no ◆ on any suspension selector. STREET is what the defaults are for. DRIFT
  is a balance and diff story, which BUILD_TYPICAL, RANGE and the diff already carry.

**Nudge budget.**
- With all nudge (✱) entries, RALLY collects at most six and OFFROAD at most seven (DIFF TYPE included, Horizon only).
- At most **one nudge per section shows at a time** (see "Budget and precedence" below). Because LANDING → EQUAL CATCH
  and BOTTOM G's → SHARED depend on each other, they appear one after another as you take them.
- STREET, TRACK, RACE and DRIFT see at most one nudge, on DIFF TYPE in Horizon; their other entries are mark-only.

## DIFF TYPE: the ◆ replaces the RECOMMENDED box

- Lift the inline map in App's `recommendedDiffType` into a top-level
  `DIFF_TYPE_BY_BUILD={track:'race',race:'race',street:'sport',drift:'drift',rally:'rally',offroad:'offroad',drag:'race'}`,
  beside `DIFF_REC_REASON`. `recommendedDiffType` reads it, so its output is unchanged.
- `BUILD_MODE['drive.diffType']` is generated from it, not written out. Its `why` is
  `DIFF_REC_REASON`. One table, so the recommendation can't split in two.
- **A nudge entry for every build.** With the RECOMMENDED box gone (next section), the ◆ and its
  nudge line are the only place the build's diff is recommended, so it is graded ✱. It has no
  → USE: the user picks DIFF TYPE themselves, as for every other ◆.
- **STREET → SPORT is the one ◆ on a default.** Here the recommendation is a real call (the box
  made it, and the STREET preset loads RACE). The table flags it `def:true`, and the test allows
  only flagged entries on a default. A fresh install (STREET, SPORT) matches, so it shows no nudge.
- **Noted, not changed:** DRIFT recommends DRIFT on FWD too, while DRIFT's avoid: says "FWD cars".
  This is the existing recommendation. The ◆ follows it. It goes to KNOWN_ISSUES as a follow-up.

## Removing the RECOMMENDED boxes (owner's addition)

Both build recommendations leave the output column. The output shows what to type into the game;
the recommendation moves next to the control it is about.

**What goes:**
- Horizon's DIFFERENTIAL card: the whole recommendation row under the locks: the RECOMMENDED
  diff-type box, the CENTRE SPLIT box, and their ✓ lines once matched.
- BeamNG: the `diffRec` box (only ever drawn in Horizon, `diffTypePick`, so already dead there)
  and the CENTRE SPLIT card's RECOMMENDED box. The card keeps its Base Torque Split row.
- Components `DiffTypeRec` and `CenterSplitRec`. `DIFF_REC_REASON` stays (the ◆'s `why`);
  `CENTER_REASON` stays and moves to the POWER SPLIT hint (below).
- HIDE_ITEMS rows `out.diff.rec` and `out.diff.recCenter`. **Retired, never reused**: a new
  `HIDE_RETIRED` list holds them, and tests-sections checks no HIDE_ITEMS id is in it. A layout
  that stored either one drops it on load, through the existing unknown-id filter
  (`repairHidden`), which is harmless: the thing it hid no longer exists. No migration.

**What stays, so nothing is lost but the boxes:**
- **Diff type:** the ◆ on the DIFF TYPE selector, its nudge line and WHY FOR <BUILD> in COMPARE.
- **Centre split:** the POWER SPLIT slider already carries a REC mark at `recommendedCenter`, and
  a labelled ref is a click target (`sli-ref`, "Set to REC"): one click does what → USE did, as one
  undo step. MANUAL's Centre Split field keeps its REC ref too.
- The box's words move into POWER SPLIT's ⓘ hint (and the MANUAL field's), replacing its static
  "60–70% rear is typical for track": "REC 64% rear for a TRACK build: rear-weighted for rotation
  and exit drive (CENTER_REASON). Click REC to set it." PRO adds the breakdown the box had:
  "traction-neutral 58% · TRACK bias +6%".
- `recommendedCenterOf`, `recommendedCenter`, SOLVE EXIT's REC point (`recExitDrive`) and the build
  pick's centre-split carry (`buildPickOf`) are untouched. A Build pick still moves AUTO's split
  with the recommendation and keeps the nudge, and the build-pick note still names it.
- Output-card text that pointed at the boxes (`AWD_CENTER_MIN`'s comment, `RowGroup`'s colour
  note, `recommendedCenterOf`'s "→ USE" and "PRO breakdown" lines) is reworded to the slider.

**Printed values:** none move. The boxes were display and an apply button; `printedTuneKey`, the
goldens and the presets don't read them. The helper slices nothing from these regions.

**Guides:** the INT tutorial's "AWD Centre Diff" step spots `out.diff.recCenter` and its body and
absent note say "the CENTRE SPLIT box recommends a value and → USE applies it". It drops that spot
(keeping `drive.powerSplit`, `drive.frontExit`, `out.card.center`) and is reworded to the REC mark
on POWER SPLIT. The "Differential" step gains a clause on the ◆ on DIFF TYPE.

## Rendering

**Context.**
- A new `BuildModeCtx` is provided by App: `{build, tier, nudgeIn(sec)}`.
- With no provider (modals, BEG) it is `null`, and OptionSeg draws exactly what it does today.
- App passes `null` in BEG.

**The ◆ on the button.**
- In OptionSeg, the button whose `data-opt` is the entry's base gets `data-build-mode="RALLY"`.
- CSS `.tog[data-build-mode]::after{content:'◆'}`: a small glyph in the button's top-right corner.
- `title`: "Suits RALLY: see COMPARE".
- Because it is a pseudo-element:
  - `segText` doesn't count it, so the column fit (`SEG_CH`) doesn't change and no row reflows on a
    375 px phone;
  - the button's label text is unchanged for tests and screen readers. The nudge line and WHY carry
    the meaning in text.
- **Colour:** `#a78bfa`, the app's existing "build" colour (the garage BLD tag). It is distinct from
  ★ FOR YOUR BUILD's indigo `#818cf8`, USE blue and C_WARN.
- **Clash to check:** PRO's Balance Guide draws PHASE TARGET as a violet diamond. That sits next to
  balance.targetMode's ◆ GRIP for TRACK and RACE. If the visual check finds it confusing, that one
  selector's ◆ uses C_TAG grey. Open point 2.

**Where no ◆ shows.**
- **Not offered:** PRO-only in INT, a game that lacks it, EQUAL CATCH outside LANDING, SHARED
  outside its gate. There is no ◆, no nudge, and COMPARE doesn't list it.
- **Disabled** (BOTTOM G's, LANDING or EQUAL CATCH with no ride heights): the ◆ shows on the greyed
  button. The nudge appends the button's own `title`: "Enter ride heights in CHASSIS".
- **Hidden by the layout:** there is no ◆ and no nudge, because the user hid that choice on
  purpose. COMPARE still lists it, as it does today, with its WHY. In the edit view the ◆ shows on
  the faded button.
- **MODE NOTES off:** hides the ◆ too, as well as the line, COMPARE and the nudge. The ◆ is mode
  guidance, which that switch turns off.

**Nudge line.** GuideLine, under the picked option's line and above COMPARE ▸:
`◆ TIME SYNC suits RALLY. See why ▸`, with `data-build-nudge={gKey}`, 10 px, T_FAINT, ◆ in violet.
- "See why" is a text button. It opens this selector's COMPARE (ModeCompare's `open` lifts into
  GuideLine) and scrolls its ◆ block into view. It opens guidance only and never picks the mode.
- It shows only when **all** of these hold:
  1. the entry has `nudge:true`;
  2. the picked base ≠ the ◆ base;
  3. the option is offered and not hidden by the layout;
  4. MODE NOTES is on;
  5. the section's budget allows it (next point).
- **When picked = ◆:** no line. The lit button with its ◆ already says it, and a confirmation line
  under every matched selector is the wallpaper the budget exists to avoid.

**Budget and precedence with the #76 mode suggestions.**
- App computes `nudgeIn(sec)`: the first nudge entry, in section order, that passes 1–4. Only that
  selector in the section shows its line.
- A section showing a #76 suggestion shows **no** build nudge:
  - `arb` → ARB;
  - `damp`/`bump` → DAMPERS;
  - `brake` → BRAKES;
  - `target` → BALANCE.
- The suggestion is about this tune and the ◆ about builds in general. Two lines in one section
  pointing at different modes would contradict each other.
- The ◆ and the WHY stay either way.
- `nudgeIn` reads the same debounced `suggest` snapshot that `suggestLine` reads. **As built:**
  while that snapshot is stale (300 ms after an edit) the last current set of suggestion sections
  stands (`suggestedSecsOf`), rather than no nudge at all. Hiding every nudge while stale, as first
  written, made each line vanish on a drag's first tick and the slider below it jump under the
  pointer, which defeated the reason a nudge's layout shift was accepted (only on a Build pick). A
  nudge can now flash only where a suggestion newly appears in its section after an edit.
- Where the suggestion and the ◆ name the same mode (`dampSuggestion` → TIME SYNC on RALLY), they
  agree, and the suggestion's line, which can USE, is the one shown.

**COMPARE (ModeCompare).**
- The ◆ option's block gets a `data-guide-why` section **above** Pick this if:
  - a 2 px violet left border, a faint violet background, and the heading `◆ WHY FOR RALLY`;
  - then `why`;
  - then, when the build's preset loads a different option on that selector, one more sentence:
    "The RALLY preset loads STANDARD, as every preset and Beginner do; TIME SYNC is the step after
    it."
- The preset's option is read from `buildPresetOf(build)` through the table's field map: each
  selector's HIDE_ITEMS `fields`. Nothing is hand-written, so it can't go stale.
- The block's tag list gains `◆ RALLY`. The table row header gains a ◆.

**Build changes mid-tune.**
- The ◆, nudges and WHY appear and disappear on the next render. This is display only, with no
  undo step of its own: the Build pick is already one ↩, and undoing it brings them back.
- A nudge line appearing is a one-line layout shift in the input column. We accept it on purpose:
  - it happens only on a Build pick, which already moves cards and shows the build-pick note;
  - at most one line per section;
  - no animation.

## Tests

**New `tests/tests-build-mode.js`** (reads `index.html` as data, as tests-sections does):
1. **Coverage:**
   - every BUILD_MODE key is a MODE_GUIDE key and a HIDE_OPTS control;
   - every build key is a `build.type` option;
   - every `opt` is a MODE_GUIDE option key whose base is a HIDE_OPTS choice.
2. **No ◆ on a default** unless the entry is flagged `def:true`. Only drive.diffType STREET is.
3. **Agreement with the guide text:**
   - for each non-`est` entry, the ◆ option's `use:` names the build as a whole word;
   - for every entry, the ◆ option's `avoid:` doesn't name the build.
   - Estimates must appear in KNOWN_ISSUES (as tests-typical checks E rows).
4. **DIFF TYPE:** `BUILD_MODE['drive.diffType'][b].opt === DIFF_TYPE_BY_BUILD[b]` and `why ===`
   `DIFF_REC_REASON[...]` for all seven builds, and `recommendedDiffType` reads the const.
5. **Tier gate:** an entry whose option is PRO-only (HIDE_OPTS tiers) is never a nudge an INT user
   could be shown without the option.
6. **Budget:** a pure `buildNudgeOf(sec, state, suggest)` helper returns at most one selector per
   section, and none in BEG.
   - Run it over the 7 builds × tiers × a grid of fe/ch states, and check precedence against a
     stubbed suggestion.
7. **Left-alone list:** every MODE_GUIDE selector is either in BUILD_MODE or in `BUILD_MODE_NONE`
   with a reason, so a new selector has to decide.

8. **Boxes gone:** `DiffTypeRec`, `CenterSplitRec` and the two retired ids are absent from
   `index.html` outside `HIDE_RETIRED`; no tutorial step spots a retired id; POWER SPLIT's hint
   names `CENTER_REASON[build]`.

**Unchanged and must stay green:** tests-build (goldens), tests-presets, tests-sections (MODE_GUIDE
coverage), tests-suggest.

**tests-docs.js:** HINTS.md gets the BUILD_MODE table, and tests-docs reads it field by field, as it
does MODE_GUIDE.

**Smoke** (`tests/browser/smoke.mjs`), "intermediate · horizon · build ◆ and nudge":
- RALLY, ride heights set, STANDARD damping: `[data-build-mode]` sits on `sync`, and
  `[data-build-nudge="dampers.balMode"]` shows.
- Clicking "See why" opens `[data-mode-compare]` with `[data-guide-why]` in the sync block.
- Picking TIME SYNC removes the nudge.
- Switching to BEG leaves no `[data-build-mode]` on the page.
- STREET shows no nudge anywhere.
- Horizon AWD, any tier: the DIFFERENTIAL card has no RECOMMENDED or CENTRE SPLIT box, and clicking
  POWER SPLIT's REC mark sets the split to `recommendedCenter`. BeamNG AWD: the CENTRE SPLIT card
  shows Base Torque Split only.

**Visual check (Playwright screenshots):**
- INT and PRO, RALLY and TRACK, a 375 px phone and desktop.
- MODE NOTES off; a hidden ◆ option; the PRO balance section next to the PHASE TARGET diamond.

## Docs to update in the implementation PR

- **HINTS.md:** a "Build mode marks" section: the table, the nudge text and budget, the WHY section,
  precedence with mode suggestions, and the left-alone list.
- **Glossary:**
  - a new `build-mode` term (◆, INT/PRO);
  - `build-type` [INT] gains a sentence;
  - `factory-presets` says presets stay on Beginner's modes, so a ◆ may name another mode.
- **MODE_GUIDE `build.type` decides and HINT_BUILD_TYPE:** one clause on the ◆ marks.
- **TUTORIALS.md**, "What each tier adds", INT row: "◆ marks the mode that suits your build, with
  why in COMPARE".
- **PRESETS.md:** presets keep BEG_LOCK modes on purpose, with a pointer to the ◆.
- **KNOWN_ISSUES.md:** the E entries, the rejected (b) with its reasons, and DRIFT diff on FWD.
- **CODE_MAP.md:** BUILD_MODE, BUILD_MODE_NONE, DIFF_TYPE_BY_BUILD, BuildModeCtx and `buildNudgeOf`.
  Also that none of them is in a sliced region.
- **Box removal:** HINTS.md (the RECOMMENDED / CENTRE SPLIT entry and the DIFFERENTIAL card text,
  the POWER SPLIT hint, MODE_GUIDE `drive.diffType` decides, which says "The RECOMMENDED box names
  the type"); glossary `diff-output`, `diff-type`, `build-type` and `power-split`; TUTORIALS.md step
  table (AWD Centre Diff); CODE_MAP.md (drop the two component rows, add `HIDE_RETIRED`, reword the
  "spotlight on `out.diff.recCenter`" note); KNOWN_ISSUES.md's Rally/Offroad line that names the
  box; the `diffType:'sport'` default comment in DEF_DR ("a spurious RECOMMENDED" → a spurious ◆
  nudge).
- **HISTORY.md**, including the removal and why.
- **SLIDERS.md:** the REC refs line ("REC on Centre Split and Power Split (the DIFFERENTIAL card's
  recommended split)") now says the REC mark is the recommendation, with its reason in the hint.
  The POWER SPLIT row adds that clicking REC sets it. No range changes.

## Decisions (approved 2026-12-12 as proposed)

1. **Grading:** the nudge list as tabled: RALLY and OFFROAD heavy, DRAG REAR mark-only, DIFF TYPE a
   nudge for every build now that its box is gone.
2. **Colour:** violet `#a78bfa` (the build colour), with C_TAG on balance.targetMode if the PHASE
   TARGET diamond clashes.
3. **"See why" opens COMPARE and scrolls,** rather than only pointing at it.
4. **No line when picked = ◆,** rather than a quiet "◆ for RALLY".

