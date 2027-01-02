# AWD Split Follows the Car Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#86. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store AUTO's AWD centre split as a nudge from the recommended split, so it follows the chassis and build, and show at a glance whether it sits on REC.

**Architecture:** A new `dr.diffCenterOfs` (points rear of `recommendedCenterOf(ch, build).center`) drives AUTO; `dr.diffCenter` stays MANUAL's typed split. `null`/absent `diffCenterOfs` means "a record from before the field": AUTO then applies the clamped `diffCenter` exactly as today, so any path that misses a conversion still cannot move a split. Conversion points (stored `dr`, garage entries, garage build load, share-code merge) turn legacy records into a nudge against the chassis they land on.

**Tech Stack:** Single-file `index.html` (React via Babel standalone, no build), Node test suites in `tests/*.js` that slice `index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-11-awd-split-follows-car-design.md`

**Precondition:** branch from `drivetrain-review-fixes` (or `main` once it is merged): it already has `drBuildDefaultsOf`, the 45–90 Power Split slider and the review fixes this plan builds on.

## Global Constraints

- `diffCenterOfs`: whole points, range −45..+45, step 1, default 0 (`DEF_DR`).
- AUTO applied split = `clamp(REC + diffCenterOfs, AWD_CENTER_MIN, AWD_CENTER_MAX)` (45–90).
- Share-code id **128**, group `dr`, key `diffCenterOfs`, raw number. Id 28 keeps its meaning (absolute split). Ids are permanent.
- No applied split may change on load or update: stored tune, garage entry, backup, old code.
- `CODEC_VERSION` stays 4 (an older app or helper rejects any other version).
- The output never changes an input: the REC tag is text only.
- Docs move in the same commit as the code (AGENTS.md table). Minus sign in UI text is U+2212 (`−`).
- After codec changes: `../parity.sh --sync`, commit the regenerated `solver.js` in `../beamng-helper`.

## Review Focus

1. An old code's DRIVETRAIN taken alone onto a different car applies exactly the code's id 28 — test in Task 2.
2. A stored tune saved in MANUAL on AWD: after the update, switching to AUTO gives the split AUTO gave before (the typed one, clamped) — test in Task 3.
3. REC near 90 (DRIFT build, rear-heavy car) with a positive nudge: applies 90, readout `→ 90%`, the nudge is kept and returns when REC drops — test in Task 1.
4. LOAD CODE's "same as yours" on the DRIVETRAIN part of a code made from your own unchanged tune, old or new: reads same — test in Task 2.
5. A section RESET or Build Type pick while in MANUAL leaves the typed `diffCenter` alone — test in Task 4.

---

### Task 1: Core split model

**Files:**
- Modify: `index.html` (`awdCenterOf` beside `AWD_CENTER_MIN`; `computeDiff`; `DEF_DR`; `sanitizeTune`; App's `_phaseDriveF`)
- Test: `tests/tests.js` (mirror `computeDiff` and a new block after "computeDiff — SPORT AWD centre")

**Interfaces:**
- Produces (module level, inside the helper's first region `// ── colour meanings ──`..`const arbRowMeta=`):
  - `autoCenterOf(ch, dr) -> number`: `dr.diffCenterOfs` a number → `clamp(recommendedCenterOf(ch, dr.buildType).center + ofs, 45, 90)`; otherwise `clamp(Math.round(dr.diffCenter ?? DEF_DR.diffCenter), 45, 90)`.
  - `centerOfsFor(ch, dr, rear) -> number`: the nudge that applies `rear`: `Math.round(rear) − REC`, clamped to −45..45.
  - `drCenterOfsOn(dr, ch) -> dr`: `dr` (possibly partial) unchanged when `typeof dr.diffCenterOfs === 'number'`, else `{...dr, diffCenterOfs: centerOfsFor(ch, dr, autoCenterOf(ch, dr))}` (`dr.buildType ?? DEF_DR.buildType`).
  - `awdCenterOf(ch, dr, gm)` (was `(dr, gm)`): SPORT → `SPORT_AWD_CENTER`; MANUAL → `dr.diffCenter ?? 65`; else `autoCenterOf(ch, dr)`.
  - `DEF_DR.diffCenterOfs = 0`.

- [ ] **Step 1: Write the failing tests** (block "computeDiff — split follows the car", using `A.*` from the mirror section's loader, and add the three new names to its `return{...}` list)

```js
const awd = { ...A.DEF_CH, layout: 'AWD' }, fe = { gameMode: 'horizon' };
const rec = (ch, b) => A.recommendedCenterOf(ch, b).center;
const at = (ch, dr) => A.computeDiff(ch, fe, { ...A.DEF_DR, buildType: 'track', diffType: 'race', ...dr }).center;
assertEq('ofs 0 applies REC', at(awd, { diffCenterOfs: 0 }), rec(awd, 'track'));
assertEq('ofs +3 applies REC+3', at(awd, { diffCenterOfs: 3 }), rec(awd, 'track') + 3);
const nose = { ...awd, frontBias: 60 };
assertEq('a chassis edit moves the split with REC', at(nose, { diffCenterOfs: 3 }), rec(nose, 'track') + 3);
assertEq('legacy (no ofs) applies the clamped diffCenter', at(awd, { diffCenterOfs: null, diffCenter: 30 }), 45);
assertEq('MANUAL ignores ofs', at(awd, { diffManual: true, diffCenter: 30, diffCenterOfs: 10 }), 30);
assertEq('SPORT ignores ofs', at(awd, { diffType: 'sport', diffCenterOfs: 10 }), 65);
const drift = { ...awd, frontBias: 40 };  // REC near the top
assertEq('past 90 clamps, nudge kept', at(drift, { buildType: 'drift', diffCenterOfs: 20 }), 90);
assertEq('drCenterOfsOn keeps the applied split', A.autoCenterOf(nose, A.drCenterOfsOn({ buildType: 'track', diffCenter: 72 }, nose)), 72);
assertEq('drCenterOfsOn leaves a number alone', A.drCenterOfsOn({ diffCenterOfs: 4 }, nose).diffCenterOfs, 4);
```

- [ ] **Step 2: Run** `node tests/tests.js` — expected FAIL (`autoCenterOf is not a function` / wrong centre).
- [ ] **Step 3: Implement** the Interfaces above; `computeDiff` calls `awdCenterOf(ch, dr, fe?.gameMode)` in both places; `_phaseDriveF` passes `ch`; `sanitizeTune`: `diffCenterOfs: n(dr?.diffCenterOfs,null)==null?null:Math.round(cl(dr.diffCenterOfs,-45,45,0))` (null survives, as `alignCamberTarget` does). Update the mirror `computeDiff` in `tests/tests.js` to the same centre rule (it has a mirror `recommendedCenterOf`), and add `diffCenterOfs: c.bias === 0 ? 0 : null` to the mirror-vs-app `computeDiff` cases.
- [ ] **Step 4: Run** `node tests/tests.js` and `node tests/tests-typical.js` — expected PASS.
- [ ] **Step 5: Commit** `index.html tests/tests.js` — "Drivetrain: AUTO centre split as a nudge from REC (model)".

### Task 2: Share codes

**Files:**
- Modify: `index.html` (`CODEC_FIELDS`, `encodeTune`, `decodeTune`, `SHARE_PARTS` dr keys, `mergeTune`, `partDiffers`), `docs/CODEC.md`
- Test: `tests/tests-share.js`

**Interfaces:**
- Consumes: `autoCenterOf`, `drCenterOfsOn` (Task 1).
- Produces: `CODEC_FIELDS` entry `{id:128,group:'dr',key:'diffCenterOfs',always:true}` — `always`: never skipped as a default by `encodeTune`, and decoded to `null` when absent (the code predates the field).

- [ ] **Step 1: Write the failing tests**

```js
const awd = { ...M.DEF_CH, layout: 'AWD' };
const drA = { ...M.DEF_DR, buildType: 'track', diffType: 'race', diffCenterOfs: 3, diffCenter: 50 };
const d = M.decodeTune(M.encodeTune(awd, M.DEF_FE, drA, 'pro'));
eq('128 round-trips', d.dr.diffCenterOfs, 3);
eq('28 carries the applied split under AUTO', d.dr.diffCenter, M.autoCenterOf(awd, drA));
eq('128 is written at 0 too', M.decodeTune(M.encodeTune(awd, M.DEF_FE, { ...drA, diffCenterOfs: 0 }, 'pro')).dr.diffCenterOfs, 0);
// An old code: strip 128 from a fresh one (rebuild the checksum with the suite's own helper, or drop the ~sum pair).
const old = M.decodeTune(stripId(M.encodeTune(awd, M.DEF_FE, { ...drA, diffCenterOfs: null, diffCenter: 72 }, 'pro'), 128));
eq('absent 128 decodes to null', old.dr.diffCenterOfs, null);
const other = { ...awd, frontBias: 60 };
const merged = M.mergeTune({ ch: other, fe: M.DEF_FE, dr: M.DEF_DR }, old, { dr: true });
eq('old code, DRIVETRAIN alone on another car: applies its 28', M.autoCenterOf(merged.ch, merged.dr), 72);
ok('…and is converted to a nudge', typeof merged.dr.diffCenterOfs === 'number');
const mine = { ch: awd, fe: M.DEF_FE, dr: drA };
ok('same as yours: new code of my own tune', !M.partDiffers(mine, M.decodeTune(M.encodeTune(awd, M.DEF_FE, drA, 'pro')), 'dr'));
ok('same as yours: old code of my own tune', !M.partDiffers(mine, old_of_mine, 'dr'));  // old_of_mine: stripId of mine's code
```

`stripId(code, id)` is a local test helper: `atob` the code, drop the `${id}:…` pair and the `~sum` pair (a code without a checksum decodes unchecked, as pre-checksum codes do), `btoa` it back. `old_of_mine = stripId(M.encodeTune(awd, M.DEF_FE, drA, 'pro'), 128)`. (Use the suite's existing pass/fail helpers in place of `eq`/`ok`; add `autoCenterOf` and `partDiffers` to its loader's return if missing.)

- [ ] **Step 2: Run** `node tests/tests-share.js` — expected FAIL.
- [ ] **Step 3: Implement.** `encodeTune`: under AUTO with a numeric nudge, read id 28 from `{...dr, diffCenter: autoCenterOf(ch, dr)}`; skip the default test for `f.always`. `decodeTune`: an `always` field starts at `null`, not its default. Add `diffCenterOfs` to the DRIVETRAIN part's `keys` (next to `diffCenter`). `mergeTune`: after the part loop, when the DRIVETRAIN part was taken and `out.dr.diffCenterOfs == null`, `out.dr = drCenterOfsOn(out.dr, out.ch)`. `partDiffers` for the dr part: compare the split each would apply on `current.ch` (`diffManual ? diffCenter : autoCenterOf(current.ch, x)`) instead of comparing `diffCenter` and `diffCenterOfs` key by key. CODEC.md: id 128 row; the `always` rule beside "Fields not present in a code default…"; the dr part's key list.
- [ ] **Step 4: Run** `node tests/tests-share.js && node tests/tests-docs.js` — expected PASS.
- [ ] **Step 5: Commit** `index.html tests/tests-share.js docs/CODEC.md` — "Codec: id 128 diffCenterOfs; id 28 sends the applied split".

### Task 3: Stored tunes and the garage

**Files:**
- Modify: `index.html` (new `migrateCenterOfs` beside `migrateToeSign`, wired into `usePersist('suspos_dr_v8', …)`; `migrateEntry`; `garageLoadBuild`), `docs/PERSISTENCE.md`
- Test: `tests/tests-garage.js`

**Interfaces:**
- Consumes: `drCenterOfsOn` (Task 1), `storedCh`.
- Produces: `migrateCenterOfs(dr) -> dr`: when the raw stored `suspos_dr_v8` exists and lacks `diffCenterOfs`, returns `drCenterOfsOn({...dr, diffCenterOfs: null}, storedCh())`; else `dr`. The `null` is needed because `dr` arrives merged with `DEF_DR`'s 0.

- [ ] **Step 1: Write the failing tests**

```js
const awd = { ...M.DEF_CH, layout: 'AWD', frontBias: 60 };
const e = M.migrateEntry({ id: 1, name: 'x', ch: awd, dr: { buildType: 'track', diffCenter: 72 } });
eq('an entry with a chassis is converted on it', M.autoCenterOf(awd, { ...M.DEF_DR, ...e.dr }), 72);
ok('…to a nudge', typeof e.dr.diffCenterOfs === 'number');
const b = M.migrateEntry({ id: 2, name: 'y', dr: { buildType: 'track', diffCenter: 72 } });
ok('a build-only entry is left for load time', !('diffCenterOfs' in b.dr));
// migrateCenterOfs reads localStorage: stub it as the suite stubs storage elsewhere.
withStorage({ suspos_ch_v8: awd, suspos_dr_v8: { buildType: 'track', diffManual: true, diffCenter: 30 } }, () => {
  const d = M.migrateCenterOfs({ ...M.DEF_DR, buildType: 'track', diffManual: true, diffCenter: 30 });
  eq('a stored MANUAL tune: back to AUTO gives the old AUTO split', M.autoCenterOf(awd, { ...d, diffManual: false }), 45);
});
```

(`withStorage` is a small local stub for `globalThis.localStorage` if the suite has none; add `migrateEntry`, `migrateCenterOfs`, `autoCenterOf` to its loader.)

- [ ] **Step 2: Run** `node tests/tests-garage.js` — expected FAIL.
- [ ] **Step 3: Implement.** `usePersist('suspos_dr_v8', DEF_DR, d=>migrateCenterOfs(migrateToeSign(migrateLegacyAl(d))))`. `migrateEntry`: when `e.ch && e.dr && !('diffCenterOfs' in e.dr)`, set `dr: drCenterOfsOn(e.dr, {...DEF_CH, ...ch})` (also return a new object in that case). `garageLoadBuild`: `setDr(p=>({...DEF_DR,...alignFieldsOf(p),...drCenterOfsOn(e.dr,ch)}))`. PERSISTENCE.md: `suspos_dr_v8` row (the field, its one-time conversion against the stored chassis, null = legacy).
- [ ] **Step 4: Run** every suite: `f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]` — expected all PASS.
- [ ] **Step 5: Commit** `index.html tests/tests-garage.js docs/PERSISTENCE.md` — "Storage: convert stored splits and garage entries to the REC nudge".

### Task 4: Sidebar, transitions and output

**Files:**
- Modify: `index.html` (POWER SPLIT FeelSlider; Differential Mode AUTO button; the leave-PRO effect that clears `diffManual`; Split Mode SET button; the `diff` / `exitSplit` memo; `buildPickOf` and Build Type's note; `drBuildDefaultsOf`; `SECTION_VIS` drivetrain fields; `HIDE_ITEMS` `drive.powerSplit` fields; `liveKeys`; the DIFFERENTIAL card's Centre Split row and BeamNG's Base Torque Split; `powerSplitHint`; glossary `power-split`; the "AWD Centre Diff" tutorial step), `docs/SLIDERS.md`, `docs/HINTS.md`, `docs/TUTORIALS.md`, `docs/CODE_MAP.md`
- Test: `tests/tests-typical.js`, `tests/tests-sections.js`, `tests/tests-build.js`, `tests/tests-direction.js`

**Interfaces:**
- Consumes: `autoCenterOf`, `centerOfsFor` (Task 1).
- Produces: `splitRecLabel(ofs) -> string`: `'REC'` at 0, else `` `REC +${ofs}` `` / `` `REC −${-ofs}` ``.

- [ ] **Step 1: Write the failing tests.** tests-typical: `drBuildDefaultsOf` returns exactly `{diffType}` and `DEF_DR.diffCenterOfs === 0`. tests-sections: `sectionDefaults('drivetrain')` includes `diffCenterOfs: 0`; `liveKeys('drivetrain', …)` drops `diffCenter` under AUTO and `diffCenterOfs` under MANUAL. tests-build: a Build Type pick changes neither `diffCenter` nor `diffCenterOfs` (drop `diffCenter` from the allowed-extra list at its `extra` filter), and a pick in MANUAL leaves `diffCenter` as typed. tests-direction: Power Split's pinned `value` becomes the new expression (`autoCenterOf(ch,dr)-50`). `splitRecLabel(0)==='REC'`, `splitRecLabel(3)==='REC +3'`, `splitRecLabel(-4)==='REC −4'`.
- [ ] **Step 2: Run** those four suites — expected FAIL.
- [ ] **Step 3: Implement.**
  - POWER SPLIT: `value=autoCenterOf(ch,dr)-50`; `onChange=v=>pDr('diffCenterOfs')(centerOfsFor(ch,dr,v+50))`; the box shows `autoCenterOf(ch,dr)` and commits through `centerOfsFor`; readout `→ ${diff.center}%` when `recommendedCenter + ofs` leaves 45–90, else `ON REC` at 0, else `splitRecLabel(ofs)`.
  - MANUAL → AUTO (the AUTO button and the leave-PRO effect): also write `diffCenterOfs: centerOfsFor(ch, p, Math.max(45, Math.min(90, Math.round(p.diffCenter ?? 65))))`.
  - SOLVE EXIT → SET: write `diffCenterOfs: centerOfsFor(ch, p, exitSplit.center)` instead of `diffCenter`.
  - The `diff` memo under SOLVE EXIT passes `{...dr, diffCenterOfs: null, diffCenter: exitSplit.center}` (the legacy path applies it as-is).
  - `buildPickOf`: drop the `diffCenter` carry; Build Type's note compares `autoCenterOf(ch, dr)` with `autoCenterOf(ch, q)`.
  - `drBuildDefaultsOf(ch, build)` → `{diffType}` only (`sectionDefaults` now brings `diffCenterOfs: 0`); keep its call site.
  - `SECTION_VIS` drivetrain fields and `HIDE_ITEMS` `drive.powerSplit` get `diffCenterOfs` (`drive.manCenter` keeps `diffCenter`).
  - Output: under AUTO on AWD (not SPORT), the Centre Split row and BeamNG's Base Torque Split show `splitRecLabel(dr.diffCenterOfs)` as a small `T_MUTED` text tag after the figure; nothing under MANUAL or when the nudge is null.
  - Copy: `powerSplitHint` adds "It follows your car: weight bias, CG height and wheelbase move REC, and the split keeps its distance from it." Glossary `power-split`: replace "Changing Build Type moves it with the recommendation and keeps any nudge: …" with the follow-the-car rule, and "default 65%" with "default: the recommendation". Tutorial step "AWD Centre Diff": "changing Build Type moves the split with the recommendation, keeping any nudge" → "the split follows your car and build, keeping any nudge". Mirror each in HINTS.md / TUTORIALS.md word for word.
  - SLIDERS.md POWER SPLIT row: stored as `dr.diffCenterOfs`, with `<!--@range dr.diffCenterOfs-->`; the readout states. CODE_MAP.md: `awdCenterOf(ch, dr, gm)`, `autoCenterOf`, `drCenterOfsOn`, and why `diffCenterOfs` null stays (legacy records apply their absolute split).
- [ ] **Step 4: Run** every suite, then `node tests/browser/smoke.mjs` — expected all PASS, smoke 37/37.
- [ ] **Step 5: Verify in the browser** (preview `susp-os-py`): PRO, AWD TRACK: Power Split reads `ON REC` on a fresh tune; change Front Weight Bias and the thumb moves with REC; drag +3 → `REC +3`, the card tag reads `REC +3`; Build Type RALLY keeps `REC +3`; MANUAL → type 30 → AUTO reads `→ 45%`-equivalent nudge and applies 45; a factory preset lands on `ON REC`. Clear the preview's localStorage after.
- [ ] **Step 6: Commit** `index.html tests/ docs/` — "Power Split follows the car: REC nudge in the sidebar and the output".

### Task 5: Wrap-up and the helper

**Files:**
- Modify: `docs/HISTORY.md`, `docs/KNOWN_ISSUES.md`, `index.html` (the `DEF_DR` comment about `diffCenter:65`), `../beamng-helper/susposHelper/ui/modules/apps/SusposHelper/solver.js` (regenerated)

- [ ] **Step 1:** HISTORY.md "Changed — AUTO's AWD split follows the car": why (REC followed the chassis, the split didn't; presets wrote 65), what changed, the legacy-null rule. KNOWN_ISSUES.md: drop anything the change resolved; note that a DRIVETRAIN-only load of a new code keeps the sender's distance from REC. `DEF_DR` comment: a fresh tune is on REC; `diffCenter:65` is MANUAL's default and SPORT's stand-in.
- [ ] **Step 2: Run** every suite, `node tests/tests-docs.js`, and from the parent folder `./parity.sh --sync` — expected `PARITY OK`.
- [ ] **Step 3: Commit** susp-os docs; then, in `../beamng-helper`, commit `solver.js` ("solver: re-cut for diffCenterOfs, codec id 128").
