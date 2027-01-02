# Damper Pill Ergonomics Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#124. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** make the damper pill easier to tap and read, and make every COMPARE start with its table.

**Architecture:** three small pure functions join the `── Damper pill (experimental) ──` block: what the tune prints, the report's
text, the chip's text. `DamperPill` gains a balance strip, a short-lived report in its status line and a key. `ModeCompare`,
which draws every COMPARE, is reordered and folds each mode's text.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice `index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-29-damper-pill-ergonomics-design.md`. Read it with this plan.

## Global Constraints

- No solve, share-code, preset or default changes. No change to an existing physics function's signature.
- Switching the pill changes no tune value and adds no undo step. One undo reverses a whole drag or tap.
- INT and PRO only. Experimental, off by default.
- COMPARE shows no figures from the tune and no ranking. No ghost dots or previews on the pill. No build nudge on the pill.
- The report states facts: no colour, no "better" or "worse".
- New touch targets are at least 44 px tall at 768 px and under. New colours come from those already in the pill.
- Docs change in the same commit as the behaviour, with no line numbers or drifting counts.
- `git fetch origin main` before each commit. Stage by path. Commit subjects start with the area, and end with the session's attribution lines.
- **Suites:** `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no output.
- **Smoke:** `for k in 1 2 3; do SMOKE_SHARD=$k/3 node tests/browser/smoke.mjs > /tmp/smoke$k.log 2>&1 & done; wait; tail -n 3 /tmp/smoke?.log`;
  pass is no failure in any log.

## Review Focus

1. **Opening a pill guide below one that is open:** the upper one shuts, and the row just pressed must stay where the finger is,
   not jump off the top. Task 2.
2. **Undo, a chassis edit or ★ LOAD straight after a tap:** the old report goes, and never describes a change the pill didn't make. Task 4.
3. **A gesture that prints nothing new** (a tiny drag, a line already held, the landing chip while Bump isn't on LANDING): no
   report, not an empty one. Tasks 3 and 4.
4. **BeamNG's four-digit N/m/s with all four dampers changed at 375 px:** two lines at most, nothing cut off. Tasks 3 and 4.
5. **A layout that hides Ride Height:** the DROP card must not offer a button that goes nowhere, or un-hide it silently. Task 5.

## Files

All code is in `index.html`; there is no build step to split it for. Tests: `tests/tests-damp-pill.js` (pure functions),
`tests/tests-sections.js` (guide data), `tests/browser/smoke.mjs` (behaviour). One PR: if #124 is still open the commits join it,
and its title and body are updated; if it has merged, restart the branch from `origin/main` and open a new one.

---

### Task 1: COMPARE starts with its table

**Files:** `index.html` (`MODE_GUIDE` `cols`, `ModeCompare`, CSS by `.guide-tog`), `tests/tests-sections.js`, `tests/browser/smoke.mjs`,
`docs/HINTS.md`, `docs/CODE_MAP.md`, `docs/SLIDERS.md`, `docs/HISTORY.md`.

**Interfaces, produced:** class `guide-fold` on a mode's row button (`aria-expanded`), inside its existing `[data-guide-opt]` wrapper.
`ModeCompare`'s props don't change.

- [ ] **Step 1: Failing unit test** in `tests-sections.js`, beside the check that each table has columns:

```js
t('MODE_GUIDE: no column head stops mid-sentence', () => {
  eq(Object.entries(MODE_GUIDE).flatMap(([id, g]) => g.cols.filter(c => / and$/.test(c) || c === 'Counts').map(c => `${id}: ${c}`)), []);
});
```

- [ ] **Step 2:** `node tests/tests-sections.js`. Expected: FAIL, listing eight heads (two share one).
- [ ] **Step 3: Rename the heads** in `MODE_GUIDE`, and in the matching tables of HINTS.md:

| Now | Becomes |
|---|---|
| `Counts` | `Takes into account` |
| `Stiffer springs and` | `With stiffer springs` |
| `Lower the car and` (two tables) | `When you lower the car` |
| `Retune rebound and` | `When you retune rebound` |
| `Change the build or springs and` | `When the build or springs change` |
| `Change the build or diff and` | `When the build or diff changes` |
| `Change the springs or bars and` | `When the springs or bars change` |

- [ ] **Step 4:** `node tests/tests-sections.js && node tests/tests-docs.js`. Expected: PASS.
- [ ] **Step 5: Smoke checks.** In the `buildMode === 'rally'` case, before See why is clicked, open COMPARE on `dampers.balMode` with
  its toggle, assert, and close it:
  - the `table` comes before the text `WHAT THIS DECIDES`, which comes before `PICK THIS FIRST`;
  - every `.guide-fold` has `aria-expanded="false"`, and `Pick this if` appears nowhere;
  - pressing two rows leaves both open.

  After See why: the `sync` row is open and the other rows are as they were. The checks already there still hold: the WHY block shows,
  the sidebar scrolled once, and reopening by the toggle doesn't scroll. In `rally-phone`, a `.guide-fold` is at least 44 px tall.
- [ ] **Step 6: Implement in `ModeCompare`.** Order: table, `g.note`, WHAT THIS DECIDES, PICK THIS FIRST, the mode rows, `proLine`. A
  row's button holds the name, its tags and `· selected`; its body holds the WHY block and the `GUIDE_PARTS`. Which rows are open is
  component state, empty at first.

  **See why:** a new `seek` opens the ◆ row. The WHY block isn't in the page until that has rendered, so scroll from an effect that runs when
  `seek` differs from the last one handled *and* `whyRef.current` exists, then record it as handled. That keeps "scrolls once".
- [ ] **Step 7:** Run the suites and smoke. Expected: PASS.
- [ ] **Step 8: Docs.** HINTS "Mode guide" (order, folded rows), CODE_MAP's `ModeCompare` row, SLIDERS' COMPARE sentence, a HISTORY
  entry. Read the COMPARE steps in TUTORIALS.md; change one only if it is now wrong. `node tests/tests-docs.js` passes.
- [ ] **Step 9: Commit** `COMPARE: the table first, each mode's text folded, whole column heads`.

### Task 2: The pill's guides as one accordion

**Files:** `index.html` (`ModeCompare` call sites in `DamperPill`, `PillEachEnd`, `.pill-guides` CSS), `tests/browser/smoke.mjs`, `docs/HINTS.md`,
`docs/CODE_MAP.md`.

**Interfaces, consumed:** `ModeCompare`'s existing `open` / `setOpen` props; `setOpen` is called with an updater `o => !o`.
**Produced:** `PillEachEnd({stroke, across, words, open, setOpen})`; `DamperPill` state `guide`: `'keep' | 'bal' | 'each' | null`.

- [ ] **Step 1: Rewrite the smoke case `notes`** (desktop and 375 px). It opened all three guides at once, so check each in turn:
  - the rows read `COMPARE KEEPS`, `COMPARE BALANCE`, `WHAT MOVING R DOES`; no `EACH END` in `[data-pill-guides]`;
  - after opening each, `document.querySelectorAll('[data-pill-guides] .guide-body').length === 1`, and that body's top is within 12 px of
    its own button's bottom;
  - with KEEPS open and BALANCE's button on screen, pressing BALANCE moves that button by at most 2 px;
  - with B focused the third row reads `WHAT MOVING B DOES`, and shows no `◂ FRONT` while bump is on SAME;
  - at 375 px each row is at least 44 px tall and as wide as `[data-pill-guides]`, to 2 px.

  Keep the ◆, wording and width checks, expanding the modes' rows first where the text they want is folded. `CLICKS` still removes COMPARE BALANCE.
- [ ] **Step 2:** Run smoke. Expected: the two `COMPARE …` pill cases FAIL.
- [ ] **Step 3: Implement.** `.pill-guides` becomes one column, its `.guide-tog` full width, 44 px at 768 px and under. The standard
  controls' `.guide-tog` is untouched. To hold the pressed row still, note its top before the change, then in a layout effect add the difference to
  `closest('.sidebar-scroll').scrollTop`. MODE NOTES off still hides all three.
- [ ] **Step 4:** Run the suites and smoke. Expected: PASS.
- [ ] **Step 5: Docs** (HINTS' paragraph on the pill's guides, CODE_MAP's `DamperPill` row), then commit
  `DAMPERS pill: one guide open at a time, under its own button`.

### Task 3: The report's words

**Files:** `index.html` (pill block, after `pillSays`), `tests/tests-damp-pill.js`, `docs/CODE_MAP.md`.

**Interfaces, consumed:** `manOutAx(group, ch, gameMode, su, ax, v) → {value, decimals}`, `rockBackOf(front, rear, delay)`,
`bumpDelayOf(wheelbase, mph)`, `bumpMphOf(physics, targetSpeed)`.
**Produced**, pure, with `ctx = {ch, fe, physics, tune}`:

- `pillPrinted(ctx) → {rebF, rebR, bumpF, bumpR, rock}`, all strings as the pill prints them; `rock` has no `%`, and is `'<0.1'` below 0.05.
  `DamperPill`'s ROCK card takes its figure from here, so the two can't disagree.
- `pillReport(was, now, name = null) → string | null`.
- `PILL_REPORT_MAX = 76`, the characters two lines hold at 375 px.

- [ ] **Step 1: Failing tests** (add the names to the file's `return{…}`):

```js
const P = { rebF: '5.8', rebR: '6.4', bumpF: '3.3', bumpR: '3.6', rock: '0.3' };
t('report: one damper, with the line picked and ROCK', () => {
  eq(M.pillReport(P, { ...P, rebR: '5.4', rock: '5.8' }, 'TIME'), 'TIME: rear rebound 6.4 → 5.4 · ROCK 0.3 → 5.8%');
});
t('report: rear rebound and rear bump, no line', () => {
  eq(M.pillReport(P, { ...P, rebR: '5.4', bumpR: '3.0' }), 'Rear rebound 6.4 → 5.4 · rear bump 3.6 → 3.0');
});
t('report: both ends of a stroke give the pair', () => {
  eq(M.pillReport(P, { ...P, rebF: '6.0', rebR: '6.6' }), 'Rebound 5.8 / 6.4 → 6.0 / 6.6');
});
t('report: nothing printed changed is null, whatever was picked', () => {
  eq(M.pillReport(P, { ...P }, 'TIME'), null);
});
t('report: ROCK alone is worth saying', () => {
  eq(M.pillReport(P, { ...P, rock: '0.4' }), 'ROCK 0.3 → 0.4%');
});
t('report: ROCK goes first when it would pass two lines', () => {
  const w = { rebF: '4200', rebR: '5100', bumpF: '2100', bumpR: '2600', rock: '0.3' };
  const s = M.pillReport(w, { rebF: '4300', rebR: '4400', bumpF: '2200', bumpR: '2300', rock: '5.8' }, 'TIME');
  eq(s, 'TIME: rebound 4200 / 5100 → 4300 / 4400 · bump 2100 / 2600 → 2200 / 2300');
  ok(s.length <= M.PILL_REPORT_MAX, `${s.length} characters`);
});
```

  This file has `ok` and `near` but no `eq`: add one that throws with both values. Also test `pillPrinted` on `solve(CH, FE)` in all three
  games: every string is non-empty, holds no `NaN`, and each damper equals `manOutAx`'s value at its own decimals.
- [ ] **Step 2:** `node tests/tests-damp-pill.js`. Expected: FAIL, `pillReport is not a function`.
- [ ] **Step 3: Implement both.** Rebound before bump. One axle changed names the axle; both give `front / rear` pairs. The first letter is a
  capital only with no line named. ROCK is last, and dropped if the whole passes `PILL_REPORT_MAX`.

  The spec's example shows only rebound changing. On RATIO, picking TIME moves rear bump too, and its rule ("the printed dampers that differ") wins.
- [ ] **Step 4:** `node tests/tests-damp-pill.js`. Expected: PASS.
- [ ] **Step 5: CODE_MAP** names both beside `pillSays`; commit `DAMPERS pill: words for what a change did`.

### Task 4: The balance strip, and the report in the status line

**Files:** `index.html` (`DamperPill`, pill CSS), `tests/browser/smoke.mjs`, `docs/HINTS.md`, `docs/SLIDERS.md`, `docs/CODE_MAP.md`.

**Interfaces, consumed:** `pillPrinted`, `pillReport`; `lines`, `held`, `active` and `hold(mode)` in `DamperPill`.
**Produced:** `[data-pill-strip]`, a `role="group"` labelled `R balance` or `B balance`, holding the `[data-pill-line]` buttons that used to be on the
pill; the pill's own labels are now `[data-pill-tag]` text. `[data-pill-report]` on the status line's text while it is a report.

- [ ] **Step 1: Smoke checks** in the `use` case (desktop and 375 px):
  - `[data-pill-line]` buttons lie in `[data-pill-strip]`, below the pad; at 375 px each is at least 44 px tall; none is on the pad;
  - pressing a point over a `[data-pill-tag]` changes nothing in `feOf()`;
  - R touched, press TIME: `dampBalMode` is `sync`, its button alone has `aria-pressed="true"`, and `[data-pill-report]` starts `TIME: rear rebound`;
  - one undo restores `feOf()` and removes the report;
  - B touched on SAME: the strip reads `B balance` with none pressed; pressing FORCE sets `bumpBalMode` to `neutral` and leaves `dampBalMode`;
  - pressing the line already held shows no report;
  - a drag of R upwards shows a report only after release; the next `pointerdown` on a dot removes it;
  - three quick `ArrowUp`s give one report whose "was" figures are those before the first;
  - 6.5 s after a tap the plain words are back;
  - a report, then ★ LOAD: no report;
  - at 375 px the status line is at most 50 px tall with a report showing.

  In the `flag` case, a strip press leaves the flag's button in the status line, with no report. In the `edge` BeamNG case at 375 px, drag R
  up and sideways: the status line is at most 50 px tall and nothing in it is cut off (`scrollWidth <= clientWidth`).
- [ ] **Step 2:** Run smoke. Expected: the pill cases FAIL.
- [ ] **Step 3: The strip.** A row of 44 px buttons straight after the pad, led by the label: ζ, TIME, FORCE, and HYBRID while `showHybrid`. Same
  `onClick`, `aria-label` and `title` the labels had. The labels stay where they are, arrows included, as `pointer-events:none` text; their placing code is
  unchanged. It must fit `W` = 284 with HYBRID showing.
- [ ] **Step 4: The report.** State `said = {was, name, ch, fe, at, src} | null`; the text is `pillReport(said.was, pillPrinted(ctx), said.name)` worked
  out at render, so it always reads the solve on screen.
  - **Set by:** a strip press, a drag's release, a typed figure, an arrow key, a Balance dropdown. `was` is `pillPrinted` of the solve the gesture
    started on; for a drag, `dragRef.current.ctx`. `name` is the line's name when one was picked or snapped to, `SAME AS REBOUND` or `EQUAL CATCH`
    from the dropdown, otherwise null.
  - **Arrow keys:** a press within 1,000 ms of the last on the same dot keeps the first press's `was`.
  - **Cleared by:** 6,000 ms, the next gesture starting, or any other write. For the last: an effect on `[said, fe, ch]` records `fe` and `ch` the first
    time it sees a `said`, and clears it if either differs later. The gesture and its `said` are set in one event, so they arrive together.
  - **Order in the status line:** flag, report, `pillSays`. The line keeps `role="status"`.
- [ ] **Step 5:** Run the suites and smoke. Expected: PASS.
- [ ] **Step 6: Docs.** HINTS (the status line, the strip), SLIDERS' "Damper pill" section, CODE_MAP's `DamperPill` row. Commit
  `DAMPERS pill: a balance strip, and what each change did`.

### Task 5: The key, the chip's arrow, DROP's button, and line contrast

**Files:** `index.html` (pill block, `DamperPill`, its call in `App`), `tests/tests-damp-pill.js`, `tests/browser/smoke.mjs`, `docs/HINTS.md`,
`docs/VISUALS.md`, `docs/SLIDERS.md`, `docs/HISTORY.md`.

**Interfaces, consumed:** `Hint`, `goToSpot(id)`, `flagControlHidden(id)`.
**Produced:** `pillChipText(text, at) → string`, pure; `DamperPill` prop `onHeights: (() => void) | null`.

- [ ] **Step 1: Failing unit test:**

```js
t('the landing chip points to a line that is off the pill', () => {
  eq(M.pillChipText('3.8 in', 6), '3.8 in ▾'); eq(M.pillChipText('3.8 in', 95), '3.8 in ▴');
  for (const z of [10, 40, 90]) eq(M.pillChipText('3.8 in', z), '3.8 in', `at ${z}`);
});
```

- [ ] **Step 2:** `node tests/tests-damp-pill.js`. Expected: FAIL.
- [ ] **Step 3: Implement** against `PILL_Z`, and draw the chip with it. With an arrow the chip is about 14 px wider: widen the figures that keep
  labels and dots clear of it by 7 px a side then. Its `aria-valuetext` keeps the plain drop. Expected: PASS.
- [ ] **Step 4: Smoke checks:**
  - ride heights 0.13 / 0.12 on the default tune: the chip ends `▾`, and dragging it up until `[data-pill-land]` is on the pad removes the arrow;
  - `noheights`: `Enter ride heights in CHASSIS` is a button in the DROP card, 44 px tall on touch; pressing it opens CHASSIS with `chassis.rideHeightF` on
    screen; the layer switch and ▶ stay disabled;
  - the same with a layout hiding `chassis.rideHeightF`: plain text, no button;
  - the ⓘ beside TYPICAL opens a tooltip containing `The curve marks 10%`;
  - each `[data-pill-path]` other than `standard` has a `[data-pill-edge]` path with the same `d` drawn before it.
- [ ] **Step 5: Implement.**
  - **Key:** `<Hint>` straight after `TYPICAL · …`, with the spec's section 3 text word for word.
  - **DROP:** `App` passes `onHeights`: null when the target is hidden, otherwise `goToSpot` to `chassis.rideHeightF`, or `chassis.rideHeightR` when only the
    rear is missing.
  - **Contrast:** under TIME, FORCE and HYBRID, a `#0f172a` path 3 px wider than the line, at full opacity. The lines keep their colours and opacity.
- [ ] **Step 6:** Run the suites and smoke. Expected: PASS.
- [ ] **Step 7: Docs.** HINTS (the key, quoted; the DROP button), VISUALS (the chip's arrow, the lines' edge), SLIDERS if it describes the chip, and one HISTORY
  entry covering Tasks 2 to 5. Commit `DAMPERS pill: a key, and a landing chip that says where its line is`.

### Task 6: Check it by eye, and open the PR

- [ ] **Step 1: Look at it** at 375 and 1440 px, INT and PRO, in Horizon and BeamNG: the default tune; HYBRID held; ride heights with
  a 150% drop; B past the edge; each guide open; one non-damper COMPARE and a Beginner one. Nothing overlaps or is cut off, and TIME and FORCE
  read clearly on the purple. Fix what fails, with a smoke check where one can hold it.
- [ ] **Step 2: Measure contrast** from a screenshot at one point where TIME crosses the darkest purple: at least 3:1 against its edge.
- [ ] **Step 3:** Run the suites and smoke once more on the final code. Run `../parity.sh` if the helper is checked out; if not, confirm
  with `git diff origin/main` that no function outside the pill, `MODE_GUIDE` and guide components changed, and say so in the PR.
- [ ] **Step 4: PR** from the repository's template, saying plainly that COMPARE changes with the pill off too. Note the browsers and widths checked.
