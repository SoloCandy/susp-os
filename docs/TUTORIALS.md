# SUSP.OS — Tutorials

The in-app guided tours: what each one covers, when it opens, how the spotlight
works (down to single controls, cards and bar parts), and how to add or change a step.

All tutorial content lives in the `TUTORIALS` object in `index.html` (banner
`── Tutorial content ──`), and every guide renders through one component,
`TutorialPanel`. The code is the source of truth for wording; this file catalogues
the steps, quotes their text word for word in [Step text](#step-text), and explains
the machinery around them. The quotes are kept honest by `tests-docs.js`, which fails
when a step's text in the code and here stop matching.

---

## The six guides

| Guide key | Label on the card | Opens | Scope |
|---|---|---|---|
| `beginner` | `BEG GUIDE` | First visit to BEG, or `?` while in BEG | The whole app, from zero |
| `intermediate` | `INT GUIDE` | First visit to INT, or `?` while in INT | Only what INT adds over BEG |
| `pro` | `PRO GUIDE` | First visit to PRO, or `?` while in PRO | Only what PRO adds over INT |
| `balance` | `HANDLING GUIDE` | The **? GUIDE** button in the expanded Handling Balance panel | The expanded Handling Balance breakdown |
| `layout` | `LAYOUT GUIDE` | The **? GUIDE** button in the LAYOUT panel (INT and PRO) | The LAYOUT panel: hiding, order, MY CONTROLS, HOLD, figures, saved layouts |
| `visuals` | `VISUALS GUIDE` | The **? GUIDE** button in the VISUALS header (INT and PRO) | VISUALS: what each question answers and how to read each chart |

The balance guide is labelled `HANDLING`, not `BALANCE`, on purpose: the PRO
sidebar has its own BALANCE section with an unrelated BALANCE GUIDE widget, and
"BALANCE GUIDE" on the card would collide with it.

Guides never chain: closing one opens nothing else. There is also a one-card
**complexity popup** (the `ONBOARDING POPUP` block), not a `TUTORIALS` guide, which
today shows only for a stored `suspos_onboard_v1` of `false`. See
[Onboarding popup](#onboarding-popup) below.

The TERMS glossary (`GlossaryModal`) is a separate, non-sequential reference with its
own doc coverage in CODE_MAP; tutorials link into it rather than repeating it. A step's
`glossary` ids render as TERMS chips on the card (see [The card](#the-card-tutorialpanel)),
so the step body stays short and the depth lives in one place.

---

## When a guide opens

### Tier guides (`beginner`, `intermediate`, `pro`)

- **Automatically, once per tier.** An effect on `uiMode` checks `tutSeen[uiMode]`;
  if unseen, it marks it seen and calls `openTut(uiMode)`. A fresh install lands in
  BEG, so the beginner guide opens on first load.
- **After RESET with Tutorials ticked** every guide counts as unseen again, but nothing opens
  there and then: the effect runs on a tier switch or a page load, so the current tier's guide
  opens at the next one of those.
- **On demand** with the header `?` button, which always opens the guide for the
  *current* tier from step 1.
- **Seen is marked on open, not on finish.** Closing with ✕ on step 1 still counts,
  which is what unlocks the next tier (below).
- **Quick start or full tour.** The beginner guide's first card (`pathChoice`) offers
  QUICK START and FULL TOUR. FULL TOUR is plain NEXT. QUICK START sets `tutQuick`
  and restarts at step 1 of the `quick:true` steps; the progress bar and `n / total`
  count that path, and its DONE card adds that `?` replays the full tour. `openTut`
  always resets `tutQuick`, so `?` opens the full tour (or offers RESUME for it). The
  quick path doesn't write `suspos_tutorial_step_v2` — its step index counts the
  filtered path, so saving it would resume the full tour at the wrong step. Both paths close through
  `closeTut` and end on the same last-card line (below).
- **Every tier ends the same way.** The last card of each tier guide, full or quick,
  carries a green line from `TUT_END_NOTE` (`data-tut-end`): BEG and INT name the tier
  they unlocked and where to switch to it, PRO says the guide is done and how to reopen
  it. DONE ✓ (or ✕) then just closes the card. Nothing opens after it: the complexity
  popup used to open on closing BEG or INT (and not PRO), and highlighted BEG whatever
  the tier, and the balance guide used to open itself on the bar's first expand.

### Tier gating

`canAccessMode` (`tierOpen`) / `tryAccessMode` gate the tier buttons on tutorial progress. The
tier you are on and every tier below it are always open, whatever has been seen; only a tier
above yours can be locked:

| Requested, from a lower tier | Allowed when | Otherwise |
|---|---|---|
| INT | `tutSeen.beginner` | switches to BEG and opens the beginner guide |
| PRO | `tutSeen.intermediate` | switches to INT and opens the intermediate guide |

The gate is explained, not silent. A locked tier button is dimmed with a 🔒 before
its label, in the header's game · level menu (desktop and phone alike), and its
`title` (from `lockTitle`) reads "Unlocks after you open the BEG guide" (or INT
guide for PRO). A locked click sets `tutNotice` — e.g. "INT unlocks once you've
seen the BEG guide." — which `TutorialPanel` shows via its `notice` prop above the
body of the first card only; `closeTut` clears it. The prerequisite is *opening*
the guide, not finishing it: `tutSeen` is marked by the `uiMode` effect as the
guide opens.

### What each tier adds

What the gate opens. Each tier guide covers only its own row; every slider's tier is
in [SLIDERS.md](SLIDERS.md).

| Tier | Surface |
|---|---|
| **BEG** | <ul><li>Layout, build type (Street / Track / Race / Drift / Rally / Offroad / Drag), weight, and front bias</li><li>Four feel sliders, each with its build's TYPICAL bracket and a ★ point at the build's preset: Stiffness, Balance (with KEEP MY CAR / COUNTER MY CAR), Damping (rebound ζ), Throttle (the diff's EXIT)</li><li>**USE ALL**: the build's factory preset in one step</li><li>Factory presets in the GARAGE, one per build type, with ★ on yours</li><li>Automatic bar stiffness, split by weight</li><li>Full GARAGE access</li></ul> |
| **INT** | All BEG inputs, plus: <ul><li>**BRAKES**: Brake Bias shifts the recommendation up to 10 points toward STABLE or LOOSE; **STOCK** drops the brakes out of every calculation</li><li>A **three-phase Handling Balance** headline: ENTRY · MID · EXIT as PUSH / NEUTRAL / LOOSE</li><li>**ALIGNMENT**: a **Camber Target** (the dynamic camber AUTO aims for and the balance bar grades against; each build has a default), then AUTO moved by five intent sliders, **TERRAIN** (a second AUTO for fast rough ground: a **Rest Camber** in the Camber Target's place, slight toe-in, high caster), or MANUAL for an alignment already in the game</li><li>ARB stiffness modes AUTO / BASIC / ROLL ° / SHARE % / **1-WHEEL %** (bars capped by what they add to a one-wheel bump, with the roll share and one-wheel Hz it gives) / **MAN** (front/rear ARB values entered directly — clicks in Forza, N/m in BeamNG), with ARB Bias</li><li>ARB balance modes WEIGHT / NEUTRAL, with **Split Direction** (SAME / OPPOSITE) under WEIGHT</li><li>Per-axle ride frequency and damping: SETTLE TIME, REBOUND / BUMP MODE, **BUMP BALANCE**, and BUMP MODE **LANDING** (bump ζ solved from a drop height)</li><li>**RIDE REF.** (FRONT / SHARED / REAR) and **RIDE BALANCE** (MULTIPLIER / FLAT RIDE / INDEPENDENT)</li><li>**STIFFNESS** HZ / BOTTOM G's, which also unlocks **RIDE BALANCE SHARED**</li><li>**MANUAL** springs, rebound and bump: the game's own numbers typed front and rear, under STIFFNESS, REBOUND MODE and BUMP MODE</li><li>Drivetrain intent sliders, and **Diff Type** (Race / Sport / Rally / Offroad / Drift, Forza Horizon only) with a recommended type per build</li><li>**◆ build-mode marks**: on each mode selector, the option that suits your build, with why in COMPARE (a mark, never a switch)</li><li>**Tyre sizes**, and **CG Height Source** (RIDE HEIGHT with a SAG vs LOAD chart, or MANUAL)</li><li>**Layouts** (see [Layouts guide](#layouts-guide))</li></ul> |
| **PRO** | All INT inputs, plus: <ul><li>Balance guide, chassis balance / grip bias / stability readouts, and Mech Balance Target with five modes: NATURAL / RANGE / GRIP / PHASE / MANUAL</li><li>BRAKES **Centre**: shift from REC or GRIP, or ENTRY for a trail-braking target</li><li>A **phase-based Handling Balance**: grip-margin % at ENTRY, MID and EXIT</li><li>ARB balance modes **CHASSIS** / MECH / CO-SOLVE, with CO-SOLVE's **Auto Spring Share** and a wheel-lift warning past ×1.20 rear/front Hz</li><li>RIDE BALANCE <strong>MECH</strong>: the second axle's Hz solved from the Mech Balance Target</li><li>Full chassis geometry (wheelbase, track widths) and per-wheel load transfer readouts</li><li>Differential **MANUAL** mode, and for AWD a **Split Mode** with **SOLVE EXIT**</li><li>Calibration: **measured natural balance**, and (Forza only) **measured ARB scale**</li><li>In **BEAMNG** mode: **Motion Ratio F / R** and **ARB Motion Ratio F / R**</li></ul> |

### Balance guide

Opt-in. Only the **? GUIDE** button in the expanded Handling Balance panel opens it
(`openBalTut()`), on desktop and phones alike (phones: tap the bar, then CONTRIBUTIONS).
Expanding the bar opens nothing: it used to open the guide on the first expand while
`balTutSeen` was false, which chained a third guide onto a tier tour whose last steps
point at the bar. `openBalTut` still marks `balTutSeen`, so the key records that it has
been opened. The BEG guide's Handling Balance Bar step names the ? GUIDE. The header `?`
never opens it. It runs alongside a tier guide's state rather than replacing it
(`balTutOpen` / `balTutStep` are separate from `tutMode` / `tutStep`). It does not dim
the page; its steps' spots dim only the rest of the bar (see
[Spots](#spots-single-controls-cards-and-bar-parts)). A step pointing into the expanded
panel opens it, and nothing closes it again: the user opened the guide from that panel.

### Layouts guide

Opt-in, from the **? GUIDE** button in the LAYOUT panel's header (`setLpTut(0)`), so INT and
PRO only. Unlike the tier and balance guides it is not `guideOn`: it explains the reader's own layout,
so the panel stays open over the page, nothing is shown that the layout hides, and nothing
is dimmed. Each step's `lpTab` turns the panel to the tab it describes, and its spots are
`lp.*` marks on the panel's parts. The card docks left of the panel on a wide screen, as for
the GARAGE; on a phone, where the panel is the full width, it goes above or below the spot.
DONE or ✕ closes the guide and leaves the panel open; closing the panel (DONE, Esc, EDIT ON
PAGE) closes the guide too. Its state (`lpTut`) is separate from the other guides' and is not
saved. INT's Make It Yours step points at it.

### VISUALS guide

Opt-in, from the **? GUIDE** button in the VISUALS header (`openVisGuide`), so INT and PRO only,
docked, swapped or on the phone's VISUALS tab. It starts at card 1 every time: no seen flag,
no resume, nothing saved. Opening it closes any other guide, the LAYOUT panel and the edit view,
and keeps VISUALS on screen, so pressing it from a tier guide's step leaves VISUALS where it was.

- **Which cards.** Each card's `need` (below) says what must be on screen for it to show, and
  `visGuideShown` works the list out once, when the guide opens: INT skips the grip cards, BeamNG
  the tyre cards, and no ride heights SAG vs LOAD and LANDING. NEXT and
  PREV step over the rest (`stepOver`, which the tier guides' `tutMove` uses too).
- **Groups.** A card's `visQ` group opens when the card does, and the guide leaves section tracking
  alone while it runs (so the cards that describe it say "outside this guide"). Closing it puts
  every group back open or folded as it was before.
- **Hidden parts and spots.** While it runs, VISUALS shows the groups and charts the layout hides,
  and each group and chart carries its `data-hid` (`LayoutCtx.visGuide`: `Hide` for the groups, a
  wrapper from `VisPart` for the charts), so every card has its part to point at. It is not `guideOn`: the sidebar keeps its layout order and HOLD
  marks.
- **Closes** with ✕ or DONE, and when VISUALS closes (✕, TUNE ›, the VISUALS switch, another
  phone tab), the level or the game changes, another guide opens, or the LAYOUT panel or edit
  view opens.

### Onboarding popup

Rendered when `!onboardSeen`. `suspos_onboard_v1` defaults to `true`, so it shows
only for a stored `false`; GOT IT or a backdrop click (`closeOnboard`) sets it `true`.
Its preview of the tier buttons highlights the tier you are on. On desktop it sits under the
game · level chip, its arrow under the chip's centre (`onbRight`, measured from `onbChipRef`),
on desktop and phone alike. It used to open through
`showComplexity` whenever the BEG or INT guide closed, naming the tier just unlocked;
that line now sits on the guide's last card instead (`TUT_END_NOTE`).

---

## The card (`TutorialPanel`)

Props: `mode`, `step`, `onNext`, `onPrev`, `onClose`, `onDone`, `zoom`, `game` (the game
mode, which picks a step's `bng` text), and —
tier guides only — `quick` / `onQuick` for the QUICK START path, `units` /
`setUnits` for the units step, `setGame` (`switchGameMode`) for its game row, `appState` (the live `fe`) for step tasks and `absent`
notes, `notice` for the locked-tier redirect message (step 0 only; see Tier gating),
`shown` (which steps this car runs) and `endNote` (the last card's `TUT_END_NOTE` line).

- **Header**: `{label} GUIDE · n / total`, the step title, and ✕. For tier guides
  ✕ is `closeTut` and DONE ✓ is `finishTut`, which clears the saved step and then
  calls `closeTut`, so closing early has the same garage side-effect as finishing.
  `n / total` and the progress bar count only the steps this car runs (the `shown`
  prop; see `skip` under [Step schema](#step-schema)).
- **Progress bar**: one segment per step — done, current (indigo), upcoming.
- **Body**: the step's `body` string (in BeamNG its `bng`, where it has one), in a `data-tut-body` element styled
  `white-space: pre-line`, so a `\n\n` in the string renders as a paragraph break.
  A step with `units:true` appends the `UnitsPicker` — the same control the UNITS
  modal uses, so a choice made here is the real setting.
- **Task**: a step with `task` appends a `TRY IT ·` line with a ○ marker. When the
  step opens, `appState` is snapshotted; whenever it changes, `task.check(appState,
  snapshot)` runs, and once it returns true the marker latches to ✓ (green) for the
  rest of that step. Returning to a step re-snapshots and resets it. A throwing
  check counts as not done. The task never gates NEXT — it is a nudge, and the
  spotlit zone is already clickable (see `dim()`), so the user acts in place. The
  balance guide passes no `appState`, so tasks there would never tick.
- **TERMS chips**: a step with `glossary` ends with a `TERMS` row (`data-tut-terms`),
  one chip per id labelled by `glossaryLabel`. A chip calls `glossaryBridge.open(id)`,
  which opens `GlossaryModal` scrolled to and flashing that entry. The glossary sits
  above the card (z-index 1100 vs 700), so the tour is still there when it closes,
  and focus returns to the chip when it was opened from the keyboard.
- **Absent note**: a step with `absent` shows its `text` in an amber box when none of
  `absent.ids` is on the page, so a step about a control that only renders in another
  mode says how to reach it. Re-checked as the tune changes, so it clears once the
  reader switches that mode.
- **Buttons**: ← PREV from the first shown step on; NEXT → until the last shown step, then DONE ✓.
  DONE calls `onDone` if given (tier guides: `finishTut`), otherwise `onClose`
  (the balance and Layouts guides).
- **Overflow**: if the body scrolls, a `▼ SCROLL FOR MORE` fade appears; it is
  re-checked twice after layout settles because the first measurement can run
  before the final height is painted.
- **Width**: `CARD_W` scales with the viewport between 264px (phones) and 380px,
  so desktop cards don't wrap a monospace paragraph into a needless scrollbar.

### Positioning

The card anchors to the bounding box of the step's spotted parts that are on screen
(see [Spots](#spots-single-controls-cards-and-bar-parts)), each cut to what its scroller
and the screen show, so a spot running on below the fold doesn't take the room the card
needs. With no `spot`, or none of them rendered, it anchors to every zone in `focus`
together (the balance guide to `zone-balance-bar`). Measurements are divided by the app's
CSS zoom, and use `visualViewport` height so the iOS toolbar doesn't push it off-screen.

Scrolling: the sidebar is scrolled to `focus[0]`'s zone at once; then, when the step's
section has opened, the topmost spotted part is scrolled inside its own scroller (the
sidebar, the results panel, the expanded balance panel or the garage list). Wherever the
card goes above or below the spots (everywhere but the sidebar on a wide screen), the
topmost spot is brought to the top of its scroller, since mid-panel the spotted results
cards left room on neither side. In the sidebar on a wide screen it is only scrolled into
view. Topmost, not first-listed: a spot list names both games' output cards, so list
order is not page order.

A **sidebar target** is one whose right edge is at or before the sidebar's. It used to be
"left of centre", which caught the full-width bar lanes whenever the sidebar was closed and
dropped the card on top of them.

- **Garage or LAYOUT panel target, with room left of the overlay**: the card goes just
  left of the GARAGE overlay (a step focusing `garage`) or the LAYOUT panel (`layout`),
  vertically centred on the target and clamped on-screen, with a right-pointing arrow.
  Below the garage rows it covered the list they describe.
- **Sidebar target, with room beside the sidebar**: the card floats just right of the
  sidebar, vertically centred on the target and clamped on-screen, with a left-pointing
  arrow. "Room" means the full `CARD_W` fits right of the sidebar.
- **Any other target (results, balance bar, garage on phones), or a sidebar target
  with no room beside the sidebar (phones)**: the card goes above or below the
  target, whichever has more room, with an up/down arrow. If neither side can fit
  the card's natural height, it docks to the bottom edge with no arrow, or to the top
  edge when that covers less of the step's first spot. Centring, or placing it under the
  first spot alone, covered the spots after it and the expanded balance panel's header.
- **No focus, or a zero-size target** (collapsed sidebar): centred, no arrow.

Placement re-runs on window and visual-viewport resize, when the card's own height
changes (a `ResizeObserver`, plus an explicit re-run when the off-screen line or absent
note appears, since the observer only fires while the page renders frames), and when any
transition ends (the phone drawer's slide, a section opening). Without those it read the
card's height before those lines appeared and ran off the bottom, and a drawer slide
slower than its last timed measure left the card anchored to where the drawer had been.

---

## Step schema

Each step is an object in its guide's array:

| Field | Required | Meaning |
|---|---|---|
| `title` | yes | Card heading. |
| `body` | yes | Plain text, kept short (about 320 characters at most); depth goes in the glossary. `\n\n` renders as a paragraph break (the body is `pre-line`). |
| `bng` | no | The body to show instead in BeamNG, for a step whose text names Forza's screens, Forza-only figures or Forza-only behaviour. Quoted in [Step text](#step-text) after the body. |
| `lpTab` | no | Layouts guide only: the LAYOUT panel tab the step turns to (`sidebar`, `tune`, `visuals` or `layouts`). |
| `visQ` | no | VISUALS guide only: the group the card opens (a `VIS_KEYS` key). Its spots are that group or its charts. |
| `need` | no | VISUALS guide only: what must be on screen for the card to show, any of `'pro'`, `'forza'` (a Forza game mode) and `'rh'` (both ride heights entered). Its chips may be PRO when it needs `'pro'`. Bodies stay within 390 characters (`tests-docs.js`). |
| `glossary` | no | Array of `GLOSSARY` ids, rendered as TERMS chips that open the glossary at that entry. Keep it to three at most, and only entries whose `tier` is at or below the guide's tier, so a chip never opens a term the reader can't see yet. |
| `focus` | yes (may be `null`) | Array of zone keys to spotlight. `null` = info step, nothing spotlit. |
| `spot` | no | Array of part ids to light inside the focused zones: `HIDE_ITEMS` ids (`arb.bias`, `out.card.springs`, `bar.response`) or `SPOT_MARKS` ids (`tb.share`, `bal.tip`, `garage.save`). Each must sit in a zone the step focuses (the balance guide: `balance-bar`) and render in the guide's tier (the Layouts guide: INT's); ids that don't render right now (another mode, layout or game) are skipped. List the most important first. See [Spots](#spots-single-controls-cards-and-bar-parts). |
| `pill` | no | `{spot, body, absent}` for a step on the DAMPERS controls, taken in place of the step's own while the damper pill is on (`tutView`). Every step that spots a `dampers.*` control needs one, on `pill.*` marks; `tests-sections.js` checks |
| `sidebar` | no | `'open'` or `'close'` forces the sidebar. |
| `anchor` | no | One of the step's `focus` zones to place the card by, when another is lit only to be watched (BEG's Balance lights `balance-bar` too). Without it the card is placed by every focused zone, or by the spots when any are on screen. |
| `units` | no | `true` embeds the units picker (spring rate off in BeamNG, as in the UNITS modal). |
| `game` | no | `true` embeds a game row (HORIZON / MOTORSPORT / BEAMNG) above it, the header's GAME switch. BEG's Game & Units. |
| `quick` | no | `true` puts the step on the QUICK START path. `tutSteps(mode, quick)` filters on it — the quick path is a view over the same array, never a copy. |
| `pathChoice` | no | `true` swaps NEXT for QUICK START / FULL TOUR on this card. |
| `skip` | no | `st => boolean`, with `st` = `{ch, fe, dr, al}`. True drops the step for this car: NEXT and PREV step over it, the count and progress bar leave it out, and a guide opened or resumed on it moves to the next shown step. INT's AWD Centre Diff skips off AWD; PRO's Calibrating with the Game skips in BeamNG. |
| `absent` | no | `{ids, text}`. When none of `ids` renders, the card shows `text` (the absent note) saying how to reach the control. For steps whose controls only render in another mode. |
| `task` | no | `{text, check}`. `check(fe, snap)` → boolean, where `snap` is `fe` as it was when the step opened. Shows `text` with ○, ✓ once it passes. Never blocks NEXT. Beginner: Load a Preset, Stiffness, Balance. |

### What a step does to the page

When a tier guide's step changes, an effect on `[tutMode, tutStep]`:

1. **Dims everything not in `focus`.** Each zone's wrapper calls `dim(...zones)`;
   while a tier guide is open, any zone not named in the current `focus` drops to
   12% opacity and stops taking clicks. On a `focus:null` step *every* zone is
   dimmed. The balance guide never dims zones. Inside the focused zones, a step's
   `spot` list lights its parts and fades the rest (below).
2. **Opens the matching sidebar section and collapses the rest.** Every `SECTION_VIS`
   key is also an `open` key, and `SEC_ZONE` names the zone that focuses it, so the
   effect reads one table:

   | `focus` key | Section opened |
   |---|---|
   | `chassis` | CHASSIS |
   | `build` | BUILD |
   | `balance-target` | BALANCE (PRO) |
   | `drivetrain` | DRIVETRAIN |
   | `arb` | ANTI-ROLL BARS |
   | `feel` | RIDE |
   | `damping` | DAMPERS |
   | `brakes` | BRAKES |
   | `alignment` | ALIGNMENT (INT+) |
   | `visuals` | VISUALS |

   `visuals` is no longer a sidebar section: a step focusing it shows the VISUALS column
   or view (`visTut`) instead, and on a phone closes the INPUTS view when no other sidebar
   section shares the step. A step focusing `output` swaps the tune cards back in.
   On a phone these flags *are* the tab bar's views (garage, then sidebar, then VISUALS, else
   TUNE; [CODE_MAP.md](CODE_MAP.md#phone-views)), so `sidebar:'open'` shows INPUTS and
   `sidebar:'close'` TUNE, with no phone-specific step data.

   Every step rewrites all ten (BRAKES opens for `brakes`), so a section left open by
   the user is closed when a step doesn't point at it. The expanded balance panel
   (`open.balanceExpanded`) is assigned the same way: open on a step with a `bal.*` spot,
   closed otherwise, for the garage's reason below.
3. **Opens the GARAGE overlay if `focus` includes `garage`, and closes it
   otherwise** — an assignment, not a conditional, so the full-height overlay
   doesn't hide the results for later steps. Closing a guide on a garage step
   (✕ or DONE, via `closeTut`) closes the overlay too — the beginner tour ends on
   one.
4. **Sets the sidebar**: an explicit `sidebar` wins; otherwise a step with a focus
   opens it, unless the focus includes `output` or `balance-bar`, which close it so
   the results panel is unobstructed. `focus:null` steps without `sidebar` leave it
   as the user had it.

`openTut` also opens the sidebar for step 1 unless that step sets `sidebar` itself.

On phones, a step (from either guide) with a spot in `balance-bar` also sets `footerOpen`,
since there the bar's stack folds behind its summary line.

### Spots: single controls, cards and bar parts

A step's `spot` list points at parts of a zone rather than the whole zone, using the ids
the layout edit view already gives every control, output card, row and bar part
(`HIDE_ITEMS`), plus `SPOT_MARKS` for things it can't hide: the toolbar's ⟲, ↩ ↪ and
SHARE, the bar's headline row, main bar and lanes, the expanded panel's tip and rows, and
the garage's save row, search row, FACTORY list and entry list. Both kinds of id are
permanent, like the codec's: retire one, never reuse it.

- **Finding them.** While either guide runs, `LayoutCtx.guide` is set and every `Hide`
  renders the same two-level wrapper the edit view uses (without its button or `inert`),
  carrying `data-hid`; `Card` always carries `data-hid`. Marks are a plain
  `data-spot="…"` attribute on an existing element. Outside guides `Hide` stays unwrapped.
- **Lighting them.** `spotCss(spot, zones)` returns a stylesheet `App` renders in a
  `<style>` element: an indigo outline and a faint tint on each spotted part, and inside
  each focused zone that holds one, the outermost other parts at 30% and unclickable. A
  part that contains a spot, or sits inside one, stays lit, so a card holding a spotted
  row isn't dimmed and an unspotted card dims once rather than once per row. Section
  headers, labels and warnings are not parts and stay as they are. A zone where none of
  the spots rendered is left alone, as before spots.
- **Fallback.** Spots are tried, not required: a control that only appears in another
  mode (MANUAL diff, a Sport diff's missing ENTRY, a measured NAT BAL hiding the track
  widths) or another game (BeamNG's per-axle cards against Forza's per-subsystem ones) is
  absent, and the step falls back to its zone for anchoring and dimming.
- **Out of view.** Spots that are present can lie beyond what their scroller shows: BeamNG
  puts BRAKES and the diffs above the suspension cards and ALIGNMENT below them. The card
  counts the spot ids wholly outside their scroller (and the screen), above and below, and
  adds a line under its body (`data-tut-offscreen`); it recounts on any scroll, once a
  frame, so the line follows the reader. Counting rather than scrolling, because scrolling
  to one part would push another out.
- **Dimming needs `:has()`.** A browser without it ignores the dim rule, keeping the
  outline but not the fade.

Zone keys valid in `focus` are the `zone-*` ids listed in
[CODE_MAP.md](CODE_MAP.md#sidebar-zones-and-tier-gating). A key whose zone
doesn't exist at the current tier (e.g. `balance-target` outside PRO) centres the
card and dims everything.

**Hidden parts reappear while either guide runs.** A layout can hide a section, a single
control, a ⋯ item or an output part, which would leave a step's `focus`,
`spot` or text pointing at nothing. `App`'s `secVis` returns `show` for every key and
`LayoutCtx` gets an empty hidden list while `guideOn` (`tutMode` or `balTutOpen`) is set, and
the sidebar is drawn in its default section order (`sidebarOrder`) without MY CONTROLS, pinned
controls back in their own sections, since a step's card is placed by where its section sits; the user's layouts come back untouched when the guide closes. Starting either guide
also closes the layout panel and leaves the edit view, and LAYOUT… is disabled until it ends. Before spots only `tutMode`
did this, so the balance guide explained a bar the user might have hidden. The Layouts guide
is the one exception: its subject is the layout itself, so it runs over the open panel with
the layout in force (see [Layouts guide](#layouts-guide)). See
[CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

---

## Step catalogue

Columns: **Spotlight** is `focus`; **Spots** is `spot` (ids with a shared prefix are
shortened, `arb.mode` / `.roll` …); **Sidebar** is an explicit `sidebar` override
(blank = the default rule above). `tests-docs.js` checks that each table lists
every step title of its guide, in order; `tests-sections.js` checks every spot id.

### Beginner <!--@tutorial beginner-->

| # | Title | Spotlight | Spots | Sidebar | Covers | Quick |
|---|---|---|---|---|---|---|
| 1 | Welcome to SUSP.OS | — | | close | What the app does; QUICK START is a working tune (game, car, preset), FULL TOUR adds the refining. | |
| 2 | Game & Units | — | | | Embedded game picker (`game`), the header's GAME switch, then the units picker (`units`; spring rate off in BeamNG). The game comes first so the tune and units follow it from the start. | ✓ |
| 3 | Layout & Build Type | `layout-build`, `build-type` | | | Drive layout and build type and what they drive. On the quick path: the build decides which preset is ★. | ✓ |
| 4 | Weight & Front Bias | `weight` | | | Where the numbers come from (`bng`: no Forza screen named). On the quick path, so its tune is for the user's car, not the default one. | ✓ |
| 5 | Load a Preset | `garage` | `garage.factory` | close | Load the ★ FACTORY preset for the build just picked; the car (layout, weight) stays as entered. After the car steps, so ★ means something when it is read. | ✓ |
| 6 | Getting Around | `toolbar` | `tb.undo`, `tb.share`, `tb.reset` | | A map of the header: INPUTS (a tab on a phone), ↩ / ↪, the game · level chip, SHARE, ⋯ (CHECK, ⟲ RESET), ?; ⓘ hints. Holds ⋯ open for `tb.reset`. Took over the old Output Toolbar step. | |
| 7 | Stiffness | `ride-stiffness` | | | SOFT ↔ STIFF; the ★ build point and the TYPICAL bracket. | |
| 8 | Balance | `balance`, `balance-bar` | | open | Relative to the car (YOUR CAR at centre); KEEP MY CAR / COUNTER MY CAR. The bar is lit too: its task says to watch it. `sidebar:'open'`, since a `balance-bar` focus otherwise closes the sidebar. | ✓ |
| 9 | Compare & Each End | `balance` | | | The two toggles that explain a choice: COMPARE ▸ (Build, KEEP MY CAR / COUNTER MY CAR) and EACH END ▸ (each slider); both stay open until closed. | |
| 10 | Damping | `character` | | | SOFT ↔ FIRM rebound damping; the centre settles fastest. | |
| 11 | Throttle | `throttle` | | | GRIP ↔ LOOSE on power, through the diff; USE ALL. | |
| 12 | Handling Balance Bar | `balance-bar` | `bar.head`, `bar.main`, `bar.response` | close | Sign; CAR tick, NET headline; tap to expand; its ? GUIDE; the RESPONSE bar under it. | |
| 13 | Reading the Results | `output` | every card: `out.card.arb` / `.springs` / `.dampers` / `.align` / `.brakes` / `.diff` / `.suspF` / `.suspR` / `.alignF` / `.alignR` / `.diffF` / `.diffR` / `.center` | close | All six cards and what each follows; the figures beside a value; amber = near a game limit. `bng`: BeamNG's grouping, units, no click limits, % alignment sliders. Took over Alignment, Brakes & Diff. | ✓ |
| 14 | Saving Your Own | `garage` | `garage.save` | close | SAVE CAR / SAVE BUILD once the tune is worth keeping. | |
| 15 | Drive & Adjust | `ride-stiffness`, `balance`, `character`, `throttle` | | | The loop the app is for: type the results in, drive, change one slider at a time by symptom; GUIDE reopens the guide. Last, so both paths end on driving rather than on the next tier. | ✓ |

### Intermediate <!--@tutorial intermediate-->

Only what INT adds: the cards BEG already explained (the results, the header) are not
repeated. There are no Key Terms cards: Hz, ζ and roll stiffness are TERMS chips on the
Welcome card and live in the glossary.

| # | Title | Spotlight | Spots | Sidebar | Covers |
|---|---|---|---|---|---|
| 1 | Welcome — Intermediate Mode | — | | | Sections, the jump bar's chips, RESET on a header (twice), collapse / expand all under ⋯; TERMS chips for Hz, ζ and roll stiffness. |
| 2 | Chassis & Build | `chassis`, `build` | `chassis.layout` / `.weight` / `.frontBias` / `.tyres` / `.cgSource`, `build.type` | | Layout / weight / bias in CHASSIS; CG height source; what Build Type steers. `bng` drops Forza's screen and the diff type. |
| 3 | ARB Stiffness & Balance Mode | `arb` | `arb.mode` / `.auto` / `.basic` / `.roll` / `.share` / `.wheel` / `.manF` / `.manR` / `.balMode` / `.neutralMethod` | | Stiffness modes AUTO (its Offset) / BASIC / ROLL ° / SHARE % / MAN; WEIGHT / NEUTRAL split. |
| 4 | ARB Bias | `arb` | `arb.bias` | | ARB Bias; WHICH WAY WILL IT LEAN? in VISUALS shows where it leaves the balance. |
| 5 | Compare & Each End | `arb` | `arb.balMode` / `.bias` | | Every selector's purpose line and COMPARE ▸; mode first, bias second; EACH END ▸ under the balance sliders. Absent note under Stiffness Mode MAN, which hides both. |
| 6 | Ride Ref & Rear Hz | `feel` | `ride.ref` / `.hzMode` / `.targetSpeed` / `.hzMult` / `.hzMan` | | RIDE REF.; RIDE BALANCE MULTIPLIER / FLAT RIDE / INDEPENDENT / SHARED. Absent note under MANUAL springs and CO-SOLVE, which hide RIDE BALANCE. |
| 7 | Dampers | `damping` | `dampers.reboundZeta` / `.bumpRatio` / `.bias` / `.rebManF` / `.rebManR` / `.bumpManF` / `.bumpManR` | | Rebound ζ, Bump Ratio, Damping Bias and DAMP in the ENTRY lane. Under MANUAL it lights the typed boxes; absent note when none of the first three shows. With the damper pill on: `pill.pad` / `.reads`, and its own text. |
| 8 | Audit with LANDING | `damping` | `dampers.bumpMode` / `.landing` / `.table` | | The Catch row reads the drop your bump already absorbs; LANDING (which opens on that drop) works back from a target drop to the ζ it needs. ⚠ MAX or far above your bump points at the springs; returning to BUMP RATIO keeps the bump in force, so reset Drop first. Absent note until LANDING is picked (it needs both ride heights). No `bng`: nothing in it is Forza-only. With the damper pill on: `pill.pad` / `.keeps`, B in place of the Drop slider, and no absent note. |
| 9 | Brakes | `brakes` | `brakes.stock` / `.bias` | | Brake Bias: a STABLE ↔ LOOSE shift from the recommendation; STOCK for a car without race brakes. |
| 10 | Alignment | `alignment` | `align.mode` / `.ofsCamberF` / `.ofsCamberR` / `.ofsToeF` / `.ofsToeR` / `.ofsCaster` | | AUTO's five intent sliders and MANUAL; switching carries the numbers across. Absent note under MANUAL. `bng`: BeamNG's % sliders against its live readout. |
| 11 | Differential | `drivetrain` | `drive.diffType` / `.exit` / `.entry` | | Horizon's diff types (Sport is accel-only) and the ◆ on the build's, then EXIT (GRIP ↔ LOOSE) and ENTRY (STABLE ↔ LOOSE); right = more rotation; DIFF in the lanes follows. One step for every game: the type sentence names Horizon, so Motorsport and BeamNG need no skip. |
| 12 | AWD Centre Diff | `drivetrain`, `output` | `drive.powerSplit` / `.frontExit`, `out.diff.center`, `out.card.center` | open | POWER SPLIT and its REC mark (a click sets it), FRONT AXLE EXIT. Skipped unless the layout is AWD; on a Sport diff the absent note says to pick another Diff Type. |
| 13 | Reading the Figures | `output` | `out.card.springs` / `.dampers` / `.suspF` / `.suspR` | close | The smaller figures beside each value, which the solver worked out (AUTO leaves out what only repeats a setting); each card's header and balance line; FIGURES in the LAYOUT panel. `bng` drops the balance line, which BeamNG's cards don't have. |
| 14 | VISUALS | `visuals` | `vis.guide` | | The VISUALS view (a tab on a phone): its question groups, each header stating its answer; its ? GUIDE (the [VISUALS guide](#visuals-guide)) explains each question and chart. |
| 15 | Handling Balance Bar | `balance-bar` | `bar.head` / `.main` / `.legend` | close | The three-phase headline in words; the CAR tick, SPR, ARB and ALIGN, the MID tick; tap for the rows. |
| 16 | Entry & Exit Lanes | `balance-bar` | `bar.lanes` | close | The ENTRY / EXIT lanes INT adds, off MID, toe included; where each ends is that phase. |
| 17 | Make It Yours | `toolbar` | `tb.layout` | | LAYOUT… under ⋯ (or ✎ on the jump bar): what shows, order, MY CONTROLS, HOLD; per level and game; points to the panel's own ? GUIDE (the [Layouts guide](#layouts-guide)). Holds ⋯ open. |
| 18 | Garage & Sharing | `garage` | `garage.save` / `.search` / `.list` | close | Cars as folders of builds, BUILDS, LOAD CAR / LOAD BUILD (another car's build through matching), notes and tags, and SHARE (codes, part-by-part loading, garage backup). One step where there were three. |

### Pro <!--@tutorial pro-->

| # | Title | Spotlight | Spots | Sidebar | Covers |
|---|---|---|---|---|---|
| 1 | Welcome — Pro Mode | — | | | What PRO adds, the phase readout included. |
| 2 | Chassis Geometry | `chassis` | `chassis.wheelbase` / `.trackF` / `.trackR` / `.tyres` | | LOOK UP ONLINE wheelbase and track widths; how they and tyre width set the Balance Guide's NATURAL and GRIP BIAS. `bng` adds JBEAM ADJUST. |
| 3 | Calibrating with the Game | `chassis` | `chassis.measureNatBal` | | MEASURE NAT BAL → Tune Check's MEASURE tab: STEP 1 · NAT BAL SETUP (the reading replaces the geometry prediction; CLEAR / ✕; optional SPRING SPLITS fit the car's tyre) and STEP 2 · ARB SCALE SETUP (four readings, SCALE IN USE). Skipped in BeamNG, which shows no Mech Balance to read. Was two steps. |
| 4 | Mech Balance Target | `balance-target` | `balance.targetNat` / `.guide` | | Offset from NAT, start inside the Balance Guide's range. Absent note while nothing solves toward the target. `bng`: Mech Balance is the app's figure there. |
| 5 | Balance Target Mode | `balance-target` | `balance.targetMode` / `.offset` / `.targetAbs` / `.exitLoad` | | NATURAL / RANGE / GRIP / PHASE / MANUAL, Balance Offset. Same absent condition as step 4. |
| 6 | PRO ARB Balance Modes | `arb` | `arb.balMode` / `.springShare` / `.mechSplit` / `.coSolveSplit` / `.coSolveCorr` | | CHASSIS, MECH, CO-SOLVE; Spring Share; unreachable targets flagged. Absent note until MECH or CO-SOLVE is picked. Says CO-SOLVE is off with MANUAL springs. |
| 7 | RIDE BALANCE MECH | `feel` | `ride.hzMode` | | RIDE BALANCE MECH, and the two modes that ignore it. Absent note under MANUAL springs and CO-SOLVE. It spotlit RIDE, BALANCE and VISUALS at once, which ran off the screen. |
| 8 | Brake Bias Centre | `brakes` | `brakes.centre` / `.decel` / `.entryTarget` / `.entryBrk` | | Centre REC / GRIP / ENTRY; ENTRY BRK in the sidebar and on the BRAKES card; the card's GRIP figure. |
| 9 | Manual Differential | `drivetrain` | `drive.diffMode` / `.splitMode` and the seven `drive.man*` | | MANUAL lock % fields (AWD adds front, rear and Centre Split); Split Mode's SOLVE EXIT in AUTO. Absent note until the diff is MANUAL. |
| 10 | Handling Balance Expanded | `balance-bar` | `bal.tip` / `.rows`, `bar.phase` | | Opens the expanded panel. Grip-margin % by phase (ENTRY / MID / EXIT) and what each phase adds; tips. |
| 11 | Mech Balance & Response | `balance-bar` | `bar.mechHead` / `.mechStrip` / `.response` | | The MECH BALANCE strip (NAT, CUR, TGT on the 0–1 scale) and RESPONSE. |
| 12 | Where the Grip Goes | `visuals` | `visuals.q.grip`, `vis.guide` | | WHERE IS THE GRIP GOING?, the question PRO adds to VISUALS; the VISUALS ? GUIDE explains its charts. |
| 13 | Tune Check | `toolbar` | `tbCheck` | | CHECK (DECODE / MEASURE). Was Output Panel & Tune Check, which repeated SHARE and RESET. |

### Handling balance <!--@tutorial balance-->

All steps are `focus:null`; the card still anchors to `zone-balance-bar`, or to the
step's spots, which dim the rest of the bar only.

| # | Title | Spotlight | Spots | Sidebar | Covers |
|---|---|---|---|---|---|
| 1 | Handling Balance | — | `bar.head` | | NET headline; sign convention: + oversteer, − understeer; colour zones. PRO reads grip-margin % by phase (ENTRY / MID / EXIT). |
| 2 | Reading the Bar | — | `bar.main` / `.lanes` / `.legend` | | CAR tick → SPR / ARB → NET tick (MID from INT, with camber); from INT, ENTRY / EXIT lanes off MID; PRO's arrows and TOTAL line. |
| 3 | Typical Targets by Build | — | | | Rough ranges per build; zero isn't the goal. The ranges are BEG/INT points; PRO's ±1% NEUTRAL is a smaller unit. |
| 4 | Reading Each Row | — | `bal.rows` | | CAR STARTS, then springs and ARBs (make NET) vs diff, brakes, damping (entry / exit); value and % share. PRO groups by phase instead. Opens the expanded panel. |
| 5 | Using the Correction Tip | — | `bal.tip` | | Move the largest contributor first; the main balance control for big shifts. |
| 6 | Response Bar | — | `bar.response` | | PLANTED ↔ REACTIVE, separate from understeer / oversteer. |

### Layouts <!--@tutorial layout-->

Every step focuses `layout` (the open LAYOUT panel) and sets `lpTab`, the panel tab it
turns to. The spots are `SPOT_MARKS` on the panel's parts.

| # | Title | Spotlight | Spots | Tab | Covers |
|---|---|---|---|---|---|
| 1 | Layouts | `layout` | `lp.uses` | SIDEBAR | What a layout is; one per level and game; hiding never changes the tune; not in codes or backups. |
| 2 | Hide & Order | `layout` | `lp.secs` | SIDEBAR | Untick or PARTS to hide; a hidden setting off its default still applies; ⠿ / ↑ ↓; START OPEN, JUMP CHIP; EDIT ON PAGE. |
| 3 | MY CONTROLS | `layout` | `lp.mine` | SIDEBAR | ☆ pins a control to MY CONTROLS; ★ PINNED lists and orders them. |
| 4 | HOLD | `layout` | `lp.hold` | SIDEBAR | What HOLD keeps and through what; the HELD tag and the bar; the line after a load, LOAD ALL and ⚠; HOLD ALL HIDDEN. |
| 5 | Results & Figures | `layout` | `lp.figs` | TUNE | Card order and hiding; FIGURES AUTO / ON / OFF; the VISUALS tab. |
| 6 | Saving Layouts | `layout` | `lp.saved` | LAYOUTS | USED FOR, + NEW, DUPLICATE, renaming, EXPORT ALL / IMPORT. |

### VISUALS <!--@tutorial visuals-->

Every card focuses `visuals`; `visQ` names the group it opens and `need` what it waits for (see
[VISUALS guide](#visuals-guide)). The spots are the groups' and charts' `HIDE_ITEMS` ids.

| # | Title | Opens | Spots | Needs | Covers |
|---|---|---|---|---|---|
| 1 | VISUALS | — | — | — | What a header is (question, answer); sections open their questions; fold, PIN, ⓘ. |
| 2 | Which Way Will It Lean? | `visLean` | `visuals.q.lean` | — | The answer is the bar's MID figure; springs and bars split roll stiffness. |
| 3 | ROLL SPLIT | `visLean` | `visuals.q.lean.split` | — | The divide; springs solid, bars light; NAT and target ticks; the footer. |
| 4 | ARB Track & Rings | `visLean` | `visuals.q.lean.arb` | — | Rows on one scale; the ghost rings. |
| 5 | Where Is the Grip Going? | `visGrip` | `visuals.q.grip` | pro | Which axle runs out first; phases; BRAKES and DRIVETRAIN. |
| 6 | LOAD TRANSFER | `visGrip` | `visuals.q.grip.wheels`, `visuals.q.grip.table` | pro | Bar length = wheel load; LIFT; FRONT TAKES and its colours; SPR+ARB vs GEOMETRY. |
| 7 | GRIP USE | `visGrip` | `visuals.q.grip.use`, `visuals.q.grip.notes` | pro | Meters, the amber 5%, LIMIT, the verdict; hatching and pitch on ENTRY / EXIT. |
| 8 | How Does It Ride? | `visRide` | `visuals.q.ride` | — | Settle time from DYNAMICS; BUMP > REB. |
| 9 | Hz & Damping Tracks | `visRide` | `visuals.q.ride.hz`, `visuals.q.ride.damp` | — | RIDE Hz bands and ratio; REBOUND / BUMP ζ on one scale; whose rings these are. |
| 10 | DYNAMICS | `visRide` | `visuals.q.ride.dynamics` | — | Settle line and band; neutral ring; CYCLE 2; ROLL; BUMP. |
| 11 | Will It Bottom Out? | `visBottom` | `visuals.q.bottom` | — | Sag and landing; the answer's grades; the ride-height gate. |
| 12 | SAG vs LOAD | `visBottom` | `visuals.q.bottom.sag` | cg | Ride-height line; vertical and outside-wheel lines; the risk grades. |
| 13 | LANDING | `visBottom` | `visuals.q.bottom.landing` | cg | Compression in distance; each axle's BUMP STOPS line; peak ring; the drop the bump catches. |
| 14 | Is the Tyre Flat? | `visTyre` | `visuals.q.tyre` | forza | ON TARGET within 0.25°; amber at a limit. |
| 15 | Camber & Ranges | `visTyre` | `visuals.q.tyre.camber`, `visuals.q.tyre.strips` | forza | CAMBER vs ROLL dot and target; RANGES band, AUTO ring, value dot. |

---

## Step text

Every step's text, word for word, as the card shows it. A step with a task adds the
`TRY IT ·` line below its body. A step's TERMS chips are not quoted: their labels are
glossary labels (the step's `glossary` ids), not step text. The catalogue above
says what each step is *for*; this is what it *says*. `tests-docs.js` checks both
directions, per step: every body, term, definition and task in `TUTORIALS` must
be quoted under its own heading, and every quote must still be in that step — so a
reworded, added, removed or moved step fails the run until this section is updated.

### Beginner <!--@steptext beginner-->

#### 1. Welcome to SUSP.OS

> SUSP.OS works out suspension values from your car's stats and the handling you want. QUICK START gets you a working tune: your game, your car and a preset to start from. FULL TOUR does the same, then shows how to refine it.

#### 2. Game & Units

> Pick the game you tune in: the results then follow its tuning menu and its limits. Then pick the units it shows, especially for spring rate, so values here can be typed straight in. Both can be changed later in the header's game · level menu.

#### 3. Layout & Build Type

> Layout (FWD / RWD / AWD) is which wheels get power. Build type (Street / Track / Race / Drift / Rally / Offroad / Drag) is the car's intended use: it shifts the brake balance and diff toward it, and suggests an alignment.

#### 4. Weight & Front Bias

> Enter the car's total weight and front weight bias from the car selection screen, not the tuning menu. Almost every calculation starts from these two numbers.

In BeamNG (`bng`):

> Enter the car's total weight and front weight bias for this configuration. Almost every calculation starts from these two numbers.

#### 5. Load a Preset

> Now a starting tune: under FACTORY in the garage, load the preset marked ★, the one for the build you picked. The results panel then holds a full tune worked out for your car; your layout and weight stay as entered. Loading another build's preset switches the build to it.

TRY IT task (ticks when the check passes):

> Load a FACTORY preset (★ is your build's).

#### 6. Getting Around

> The header holds everything around the tune. INPUTS shows or hides this sidebar (on a phone, INPUTS and TUNE are tabs along the bottom); ↩ ↪ undo and redo. The game · level chip sets game, level and units; SHARE moves tunes by code or link; ⋯ holds CHECK and ⟲ RESET (never your saves); ? reopens this guide or the glossary. Tap an ⓘ for a hint.

#### 7. Stiffness

> How stiff the springs are. Softer soaks up bumps and leans more; stiffer leans less and reacts quicker, and wants a smooth surface. ★ marks your build's preset and the TYPICAL bracket is where that build usually sits; click ★ to jump to it, or the bracket to move just inside it.

TRY IT task (ticks when the check passes):

> Drag Stiffness and watch the category change.

#### 8. Balance

> Centre, YOUR CAR, is the car as its weight makes it. Right turns in and rotates more; left is steadier. KEEP MY CAR splits the bars with the weight, so the car keeps its character; COUNTER MY CAR leans them against the heavy end.

TRY IT task (ticks when the check passes):

> Move the Balance slider and watch the Handling Balance bar move with it.

#### 9. Compare & Each End

> Two toggles explain the choices as you make them. COMPARE ▸, under Build and under KEEP MY CAR / COUNTER MY CAR, sets the options side by side: what each feels like and when to pick it. EACH END ▸, under each slider, says what each end does and when another control is the better tool. Both stay open until closed.

#### 10. Damping

> Rebound damping: how quickly the car settles after a bump or weight shift. SOFT is lighter and livelier; FIRM settles quicker and is more planted. The centre settles fastest.

#### 11. Throttle

> How the car behaves on power out of a corner, through the differential. GRIP puts the power down cleanly; LOOSE lets the car rotate. USE ALL, under Build, sets all four sliders to the ★ marks at once.

#### 12. Handling Balance Bar

> This bar shows your handling tendency: + toward oversteer, − toward understeer. The grey tick is the car on its own; springs and bars carry it to the white NET tick, the headline. Tap it for the breakdown, including brakes and diff; its ? GUIDE explains each part. RESPONSE, under it, rates how quickly the car reacts to steering, PLANTED to REACTIVE, whichever end lets go.

#### 13. Reading the Results

> The results panel holds the values to type into the game's tuning menu. The suspension cards follow your stiffness, balance and damping settings; ALIGNMENT your chassis; BRAKES and DIFFERENTIAL your layout and build type. Small figures beside a value, such as Hz and ζ (the damping ratio), show what it works out to. Amber means near the game's limit: soften your inputs slightly.

In BeamNG (`bng`):

> The results panel holds the values to type into BeamNG's tuning menu, grouped as its menu is, in N/m and N/m/s with no click limits. The alignment sliders are %, not degrees: dial each against BeamNG's live readout. Small figures beside a value, such as Hz and ζ (the damping ratio), show what it works out to.

#### 14. Saving Your Own

> Name the setup in the box at the top of the garage, then SAVE CAR (this chassis, with the tune as its first build) or SAVE BUILD (the tune alone, into the car you're on). Saves list below the FACTORY presets; loading one is undoable with ↩.

#### 15. Drive & Adjust

> Type the results into the game's tuning menu and drive a road you know. Then change one thing at a time and type in what moves: Balance right if the front runs wide, left if the rear steps out; Stiffness softer if it skips over bumps, stiffer if it leans and wallows; Damping toward FASTEST SETTLE if it keeps bouncing after a bump. Reopen this guide any time with GUIDE, under ? in the header (⋯ on a phone).

### Intermediate <!--@steptext intermediate-->

#### 1. Welcome — Intermediate Mode

> Intermediate splits the sidebar into sections, with separate ride frequency, damping and ARB controls. Tap a header, or its chip in the bar along the top, to open or close a section; the chip also jumps there. RESET on a header returns just that section to defaults (click it twice), and ⋯ in the header can collapse or expand them all. This guide covers only what's new.

#### 2. Chassis & Build

> CHASSIS holds Layout, Weight and Front Weight Bias (from the car selection screen, not the tuning menu), tyre sizes and CG Height Source (RIDE HEIGHT or MANUAL). BUILD's Build Type (STREET / TRACK / RACE / DRIFT / RALLY / OFFROAD / DRAG) sets the car's intended use: it steers the diff's automatic locks, the recommended diff type and brake balance. Its alignment is a button on the ALIGNMENT card.

In BeamNG (`bng`):

> CHASSIS holds Layout, Weight and Front Weight Bias for this configuration, tyre sizes and CG Height Source (RIDE HEIGHT or MANUAL). BUILD's Build Type (STREET / TRACK / RACE / DRIFT / RALLY / OFFROAD / DRAG) sets the car's intended use: it steers the diff's automatic locks and brake balance. Its alignment is a button on the ALIGNMENT card.

#### 3. ARB Stiffness & Balance Mode

> Stiffness Mode sets the total bar stiffness: AUTO, BASIC, ROLL °, SHARE %, 1-WHEEL % (capped by what the bars add to a one-wheel bump) or MAN (front and rear typed directly, which hides Balance Mode and ARB Bias). Balance Mode splits it front to rear: WEIGHT follows the weight split; NEUTRAL works from the springs, by CANCEL or EQUAL ROLL.

#### 4. ARB Bias

> ARB Bias nudges that split: toward UNDERSTEER (a stiffer front bar) for a steadier car, toward OVERSTEER (a stiffer rear bar) for more rotation. VISUALS' WHICH WAY WILL IT LEAN? shows where the split leaves the balance.

#### 5. Compare & Each End

> Every mode selector has a line saying what the picked mode is for, and COMPARE ▸ sets its options side by side. Pick the mode first: a bias dragged to its end is often doing a mode's job. EACH END ▸ under a balance slider says what each end does, and where another mode or control is the better tool.

Absent note (shown while its controls are not on screen):

> Stiffness Mode MAN hides Balance Mode and ARB Bias: pick another mode to see their COMPARE ▸ and EACH END ▸.

#### 6. Ride Ref & Rear Hz

> RIDE REF. picks the axle the stiffness slider sets: FRONT, SHARED (the average) or REAR. RIDE BALANCE derives the other: MULTIPLIER (fixed ratio, default), FLAT RIDE (less pitch bounce at Target Speed), INDEPENDENT (set by hand; not with SHARED) or SHARED (needs RIDE REF. SHARED and BOTTOM G's).

Absent note (shown while its controls are not on screen):

> Hidden now: CO-SOLVE solves the rear springs itself, and MANUAL springs are typed. To see RIDE BALANCE, pick another Balance Mode in ANTI-ROLL BARS, or HZ under STIFFNESS.

#### 7. Dampers

> Rebound ζ starts at 70% (Butterworth); Bump Ratio sets bump as a share of rebound; its TYPICAL bracket shows the build's range. Damping Bias toward FRONT leaves the front relatively firmer (planted entry), toward REAR the rear (easier direction changes); DAMP in the Handling Balance ENTRY lane shows it.

Absent note (shown while its controls are not on screen):

> With REBOUND MODE and BUMP MODE both on MANUAL you type the game's own numbers instead. Rebound ζ and Damping Bias show under CHARACTER, and Bump Ratio under BUMP RATIO.

With the damper pill on:

> R is rebound, B is bump. Higher is firmer; left or right makes the front or rear firmer, and the middle is the balance rebound is held to. Drag a dot, or type a figure beside the pill. The dashed boxes show the build's range. R to the left gives a planted entry, to the right easier direction changes; DAMP in the Handling Balance ENTRY lane shows it.

#### 8. Audit with LANDING

> The table's Catch row shows the drop your bump already absorbs. To work back, pick LANDING under BUMP MODE (it opens on that drop), drag Drop to the biggest landing this car meets and read the ζ it needs. ⚠ MAX, or far above your bump, is a spring problem. Reset Drop before BUMP RATIO: it keeps the bump in force.

Absent note (shown while its controls are not on screen):

> LANDING needs ride heights: enter Ride Height F and R in CHASSIS, then pick it under BUMP MODE to see Drop.

With the damper pill on:

> B shows the biggest landing your bump catches, as a % of ride height. To work back, pick LANDING in Bump's first dropdown: it opens on what the RIDE REF. axle catches. Drag B to the biggest landing this car meets. A drop far above what your bump caught is a spring problem.

#### 9. Brakes

> BRAKES holds Brake Bias, a shift of up to 10 points from the recommended brake bias. LOOSE moves it rearward for more rotation on the brakes, STABLE forward for a steadier entry; the BRAKES card shows the result. Set it by feel in the game. No race brakes fitted? Set Brakes to STOCK and the brakes drop out of the calculations.

#### 10. Alignment

> ALIGNMENT starts from AUTO, one baseline worked out from your chassis for grip mid-corner; the button on its card applies your build's suggestion. TERRAIN is a second AUTO for fast rough ground. Each slider moves one value off either by feel: Camber F and R, Turn-in (front toe), Rear stability (rear toe) and Steering feel (caster). The box shows the number to type into the game. MANUAL takes exact values; switching carries the numbers across.

In BeamNG (`bng`):

> ALIGNMENT starts from AUTO, one baseline worked out for grip mid-corner; the button on its card applies your build's suggestion. TERRAIN is a second AUTO for fast rough ground. Each slider moves one value off either by feel: Camber F and R, Turn-in (front toe), Rear stability (rear toe) and Steering feel (caster). The box shows the angle to aim for: BeamNG's sliders are %, so dial each against its live alignment readout. MANUAL takes exact values.

Absent note (shown while its controls are not on screen):

> The sliders show under AUTO and TERRAIN; MANUAL shows the five values to type instead.

#### 11. Differential

> On Horizon, DIFF TYPE picks the differential fitted to the car (Race, Sport, Rally, Offroad or Drift): each locks differently at the same %, and Sport has no decel control; ◆ marks the type that suits your build. EXIT sets on-throttle behaviour (GRIP ↔ LOOSE), ENTRY lift-off and trail-braking rotation (STABLE ↔ LOOSE). Right means more rotation on both, and the DIFF in the Handling Balance ENTRY and EXIT lanes follows.

#### 12. AWD Centre Diff

> AWD adds POWER SPLIT under CENTRE (not with a Sport diff): more rear means more oversteer. Its REC mark is the split recommended for your build, and clicking REC sets it; the split follows your car and build, keeping any nudge. AWD also gets a FRONT AXLE EXIT slider; toward PUSH adds exit understeer.

Absent note (shown while its controls are not on screen):

> A Sport diff has no center control: pick another Diff Type to see POWER SPLIT and its REC mark.

#### 13. Reading the Figures

> Small figures beside each value show what the solver worked out from your sidebar: ζ and settle time on the dampers, dynamic camber, and on the springs Hz or bottom-out g, whichever you didn't set. One that would only repeat a setting is left out. Each card's header says how it was solved, its balance line what it does to entry and exit; FIGURES in the LAYOUT panel turns any figure on or off.

In BeamNG (`bng`):

> Small figures beside each value show what the solver worked out from your sidebar: ζ and settle time on the dampers, and on the springs Hz or bottom-out g, whichever you didn't set. One that would only repeat a setting is left out. FIGURES in the LAYOUT panel turns any figure on or off.

#### 14. VISUALS

> VISUALS (in the header; a tab on a phone) asks what a tune does: which way it leans, how it rides and settles, whether it bottoms out, and in Forza whether the tyre sits flat. Each header states its answer, and the section you edit opens the questions it changes. Its ? GUIDE walks through each question and chart.

#### 15. Handling Balance Bar

> The Handling Balance bar at the bottom of the results reads each corner phase in words: ENTRY, MID and EXIT, each PUSH (understeer), NEUTRAL or LOOSE (oversteer), the furthest from neutral in bold. On the bar, the grey tick is the car on its own; SPR, ARB and ALIGN (camber) carry it to the white MID tick. Tap it for the figures and the rows behind each.

#### 16. Entry & Exit Lanes

> Below the bar, the ENTRY and EXIT lanes start from MID and stack what acts only at each end of a corner: brakes, damping and front toe on entry, the diff and rear toe on both. Where each lane ends is that phase's word in the headline.

#### 17. Make It Yours

> LAYOUT…, under ⋯ (or ✎ after the section chips), picks what the sidebar, results and VISUALS show and in what order, pins controls to a MY CONTROLS section, and HOLDs settings so loads leave them alone. Each level and game keeps its own layout; hiding never changes the tune. The panel's ? GUIDE walks through it.

#### 18. Garage & Sharing

> GARAGE (top right, or a tab on a phone) keeps your cars, each a folder of its builds, and builds of their own under BUILDS. LOAD CAR loads a chassis and LOAD BUILD a tune; a build made on another car goes through LOAD CODE's matching, and ↩ undoes any load. Notes and tags are searchable under the save buttons. SHARE (under ⋯ on a phone) copies a tune as a code or link, loads one part by part, and backs up the garage.

### Pro <!--@steptext pro-->

#### 1. Welcome — Pro Mode

> PRO adds chassis geometry, a Mech Balance Target and the modes that solve toward it, a brake bias Centre, a manual differential and a phase-by-phase balance readout. This guide covers only what's new.

#### 2. Chassis Geometry

> LOOK UP ONLINE in CHASSIS holds wheelbase and track widths, which Forza never shows; the defaults suit most cars. Track widths (and slightly tyre widths) set the Balance Guide's NATURAL; tyre width also sets each axle's grip, which moves GRIP BIAS.

In BeamNG (`bng`):

> LOOK UP ONLINE in CHASSIS holds wheelbase and track widths; the defaults suit most cars. Track widths (and slightly tyre widths) set the Balance Guide's NATURAL; tyre width also sets each axle's grip, which moves GRIP BIAS. JBEAM ADJUST, below them, corrects for a car whose jbeam changes the tuning menu's spring number on its way to the physics.

#### 3. Calibrating with the Game

> MEASURE NAT BAL, at the end of FROM THE GAME, opens Tune Check's MEASURE tab. STEP 1 · NAT BAL SETUP lists springs and bars to set in Forza; the Mech Balance it then shows replaces the geometry prediction (CLEAR or ✕ drops it). Its optional SPRING SPLITS, two more readings with the springs split front/rear, fit this car's own tyre stiffness. STEP 2 · ARB SCALE SETUP finds what an ARB click is worth from four readings; pick MEASURED under SCALE IN USE.

#### 4. Mech Balance Target

> How far to move Forza's Mech Balance from the car's natural balance (NAT): + adds rotation, − adds stability. Start inside the Balance Guide's range.

In BeamNG (`bng`):

> How far to move Mech Balance, the rear's share of roll stiffness (BeamNG doesn't display it), from the car's natural balance (NAT): + adds rotation, − adds stability. Start inside the Balance Guide's range.

Absent note (shown while its controls are not on screen):

> Hidden now: the target shows only while something solves toward it. Set Balance Mode to MECH or CO-SOLVE in ANTI-ROLL BARS, or RIDE BALANCE to MECH in RIDE. With MANUAL springs only MECH in ANTI-ROLL BARS solves.

#### 5. Balance Target Mode

> What the target is measured from: NATURAL (offset from NAT), RANGE (the middle of the Balance Guide's range), GRIP (grip-neutral), PHASE (neutral across entry, mid-corner and exit) or MANUAL (a raw value). Balance Offset shifts RANGE, GRIP and PHASE.

Absent note (shown while its controls are not on screen):

> Hidden now, like the target: it shows once MECH, CO-SOLVE or RIDE BALANCE MECH is solving (with MANUAL springs, only MECH in ANTI-ROLL BARS).

#### 6. PRO ARB Balance Modes

> CHASSIS is WEIGHT anchored on the car's natural balance. MECH solves the bar split alone to hit your Mech Balance Target; CO-SOLVE moves rear spring Hz and the bar split together, mixed by Spring Share, so not with MANUAL springs. An unreachable target is flagged.

Absent note (shown while its controls are not on screen):

> Pick MECH or CO-SOLVE under Balance Mode to see the split it solves. With MANUAL springs CO-SOLVE is off.

#### 7. RIDE BALANCE MECH

> RIDE BALANCE MECH, in RIDE, derives the other axle's Hz from the Mech Balance Target. CO-SOLVE ignores it, since it solves rear Hz itself, and so does NEUTRAL CANCEL, whose bars would undo it.

Absent note (shown while its controls are not on screen):

> Hidden now: CO-SOLVE solves the rear springs itself, and MANUAL springs are typed. To see RIDE BALANCE, pick another Balance Mode in ANTI-ROLL BARS, or HZ under STIFFNESS.

#### 8. Brake Bias Centre

> Centre sets what Brake Bias shifts from: REC the recommendation, GRIP where both axles hit their braking limit together at your Decel, ENTRY a solve for trail braking. ENTRY BRK, here and on the BRAKES card's balance line, shows what the bias does to corner entry; the card's GRIP figure is the bias that locks both axles together.

#### 9. Manual Differential

> MANUAL swaps the diff sliders for lock % fields, with your diff type's typical range under each; AWD adds front, rear and Centre Split. In AUTO on AWD, Split Mode's SOLVE EXIT picks the centre split so corner exit sits where you set it against mid-corner.

Absent note (shown while its controls are not on screen):

> The lock fields show once the diff is set to MANUAL.

#### 10. Handling Balance Expanded

> Expanded, the Handling Balance bar breaks balance down by corner phase in grip-margin %, + meaning the rear lets go first. ENTRY adds brakes, MID holds chassis, springs and bars, EXIT the drive split; the tips name what to move.

#### 11. Mech Balance & Response

> MECH BALANCE reads balance on the game's 0–1 scale: NAT the car on its own, CUR the current setup, TGT your target while something solves toward it. RESPONSE rates how quickly the car reacts to steering, PLANTED to REACTIVE.

In BeamNG (`bng`):

> MECH BALANCE reads balance on a 0–1 scale, the rear's share of roll stiffness: NAT the car on its own, CUR the current setup, TGT your target while something solves toward it. RESPONSE rates how quickly the car reacts to steering, PLANTED to REACTIVE.

#### 12. Where the Grip Goes

> PRO adds WHERE IS THE GRIP GOING? to VISUALS: which axle runs out of grip first, and what the other has spare, in the phase you pick. Its LOAD TRANSFER and GRIP USE charts take some reading; the VISUALS ? GUIDE explains them.

#### 13. Tune Check

> CHECK, under ⋯, opens Tune Check on DECODE: type in any part of a tune you already have and see what this car would print before you import it. MEASURE calibrates this car from readings you take in the game.

### Handling balance <!--@steptext balance-->

#### 1. Handling Balance

> In BEG the headline is NET: the car's own lean plus springs and bars. + leans oversteer, − understeer. From INT it reads each corner phase in words instead: ENTRY, MID and EXIT, PUSH or LOOSE. The zones run neutral, mild and aggressive, but the right number depends on your goal. In PRO each phase is a grip margin in percent.

#### 2. Reading the Bar

> The grey CAR tick is where the car sits before tuning. SPR and ARB stack from it to the white tick (NET in BEG, MID from INT, where camber joins them as ALIGN). From INT, ENTRY and EXIT lanes stack brakes, diff, damping and toe off MID; PRO arrows diff, damping and alignment, adds the drive split, and draws a pink TOTAL line above.

#### 3. Typical Targets by Build

> Drift and rotation-heavy builds typically run +15 to +35, track builds +5 to +20, street and GT builds mild understeer. Read the bar for where balance comes from, not as a number to zero. These are BEG/INT points; PRO's grip-margin percent is a smaller unit, NEUTRAL within ±1%.

#### 4. Reading Each Row

> CAR STARTS is the car's own lean before tuning. The rows below move it: springs and anti-roll bars (and from INT camber) make the steady state, then diff, brakes, damping and toe act on entry and exit. Each shows its value and share, so the dominant one stands out. PRO groups the rows by corner phase.

#### 5. Using the Correction Tip

> The tip at the top of the expanded panel names the largest contributor and which way to move. Reach for that input first; for big shifts, your main balance control has the most leverage.

#### 6. Response Bar

> RESPONSE rates how quickly the car reacts to steering, separately from understeer and oversteer: a neutral car can still be very planted or very reactive. PLANTED (left) is settled and predictable but slower to change direction; REACTIVE (right) turns in sharply but can feel nervous.

### Layouts <!--@steptext layout-->

#### 1. Layouts

> A layout is a set of display choices: what shows, in what order, and which settings loads leave alone. Each level and game uses one (named here), so Horizon, Motorsport and BeamNG can each look their own way. Hiding never changes the tune, and layouts never travel in share codes or garage backups.

#### 2. Hide & Order

> Untick a section, or open its PARTS, to hide it: a hidden setting that differs from its default still applies, and its section says so. Drag ⠿ or use ↑ ↓ to reorder. START OPEN opens a section whenever a tune loads, and JUMP CHIP keeps its chip in the bar. EDIT ON PAGE does the same by clicking the page itself.

#### 3. MY CONTROLS

> ☆ beside a control pins it to MY CONTROLS, a section of its own, so the few controls you reach for sit together wherever their own sections are. ★ PINNED lists them, with ↑ ↓ to reorder.

#### 4. HOLD

> HOLD beside a section or control keeps its value through presets, garage loads, LOAD CODE and RESET, shown or hidden; HOLD ALL HIDDEN holds everything you've hidden. Held sections read HELD, held controls get a bar. After a load a line says what was kept: LOAD ALL takes the load's values this once (↩ undoes it), and ⚠ flags a held value whose mode changed.

#### 5. Results & Figures

> TUNE orders the result cards (BeamNG's rows move whole) and hides cards, rows and parts of the balance bar. FIGURES sets the smaller numbers beside each value: AUTO shows what the solver worked out and leaves out what only repeats a setting; ON and OFF fix one either way. The VISUALS tab hides VISUALS groups and their parts.

#### 6. Saving Layouts

> USED FOR picks the layout each level and game uses. + NEW starts a blank one and DUPLICATE copies any layout; names edit in place. ↓ EXPORT ALL saves them to a file, and ↑ IMPORT… adds a file's layouts beside yours.

### VISUALS <!--@steptext visuals-->

#### 1. VISUALS

> Each header in VISUALS is a tuning question with its answer on the right, so a folded column still reads as a list of answers. Outside this guide, opening a sidebar section opens the questions it changes; tap a header to fold it, or PIN it to keep it as you set it. Each ⓘ says how its answer is read. These cards go through every question and chart.

#### 2. Which Way Will It Lean?

> The answer is the balance bar's MID figure: NEUTRAL, or PUSH (understeer) or LOOSE (oversteer) and how far. Springs and bars move it from the car's own balance by how they split roll stiffness front to rear, which the two charts here draw. A stiffer front end pushes more; a stiffer rear loosens it.

#### 3. ROLL SPLIT

> The bar is the car's roll stiffness, front on the left, rear on the right, split at the divide. Each end is solid for springs and light for the bar. The grey tick is natural balance, the green one your Balance Target: a divide right of green is more front stiffness than targeted, toward understeer. Under it: body roll at 1 g, and the springs' and bars' shares.

#### 4. ARB Track & Rings

> Front and rear bars as rows on one scale: the dot is the bar, the figure its setting, and the scale's top 10% is amber. The hollow rings mark where the axle Ride Reference doesn't fix would need its bar for natural balance (grey) or your target (green). ARB Stiffness and ARB Bias move the dots toward them.

#### 5. Where Is the Grip Going?

> Which axle runs out of grip first at the limit, and how much the other has spare, in the phase you pick: MID corner, ENTRY under braking or EXIT under power. Outside this guide, opening BRAKES turns it to ENTRY and DRIVETRAIN to EXIT.

#### 6. LOAD TRANSFER

> The four wheels in a left turn: each bar's length is that wheel's load, so weight moving outward reads at a glance, and LIFT marks an inner wheel off the ground. FRONT TAKES is the front's share of the transfer beside its weight share: blue when more (toward understeer), orange when less. In the table, SPR+ARB is the part springs and bars move; GEOMETRY is fixed.

#### 7. GRIP USE

> One meter per axle: the share of its grip in use when the car reaches its limit, the last 5% amber. LIMIT marks the axle that runs out first, and the verdict says what that does: front first understeers, rear first oversteers. On ENTRY and EXIT the hatched part is braking or drive, and pitch is included, unlike the balance bar's. Bars, springs, brake bias and diff move it.

#### 8. How Does It Ride?

> The answer is how long the slower axle takes to settle after one bump, read off DYNAMICS. BUMP > REB is added when bump damping is set above rebound, which is unusual. Stiffer springs ride harsher and bounce faster; more rebound damping settles it sooner, up to a point.

#### 9. Hz & Damping Tracks

> RIDE Hz is each axle's spring stiffness as a frequency, banded SOFT to RACE, with the rear-to-front ratio in its header. REBOUND ζ and BUMP ζ are the damping as a share of critical, on one shared scale, with each axle's rebound ringed on the bump row. The rings on RIDE Hz belong to the lean question: where the other axle would sit for natural balance or your target.

#### 10. DYNAMICS

> Each axle's trace after one bump, settling back to ride height. The dashed line is the settle time, the last moment the trace leaves the ±10% band; the ring is its first crossing of ride height. CYCLE 2 is how high the second bounce starts, as a share of the first. ROLL shows the same with the bars' stiffness added and no damping of their own. BUMP starts the rear late, as on the road.

#### 11. Will It Bottom Out?

> Whether the suspension runs out of travel: under load and cornering (SAG vs LOAD), and landing a drop (LANDING). The answer gives the worse axle's risk under load, LOW RISK up to BOTTOMS, and the drop both ends catch, as a % of ride height; under 100% the test landing bottoms out. Both charts need ride heights: until Ride Height F and R are entered in CHASSIS, the group says so.

#### 12. SAG vs LOAD

> Compression from rest against load in g, per axle. The dashed line is the ride height: past it the suspension bottoms. The solid line is straight-down load, rising from rest at 1 g (the ring); the short-dashed one is the outside wheel in a corner. The title grades each axle LOW, MED, HIGH or BOTTOMED. Stiffer springs or more ride height push the bottom-out points out.

#### 13. LANDING

> Each end takes the same hit from below: a drop as high as the RIDE REF. axle's ride height (SHARED: their average), whatever the Bump Mode. The line is the wheel pushed up towards its bump stops. More bump reaches them later and slower, then leaves a gap. "Catches" is the biggest drop that end absorbs: under 100% it bottoms out. LANDING's own drop is judged in words underneath.

#### 14. Is the Tyre Flat?

> Whether the outside tyre sits flat as the body rolls. The answer reads ON TARGET when both axles' camber at the tune's roll is within 0.25° of the camber target, else the worse axle and how far off; it goes amber when a value is held at its limit. ALIGNMENT sets it.

#### 15. Camber & Ranges

> CAMBER vs ROLL draws each axle's camber as the body rolls: the dot is the tune's roll and the dashed line the target, so a dot on its line is a flat tyre. RANGES puts each alignment value on its span: grey is where AUTO recommends, the ring AUTO's value, the dot yours, amber when held at a limit.
### Around the guides <!--@steptext flow-->

The text the tutorial flow shows outside the `TUTORIALS` steps. `{…}` stands for a
value filled in at the time.

**Locked tier button** — its `title` (hover text) while the tier is locked
(`lockTitle`); `{tier}` is BEG for INT and INT for PRO:

> Unlocks after you open the {tier} guide

**Locked tier notice** — above the body of the first card, after a locked tier is
clicked (`tutNotice`, set in `tryAccessMode`), shown after a 🔒:

> {INT / PRO} unlocks once you've seen the {BEG / INT} guide.

**Quick start, last card** — added under the body of the DONE card on the QUICK
START path:

> That's the quick start. Tap GUIDE, under ? in the header (⋯ on a phone), any time to replay the full tour.

The first beginner card (`pathChoice`) swaps NEXT for two buttons, QUICK START and
FULL TOUR →.

**Spots out of view** — under the body of a card whose step has spotted parts outside
what their scroller shows (`spotOff`), one line per direction, `{n}` counting spot ids:

> ▲ {n} more highlighted above — scroll to see

> ▼ {n} more highlighted below — scroll to see

**Resume choice** — the header `?` with a saved step for this tier; buttons
START OVER and RESUME AT STEP {n}:

> {BEGINNER / INTERMEDIATE / PRO} GUIDE

> You left this guide at step {n} of {total}.

**Last card of a tier guide** — a green line under the body of the DONE card
(`TUT_END_NOTE`), on the full and quick paths alike:

> 🔓 When you want more controls, INT is unlocked: switch to it in the header's game · level menu.

> 🔓 PRO is unlocked: switch to PRO in the header's game · level menu for every control.

> That's everything PRO adds. Reopen this guide any time with GUIDE, under ? in the header (⋯ on a phone).

**Onboarding popup** — headed COMPLEXITY LEVEL, over a preview of the BEG / INT /
PRO and `?` buttons with the current tier highlighted, dismissed with GOT IT. Shown
only for a stored `suspos_onboard_v1` of `false`:

> Choose how much of the app to show. BEG is the best starting point — fewer controls, guided outputs. Press ? at any time for the step-by-step guide.

---

## Persistence and reset

| Key | Holds |
|---|---|
| `suspos_tutorial_seen_v1` | `{beginner, intermediate, pro}` — tier guides seen (also the tier gate) |
| `suspos_tutorial_step_v2` | `{beginner, intermediate, pro}` — last step reached per tier guide, as `{title, step}` or `null` |
| `suspos_tutorial_step_v1` | the same as bare indices — read-only, converted into `_v2` once |
| `suspos_baltut_seen_v1` | Balance guide opened at least once (nothing reads it to open the guide) |
| `suspos_onboard_v1` | Onboarding popup dismissed (defaults `true`) |

Full shapes are in [PERSISTENCE.md](PERSISTENCE.md). Which guide is open is session
state — a reload closes it — but every step change in a tier guide writes that step
to `suspos_tutorial_step_v2` as `{title, step}` (step 1 writes `null`). Pressing the
header `?` with a saved step shows a small choice, **RESUME AT STEP n** or **START
OVER**; with nothing saved it opens at step 1 as before. `tutResumeStep` finds the saved
title wherever the step has moved, so adding, removing or reordering steps no longer shifts
anyone's place; only a removed step falls back to the saved index, clamped. Step titles must
therefore be unique within a guide (`tests-sections.js` checks).

`_v1` saved bare indices, and paid for it twice: dropping the INT Key Terms cards moved INT
saves on by two, and the spot splits would have moved later saves back by one or two. `_v1`
is now read once, through `tutProgressFromV1`, which counts each guide without the steps in
`TUT_V1_TITLES` (each guide's steps as `_v1` counted them, frozen) to find the title it meant; a
`_v1` step that has since gone resumes at the next one of its own that is still there. Resuming goes through `openTut(mode, step)`, so
the `[tutMode, tutStep]` effect applies that step's sidebar, garage and section
state exactly as stepping there would. DONE ✓ clears the tier's entry; ✕ keeps it.
The balance and Layouts guides are not tracked — six steps each.

RESET (⟲) with **Tutorials** ticked sets all three tier flags and
`suspos_baltut_seen_v1` back to `false` and clears `suspos_tutorial_step_v2`, which re-locks INT and PRO until their
prerequisite guides are opened again. It does not open a guide by itself, and
does not move you out of the tier you're in: the auto-open effect runs on a
*tier change*, so each tier guide reappears the next time you switch into its
tier. The balance guide only ever opens from its **? GUIDE** button, reset or not.

---

## Adding or changing a step

1. Edit the step in `TUTORIALS`. Keep it about the tier it's in — INT and PRO
   guides only cover what that tier adds. Keep the body short and point at the
   glossary for depth: add or reuse a `GLOSSARY` entry and list its id in `glossary`
   rather than growing the body. Definitions belong in the glossary, not in a
   tutorial step.
2. If it spotlights something new, give that element a `zone-*` id wrapper with
   `style={dim('your-key')}`, and update CODE_MAP's zone list and count.
3. If the spotlit control lives in a new collapsible section, give the section a
   `SECTION_VIS` row and a `SEC_ZONE` entry: the `[tutMode, tutStep]` effect opens
   sections from those, or the card will point at a closed accordion.
4. To point at single parts, list their ids in `spot`, most important first. A control,
   card, row or bar part the edit view can hide already has an id (`HIDE_ITEMS`); for
   anything else, add a `SPOT_MARKS` row and a `data-spot="…"` attribute on the element.
   `tests-sections.js` checks each id exists, sits in a focused zone and renders in the
   guide's tier.
5. Update the catalogue table and the step's [Step text](#step-text) entry above —
   `tests-docs.js` checks the titles, and the text word for word both ways.
6. Walk the whole guide in a browser at phone and desktop widths, in Forza and BeamNG.
   Positioning, scroll-for-more, dimming and whether a spot is on screen at all are
   layout behaviour nothing but a browser proves.

When a control is renamed or a behaviour changes, grep `TUTORIALS` for the old
wording as well as the docs — tutorial bodies have lagged behind the code before
(see HISTORY.md, "four in-app hint/tutorial strings lagged behind").
