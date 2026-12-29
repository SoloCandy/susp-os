# The damper pill: easier to read and tap

Date: 2026-12-29. Status: **design approved by the owner in conversation; nothing built.** Checked against `main` at 4a335b5.
Amends `2026-12-28-damper-pill-design.md`, which still holds wherever this doesn't say otherwise.

## Why

A browser look at the pill found marks nobody explains, small tap targets with large effects, and compare cards so long that
they read as pasted on. Checked in Chromium at 375, 432 and 1440 px, INT, Horizon, default tune:

- **A tap's effect is out of sight.** The pill fits on a phone screen, but the ROCK card starts about 630 px below the top of the
  control. Picking TIME also slides the pill under R, so R looks as if it hasn't moved.
- **The line labels take a tap over 24 px.** The first spec asked for 44.
- **Nothing on the pill explains** the 10% curve, the purple, the hatching or the dashed boxes.
- **The landing chip can have no line.** At the default drop the line is below the pill, and only the chip shows.
- **TIME and FORCE nearly vanish on the purple**, at about 1.9:1.
- **One open compare card is 1,260 to 1,650 px tall.** With two open, the second table starts 1,580 to 2,040 px below its button.

## Owner decisions

1. **COMPARE is for learning, everywhere it appears.** Choosing for the car is the user's job. So no figures from the tune in it,
   and no ranking.
2. **No ghost dots on the pill**, previews included.
3. About 50 px of extra height for a balance strip is fine.
4. The build nudge ("TIME SYNC suits RALLY") stays off the pill. The ◆ in the dropdowns and its WHY text in COMPARE stay.
5. The ghost rings in VISUALS stay.

Everything marked *(my call)* is a detail the owner hasn't ruled on.

## Goals, non-goals, anti-goals

- **Goal:** after any tap or drag, what changed can be read without scrolling.
- **Goal:** every mark on the pill can be looked up from the pill.
- **Goal:** COMPARE shows its table first, and is short until you ask for more.
- **Non-goals:** the pill's size, its arithmetic, the car, the two cards' graphs, the purple's strength.
- **Anti-goals:** a verdict on the user's change; a second warning list beside FLAGS; the pill recommending a mode.

**Contract, unchanged:** no solve, share-code, preset or default changes. Switching the pill changes no tune value and adds no
undo step. One undo reverses a whole drag. Experimental, off by default, INT and PRO.

## The pill

```
   FRONT          TIED DOWN          REAR
                 (  pill  )
   clicks           SOFT           clicks
   R balance  [  ζ  |  TIME  |  FORCE  ]      <- new, 44 px
   ✓ TIME: rear rebound 6.4 → 5.4 · ROCK 0.3 → 5.8%
   (car, cards, dropdowns)
```

### 1. Balance strip

- Between the pill and the status line: ζ, TIME and FORCE, plus HYBRID while either dot holds it, as the lines do now. 44 px tall.
- It acts on the dot last touched and names it: `R balance` or `B balance`. The line that dot holds is pressed. None is pressed
  on CLICKS, or for bump on SAME AS REBOUND or EQUAL CATCH.
- A button does exactly what a line's label does today (`pillHold`), CLICKS included. SAME AS REBOUND and EQUAL CATCH stay in the
  dropdown, which has no line for either.
- The labels on the pill become plain text and let touches through. They keep their colours, arrows and places.
- Dropping a dot on a line still snaps to it.

### 2. Change report

- When a gesture ends (a strip tap, a drag, a typed figure, an arrow key, a Balance dropdown), the status line says what the
  printed tune did: `TIME: rear rebound 6.4 → 5.4 · ROCK 0.3 → 5.8%`.
- It starts with the line's name when one was picked or snapped to. Then only the printed dampers that differ, then ROCK if its
  printed figure differs. If nothing printed changed, there is no report.
- **Facts only.** No colour, "better" or "worse".
- **A live flag wins.** The order is flag, report, plain words.
- It stays 6 seconds, or until the next gesture. Undo, redo, a load or a car change clears it. *(my call)*
- Arrow presses less than a second apart count as one gesture, measured from the first. *(my call)*
- At most two lines at 375 px, so the car doesn't jump. If all four dampers change, it gives front / rear pairs:
  `Rebound 5.8 / 6.4 → 5.8 / 5.4 · Bump …`. ROCK is dropped first if it won't fit. *(my call)*
- "The car change moved …" stays where it is: that is about the car, not a gesture.

### 3. Key

An ⓘ beside `TYPICAL · STREET`, in the usual hint: *(wording my call)*

> Dashed boxes: where this build usually sits, white for rebound and teal for bump. Purple: where the car rocks after a bump, stronger
> where it rocks more. The curve marks 10%. Grey hatching: an axle's rebound passes 100%. Amber line: the least bump that
> catches the drop at both ends. Under it, one end is short.

### 4. Landing chip and DROP

- When the landing line is off the pill at the chip, the chip gets an arrow: `3.8 in ▾` below, `▴` above. Still draggable.
- Without ride heights, the DROP card's `Enter ride heights in CHASSIS` becomes a button that goes to those boxes, by the route
  FLAGS' GO TO CONTROL uses. The card's layer switch and ▶ stay off.

### 5. Contrast

TIME, FORCE and HYBRID get a dark edge behind them, so they read at 3:1 or better against it wherever they cross the purple.
The purple stays as it is.

## COMPARE

One component draws every COMPARE, so these apply to every selector, in every tier. This is the only part seen with the pill off.

- **Order:** the table, WHAT THIS DECIDES, PICK THIS FIRST, then one row per mode.
- **Each mode's longer text folds under its name**, all shut at first. The row keeps its tags: default, PRO, ◆ and selected.
  Any number can be open. On touch a row is 44 px tall.
- **"See why ▸"** opens COMPARE with the ◆ mode's row open and scrolls to it, as it does now.
- **Column heads that stop mid-sentence** are finished. The owner approved the first two. The rest have the same fault, and one
  table already uses this form ("When the springs get stiffer"). *(the rest my call)*

| Now | Becomes |
|---|---|
| Counts | Takes into account |
| Stiffer springs and | With stiffer springs |
| Lower the car and (two tables) | When you lower the car |
| Retune rebound and | When you retune rebound |
| Change the build or springs and | When the build or springs change |
| Change the build or diff and | When the build or diff changes |
| Change the springs or bars and | When the springs or bars change |

**On the pill only:**

- COMPARE KEEPS, COMPARE BALANCE and the third guide become full-width rows, 44 px on touch, each opening directly beneath itself.
  Opening one shuts the others. This costs about 55 px while all are shut. *(rows, rather than a wrapped line, my call)*
- EACH END becomes `WHAT MOVING R DOES`, or B. Its text doesn't change. The standard sliders keep EACH END.
- Touching the other dot swaps the open guide's text to that dot, as now.
- MODE NOTES off still hides all three.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A** | **Feedback and the strip at the pill, COMPARE tidied (picked)** | About 50 px more height; the strip repeats the Balance dropdown |
| B | COMPARE rebuilt on the tune's own figures | Helps choose, which isn't what COMPARE is for |
| C | A preview of where a balance would put the dots | Those are ghost dots |

Smaller choices turned down: shrinking the pill (it already fits, and drags get coarser), spacing its labels 44 px apart (they
collide with the dots), tapping a mark to explain it (hard to discover), a paler purple (hides how much a car rocks), and the mode
suggestions' USE (it keeps the printed tune, where picking a line moves it).

## Checks

- **Unit:** the report's text as a pure function (one damper, all four, nothing changed, a line picked, ROCK unchanged). A test that
  no column head ends in "and". `pillWords` still leaves no standard control's name in the pill.
- **Smoke, 375 px and desktop:** strip buttons are 44 px on touch and act on the dot last touched; one undo reverses a tap; the report
  appears, and yields to a flag; the chip's arrow; the DROP button lands on ride heights; one pill guide open at a time; See why
  opens the ◆ row. Existing cases that click the pill's labels or look for EACH END and the unfolded text need updating.
- **By eye:** 375 and 1440 px, with HYBRID held, a large drop, and BeamNG's longer N/m/s figures.
- `../parity.sh` should report no change to the helper.

**Docs in the same PR:** HINTS (column heads, COMPARE's order, the key, the report, the third guide's name), CODE_MAP
(`DamperPill`, `ModeCompare`), SLIDERS, VISUALS (the chip's arrow), HISTORY, and TUTORIALS if a step's wording no longer matches.

## Left to the builder

Component and prop names, how the open guide's state is held, the strip's styling within the app's segmented buttons, and the
exact width of the lines' dark edge.
