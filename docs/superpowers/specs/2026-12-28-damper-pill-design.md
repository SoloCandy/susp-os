# The damper pill: an experimental input for DAMPERS

Date: 2026-12-28. Status: built, merged in SoloCandy/susp-os#120, SoloCandy/susp-os#121, SoloCandy/susp-os#122, SoloCandy/susp-os#123. Still experimental, off by default. Later specs amend it. Checked against `main` at ee7b1d6.
Plan: `docs/superpowers/plans/2026-12-28-damper-pill.md`.

![The approved look, frame 9](2026-12-28-damper-pill-mockup.png)

The mockup's source is beside it (`2026-12-28-damper-pill-mockup.dc.html`). Take shapes, colours and wording from
it. **Don't take its physics**: it carries its own copies, and the app has the real functions.

## Why

DAMPERS asks for four damper values through up to seven controls: two mode rows, two balance rows and three
sliders. The balance modes (STANDARD, TIME SYNC, HYBRID, EQUAL FORCE) read as four unrelated choices, but each is
one point on the same scale, rear ζ ÷ front ζ. Nothing shows where they sit, or what moving away from one costs.

The pill puts that scale left to right and damping bottom to top. One dot for rebound and one for bump cover all
four values, and the modes become lines you can see and drop a dot on.

## Owner decisions

1. The pill is an **experimental toggle at the top left of the DAMPERS inputs section**. The standard controls stay
   the default.
2. The look is mockup frame 9: pill in the middle, FRONT readouts on the left, REAR on the right.
3. TIME and FORCE lines are always on the pill, not only while a dot is held to them.
4. The landing line can be dragged.
5. Rock is shown inside the pill, as shading.
6. Build type stays, as the TYPICAL boxes.
7. No ghost dots and no "swap with last".
8. Picking a balance resets the bias to 0, and **the picked balance becomes the middle of the pill**.
9. The pill names the build but doesn't change it, for now. To be settled later.
10. With the pill on, the DAMPERS table moves to VISUALS. Where it goes there is *(my call)*, below.

Everything marked *(my call)* below is a design decision the owner hasn't ruled on.

## Goals, non-goals, anti-goals

- **Goal:** everything the DAMPERS inputs can set today can be set from the pill, in INT and PRO, in every game.
- **Goal:** the owner can switch between the two at any moment, on the same tune, and compare.
- **Non-goals:** the DAMPERS output card, DYNAMICS, the FLAGS panel, LOAD CODE's matching, Beginner.
- **Anti-goals:**
  - Turning the toggle on or off, or loading a tune while it is on, moves a printed value.
  - The pill computes a damper the app wouldn't. It sets the same `fe` fields and reads the same solve.
  - Rock shading pushes people to overdamp.
  - A second set of warnings that disagrees with FLAGS.

## The toggle

- First thing in the section body, left-aligned: a small switch labelled `EXPERIMENTAL: PILL`, with an ⓘ.
  It goes in the body because the header row already holds the title and RESET, and a click on it folds the section.
- INT and PRO only. Beginner has no DAMPERS section.
- Off by default. Remembered per browser in `suspos_damp_pill_v1`: `{on:false, rock:true, drop:true}`. `rock` and
  `drop` are the two layers' switches.
- Not in share codes, backups, layouts or undo. RESET on the section resets the dampers and leaves the toggle alone.
- ⓘ: `A new way to set dampers, still being tried out. Same tune, same share codes: switching changes only what
  you see here.`

**What it swaps.** On: the pill replaces everything in the section, the DAMPERS table included. The table's readings
move to VISUALS ("The table, in VISUALS"). Off: the section is exactly as it is today, table and all.

**Where the standard controls come back while it is on** *(my call)*:

- In the layout edit view, which hides, pins and holds them by id. (A guide did too at first. Now it keeps the pill, and
  its damper steps have a wording for it.) The pill gets no `HIDE_ITEMS` ids while it is experimental, so a layout can't hide it.
- A DAMPERS control pinned to MY CONTROLS keeps working there. Its home section must build it, so with a pin the
  standard controls stay mounted with `display:none`, as `Sec` does for a folded section.
- HOLD is about loads, not edits. A held control still keeps its value on a load, and the pill can still move it.
- A control the layout hides is still reachable from the pill.

## The scale

- **Across:** `b = 50·log2(rear ζ ÷ front ζ)`, + = rear firmer. The pill is 60 wide, **centred on the balance rebound is held
  to** (`mid`). So a dot in the middle is on target, and its distance from the middle is Damping Bias as displayed. That is
  how the Damping Bias slider already works, in every mode.
- **Up:** `z`, the ride-reference axle's ζ (`refZeta`; the geometric mean on SHARED), 10–90%.
- **R** (solid white) is rebound and **B** (teal ring) is bump. A line joins them: solid while bump is a ratio of
  rebound, dotted otherwise.
- **The dots show what the tune asks for**, before the click rounding and the fit to the click range. Reading them
  off the printed clicks would make them jump in 0.1-click steps under a drag. The side readouts are the printed
  tune. When the two part by more than rounding, `damp.clicks` already says why.
- Past the pill's edge a dot waits at the edge, with an arrow, and its readouts keep the true numbers. Rebound can
  be 1–200% and the bias ±50, so this will happen on real tunes. Only moving that dot brings it inside.

### The middle

![Held to ζ, TIME and FORCE](2026-12-28-damper-pill-centre.png)

- `mid` is the held line's position: 0 for ζ, and wherever TIME, FORCE or HYBRID sit on this car. On CLICKS there is no
  held balance, so it is 0.
- Everything measured across the pill moves with it: the other lines, rock shading, the landing line's bend, the no-go
  hatching. The TYPICAL boxes don't move, because they are measured from the held line already.
- Rebound sets the middle. Bump on SAME sits under it. Bump holding a different line sits on that line, off centre.
- When the held line changes, the pill slides to its new middle in about 0.2 s, or at once with reduced motion. It never
  moves during a drag, even where TIME or HYBRID bend near 100% ζ: a drag keeps the middle it started with, a dot dropped on
  a line snaps, and then everything slides.

### Lines

| Line | `dampBalMode` / `bumpBalMode` | `b`, Ride Ref. FRONT and REAR |
|---|---|---|
| ζ | `standard` | 0 |
| TIME (blue) | `sync` | 50·log2(front Hz ÷ rear Hz) |
| FORCE (pink) | `neutral` | 50·log2(front mass·Hz ÷ rear mass·Hz) |
| HYBRID | `hybrid` | per axle, the mean of TIME and FORCE |

- Read each position from `splitDampZetas` at bias 0, not from the formula. They agree below 100% ζ; above it TIME
  SYNC and HYBRID bend, and SHARED has its own rules.
- ζ, TIME and FORCE always show, faint until held. HYBRID shows only while in use.
- A line off the pill shows its label at the edge with an arrow. The held line never is: it is the middle.

### Holding a line

- Click a line's label, or let go of a dot within 1.1 of a line after moving it sideways, and that stroke holds the
  line: its mode is set, its bias goes to 0, and for rebound that line becomes the middle. Its height doesn't change.
- Drag a held dot sideways and the mode stays while the bias takes the offset, as Damping Bias does today.
- **This differs from the standard buttons**, which keep the bias when the mode changes. On the pill the line is the
  thing you pick, so the dot has to land on it (owner decision 8). The standard buttons don't change.

## Dragging: what each mode writes

The dots never change a mode by themselves, except by landing on a line.

| Stroke | Mode | Up / down writes | Sideways writes |
|---|---|---|---|
| Rebound | DAMPING (`zeta`) | `reboundZeta` | `dampingBias` |
| | SETTLE TIME | `settleTarget` | `dampingBias` |
| | CLICKS (`man`) | `rebManF`, `rebManR` | the same |
| Bump | RATIO | `bumpRatio` | `bumpDampingBias` |
| | DAMPING (`independent`) | `bumpZeta` | `bumpDampingBias` |
| | LANDING | `landingPct` | `bumpDampingBias` |
| | CLICKS (`man`) | `bumpManF`, `bumpManR` | the same |

- **Bump on SAME moves up and down only**: its split is rebound's. So does bump on EQUAL CATCH, whose bias skews
  the drop, not ζ. *(my call for EQUAL CATCH)*
- `dampingBias` and `bumpDampingBias` are stored negated (+ = FRONT).
- Limits are the sliders' own: ζ 1–200 and 1–115, ratio 1–100, settle 0.10–4.00 s, drop 10–600%, bias ±50. The
  pill's own ±30 keeps rebound inside its bias range. Bump can hold a line far from the middle and run out; it stops there.
- A drag writes ζ, ratio, drop and bias to 0.1, and settle to 0.001 s. *(my call)* Settle in 0.01 s steps would jump up to
  2.5% ζ on a firm car. The standard sliders still step as they do now, and presets already carry biases such as 3.52.
- On SHARED with HYBRID the anchor isn't the pair's mean, so the anchor takes a few passes. Checked: random
  drags over the four modes and three Ride Refs land exactly, except HYBRID on SHARED (0.29% ζ out after one pass, under
  0.001 after six) and the ±50 limit above.
- Two more places a dot can't go where it is put: a drop outside 10–600%, and EQUAL CATCH with an axle already on Forza's 1-click floor.
  It stops at the nearest setting there is.

**Keyboard.** Each dot is a focusable `role="slider"` with a spoken value ("Rebound 55%, rear 3 firmer"). Arrows move
1, with Shift 5, and don't snap. The landing chip is the same, up and down only. On CLICKS a press always moves at
least one step of the box, short of the end of its range.

**Undo.** One drag, with its snap and all, is one undo step.

## Around the pill

**Header line.** `TYPICAL · STREET`, from Build Type, and `★ LOAD`. The build is named, not chosen, here: Build Type
also sets alignment, differential and brakes. *(my call; the mockup has a picker)* `★ LOAD` puts that build's
preset dampers on, and nothing else, as one labelled undo step. Whether the pill should set the build is left open (owner).

**TYPICAL boxes.** Rebound and bump, dashed, from `BUILD_TYPICAL`'s `reboundZeta`, `bumpZeta` and `dampBias`, with
the bias band measured from the held line, as the sliders draw it. So they stay put when the balance changes.

**Side readouts.** For each axle and stroke: the printed damper in large figures, and its ζ under it. Both can be
typed. Typing one axle moves that axle and leaves the other, except bump on SAME, which moves both. Each pair slides to
the height of its axle's ζ, with a pointer at the pill's edge. BeamNG shows N/m/s in place of clicks.

**No-go hatching.** Where either axle's rebound would pass 100%. Which side it is on depends on Ride Ref.

**Status line.** One line, under the pill. It shows the worst live `damp.*` or `susp.bumpStops` flag from `flagsOf`, a
count when there are more, and opens FLAGS when clicked. With none, a plain description: `✓ Soft body, normal over
kerbs. Even front to rear.` **The pill raises no warnings of its own.** The mockup's own warnings ("It see-saws",
"off the pill") are dropped: FLAGS is the one list.

**WHAT STAYS PUT WHEN THE CAR CHANGES.** Two rows, Rebound and Bump, each with two dropdowns:

| | Keeps | Balance |
|---|---|---|
| Rebound | DAMPING, SETTLE TIME, CLICKS | EVEN ζ, TIME, HYBRID, FORCE |
| Bump | RATIO, DAMPING, LANDING, CLICKS | SAME AS REBOUND, EVEN ζ, TIME, HYBRID, FORCE, EQUAL CATCH |

- Keeps goes through `seedSwitch` and `bumpSwitch`, so the printed tune stays put as it does today.
- LANDING and EQUAL CATCH are greyed without ride heights, with today's tooltip. EQUAL CATCH also needs LANDING.
- CLICKS greys that stroke's Balance. In BeamNG it reads N/M/S.
- ◆ marks the choice that suits the build, as on the standard selectors.
- Under them, COMPARE KEEPS, COMPARE BALANCE and EACH END open the standard controls' guide text for the dot last touched,
  in the pill's names. MODE NOTES off hides them, the note and the ◆.
- Under it, one note says what those choices mean. If the printed dampers have moved since you last changed a damper
  (a weight edit, a new spring rate, a loaded car), it shows them: `Rebound 5.0 / 6.0 → 5.4 / 6.3`.
- The mockup's "Try on" car and Ride Ref. pickers are left out. CHASSIS, LOAD CODE and SPRINGS do those jobs.

## The table, in VISUALS

With the pill on, the readings the pill doesn't print go in **HOW DOES IT RIDE AND SETTLE?**, between the REBOUND ζ / BUMP ζ
tracks and DYNAMICS:

```
REBOUND ζ   F ──────●────────  55%
            R ──────●────────  55%
BUMP ζ      F ───●───────────  29%
            R ───●───────────  29%
                          FRONT     REAR
Settle                    0.30s     0.26s ►
Force                     46%       54% ►
Roll ζ                    ◄ 52%     48%
Catch                     153%      171%
DYNAMICS    [ RIDE  ROLL  BUMP ]
```

*(Sketch only; the figures are made up.)*

- **Why there:** the tracks above it already print both ζ rows, and DYNAMICS below draws the settle it quotes. That group asks
  the question these rows answer, and it is in INT and PRO alike.
- **Rows:** Settle, Force, Roll ζ and Catch, plus Bump Settle and Bump Force when bump has its own balance. The Rebound ζ and
  Bump ζ rows are dropped, being the tracks right above.
- Same cells, arrows, hover text and highlights as today: one function draws both places, given which rows to show.
- It belongs to the tracks' part (`visuals.q.ride.damp`), so hiding that hides it, and no layout id is added for an experiment.
- FLAGS' SHOW RESULT for `dampers.table` goes there while the pill is on.
- **What it costs:** VISUALS can be closed, and on a phone it is a separate view, so these four aren't beside the pill. The
  pill's DROP card covers most of Catch, and SETTLE TIME prints its own seconds.

## The two layers

### Landing

- An amber line: the softest bump that keeps **both** ends off the bump stops for the drop. Hatched below it.
- The chip on it (`6.0 in`) and the line itself drag up and down, writing `landingPct`. The line's bend is where both
  ends catch the same drop, which is what EQUAL CATCH solves for.
- Bump on LANDING rides the line, so moving either moves both. Otherwise the line is a reference, and B can sit
  above or below it.
- Uses `landingBumpZeta`, `landingRef` and the tune's final Hz. Needs ride heights; without them the layer and its card
  are off, and the card says `Enter ride heights in CHASSIS`.

### Rock

- Purple shading where the car rocks back after a bump, for each rebound position with bump as it is set now, and a
  contour at 10% of the bump.
- **It is a map, not a target.** It is dark where the car is calm and never marks a best spot. It has no flag, no
  verdict colour and no "move here" text.
- Speed is `bumpMphOf`: Target Speed under FLAT RIDE, else 70 mph. The mockup used 100, so its shading differs a little.
- `rockBackOf` is too slow to run for every cell on each drag frame (85 ms for the grid on the test machine). The
  shading uses its own scan: 21 × 22 cells, the pill's full height, 150 steps over the rear's delay + 3 ÷ the slower axle's Hz. About 4 ms, and
  within 0.4 points of `rockBackOf` from 0.9 to 5 Hz. The printed figure is always `rockBackOf`.

**This reopens a rejected idea.** KNOWN_ISSUES rejects a band, grade or target for rock-back, because more damping lowers
it on most tunes, so a target would push damping up for the wrong reason. That reason still holds, which is why the
layer marks where a car rocks, not where it should be. The owner asked for the shading; the entry gets a line saying what
the experiment allows and what it doesn't.

## The car and the two cards

- A side view facing left, its wheels under the matching columns. Letting go of a dot plays a bump; letting go of the
  landing line plays a drop. Slow motion, not exaggerated (owner, on seeing it), and the ⓘ says so.
- **ROCK** and **DROP** cards: a switch for that layer, its value, ▶ to replay, a small graph and one line of plain text.
- Nothing moves with `prefers-reduced-motion`; the car stands still and ▶ shows the clip's telling moment.
- Curves come from `computeOscillation` and `landingTraceOf`, the ones DYNAMICS draws.

## Sizes

The mockup is 440 px wide. The real section is narrower: the sidebar is 340–440 px on desktop and the window's width
on a phone, less 24 px of padding and up to 12 px of scrollbar. So the layout follows the section's own width, `W`:

- Side columns: 58 px, growing to 88 px once the pill is at its full 240 px.
- Pill: `min(240, W − 2 × column)` wide, height 340/240 of that. Dots, labels and text don't scale.
- Checked in the mockup at `W` = 284, 338 and 347: pill 168, 222 and 231 px wide, nothing overlapping. Three things broke
  and need rules: card text wraps instead of clipping; the DROP value never wraps; dropdowns use the short labels
  (`SAME`) below `W` = 360.
- Only the dots, the chip and the line block touch scrolling. A swipe that starts elsewhere on the pill scrolls the page.
- Touch targets are at least 44 px, whatever the drawn size.

## Colours

FRONT and REAR keep the app's blue and orange. Amber on a figure means a Missed flag and nothing else, so a wheel or
a readout turns amber only when a Missed flag names it. The landing line stays amber as part of the scale, like
LANDING's bump-stop zone in DYNAMICS.

## Nothing else changes

- No share-code field, `DEF_FE` value, preset, physics function or printed value.
- `computeTune` isn't touched, so the BeamNG helper's `solver.js` should not change. The plan checks.
- The standard controls keep their build ◆ marks, COMPARE and suggestion lines. The pill has none of them.

## Approaches considered

| | Approach | Why not |
|---|---|---|
| 1 | A target line on the bias slider | Smallest change. Still two sliders and two mode rows |
| 2 | A two-axis pad beside the sliders | Its shading made overdamping look best |
| 3 | A polygon, one corner per target | The targets are points on one line, so corners mean nothing between them |
| 4 | A hexagon with two dots | Works, but the left and right corners had no meaning of their own |
| **5** | **A pill with two dots (picked)** | Width and height each mean one thing, and the narrow ends fall where few tunes sit |

For the rollout: replacing the controls outright was rejected, because the owner wants to live with it first. A separate
page or modal was rejected, because the springs above it need to stay in view.

## Order of work

Three PRs. Each is complete behind the toggle.

1. **The pill:** toggle, dots, lines, readouts, status line, what-stays-put, ★ LOAD.
2. **The layers:** landing and rock.
3. **The car:** side view, cards, and the "what moved" note.

## When it stops being an experiment

The owner decides, after using it on real tunes.

- **It stays:** separate design. It needs a decision on the build picker, `HIDE_ITEMS` ids, the
  suggestion lines, a permanent home for the table, and an answer for Beginner.
- **It goes:** delete the component, its functions and its tests; list the storage key as retired. No tune needs
  converting, because nothing in a tune knows the pill exists.

## Not doing

- A least-rock or best-spot marker, for the reason above.
- Previous positions, or a swap with the last tune (owner).
- Pinch, zoom or a resizable pill.
