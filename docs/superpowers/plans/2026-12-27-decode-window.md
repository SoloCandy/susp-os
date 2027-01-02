# DECODE window Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#116. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DECODE takes only the groups you type, starts from the current tune, and shows a typed vs result
table before anything changes.

**Architecture:** Four pure functions in the DECODE import block do the work: read the current tune as menu
values, build the import, solve what it would leave on the car, and mark each row. `CheckerModal` holds
only what was typed and draws their results. INT and PRO import into MANUAL; Beginner keeps today's
conversion.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice
`index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-27-decode-import-design.md`, part 3 of its "Order of work".

## Global Constraints

- Needs the MANUAL modes (`docs/superpowers/plans/2026-12-27-manual-springs-dampers.md`). Branch
  `decode-window` from `origin/main` once they have merged, else from `manual-springs-dampers`. Before
  Task 1, check the names under "Consumes" against what that build actually landed.
- Normal checkout, not a worktree. `git fetch origin main` before each commit. Stage by path.
- Part 4 (one button, the LOAD CODE step) is not in this plan: IMPORT TUNE, SAVE TO GARAGE, the name box
  and the destination menu stay. LOAD CODE is not touched.
- ✓: springs within 2%, dampers and bars within 0.5 clicks, alignment within 0.05°; BeamNG dampers and
  bars within 2%. ~: within twice that. ✗: beyond. A row takes the worse axle. ✗ never blocks.
- No share-code id, `DEF_FE` value or solver change. New code sits between `checkArbRs` and
  `// ── Balance Guide readouts ──`, outside what the BeamNG helper slices.
- Docs change in the same commit as the behaviour. No line numbers or drifting counts in them.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is
  no output.
- Commit messages end `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Decisions the spec left open

Tried on 12,000 random imports in a scratch copy: at INT and PRO every typed Forza row came back ✓, and in
Beginner every Forza ~ or ✗ had a reason.

1. **BeamNG's ✓ is 2% or half a menu step, whichever is wider.** SUSP.OS prints bars in 1,000 N/m steps, so
   a typed 10,500 prints 10,000 and would read ✗ on a correct import.
2. **Damper and bar boxes accept numbers past the game's range,** so 24 stays on screen with its reason
   instead of turning into 20. The import still writes 20.
3. **Typing one box takes the whole group.** Its other boxes keep the values they showed.
4. **Springs typed on a CO-SOLVE tune switch ARB Balance to MECH,** as the MANUAL button does. Bars typed on
   one end CO-SOLVE, so untyped springs can move; the table shows it.
5. **DECODE THE EXAMPLE NUMBERS goes.** The fields hold your own tune, not examples.

## Review Focus

1. **Only springs typed:** dampers in CHARACTER and bars in AUTO move. Their rows say so, with the old
   numbers. Task 1.
2. **A weight edit after typing:** typed numbers stay, untyped ones follow the tune. Task 2.
3. **Escape inside a box, or with the glossary open on top:** it undoes the box or closes the glossary, and
   Tune Check stays open. Task 3.
4. **A saved entry from the other game or from the old window:** ignored, with no NaN and no wrong units.
   Task 2.
5. **A layout holds DAMPERS:** the table shows the held result and says so; SAVE TO GARAGE still takes the
   typed numbers. Tasks 1 and 2.

---

### Task 1: The import by group, and the table's arithmetic

**Files:**
- Modify: `index.html` (the `// ── DECODE import ──` block)
- Test: `tests/tests-decode.js`
- Docs: `docs/CODE_MAP.md`

**Interfaces:**
- Consumes: `computeCheck`, `checkToWheel`, `checkArbRs`, `decodeAim`, `decodeFe`, `decodeLimits`,
  `springOutAx`, `dampOut`, `arbOutAx`, `alignOut`, `alignInGame`, `computeAlignment`, `solveTune`,
  `resolveFeEffective`; from the MANUAL build, `refZeta(ref, zF, zR)`, `begLockFe(ch, fe, build)`,
  `manSpringAt(ch, gameMode, su, ax, menu)`, `manDampAt(ch, gameMode, kind, ax, menu)` (`kind` is `'Reb'` or
  `'Bump'`), `holdManSpring(v)`, `holdManDamp(v, gameMode)` and the fields `rideManF/R`, `rebManF/R`,
  `bumpManF/R`. The two `...At` functions turn a menu value into the stored one, JBEAM ADJUST and motion
  ratio included: use them, don't write the conversion again. `vals.spr` is lb/in and `manSpringAt` takes
  the shown unit, so convert by `su.f` (N/m in BeamNG) on the way in.
- Produces, where `vals` is `{spr:{f,r}, dmp:{rebF,rebR,bumpF,bumpR}, arb:{f,r}, al:{camberF…caster}}` in
  menu units (springs in lb/in, toe in the game's sign), `typed` is `{spr, dmp, arb, al}` booleans, and `ctx`
  is `{ch, fe, dr, tune, gameMode, tier, phaseIn}`:
  - `decodeCurrent(ctx, su, align) → vals`: the current tune as the output cards print it, rounded as they
    round it.
  - `decodeImport(ctx, vals, typed) → {fe, dr}`: the current tune with only the typed groups replaced.
  - `decodeResult(ctx, vals, typed, held) → {fe, dr, vals}`: the import with `held`'s fields put back
    (`{fe, dr}` arrays from `heldFields`), then Beginner's lock, solved as `App` solves. Its `vals` is what
    the game would show.
  - `decodeRows({ctx, vals, typed, held, was, su}) → [{id, typed, got, mark, reasons, moved}]`.

**What `decodeImport` writes:**

| Group | INT, PRO | Beginner |
|---|---|---|
| `spr` | `rideStiffMode:'man'`, both rates through `manSpringAt` then `holdManSpring`; `arbBalMode:'mech'` if CO-SOLVE was running | `decodeFe`'s `rideStiffMode`, `rideRef`, `rideStiffness`, `rearHzMode`, `rearHzMult` |
| `dmp` | `dampCharMode:'man'`, `dampingMode:'man'`, four values through `manDampAt` then `holdManDamp` | `decodeFe`'s damper fields. Without `spr`: decoded on the current tune's springs, `rideRef` untouched, `reboundZeta` and `bumpRatio` from `refZeta` on that reference |
| `arb` | `decodeFe`'s four bar fields | the same |
| `al` | `alignManual:true` and the five angles, as `decodedDr` does now | not offered |

`decodeFe` and `decodeLimits` are Beginner's alone from here: drop their INT/PRO branches, the `tier`
argument, the `bumpHigh`, `rebSplit` and `bumpSplit` ids, and the tests for those.

**`decodeRows`** returns, in order, `spr`, `reb`, `bump`, `arb`, then `camber`, `toe`, `caster` when
alignment is offered. `mark` is `'ok' | 'near' | 'miss'`, or `null` for an untyped row. `moved` is the old
pair when an untyped row's printed numbers changed, else `null`. `reasons` is filled only for ~ and ✗, from
`DECODE_LIMIT_COPY`, first match first:

| id | When | Text |
|---|---|---|
| `heldRow` | a held field is one the group writes | Held in your layout. |
| `range` | a damper or bar typed outside the game's range | Outside this game's range ({lo}–{hi}). |
| Beginner's ids | `hzLow`, `hzHigh`, `begHz` on springs; `dampLow`, `rebHigh`, `begBump`, `begSplit` on rebound and bump | as now |
| `step` | BeamNG, nothing above, and off by no more than one step | SUSP.OS prints this in steps of {step}. |
| `close` | nothing above | This is as close as your current mode gets. |

- [ ] **Step 1: Write the failing tests** in `tests-decode.js`:

```js
t('each group alone lands as typed and leaves the others\' settings', () => { /* below */ });
t('the current tune reads back as the cards print it', () => {
  const c = ctx('horizon', 'pro', {}), v = M.decodeCurrent(c, LBIN, null);
  eq(M.decodeImport(c, v, {}), { fe: c.fe, dr: c.dr });          // nothing typed, nothing changed
});
t('springs only: the row says what moved', () => {
  const rows = rowsFor('horizon', 'pro', { spr: { f: 600, r: 500 } });
  eq(rows.map(r => r.mark), ['ok', null, null, null]);
  assert(rows[1].moved && rows[3].moved && !rows[0].moved, 'dampers and bars should show their old numbers');
});
t('springs typed on CO-SOLVE hold, and the bars go to MECH', …);
t('past the range: 24 clicks prints 20, ✗, and says why', () => {
  const [, reb] = rowsFor('horizon', 'pro', { dmp: { rebF: 24, rebR: 16, bumpF: 3, bumpR: 3 } });
  eq([reb.got, reb.mark, reb.reasons.map(x => x.id)], [[20, 16], 'miss', ['range']]);
});
t('a held damper shows its held result', …);                     // held.fe: dampCharMode, rebManF, rebManR → 'heldRow'
t('Beginner, dampers only, on a rear Ride Ref. follow the rear', () => { /* rebound 6/4: the rear lands on 4 */ });
t('BeamNG: a bar typed 10,500 is ✓', …);
t('BeamNG motion ratios and JBEAM ADJUST: typed menu values come back', …);
t('alignment lands as typed, toe in the game\'s sign', …);
t('every ~ and ✗ has a reason', …);
```

  *Each group alone:* 4,000 seeded tunes per game and tier over the three `CHS` cars, every Ride Ref., Ride
  Balance and ARB Balance, a BOTTOM G's start on some, motion ratios on some BeamNG cars; every non-empty
  mix of `spr`, `dmp`, `arb`. At INT and PRO every typed row is ✓. In Beginner every other row has a reason.
  An untyped group's fields are unchanged, except `arbBalMode` as the table says. Never skip a tune because
  it has a reason; count each mark, and fail if a Forza Beginner group never reaches ✓.
- [ ] **Step 2: Run it.** `node tests/tests-decode.js`. Expected: fails, `decodeCurrent is not defined`.
- [ ] **Step 3: Implement** from the tables. The slice in the test header needs whatever new solver names it
  uses, and `begLockFe`.
- [ ] **Step 4: Point the modal at `decodeImport`** with all three suspension groups typed when
  `ckEntered`, so the window works between tasks, and drop the limit lines INT and PRO no longer have.
- [ ] **Step 5: Run it again.** Expected: 0 failed. Then all suites: no output.
- [ ] **Step 6: Document and commit.** CODE_MAP: the four functions; `decodeFe` is Beginner's.
  `DECODE: import by group into MANUAL, and the typed vs result rows`.

---

### Task 2: Per-group entry and the table

**Files:**
- Modify: `index.html` (`CheckerModal` and its mount), `tests/browser/smoke.mjs`
- Docs: `docs/HINTS.md`, `docs/PERSISTENCE.md`, `docs/KNOWN_ISSUES.md`, `docs/HISTORY.md`, `docs/CODE_MAP.md`

**Interfaces:**
- Consumes: Task 1's four functions; `heldFields(heldHere, uiMode)`.
- Produces: `CheckerModal` props `fe`, `dr`, `tune`, `align`, `phaseIn`. `onImportTune(patch)` and
  `onSaveToGarage(patch, dest, name)` take `{fe, dr}` with each half left out when nothing in it was typed.
  Session key `suspos_ck_decode_v2`: `{gameMode, typed, vals}`.

**Entry:**
- State is `typed` and the typed `vals` only. An untyped field shows `decodeCurrent`'s value on every render.
  The first edit in a group copies that group's shown values, then applies the edit.
- START OVER clears `typed`. The v2 entry is read only when `gameMode` matches and every number is finite
  (`ckNumsLike`); the v1 key is no longer read.
- Damper and bar boxes: `min` 0, no `max`; the unit still shows the game's limit.
- Each group's heading ends in TYPED or YOUR TUNE. Step 1's chip reads ENTERED when any group is typed,
  alignment included.

**Step 2, top to bottom:** the Hz and damping readouts, drawn when springs or dampers are typed; the table;
then today's buttons.

```
                TYPED        YOU GET
Springs F/R     400 / 300    400 / 300     ✓
Rebound F/R     24.0 / 16.0  20.0 / 16.0   ✗
  Outside this game's range (1–20).
Bars F/R        not typed    20.0 / 28.0   keeps your settings
  was 18.4 / 25.1
```

- A real `<table data-decode-table>` with column headers; each row has `data-row` and `data-mark`. The mark
  is a glyph plus hidden text: "matches", "close", "off". ~ and ✗ use `C_WARN`.
- At 375 px: two number columns and the mark. "keeps your settings", reasons and "was" go on the line below.
- Nothing typed: no table and no buttons. The card reads "Type your tune's springs, dampers, bars or
  alignment in step 1. The boxes start on this car's own tune."
- The separate limit lines go; the reasons in the table replace them. The `held` line stays, under the
  buttons.

- [ ] **Step 1: Write the failing browser cases,** replacing `decodeProblems`' example-numbers click. Fill
  the boxes by their labels:
  - INT, PRO × three games: type 400/300 springs, 5/5 and 3/3 dampers (BeamNG 70000/52500 and ×1,000).
    Those rows are `ok`, bars read "keeps your settings". IMPORT TUNE; `#zone-output` prints YOU GET's
    numbers; a reload changes nothing; one ↩ restores the old output.
  - Beginner, Horizon: the same, comparing YOU GET, not the typed numbers, with the output.
  - Type springs, change the weight: the spring boxes stay, the damper boxes follow the output.
  - Close and reopen: typed groups are still typed. Seeding a v1 entry, or a v2 entry from another game,
    opens with nothing typed.
  - Type 24 rebound: the box keeps 24 and the row gives its reason.
  - The held-DAMPERS case: that row says "Held in your layout."; SAVE TO GARAGE's build holds the typed ones.
  - 375 px: the table does not overflow the window.
- [ ] **Step 2: Run it** in the background: `node tests/browser/smoke.mjs`. Expected: only the decode and
  full-storage cases fail (the latter also clicks the example button).
- [ ] **Step 3: Implement.** Fix the full-storage case by typing a spring rate instead.
- [ ] **Step 4: Run it again,** then all suites. Expected: 0 failed. Look at INT and Beginner, desktop and
  375 px, Horizon and BeamNG, and save screenshots for the owner.
- [ ] **Step 5: Document and commit.** HINTS: every new and removed line (`tests-decode.js` checks
  `DECODE_LIMIT_COPY` against it). PERSISTENCE: the v2 key. KNOWN_ISSUES: "TUNE CHECK cannot reproduce every
  front/rear damper split" becomes Beginner only. HISTORY: one entry, with the five decisions. CODE_MAP:
  the props. `node tests/tests-docs.js`. `DECODE: enter only what you have, and see what you get`.

---

### Task 3: The window itself

**Files:**
- Modify: `index.html` (`CheckerModal`'s frame, the CHECK button, the `tune-check` glossary entry and its
  summary), `tests/browser/smoke.mjs`
- Docs: `docs/HINTS.md`, `docs/TUTORIALS.md`, `docs/HISTORY.md`

**Interfaces:**
- Consumes: Task 2's window.
- Produces: `useDialog(ref, onClose)`, a hook for part 4 to reuse on LOAD CODE: moves focus to the dialog on
  open, returns it to the opener on close, keeps Tab inside, and calls `onClose` on Escape unless
  `e.defaultPrevented` or another dialog is open above it.

- CHECK always opens on DECODE (`setCheckerInitMode('decode')`); MEASURE NAT BAL still opens on MEASURE.
- The frame gets `role="dialog"`, `aria-modal="true"`, `aria-labelledby` its TUNE CHECK title and
  `tabIndex={-1}`. The close button is at least 24 × 24 px. There is still no backdrop close.
- If the opener is gone when it closes (CHECK sits in the ⋯ menu), focus goes to the ⋯ button.
- The glossary entry describes per-group entry, the table and MANUAL; Beginner's part keeps its own rules.

- [ ] **Step 1: Write the failing browser cases:** open MEASURE NAT BAL, close, open CHECK: DECODE is on.
  `getByRole('dialog', {name: 'TUNE CHECK'})` exists and holds focus. Twenty Tabs stay inside. Escape closes
  it and focus is on the opener or ⋯. Escape in a half-typed box keeps the window and restores the box.
  Escape with the glossary open from inside closes only the glossary. The close button measures ≥ 24 px.
- [ ] **Step 2: Run it.** Expected: only the new cases fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it again,** then all suites and `../parity.sh`. Expected: 0 failed, `PARITY OK` with no
  helper sync.
- [ ] **Step 5: Document and commit.** `Tune Check: a real dialog that always opens on DECODE`.
- [ ] **Step 6: Report, and ask before pushing or opening the PR.** Merging publishes the site, so that is
  the owner's step.
