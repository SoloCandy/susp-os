# VISUALS Guide Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#56. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A sixth guide, VISUALS GUIDE, opened by a ? GUIDE button in the VISUALS header, with a card per question group and per chart; the tier guides' VISUALS explanation shrinks to a pointer to it.

**Architecture:** Content is a new `TUTORIALS.visuals` array rendered by the existing `TutorialPanel`. Each step declares what it needs on screen (`need`) and which group it opens (`visQ`); a pure `visGuideShown` turns `need` into the panel's `shown` list, and a pure `stepOver` (shared with the tier guides' `tutMove`) steps over the rest. `App` owns one state object, `visGuide`, and wires open / restore / close, the hidden-part override and the tracking freeze.

**Tech Stack:** single-file `index.html` (inline React + Babel, no build); Node test scripts in `tests/`.

**Spec:** `docs/superpowers/specs/2026-12-04-visuals-guide-design.md`

## Global Constraints

- Branch `visuals-guide`, cut from `visuals-regroup` (PR #55, unmerged). Rebase onto `main` once #55 merges.
- No new look: same `TutorialPanel` card, spotlight (`spotCss`), font and capitals as the other guides.
- Opt-in only: no auto-open, no seen flag, no resume, no stored progress; starts at card 1.
- Card bodies ≤ 390 characters (the tier guides' longest is 388).
- Every TERMS chip on a card is at or below the tier the card shows in: `intermediate`, or `pro` for a card whose `need` includes `'pro'`.
- Tier-guide steps are trimmed or retitled, never removed (stored progress is by title, falling back to index).
- CLAUDE.md: docs in the same commit as the change; no line numbers or drifting counts in docs; grep a corrected phrase across all docs; `HISTORY.md` records the tier-guide steps that moved; run `node tests/tests-docs.js`; `git fetch origin main` and check not behind before any commit or PR.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A tier guide running when ? GUIDE is pressed (INT's VISUALS step spotlights the button): the tier guide closes and VISUALS stays open with the new guide on card 1, even below `VIS_COL_MIN` where VISUALS was showing only because of the tier step.
2. A layout that hides a whole group or a chart: the guide's card for it still spotlights it (shown while the guide runs), and the hide is back in force on close; the sidebar order and HOLD marks are untouched throughout.
3. Closing the guide after the user folded or opened groups by hand mid-guide: groups return to their pre-guide state, pinned ones included; nothing the section tracking would do fires on close.
4. Turning RIDE HEIGHT → CG off mid-guide on the SAG vs LOAD card: the card stays (shown list is fixed at open), its spot is simply absent, NEXT / PREV still work, nothing throws.
5. Phone: ? GUIDE in the VISUALS tab header; switching to another tab closes the guide; the card sits over VISUALS, not the tab bar.

Items 1–3 are pinned by browser checks in Task 2 (App wiring has no unit harness); item 4 by a `visGuideShown` test in Task 1 plus a browser check in Task 2; item 5 by the Task 2 phone check.

---

### Task 1: Guide content, step skipping, and its catalogue

**Files:**
- Modify: `index.html` — `TUTORIALS` (new `visuals:[…]` after `layout`), new `visGuideShown` and `stepOver` after `tutSteps`, `tutMove` in `App` rewritten over `stepOver`.
- Modify: `tests/tests-sections.js` — export and test the two helpers; extend the tier-spot rule.
- Modify: `tests/tests-docs.js` — `GUIDE_TIER.visuals`, per-card PRO chips, body length.
- Modify: `docs/TUTORIALS.md` — "The five guides" → six; a `### VISUALS <!--@tutorial visuals-->` catalogue table and a `### VISUALS <!--@steptext visuals-->` quote block; the step schema gains `need` and `visQ`.

**Interfaces:**
- Produces: `TUTORIALS.visuals: Step[]`, each step `{title, focus:['visuals'], spot?:string[], visQ?:VisKey, need?:('pro'|'forza'|'dna'|'cg')[], body, glossary?}` where `VisKey` is one of `VIS_KEYS`.
- Produces: `visGuideShown(steps: Step[], st: {uiMode:string, physMode:boolean, dnaLink:any, cg:boolean}) => boolean[]` — true where every `need` holds: `pro` ⇔ `uiMode==='pro'`, `forza` ⇔ `!physMode`, `dna` ⇔ `!!dnaLink`, `cg` ⇔ `!!cg`. A step with no `need` is always shown.
- Produces: `stepOver(shown: boolean[], i: number, dir: 1|-1) => number` — the next index from `i` in direction `dir` whose `shown` is true; `i` if there is none.

The 16 cards, in this order, with the spec's "Must cover" column as each body's brief. Titles are unique within the guide.

| # | title | visQ | spot | need | glossary |
|---|---|---|---|---|---|
| 1 | VISUALS | — | — | — | `vis-lean` |
| 2 | DNA MATCH | `visDna` | `visuals.dna` | pro, dna | `dna-match` |
| 3 | Which Way Will It Lean? | `visLean` | `visuals.q.lean` | — | `vis-lean` |
| 4 | ROLL SPLIT | `visLean` | `visuals.q.lean.split` | — | `ride-roll-damping` |
| 5 | ARB Track & Rings | `visLean` | `visuals.q.lean.arb` | — | `ride-roll-damping`, `arb-bias` |
| 6 | Where Is the Grip Going? | `visGrip` | `visuals.q.grip` | pro | `vis-grip` |
| 7 | LOAD TRANSFER | `visGrip` | `visuals.q.grip.wheels`, `visuals.q.grip.table` | pro | `load-transfer` |
| 8 | GRIP USE | `visGrip` | `visuals.q.grip.use`, `visuals.q.grip.notes` | pro | `grip-use` |
| 9 | How Does It Ride? | `visRide` | `visuals.q.ride` | — | `vis-ride` |
| 10 | Hz & Damping Tracks | `visRide` | `visuals.q.ride.hz`, `visuals.q.ride.damp` | — | `vis-ride` |
| 11 | DYNAMICS | `visRide` | `visuals.q.ride.dynamics` | — | `dynamics-chart` |
| 12 | Will It Bottom Out? | `visBottom` | `visuals.q.bottom` | — | `vis-bottom`, `cg-source` |
| 13 | SAG vs LOAD | `visBottom` | `visuals.q.bottom.sag` | cg | `sag-vs-load` |
| 14 | LANDING | `visBottom` | `visuals.q.bottom.landing` | cg | `landing` |
| 15 | Is the Tyre Flat? | `visTyre` | `visuals.q.tyre` | forza | `vis-tyre` |
| 16 | Camber & Ranges | `visTyre` | `visuals.q.tyre.camber`, `visuals.q.tyre.strips` | forza | `vis-tyre`, `camber` |

Each body ends with what to change to move the chart (a sidebar section or control by its on-screen name). Every fact in a body is checked against `docs/VISUALS.md` before it is written.

- [ ] **Step 1: Write the failing tests (tests-sections.js)**

Add `visGuideShown,stepOver` to the slice's return list and destructure. Then:

```js
section('visuals guide');
const VG = TUTORIALS.visuals ?? [];
const vgTitles = st => VG.filter((_, i) => visGuideShown(VG, st)[i]).map(s => s.title);
const INT_BEAM = { uiMode: 'intermediate', physMode: true, dnaLink: null, cg: false };
const PRO_FORZA = { uiMode: 'pro', physMode: false, dnaLink: {}, cg: true };
t('visuals guide: 16 cards, every one focuses visuals', () => {
  eq(VG.length, 16);
  eq(VG.filter(s => JSON.stringify(s.focus) !== '["visuals"]').map(s => s.title), []);
});
t('visuals guide: PRO Forza with DNA and CG sees all 16', () => eq(vgTitles(PRO_FORZA).length, 16));
t('visuals guide: INT BeamNG, no DNA, no CG sees 8', () =>
  eq(vgTitles(INT_BEAM), ['VISUALS', 'Which Way Will It Lean?', 'ROLL SPLIT', 'ARB Track & Rings',
    'How Does It Ride?', 'Hz & Damping Tracks', 'DYNAMICS', 'Will It Bottom Out?']));
t('visuals guide: CG on adds SAG vs LOAD and LANDING', () =>
  eq(vgTitles({ ...INT_BEAM, cg: true }).slice(-2), ['SAG vs LOAD', 'LANDING']));
t('visuals guide: DNA needs PRO as well as a link', () =>
  eq(vgTitles({ ...INT_BEAM, dnaLink: {} }).includes('DNA MATCH'), false));
t('visuals guide: every visQ is a VIS_KEYS key, and the step spots its own group', () =>
  eq(VG.filter(s => s.visQ && (!VIS_KEYS.includes(s.visQ) || !s.spot?.every(id => id.startsWith(
    { visDna: 'visuals.dna', visLean: 'visuals.q.lean', visGrip: 'visuals.q.grip', visRide: 'visuals.q.ride',
      visBottom: 'visuals.q.bottom', visTyre: 'visuals.q.tyre' }[s.visQ])))).map(s => s.title), []));
t('stepOver: skips hidden steps both ways, stays put at either end', () => {
  const sh = [true, false, false, true, false];
  eq(stepOver(sh, 0, 1), 3); eq(stepOver(sh, 3, -1), 0);
  eq(stepOver(sh, 3, 1), 3); eq(stepOver(sh, 0, -1), 0);
});
```

Change the tier-spot rule's `tierOf` to take the step: `const tierOf = s => s.g === 'layout' ? 'intermediate' : s.g === 'visuals' ? (s.need?.includes('pro') ? 'pro' : 'intermediate') : s.g;` and call `tierOf(s)`. (The SAG vs LOAD card's `cg`, the tyre cards' `forza` and the DNA card's `dna` are not tiers, so this rule is the only tier gate the guide's spots need.)

- [ ] **Step 2: Write the failing tests (tests-docs.js)**

Add `visuals: 'intermediate'` to `GUIDE_TIER`. In the TERMS-chip check, for the `visuals` guide only, split its segment on `{title:` and use `'pro'` for a card whose text matches `/need:\[[^\]]*'pro'/`. Add:

```js
check('VISUALS guide card bodies stay within 390 characters', () => {
  const seg = objectBody('TUTORIALS').split(/^  visuals:\[/m)[1] ?? '';
  if (!seg) return 'no visuals guide in TUTORIALS';
  const long = [...seg.matchAll(/body:'((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'")).filter(b => b.length > 390);
  return long.length ? long.map(b => `${b.length}: ${b.slice(0, 60)}…`) : true;
});
```

(Match the file's existing `check` return convention when writing it: read one neighbouring check first.)

- [ ] **Step 3: Run the tests to see them fail**

Run: `node tests/tests-sections.js; node tests/tests-docs.js`
Expected: FAIL — `visGuideShown is not defined` / `TUTORIALS.visuals` empty; tests-docs: `no <!--@tutorial visuals--> table` and `no visuals guide in TUTORIALS`.

- [ ] **Step 4: Implement**

- `TUTORIALS.visuals` per the table above.
- `visGuideShown` and `stepOver` after `tutSteps`, with a comment each.
- `tutMove` becomes `dir=>setTutStep(s=>stepOver(tutShown,s,dir))`.
- `docs/TUTORIALS.md`: "The five guides" heading and table → six (row: `visuals` | `VISUALS GUIDE` | The **? GUIDE** button in the VISUALS header (INT and PRO) | VISUALS: what each question answers and how to read each chart); a `### VISUALS guide` subsection under "When a guide opens" (opt-in, starts at card 1, `need` skipping fixed at open, groups opened and restored, hidden parts shown, closes with VISUALS / tier / game; filled in by Task 2's behaviour — write it now from the spec, Task 2 corrects it if the code differs); step schema rows for `need` and `visQ`; the catalogue table (`#`, Title, Spots, Needs, Covers) and the step-text quotes, word for word.

- [ ] **Step 5: Run the tests to see them pass**

Run: `node tests/tests-sections.js && node tests/tests-docs.js && node tests/tests.js`
Expected: all pass (tests.js unchanged at 341; tests-sections 98 + the new ones).

- [ ] **Step 6: Commit**

```bash
git add index.html tests/tests-sections.js tests/tests-docs.js docs/TUTORIALS.md
git commit -m "VISUALS guide: the cards, need-based skipping, and their catalogue"
```

---

### Task 2: The ? GUIDE button and the guide's behaviour

**Files:**
- Modify: `index.html` — `App`: state, open/close, effects, `layoutCtx`, the VISUALS tracking effect, `guideStep` / `guideCss`, the `TutorialPanel` render; `visualsPanel` header.
- Modify: `docs/VISUALS.md` (The container: the button, and what the guide does to open groups, hidden parts and tracking), `docs/CODE_MAP.md` (`visGuide` state), `docs/TUTORIALS.md` (correct the Task 1 subsection if needed).

**Interfaces:**
- Consumes: `TUTORIALS.visuals`, `visGuideShown`, `stepOver` (Task 1).
- Produces: `visGuide: null | {step:number, shown:boolean[], snap:Record<VisKey,boolean>}`; `openVisGuide()`, `closeVisGuide()`.

Behaviour (the spec's "Behaviour" section, made exact):

- `openVisGuide()`: closes any other guide (`closeTut()`, `closeBalTut()`, `setLpTut(null)`), the LAYOUT panel and edit view; makes VISUALS stay shown (`visWide ? setVisUI(u=>({...u,dock:true})) : setVisView(true)`); sets `visGuide` to `{step:0, shown:visGuideShown(TUTORIALS.visuals,{uiMode,physMode,dnaLink,cg:!!ch.useRideHeightCG}), snap:Object.fromEntries(VIS_KEYS.map(k=>[k,!!open[k]]))}`.
- On `visGuide.step` change: if the step has `visQ`, `setOpen(p=>({...p,[visQ]:true}))`.
- `closeVisGuide()`: `setOpen(p=>({...p,...snap}))`, then `setVisGuide(null)`.
- Closes (through `closeVisGuide`) when `visShown` turns false, `uiMode` changes, `fe.gameMode` changes, `guideOn` turns true, or the LAYOUT panel or edit view opens.
- `layoutCtx.isHidden(id)` returns false for `id.startsWith('visuals.')` while `visGuide` is set (not `'visuals'` itself, and nothing outside VISUALS; add `visGuide!=null` to its `useMemo` deps). `guideOn` is untouched.
- The VISUALS tracking effect returns early while `visGuide` is set (alongside `tutMode`); its refs still update first, so the guide's end moves nothing.
- `guideStep` includes `visGuide` (`TUTORIALS.visuals[visGuide.step]`); `guideCss` dims within `['visuals']` while it runs.
- Render: `<TutorialPanel mode='visuals' step={visGuide.step} shown={visGuide.shown} game={fe.gameMode} zoom={effZoom} onNext/onPrev via stepOver onClose={closeVisGuide}/>`.
- Button: in the `visualsPanel` header before ✕ / TUNE ›, on every width including the phone: `className="tbtn"`, `color:'#94a3b8'`, `title="How to read each VISUALS question and chart"`, text `? GUIDE`; not rendered while `layoutCtx.edit`.

- [ ] **Step 1: Implement the wiring above**

(No unit harness reaches `App`; Task 1's tests cover the pure parts. The browser checks below are this task's tests, run against each Review Focus item.)

- [ ] **Step 2: Run the suites**

Run: `node tests/tests-sections.js && node tests/tests-docs.js && node tests/tests.js`
Expected: all pass.

- [ ] **Step 3: Browser checks (preview on port 3001; back up and restore localStorage around them)**

Each must hold; screenshot the first card and one chart card:
1. INT Horizon, docked, RIDE HEIGHT → CG off: ? GUIDE → card 1; NEXT walks 10 cards (tyre cards in, SAG vs LOAD and LANDING out), each spot lit and its group open.
2. PRO BeamNG with CG on and a DNA applied: grip and DNA cards appear, tyre cards don't; `n / total` matches.
3. Fold a group and open another by hand mid-guide, close: the pre-guide open state is back, pins included.
4. Hide `visuals.q.ride.dynamics` in the layout: its card lights it during the guide; hidden again after close; sidebar order unchanged during the guide.
5. Start the INT tier guide, go to its VISUALS step at 900 px, press ? GUIDE: the tier guide closes, VISUALS stays, card 1 shows.
6. Mid-guide: switch tier → guide closes; reopen, switch game → guide closes; reopen, close VISUALS → guide closes.
7. On the SAG vs LOAD card, turn CG off: card stays, NEXT / PREV work, no console errors.
8. 375 px: ? GUIDE in the VISUALS tab header; the card sits over VISUALS; tapping TUNE closes the guide.

- [ ] **Step 4: Docs** — VISUALS.md, CODE_MAP.md, TUTORIALS.md per Files; `node tests/tests-docs.js` passes.

- [ ] **Step 5: Commit**

```bash
git add index.html docs/VISUALS.md docs/CODE_MAP.md docs/TUTORIALS.md
git commit -m "VISUALS guide: ? GUIDE opens it; groups restored, hidden parts shown, closes with VISUALS"
```

---

### Task 3: Tier guides point to the VISUALS guide

**Files:**
- Modify: `index.html` — `SPOT_MARKS` gains `{id:'vis.guide', zone:'visuals'}`; the ? GUIDE button gets `data-spot="vis.guide"`; three `TUTORIALS` steps.
- Modify: `docs/TUTORIALS.md` (catalogue rows and quotes), `docs/HINTS.md` if it quotes these steps, `docs/HISTORY.md`, `docs/CODE_MAP.md` if it lists spot marks.

**Interfaces:**
- Consumes: the ? GUIDE button (Task 2).

Changes:
- INT **VISUALS**: spot `['vis.guide']`; body says where VISUALS is (header; a tab on a phone), that it asks what the tune does, and that its ? GUIDE walks through each question and chart. Glossary chips `['vis-lean','vis-ride','vis-bottom']` kept.
- INT **ARB Bias & Visuals** → title **ARB Bias**; focus `['arb']`; spot `['arb.bias']`; body keeps only the ARB Bias sentence(s); chips `['arb-bias']`. Stored `_v2` progress whose title is gone falls back to its index, which is unchanged, so it still resumes here. `TUT_V1_TITLES` keeps the old titles (it records what `_v1` saved); the test "the _v1 titles no longer in their guide are the retired ones" gains `'intermediate: ARB Bias & Visuals'` and `'pro: Load Transfer'` in their `TUT_V1_TITLES` order.
- PRO **Load Transfer** → title **Where the Grip Goes**; focus `['visuals']`; spot `['visuals.q.grip','vis.guide']`; body: PRO adds WHERE IS THE GRIP GOING? to VISUALS (which axle runs out of grip first, by phase), and the VISUALS ? GUIDE explains its charts. Chips `['vis-grip']`.

- [ ] **Step 1: Write the failing test (tests-sections.js)**

```js
t('tier guides point to the VISUALS guide, not explain it', () => {
  const byTitle = (g, x) => TUTORIALS[g].find(s => s.title === x);
  eq(byTitle('intermediate', 'VISUALS')?.spot, ['vis.guide']);
  eq(byTitle('intermediate', 'ARB Bias')?.spot, ['arb.bias']);
  eq(byTitle('intermediate', 'ARB Bias & Visuals'), undefined);
  ok(byTitle('pro', 'Where the Grip Goes')?.spot.includes('vis.guide'));
});
```

Update "the _v1 titles no longer in their guide are the retired ones" as described above.

- [ ] **Step 2: Run it to see it fail**

Run: `node tests/tests-sections.js`
Expected: FAIL on the new test and on the _v1 retired-titles test.

- [ ] **Step 3: Implement** the three steps, the mark and the `data-spot`; then the docs: TUTORIALS.md rows and quotes; `HISTORY.md` one paragraph (the tier guides' VISUALS text moved into the VISUALS guide; the two retitled steps); grep the old titles and the old bodies' phrases (`ARB Bias & Visuals`, `Load Transfer` as a step name) across `docs/` and fix each.

- [ ] **Step 4: Run every suite**

Run: `for f in tests/*.js; do node "$f" > /dev/null || echo "FAIL $f"; done; node tests/tests-docs.js | tail -3`
Expected: no FAIL lines; tests-docs all passed.

- [ ] **Step 5: Browser check** — INT guide's VISUALS step lights ? GUIDE; ARB Bias step lights only the bias control; PRO's Where the Grip Goes lights the group and the button.

- [ ] **Step 6: Commit**

```bash
git add index.html tests/tests-sections.js docs/
git commit -m "Tier guides: VISUALS steps point to the VISUALS guide"
```
