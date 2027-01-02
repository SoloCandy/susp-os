# The damper pill: lock a dot to its balance

Date: 2026-12-30. Status: built, merged in SoloCandy/susp-os#128, SoloCandy/susp-os#130. Checked against `main` at e4d7bb5.
Amends `2026-12-28-damper-pill-design.md` and `2026-12-29-damper-pill-ergonomics-design.md`, which hold wherever this doesn't say otherwise.

**Changed 2026-12-31 (the owner: "have the lock act on the current offset, not from 0 offset"):** approach C replaces A. Locking writes
nothing; it holds the bias the stroke has. A bias from a load, ★ LOAD, undo or the standard slider no longer releases it: that is the bias
it then holds. Picking another balance keeps the offset, locked or not; pressing the
held one again puts it at 0. Where the text below disagrees, this holds.

## Why

The owner asked for "a way to lock the balance to the target". Any sideways drift in a drag slides a dot off the line it holds and adds
a bias. A lock lets how firm a stroke is change while its balance can't.

## What it does

A lock button at the end of the balance strip. Like the strip, it acts on the dot last touched, so R and B lock separately.

- **On:** the stroke takes its held line exactly, bias 0, height kept (`pillHold`). That can change the tune; one undo reverses it.
- **While locked:** the dot moves up and down its line only, bends included. Sideways drags and ◂ ▸ keys do nothing, and it can't snap
  to another line.
- **Another line picked** (strip or Balance dropdown): the dot goes there and stays locked.
- **A typed figure** moves both axles, so the balance holds. The typed axle prints what was typed.
- **Loads and undo win.** A bias that arrives any other way (a load, ★ LOAD, undo, the standard slider) releases the lock and is
  left as it is. The lock never edits a tune by itself.
- **Greyed out** where there is no line to hold: CLICKS, and bump on SAME AS REBOUND or EQUAL CATCH. Going to one releases the lock.
- **Remembered in this browser**, in `suspos_damp_pill_v1`. Not in share codes, backups, layouts or undo.

## Non-goals

No new share-code field, preset, default or solve change, so the BeamNG helper is unaffected. The standard sliders get no lock.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **A** | **A lock per dot, on the line (picked)** | One more button in the strip |
| B | Stronger snapping to lines | A dot can still slip off |
| C | Lock at the current offset | Holds the offset, not the target |

## Left to the builder

The icon, the storage keys, and how a bias too small to print (under 0.05) counts: as on the line.
