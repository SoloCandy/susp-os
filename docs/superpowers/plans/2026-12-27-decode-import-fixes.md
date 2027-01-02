# DECODE import fixes Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#114. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** IMPORT TUNE and SAVE TO GARAGE write a tune that gives back the numbers typed into DECODE, and
say so when they can't.

**Architecture:** The arithmetic moves out of `CheckerModal` into two pure top-level functions beside
`computeCheck`: `decodeFe` builds the tune, `decodeLimits` names what won't come back as typed. The modal
keeps its two buttons and calls both. A new Node suite drives them through the real solver.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice
`index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-27-decode-import-design.md`, part 1 of its "Order of work".

## Global Constraints

- Branch `decode-import-fixes` off `origin/main`. `git fetch origin main` before each commit.
- The two buttons, the build name box and the destination menu stay. No per-group entry, table or LOAD
  CODE step yet: those are parts 3 and 4.
- Bias is `50 × log2(front ζ / rear ζ)`. No value is rounded before it is stored.
- No share-code id, `DEF_FE` value or solver change. New code sits between `checkArbRs` and
  `// ── Balance Guide readouts ──`, outside every region the BeamNG helper slices, so its `solver.js`
  does not change.
- Docs change in the same commit as the behaviour.
- All suites: `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null || echo FAILED {}'`; pass is no
  output.
- Commit messages end `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review Focus

1. **Tune was on BOTTOM G's:** the import must land on HZ, or the app re-solves the springs a moment
   later (400/300 lb/in became 440/329). Task 2's browser case.
2. **Beginner, then a reload:** the tune after reloading is the tune the import showed. Today the rear
   dampers change on reload. Task 2's browser case.
3. **BeamNG with motion ratios set:** the typed menu values come back within the game's slider steps.
   Task 1.
4. **A damper of 0 in BeamNG:** finite numbers and a warning, never NaN. Task 1.
5. **A layout holds DAMPERS:** the card says IMPORT TUNE will keep the held values. Task 2.

---

### Task 1: The import as pure functions

**Files:**
- Modify: `index.html`, straight after `checkArbRs`
- Create: `tests/tests-decode.js`

**Interfaces:**
- Consumes: `computeCheck(spr,damp,masses,calib)`, `checkToWheel(ch,spr,dmp)`, `checkArbRs(ch,ax,menu)`,
  `clampHz`, `limitsOf`, `DAMP_ZETA_FLOOR` (1), `DAMP_ZETA_CEIL` (200), `HZ_MIN` (0.5), `HZ_MAX` (6).
- Produces:
  - `decodeFe(prev, ck, arb, {ch, gameMode, tier}) → fe`. `ck` is `computeCheck`'s result, `arb` is
    `{f, r}` as typed. Returns `prev` with the fields below replaced; `prev` is not mutated.
  - `decodeLimits(ck, {gameMode, tier}) → string[]`, ids in the order of the table below.
  - `DECODE_LIMIT_COPY`, `{id: text}`, holding the table's ids plus `held`.

**What `decodeFe` writes:**

| Field | INT, PRO | Beginner |
|---|---|---|
| `rideStiffMode`, `rideRef`, `rideStiffness` | `'hz'`, `'front'`, clamped front Hz | the same |
| rear | `rearHzMode:'independent'`, `rearHzMan` = clamped rear Hz | `'multiplier'`, `rearHzMult` = rear ÷ front, 0.5–3 |
| `dampCharMode`, `dampBalMode`, `reboundZeta` | `'zeta'`, `'standard'`, front ζ held to 1–200 | the same |
| `dampingBias` | the bias formula with each ζ floored at 1% first, ±50 | 0 |
| bump | `dampingMode:'independent'`, `bumpZeta` = front bump ζ held to 1–115, `bumpBalMode:'standard'`, `bumpDampingBias` by the same formula | `dampingMode:'ratio'`, `bumpRatio` = 100 × bump ÷ rebound held to 1–100 (56 if rebound is 0), `bumpBalMode:'same'`, `bumpDampingBias:0` |
| bars | `arbMode:'man'`, `arbBalMode:'manual'`, `arbManF/R` as today: held to 1..max clicks, or `checkArbRs` in a physical mode | the same, `arbBalMode:'weight'` |

Beginner writes what `BEG_LOCK` would force anyway, and keeps BUMP RATIO because its Damping slider is
meant to carry bump with it.

**When `decodeLimits` names each id, and its copy.** Compare with a relative slack of 1e-6, so a value
sitting on a limit is not reported.

| id | When | Text |
|---|---|---|
| `hzLow` | either Hz under 0.5 | A spring is softer than the app can set (0.5 Hz), so it lands stiffer. |
| `hzHigh` | either Hz over 6 | A spring is stiffer than the app can set (6 Hz), so it lands softer. |
| `begHz` | Beginner: clamped rear ÷ front Hz outside 0.5–3 | Beginner keeps the rear frequency within 0.5–3× the front, so the rear spring lands as close as it can. |
| `dampLow` | any ζ under 1% | A damper is softer than the app can set (1% ζ), so it lands firmer. |
| `rebHigh` | either rebound ζ over 200% | Rebound tops out at 200% ζ on these springs, so it lands softer. |
| `bumpHigh` | INT, PRO: front bump ζ over 115%, or rear over 200% | Bump tops out on these springs (115% ζ front, 200% rear), so it lands softer. |
| `rebSplit` | INT, PRO: rebound ζ more than 2:1 front to rear, either way | The rebound split is wider than Damping Bias reaches (2:1), so the front is matched and the rear lands as close as it can. |
| `bumpSplit` | the same for bump | The bump split is wider than Bump Bias reaches (2:1), so the front is matched and the rear lands as close as it can. |
| `begBump` | Beginner: front bump ζ over front rebound ζ | Beginner keeps bump at or below rebound, so bump lands softer. |
| `begSplit` | Beginner: rebound or bump ζ differs front to rear by more than 0.03 in log2 | Beginner uses the same damping ratio front and rear, so the rear dampers land away from what you typed. |
| `held` | set by the modal, Task 2 | Your layout holds some of these settings: IMPORT TUNE keeps your values there, SAVE TO GARAGE takes the typed ones. |

- [ ] **Step 1: Write the failing tests** in `tests/tests-decode.js`. Copy the slicing header and the `t`
  helper from `tests/tests-beamng.js`, exporting the three new names as well. Helper
  `rt(gm, tier, chOver, spr, dmp, arb, prev)` runs `checkToWheel` (physical modes) → `computeCheck` →
  `decodeFe` → `feelToPhysics` → `computeTune`, and returns `{fe, tune, limits, wheel}`.

```js
t('typed numbers come back exactly', () => {
  for (const gm of ['horizon', 'motorsport']) for (const [s, d] of [
    [[400, 300], [5, 5, 3, 3]], [[400, 300], [6, 4, 3, 2]], [[400, 300], [4, 6, 2, 3]],
    [[400, 300], [5, 5, 8, 8]],            // bump above rebound
    [[200, 1200], [5, 7, 3, 5]],           // rear Hz far above the front's
  ]) {
    const { tune, limits } = rt(gm, 'pro', {}, s, d, [20, 28]);
    eq([tune.springF, tune.springR].map(r1), s); eq([tune.rebF, tune.rebR, tune.bumpF, tune.bumpR], d);
    eq([tune.arbF, tune.arbR], [20, 28]); eq(limits, []);
  }
});
t('the import leaves BOTTOM G\'s and the old ride reference', () => {
  const { fe } = rt('horizon', 'pro', {}, [400, 300], [5, 5, 3, 3], [20, 20],
    { rideStiffMode: 'bottomG', rideBottomG: 2.5, rideRef: 'rear' });
  eq([fe.rideStiffMode, fe.rideRef, fe.rearHzMode], ['hz', 'front', 'independent']);
});
t('each limit is named', () => {
  const ids = (tier, s, d) => rt('horizon', tier, {}, s, d, [20, 20]).limits;
  has(ids('pro', [15, 300], [2, 5, 1, 3]), 'hzLow');
  has(ids('pro', [6000, 300], [20, 5, 9, 3]), 'hzHigh');
  has(ids('pro', [150, 150], [16, 16, 3, 3]), 'rebHigh');
  has(ids('pro', [400, 300], [9, 3, 3, 3]), 'rebSplit');
  has(ids('pro', [400, 300], [5, 5, 9, 3]), 'bumpSplit');
  has(ids('pro', [150, 150], [9, 9, 9, 9]), 'bumpHigh');
  has(ids('beginner', [400, 300], [5, 5, 8, 8]), 'begBump');
  has(ids('beginner', [400, 300], [5, 5, 3, 3]), 'begSplit');
  has(ids('beginner', [100, 1200], [5, 5, 3, 3]), 'begHz');
});
t('a 0 damper in BeamNG stays finite and is named', () => {
  const { fe, limits } = rt('beamng', 'pro', {}, [400, 300], [5000, 0, 3000, 3000], [20000, 20000]);
  for (const [k, v] of Object.entries(fe)) if (typeof v === 'number') assert(Number.isFinite(v), k);
  has(limits, 'dampLow');
  eq(fe.dampingBias, 50);                  // the softest rear there is, not an even split
});
t('Beginner gets its own modes already locked', () => {
  const { fe } = rt('horizon', 'beginner', {}, [400, 300], [6, 4, 3, 2], [20, 20]);
  eq(['rearHzMode', 'dampCharMode', 'dampBalMode', 'dampingBias', 'bumpBalMode', 'bumpDampingBias', 'arbBalMode', 'dampingMode']
    .map(k => fe[k]), ['multiplier', 'zeta', 'standard', 0, 'same', 0, 'weight', 'ratio']);
});
t('a tune that misses always has a limit named', () => { /* below */ });
```

  The last test: a seeded generator (no `Math.random`), 4,000 tunes per game and tier. Springs are
  log-uniform 10–6000 lb/in; dampers run over the game's range in 0.1 clicks (BeamNG: 0–20,000 in steps
  of 100, springs in steps of 500 N/m). Rotate `CHS` from `tests-beamng.js`. For every other Beginner
  tune, set rear dampers to front × `sqrt(springR·massR / (springF·massF))`, so some have an even split.
  Fail on any tune with no limits whose result is off by more than: Forza springs 2%, dampers 0.11
  clicks (Beginner 0.31) or 2%; BeamNG one slider step (500 N/m, 100 N/m/s) or 2%. Also fail if a group
  has fewer than 20 tunes without limits, so the test can't pass empty. Repeat BeamNG PRO with
  `motionRatioF: 0.7, motionRatioR: 0.85`, compared at the wheel, allowing dampers two steps: snapping a
  spring there moves the damping too.

- [ ] **Step 2: Run it.** `node tests/tests-decode.js`. Expected: fails, `decodeFe is not defined`.
- [ ] **Step 3: Implement** `decodeFe`, `decodeLimits` and `DECODE_LIMIT_COPY` from the tables.
- [ ] **Step 4: Run it again.** Expected: 0 failed. Then all suites: no output.
- [ ] **Step 5: Document and commit.** In `docs/CODE_MAP.md`, name both functions beside `computeCheck` and
  add `tests-decode.js` to the suite list. Run `node tests/tests-docs.js`. Commit `index.html`,
  `tests/tests-decode.js`, `docs/CODE_MAP.md`:
  `DECODE: the import as pure functions, tested against the solver`.

---

### Task 2: DECODE uses them

**Files:**
- Modify: `index.html` (`CheckerModal`, its mount in `App`, the `tune-check` glossary entry)
- Modify: `tests/browser/smoke.mjs`, `tests/tests-decode.js`
- Docs: `docs/HINTS.md`, `docs/KNOWN_ISSUES.md`, `docs/HISTORY.md`, `docs/CODE_MAP.md`

**Interfaces:**
- Consumes: Task 1's three names; `heldFields(held, tier) → {ch, fe, dr}` arrays of keys; `heldHere`,
  `uiMode` in `App`.
- Produces: `CheckerModal` props `tier` (string) and `held` (`heldFields`' result).

- [ ] **Step 1: Write the failing browser cases** in `smoke.mjs`, a `decode: true` option run like
  `garage`'s. Horizon, desktop, `seen: true`, seeded with `fe: {rideStiffMode:'bottomG',
  rideBottomG:2.5, rideRef:'front'}` and `ch: {rideHeightF:0.12, rideHeightR:0.12}`, at `intermediate`
  and `beginner`. Click ⋯, CHECK, DECODE, DECODE THE EXAMPLE NUMBERS, IMPORT TUNE (400/300 lb/in,
  rebound 5/5, bump 3/3), then read the text of `#zone-output`:
  - both tiers: contains `400 lb/in` and `300 lb/in`; stored `rideStiffMode` is `'hz'`;
  - INT: both rebound rows read `5.0 / 20`, both bump rows `3.0 / 20`;
  - both tiers: the text is the same after `page.reload()`.
- [ ] **Step 2: Run it.** `node tests/browser/smoke.mjs`, in the background. Expected: only the two new
  cases fail, INT showing 440 / 329 lb/in.
- [ ] **Step 3: Implement.**
  - `const decodedFe=prev=>decodeFe(prev,ck,ckArb,{ch,gameMode,tier});`. Keep that name: `importDecoded`,
    `saveDecoded` and `tests-garage-folders.js` use it. Delete `biasWanted`, `bumpBiasWanted` and their two
    `CkWarn`s.
  - In the same place, one `CkWarn` with `data-decode-limit={id}` per id, from `DECODE_LIMIT_COPY`.
  - `held` shows, below them and outside the `ckEntered` block, when `ckEntered` and `held.fe` has a key
    that `decodeFe` changes, or `alIn` and `held.dr` has `alignManual` or an `alignManKey(k)`.
  - The mount passes `tier={uiMode} held={heldFields(heldHere,uiMode)}`.
  - IMPORT TUNE's line becomes: "Keeps the numbers: replaces this car's springs, dampers and anti-roll
    bars. Anything that can't land as typed is listed above."
  - Glossary: rear Hz INDEPENDENT, bump INDEPENDENT with its own Bump Bias, and what can still land
    close. Beginner's part says it uses its own simple modes.
- [ ] **Step 4: Extend `tests-decode.js`:** every `DECODE_LIMIT_COPY` text appears word for word in
  `docs/HINTS.md`. Run it; expected: fails until Step 5.
- [ ] **Step 5: Docs.**
  - HINTS: the limit lines and IMPORT TUNE's new line.
  - KNOWN_ISSUES, "TUNE CHECK cannot reproduce every front/rear damper split": the current rule
    `rear ζ = front ζ × 2^(−bias/50)`, so 0.5–2×, plus the other limits and Beginner's.
  - HISTORY, one entry: the bias formula left behind by 15637f3 (typed 6/4 gave 6/3.8), BOTTOM G's
    re-solving an import, the limits that were silent, and Beginner's rear dampers changing on reload.
  - CODE_MAP: `CheckerModal`'s new props.
- [ ] **Step 6: Run everything.** All suites: no output. Smoke: no failures. Then look at the card in a
  browser at 375 px and on desktop: INT with rebound 9/3, Beginner with the example numbers, and a layout
  holding DAMPERS. Every line reads in full with no sideways scroll.
- [ ] **Step 7: Commit** the files above:
  `DECODE: imports land as typed, and say what can't`.

---

### Task 3: Land it

- [ ] **Step 1:** From the manager folder run `./parity.sh`. Expected: passes with no `--sync` and no
  change to the helper's `solver.js`.
- [ ] **Step 2:** Run `/code-review` on the branch and fix what it confirms.
- [ ] **Step 3:** Ask the owner before pushing or opening the pull request. Merging publishes the site.

## Left for later parts

- **Dampers typed without springs.** Today typing anything marks the whole tune as entered, so the case
  can't arise until part 3 tracks each group.
- **Values outside the game's range.** The boxes already hold clicks to the range; part 3's table shows it.
