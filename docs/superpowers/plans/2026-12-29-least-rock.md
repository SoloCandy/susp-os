# LEAST ROCK Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#126. The checkboxes below were never ticked.

> **For agentic workers:** use superpowers:executing-plans, task by task.

**Goal:** a fifth Damping Balance Mode, `least`, that holds the steadier least-rock split, and a precise 1% cool zone on the pill.

**Architecture:** `leastRockB` finds the split's place; `splitDampZetas` runs `least` as STANDARD's split around it, from a small
plain object (`leastOf`) saying the rear's delay and what bump does. Both solve passes and the pill use the same two functions.

**Tech Stack:** `index.html`, Node test files, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-29-least-rock-design.md`

## Global Constraints

- b within ±15; cost `rock + 0.006·b²`; no axle past 100% at bias 0; even split when the anchor is at or past 100%.
- `least` is index 4 of `DAMP_BAL_MODE_DEC`. Not a BUMP BALANCE. No preset, ◆ or suggestion picks it.
- Zone: 1% contour, 1 px, about 6% flat fill, no label. Contour within 0.1 points on `rockBackOf`.
- Every other mode prints what it did.

## Review Focus

- Near-equal low spots: no leap over 4 per 1% of Hz.
- Bump on its own balance, LANDING, CATCH or CLICKS: the search uses the bump the tune really runs.
- SAME bump under INDEPENDENT/LANDING takes rebound's split, not one solved at bump's own anchor.
- CO-SOLVE: solved on the final rear Hz.
- A code from MANUAL opened by an older version keeps its split.

### Task 1: solver, `index.html`, `tests/tests-damp-pill.js`
**Produces:** `leastRockB(ref,fHz,rHz,anchor,L)→b`, `leastOf(ph,ch,fHz,rHz)→L`, `splitDampZetas(…,storedBias,L)`, `physics.rockDelay`, `physics.gameMode`.
- [ ] Tests: matches brute force; no leap; ≤100%; anchor held per Ride Ref; every bump mode; CO-SOLVE; share-code round trip.
- [ ] See them fail, build, see them pass, then every suite.

### Task 2: the pill
**Consumes:** `pillSplit(ctx,'least',…)`. **Produces:** `pillRockField().calm={line,area}`, `PILL_LINES.least`, `pillSnapOf(…,rock)`.
- [ ] Tests: contour accuracy; field time; pill round trips on `least`.
- [ ] Browser: phone and desktop, snap, undo.

### Task 3: standard controls, guide text, glossary, docs
- [ ] `tests/tests-docs.js` and every suite.

### Task 4: helper
- [ ] `./parity.sh --sync`, then `./parity.sh`.
