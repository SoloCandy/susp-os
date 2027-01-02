# DECODE LOAD CODE step Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#117. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DECODE's one button opens the typed tune in LOAD CODE, where you keep it as typed or pick the
modes that come closest, then apply it or save it to the garage.

**Architecture:** The DECODE functions gain one argument, the picked modes' fields, so the table, APPLY and
TO GARAGE all come from the same `decodePatch`. A new pure `decodeStage` turns the typed groups into
`matchCode`'s inputs; `matchCode` itself does not change. App stages `{from:'decode', …}` in `pending`, and
LOAD CODE's panel draws it with its own ticks, words and table.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice
`index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-27-decode-import-design.md`, part 4 of its "Order of work".

## Global Constraints

- Branch `decode-load-code` from `origin/main`, normal checkout. `git fetch origin main` before each commit.
  Stage by path. No push, PR or merge without the owner's go-ahead.
- "The matching engine (`matchCode`) is used as it is."
- No share-code id, `DEF_FE` value or solver change. New code stays outside what the BeamNG helper slices.
- Nothing live changes before APPLY SELECTED, which is one undo step. ✗ warns, never blocks.
- Copy, exactly: button `LOAD DECODED TUNE AS SHARE CODE`; `From DECODE: typed for this car.`; `AS TYPED`;
  `typed:`; `APPLY SELECTED`, `BACK`, `TO GARAGE`; build name `Decoded {date}`.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in them.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no
  output. Browser: `SMOKE_SHARD=k/8 node tests/browser/smoke.mjs` for k = 1 to 8, together.

## Decisions the spec left open

1. **The staged tune is rebuilt from the live tune on every render;** only the typed numbers are held. An undo
   while LOAD CODE is open can't leave it showing a tune that is gone.
2. **Unticking a part is the same as not typing it:** `decodePatch` gets only the ticked groups. Merging by
   share part would lose what springs do to ARB Balance, which is stored in the ARB part.
3. **Typed springs on a CO-SOLVE tune move ARB Balance to MECH whichever spring mode is picked.** CO-SOLVE
   would move the rear spring off the typed one.
4. **TO GARAGE ignores layout holds,** as SAVE TO GARAGE did; APPLY SELECTED keeps the held values.
5. **An undo that changes the game while a decode is staged goes back to DECODE.** The numbers are in the old
   game's units.
6. **The whole SHARE window becomes a dialog,** not only its LOAD CODE tab. A click outside still closes it.

## Review Focus

1. **Springs typed on CO-SOLVE, bars left alone:** APPLY gives the bars the table printed. Task 1.
2. **A part unticked in Beginner** (dampers kept, springs dropped): the dampers convert on the car's own
   springs. Task 1.
3. **A MECH · PHASE pick on a tune that wasn't on PHASE:** the table and the output agree. Tasks 1 and 3.
4. **A layout holds DAMPERS:** the row reads `held — not loaded`, APPLY keeps them, TO GARAGE has the typed
   ones. Tasks 1 and 3.
5. **Closing with ✕, Escape or a click outside, then opening SHARE:** nothing is left staged and the typed
   numbers are still in DECODE. Task 3.

---

### Task 1: The staged tune and the picks

**Files:** `index.html` (DECODE import block; `mergeMatched`), `tests/tests-match.js`.

**Produces:**
- `decodePatch(ctx, vals, typed, held=null, over=null)`, and `over` last on `decodeImport` and `decodeResult`,
  and `{over}` on `decodeRows`. `over` is an fe patch laid on the typed groups' fields, before holds.
- `decodeStage(ctx, vals, on, held) → {sender, reader, sel}`: `matchCode`'s inputs. `on` is the ticked groups.
  `sender` is the tune as typed, no holds; `reader` is the live tune, with only `arbBalMode` taken from the
  import when typed springs change it; `sel` is `{ride, damp, arb}`.
- `matchPatchOf(match, picks) → fe patch`, used by `mergeMatched`.
- `MATCH_COPY.asTyped = 'AS TYPED'`.

- [x] **Step 1: Failing tests** in a new `tests-match.js` section, DECODE staged:
  - every pick AS TYPED: over the three games, INT and PRO, every mix of groups and tunes on WEIGHT, MECH and
    CO-SOLVE, `match.fe` equals `decodeResult(…).fe`, `matchPatchOf` is `{}` and every selector's pick is
    `asSent`, marked ✓
  - `manual off`: with STIFFNESS picked HZ, RIDE BALANCE appears; ARB AUTO brings BALANCE; REBOUND ζ brings
    BALANCE; BUMP a solved mode brings BUMP BALANCE
  - picks: `decodeResult(…, matchPatchOf(m))` prints what solving `match.fe` prints, a PHASE pick included
  - `co-solve`: springs alone give `arbBalMode:'mech'` in `match.fe` under MANUAL and under HZ
  - `unticked`: `decodeStage` with springs off equals one with only the dampers typed, Beginner included
  - `held dampers`: the reader's dampers in the held patch's result, the typed ones without holds
  - Beginner: `status` is `beginner` and the patch is `decodePatch`'s own
- [x] **Step 2:** `node tests/tests-match.js`: the new section fails.
- [x] **Step 3:** Implement. **Step 4:** `tests-match.js`, `tests-decode.js` pass.

### Task 2: SHARE as a dialog

**Files:** `index.html` (beside `useDialog`; the data modal), `tests/browser/smoke.mjs`.

**Produces:** `DialogBox({onClose, ...div props})`, a `<div>` with the dialog attributes that calls
`useDialog`, so the inline data modal can use the hook. Title id `share-title`.

- [x] **Step 1: Failing browser case** `dialog: 'share'`, desktop and 375 px: SHARE opens a dialog named SHARE
  with focus in it, Tab stays inside on COPY CODE and LOAD CODE, Escape closes it and focus returns to the
  opener; Escape with the glossary open closes only the glossary.
- [x] **Step 2:** Implement, run the case, pass.

### Task 3: The button, the panel and the garage

**Files:** `index.html` (`CheckerModal`, App's staging, LOAD CODE's panel), `tests/browser/smoke.mjs`,
`tests/tests-garage-folders.js`, docs.

**Consumes:** Task 1's functions. **Produces:** `CheckerModal`'s `onLoad({gameMode, vals, typed})`, replacing
`onImportTune`, `onSaveToGarage` and `currentCarName`; `pending` as `{from:'decode', gameMode, vals, typed, on}`.
`decodeSaveAction` goes: App files the build with `{type:'saveBuild', carId: current car or null}`.

- [x] **Step 1: Browser cases.** The existing `decode` cases go through the button and APPLY SELECTED or TO
  GARAGE instead of the old buttons, keeping every check they make. New:
  - `load`: a standing ARB tick turned off, bars typed; the panel lists ARB alone, ticked, no CHASSIS, no
    DRIVETRAIN, no paste box, no tier line; AS TYPED picked on each row; nothing live changes until APPLY; the
    ARB tick is still off afterwards
  - `pick`: a non-MANUAL STIFFNESS picked; the row below appears; the output prints the panel's table
  - `back`: BACK returns to DECODE with the typed numbers; Escape closes; SHARE then has nothing staged
  - LOAD CODE's panel at 375 px does not scroll sideways, in Beginner and in BeamNG
- [x] **Step 2:** Run them: they fail. **Step 3:** Implement. **Step 4:** They pass.
- [x] **Step 5: Docs, same commit:** HINTS (Tune Check, SHARE dialog, LOAD CODE matching), HISTORY, CODE_MAP,
  KNOWN_ISSUES (the garage and holds entry), PERSISTENCE, ALIGNMENT, the `tune-check` and `share-code`
  glossary entries, the spec's status line.

### Task 4: Everything together

- [x] All suites, `../parity.sh`, all browser shards. Look at the page: desktop and 375 px; Beginner, INT, PRO;
  Forza and BeamNG. Read the whole branch diff once as a reviewer. Commit; report; do not push.
