# Alignment Baseline Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#127. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every car's AUTO alignment starts from one baseline (dyn −1.0°), and the Build Type becomes a bracketed suggestion applied with one tap.

**Architecture:** a new field, `dr.alignBase` (`'baseline'` or a build key), replaces `buildType` as the input to `computeAlignment`. The
suggestion is the same function run with `alignBase = buildType`. Records without the field are read as their own build, so old tunes print as before.

**Tech Stack:** single-file `index.html` (React + in-browser Babel, no build), Node suites that slice `index.html`, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-29-alignment-baseline-design.md`. Read both. Its last section lists what planning corrected.

## Global Constraints

- Baseline: dynamic camber **−1.0°** at **1 g**; toe **0.0 / 0.0** in every layout; caster **5.2°**; TERRAIN Rest Camber **−0.5°**, rear × **0.5**.
- The build tables keep every value they have. No change to roll, weight, Hz, stiff-rear or FWD terms, or to springs, bars, dampers, diff and brakes.
- Share-code id **137**, `always:true`: `baseline` 0, `street` 1, `track` 2, `race` 3, `drift` 4, `rally` 5, `offroad` 6, `drag` 7. Permanent.
  Recheck "Next available id" in `docs/CODEC.md` before starting.
- A suggestion never applies itself, and a saved tune never changes without a tap.
- Model toe is + = toe-in. Anything printed goes through `alignInGame`.
- Docs change in the same commit as the behaviour, with no line numbers or drifting counts. `node tests/tests-docs.js` passes in every commit.
- `git fetch origin main` before each commit. Stage by path. Subjects start with the area; end with the session's attribution line.
- **Suites:** `ls tests/*.js | xargs -P 8 -I{} sh -c 'node {} >/dev/null 2>&1 || echo FAILED {}'`; pass is no output.
- **Smoke:** `for k in 1 2 3; do SMOKE_SHARD=$k/3 node tests/browser/smoke.mjs > /tmp/smoke$k.log 2>&1 & done; wait; tail -n 3 /tmp/smoke?.log`;
  pass is no failure in any log.

## Review Focus

1. **A held offset (HOLD) when the button is tapped:** the second tap still returns to the baseline; it must not stick on "adjusted". Task 4.
2. **An old garage build with offsets but no `alignAuto`, loaded while TERRAIN is on:** it loads as AUTO with its own numbers, not as TERRAIN. Task 2.
3. **Beginner with adjustments stored from INT or PRO:** the button shows what Beginner prints, and one tap always changes it. Task 4.
4. **A very stiff, nose-heavy car whose caster hits 7.0° on the baseline:** the flag's advice is something that lowers caster. Task 6.
5. **A 375 px phone with `AUTO · OFFROAD · ADJUSTED` and the `[ OFFROAD ]` button:** nothing overflows and the button stays tappable. Task 4.

## Files

- `index.html`: all behaviour. New: `ALIGN_BASE_ENC/DEC`, `alignBaseLabelOf`, `drAlignBaseOn`, `migrateAlignBase`, `buildDrOnLoad`,
  `alignSuggestionOf`, `alignBaseState`, `alignBasePatch`, `alignOffsetsText`. Deleted: `camberTargetCarry`, `restTargetCarry`.
- Tests: new `tests/tests-align-base.js`, using the slice loader and getter list at the top of `tests/tests-terrain.js`. Changed:
  `tests/fixtures/build-golden-cases.js`, `tests-build.js`, `tests-terrain.js`, `tests-share.js`, `tests-flags.js`, `tests-decode.js`,
  `tests-sections.js`, `browser/smoke.mjs`.
- Docs: ALIGNMENT, CODEC, PERSISTENCE, PRESETS, SLIDERS, HINTS, TUTORIALS, VISUALS, CODE_MAP, KNOWN_ISSUES, HISTORY.
- `beamng-helper`'s `solver.js`: regenerated in Task 7, in its own repo.

---

### Task 1: The baseline row in the alignment maths

The app still passes `buildType` after this task, so nothing on screen changes.

**Files:** Modify `index.html` (alignment tables, `computeAlignment`, `terrainWhyOf`). Create `tests/tests-align-base.js`.

**Interfaces — Produces:**
- `computeAlignment(ch,tune,layout,alignBase,camberTarget=null,auto='corner',restTarget=null)`: same position and return shape. A missing `alignBase` means `'baseline'`.
- `camberTargetDefOf(base)`, `restTargetDefOf(base)`, `alignRollOf(rollDeg,base)`: accept `'baseline'`, and default to it.
- `alignBaseLabelOf(base) -> string`: `'BASELINE'`, else the build's upper-case name. Lives with the maths, so Node suites can slice it.

- [ ] **Step 1: Write the failing tests**

```js
const ch0 = chOf('RWD', { frontBias: 52, cgHeight: 0.45 }), tune0 = { fHz: 2.2, rHz: 2.3, rollDeg: 2.5 };
const five = a => [a.recCamberF, a.recCamberR, a.recToeF, a.recToeR, a.recCaster];
t('the baseline prints the design\'s figures', () => {
  const a = M.computeAlignment(ch0, tune0, 'RWD', 'baseline');
  eq(JSON.stringify(five(a)), '[-2.7,-2.3,0,0,5.4]', 'values');
  eq(a.target.camberR, -1.0, 'target'); eq(a.roll, 2.5, 'roll at 1 g');
  eq(a.why.camberR[0][0], 'BASELINE', 'first term');
});
t('each build still prints the design\'s table', () => {
  const want = { street: [-2.7,-2.3,0,0.1,5.4], track: [-3.2,-2.8,-0.1,0.1,6.0], race: [-3.7,-3.3,-0.1,0.1,6.0], drift: [-4.2,-3.8,-0.1,0,5.0],
    rally: [-2.0,-1.7,0,0.1,6.0], offroad: [-1.3,-1.1,0,0.1,4.7], drag: [-1.9,-1.5,0,0,4.2] };
  for (const [b, w] of Object.entries(want)) eq(JSON.stringify(five(M.computeAlignment(ch0, tune0, 'RWD', b))), JSON.stringify(w), b);
});
t('baseline toe has no build term in any layout, and FWD keeps its own adjustments', () => {
  for (const l of LAYOUTS) { const w = M.computeAlignment(chOf(l), tune0, l, 'baseline').why; eq(w.toeF[0][1], 0, l); eq(w.toeR[0][1], 0, l); }
  const w = M.computeAlignment(chOf('FWD'), tune0, 'FWD', 'baseline').why;
  ok(w.camberF.some(([l, v]) => l === 'FWD' && v === 0.3) && w.caster.some(([l, v]) => l === 'FWD' && v === -0.5), 'FWD terms');
});
t('TERRAIN on the baseline rests at −0.5, the rear at half', () => {
  const w = M.computeAlignment(ch0, tune0, 'RWD', 'baseline', null, 'terrain').why;
  eq(w.camberF[0][1], -0.5, 'front'); eq(w.camberR[0][1], -0.25, 'rear');
});
```

- [ ] **Step 2:** `node tests/tests-align-base.js`. Expected: the baseline tests fail (today an unknown build falls back to TRACK); the build table passes.
- [ ] **Step 3: Implement.** Add `baseline` to `CAMBER_TARGET_BY_BUILD`, `TERRAIN_REST_BY_BUILD`, `toeFByBuild` and `toeRByBuild`, and 5.2 to the caster chain.
  `ALIGN_SURFACE_G` and `TERRAIN_REAR_SHARE` need no row. Rename the parameter to `alignBase`. `camberTargetOf` and `restTargetOf` keep reading `dr.buildType` until Task 3.
- [ ] **Step 4:** Check who iterates the changed tables (`tests-build.js` takes its `BUILDS` from `CAMBER_TARGET_BY_BUILD`): use the seven build names there.
- [ ] **Step 5:** Run the suites. Expected: no output. Add the baseline row to `docs/ALIGNMENT.md`'s tables.
- [ ] **Step 6: Commit** `Alignment: a baseline row in the maths`.

### Task 2: The field, id 137, and every way an old record arrives

Still no change on screen: the field is stored and carried but not read.

**Files:** Modify `index.html`: `DEF_DR`, `ALIGN_DR_KEYS`, `SECTION_VIS`'s alignment fields, codec, `sanitizeTune`, `PERSISTED_MODES.dr`, `repairDr`,
`garageLoadBuild`, `recordCode`, `buildAsCode`, `dnaAsBuild`, the V9 import. Test `tests/tests-align-base.js`, `tests/tests-share.js`.

**Interfaces — Produces:**
- `DEF_DR.alignBase = 'baseline'`; `ALIGN_BASE_ENC`, `ALIGN_BASE_DEC` beside `ALIGN_AUTO_ENC/DEC`.
- `drAlignBaseOn(dr) -> dr`: returns `dr` itself when `alignBase` is not null or absent; else a copy whose `alignBase` is its own `buildType` (`'street'` when that is missing or unknown).
- `migrateAlignBase(dr) -> dr`: for the stored `suspos_dr_v8`, reading the raw record as `migrateCenterOfs` does. No raw record: unchanged. Raw `alignBase` absent or null: `drAlignBaseOn({...dr,alignBase:null})`.
- `buildDrOnLoad(live,dr,ch) -> dr`: what LOAD BUILD leaves. If `dr` has any `ALIGN_DR_KEYS` key: `DEF_DR` + `drAlignBaseOn(dr)`. If it has none: `DEF_DR` + `alignFieldsOf(live)` + `dr`. `drCenterOfsOn` applies as now.
- `ALIGN_DR_KEYS` gains `alignBase`, `alignCamberTarget` and `alignRestTarget` (15 keys), so "keep the live alignment" keeps all of it.

Garage records stay as stored and are converted **where they are read**. That covers builds with no chassis, which `migrateEntry` skips, with one rule.

- [ ] **Step 1: Write the failing tests**

```js
t('id 137 is alignBase, always written, with the permanent table', () => {
  const f = M.CODEC_FIELDS.find(x => x.id === 137);
  ok(f && f.group === 'dr' && f.key === 'alignBase' && f.always, JSON.stringify(f));
  eq(JSON.stringify(M.ALIGN_BASE_DEC), JSON.stringify(['baseline', 'street', 'track', 'race', 'drift', 'rally', 'offroad', 'drag']), 'table');
});
t('a baseline DRIFT tune round-trips as baseline, and an applied one as DRIFT', () => {
  for (const b of ['baseline', 'drift']) eq(M.sanitizeTune(M.decodeTune(codeOf({ buildType: 'drift', alignBase: b }))).dr.alignBase, b, b);
});
t('a code without 137 takes its own build, and ALIGNMENT taken alone keeps the sender\'s', () => {
  const inc = M.sanitizeTune(M.decodeTune(stripId(codeOf({ buildType: 'drift' }), 137)));
  eq(inc.dr.alignBase, 'drift', 'decoded');
  const out = M.mergeTune(liveTune({ buildType: 'track' }), inc, { align: true });
  eq(out.dr.alignBase, 'drift', 'merged'); eq(out.dr.buildType, 'track', 'build untouched');
});
t('an unknown 137 index and a corrupt stored value read as baseline', () => {
  eq(M.sanitizeTune(M.decodeTune(setId(codeOf({ buildType: 'drift' }), 137, 99))).dr.alignBase, 'baseline', 'index');
  eq(storedDr({ buildType: 'drift', alignBase: 'nope' }).alignBase, 'baseline', 'stored');
});
t('a stored tune from before the field takes its build; a new visitor gets the baseline', () => {
  eq(storedDr({ buildType: 'rally' }).alignBase, 'rally', 'old'); eq(storedDr(null).alignBase, 'baseline', 'new');
});
t('LOAD BUILD: an old build brings its own alignment, whole; one with none keeps the live one', () => {
  const live = drOf({ alignAuto: 'terrain', alignCamberTarget: -3, alignBase: 'race' });
  const a = M.buildDrOnLoad(live, { buildType: 'drift', alignManual: false, alignOfsToeF: 0.2 }, ch0);
  eq([a.alignBase, a.alignAuto, a.alignCamberTarget, a.alignOfsToeF].join(), 'drift,corner,,0.2', 'own');
  const b = M.buildDrOnLoad(live, { buildType: 'drift' }, ch0);
  eq([b.alignBase, b.alignAuto, b.alignCamberTarget].join(), 'race,terrain,-3', 'live kept');
});
t('COPY CODE and buildAsCode of an old build, and a DNA build, keep the build\'s alignment', () => {
  const old = { kind: 'build', fe: {}, dr: { buildType: 'drift' } };
  eq(M.decodeTune(M.recordCode(old, [old], M.DEF_CH, M.DEF_DR)).dr.alignBase, 'drift', 'COPY CODE');
  eq(M.buildAsCode(old).tune.dr.alignBase, 'drift', 'buildAsCode');
  eq(M.dnaAsBuild(M.DNA_ARCHETYPES[0]).dr.alignBase, 'street', 'DNA');
});
```

  Local helpers: `codeOf(dr)` encodes the defaults plus `dr`; `stripId` is the one in `tests-share.js`; `setId` replaces a pair and drops the checksum the
  same way; `liveTune(dr)` is the defaults plus `dr`; `storedDr(raw)` runs `repairDr({...DEF_DR,...raw})` with `localStorage` returning `raw` for `suspos_dr_v8`.

- [ ] **Step 2:** Run it. Expected: every new test fails.
- [ ] **Step 3: Implement.** In `decodeTune`, `dr.alignBase??=dr.buildType` goes right after the pairs are read, before the v1/v2 target conversion.
  `sanitizeTune`: a value in `ALIGN_BASE_DEC` stays, null or absent becomes the sanitized `buildType`, anything else `'baseline'`.
  `recordCode`, `buildAsCode` and the V9 import put `alignBase:null` in their `DEF_DR` spread, beside `diffCenterOfs:null` where that exists.
  `dnaAsBuild` sets `alignBase:DEF_DR.buildType`. Add `alignBase` to `SHARE_PARTS`' `align` keys.
- [ ] **Step 4:** In `tests-share.js`, `alignFieldsOf`'s expected count goes from 12 to 15.
- [ ] **Step 5:** Run the suites. Expected: no output. Docs: CODEC (row, note, next id 138), PERSISTENCE.
- [ ] **Step 6: Commit** `Alignment: remember whose alignment is applied (id 137)`.

### Task 3: Alignment reads the base, and a build pick leaves it alone

**Files:** Modify `index.html`: `camberTargetOf`, `restTargetOf`, App's `autoAlign` and `setAlignMode`, `decodeResult`, `buildPickOf`, `setBuildType`,
`buildPickMoved`, `loadPreset`. Test `tests/tests-align-base.js`, the golden cases, `tests-build.js`, `tests-terrain.js`, `tests-flags.js`, `tests-decode.js`.

**Interfaces — Consumes:** `dr.alignBase`, the 15-key `alignFieldsOf`. **Produces:** `camberTargetOf(dr)` and `restTargetOf(dr)` default from `dr.alignBase`.

- [ ] **Step 1: Point the test harnesses at the base.** `printOf` and the direct `computeAlignment(…, dr.buildType, …)` calls in `tests-flags.js`, `tests-decode.js` and
  `tests-terrain.js` pass `dr.alignBase`. `solveCase` sets `alignBase: c.dr.buildType`. **The golden fixture JSON is not regenerated:** it is the proof that an applied build prints what it did.
- [ ] **Step 2: Write the failing tests**

```js
t('a build pick writes buildType and nothing else', () => {
  const p = drOf({ buildType: 'track', alignBase: 'drift', alignCamberTarget: -1.8, alignRestTarget: -0.6 });
  const pick = new Function(slice('const buildPickOf=', '\n  // What a pick moved') + 'return buildPickOf;')();
  eq(JSON.stringify(pick(p, 'race')), JSON.stringify({ ...p, buildType: 'race' }), 'pick');
});
t('for the same tune, no build moves a printed alignment number, in any tier or mode', () => {
  for (const tier of TIERS) for (const o of [{}, { alignAuto: 'terrain' }, { alignManual: true }, { alignOfsToeF: 0.2, alignCamberTarget: -1.8 }])
    eq(new Set(BUILDS.map(b => JSON.stringify(printAlign(drOf({ ...o, buildType: b }), tier)))).size, 1, `${tier} ${JSON.stringify(o)}`);
});
t('a factory preset keeps every live alignment field', () => {
  const live = drOf({ alignBase: 'drift', alignAuto: 'terrain', alignOfsToeF: 0.2, alignCamberTarget: -1.8, alignRestTarget: -0.6 });
  for (const i of [1, 2, 3, 4, 5, 6, 7]) { const d = presetLoad(live, i); for (const k of M.ALIGN_DR_KEYS) eq(d[k], live[k], `preset ${i} ${k}`); }
});
```

  `printAlign(dr,tier)` is `computeAlignment` then `alignOut` on `ch0`/`tune0`, with the inputs App passes per tier. `presetLoad` lifts `loadPreset`'s `setDr` updater from the source, as `tests-presets.js` lifts its EXIT line.

- [ ] **Step 3:** Run it. Expected: all three fail. The preset one fails on today's `main` too: `PRESET_SAVES` spreads `DEF_DR`, so its default alignment overwrites the live one.
- [ ] **Step 4: Implement.** Everything alignment reads from `dr.buildType` now reads `dr.alignBase` (find them with `grep -n 'dr.buildType' index.html`; hints and labels wait for
  Tasks 5 and 6). `buildPickOf=(p,b)=>({...p,buildType:b})`. `loadPreset` puts `...alignFieldsOf(p)` **after** `...presetDr`. Delete both carry functions and their tests; the pick note keeps only the centre split.
- [ ] **Step 5:** Run the suites. Expected: no output, golden included.
- [ ] **Step 6:** Docs: ALIGNMENT ("Build pick" and "Loads that carry no alignment"), PRESETS, HISTORY (the preset fix, and builds no longer moving alignment).
- [ ] **Step 7: Commit** `Alignment: the baseline drives AUTO, and a build pick leaves it alone`.

### Task 4: The card and the tap

**Files:** Modify `index.html`: the alignment helpers, `alignView`, `Card`, `AlignCard`, the ALIGNMENT cards, `HIDE_ITEMS`, `HOLD_DEPS`, `HOLD_MODE_OPT`, the output-figure list (`aln.*`).
Test `tests/tests-align-base.js`, `tests/tests-sections.js`, `tests/browser/smoke.mjs`.

**Interfaces — Produces** (pure, beside `alignModePatch`):
- `alignSuggestionOf(ch,tune,base,auto,gm) -> {camberF,camberR,toeF,toeR,caster}`: what `base` prints with no target and no offsets, held to the game's range.
- `alignBaseState(dr,build,tier,suggested,held=[]) -> 'off'|'adjusted'|'applied'`. `'off'` when `alignBase !== build`. In Beginner, otherwise `'applied'`. Under MANUAL, `'adjusted'` when
  a MANUAL value differs from `suggested` at 0.1°. Else `'adjusted'` when an offset is non-zero, Camber Target is set off its default, or (TERRAIN only) Rest Camber is.
  Keys in `held` (dr field names) are never counted.
- `alignBasePatch(dr,build,state,valuesOf) -> dr`. Goes to `'baseline'` from `'applied'`, else to `build`. Clears both targets, zeroes the five offsets, keeps `alignAuto` and
  `alignManual`, and under `alignManual` writes `valuesOf(newBase)` into the five MANUAL fields.
- `alignOffsetsText(from,to,gm) -> string`: `camber −1.5° · caster −0.4°`. An axle pair that moves equally is one entry, otherwise `camber F +0.7° · camber R +0.6°`. Equal values are left out; nothing left gives `''`.

- [ ] **Step 1: Write the failing tests**

```js
const vals = (base, auto = 'corner') => M.alignSuggestionOf(ch0, tune0, base, auto, 'horizon');
const st = (dr, tier = 'pro', held = []) => M.alignBaseState(dr, dr.buildType, tier, vals(dr.buildType, dr.alignAuto), held);
const tap = (dr, tier, held = []) => { const q = M.alignBasePatch(dr, dr.buildType, st(dr, tier, held), b => vals(b, dr.alignAuto)); for (const k of held) q[k] = dr[k]; return q; };
t('tap applies, tap again returns to the baseline', () => {
  const d = drOf({ buildType: 'drift' }), a = tap(d, 'pro');
  eq(st(d), 'off', 'before'); eq(a.alignBase, 'drift', 'applied'); eq(st(a), 'applied', 'state');
  eq(JSON.stringify(tap(a, 'pro')), JSON.stringify(d), 'back');
});
t('an adjusted suggestion goes clean first, then to the baseline', () => {
  const a = drOf({ buildType: 'drift', alignBase: 'drift', alignOfsToeF: 0.2, alignCamberTarget: -2 }), b = tap(a, 'pro');
  eq(st(a), 'adjusted', 'state'); eq([b.alignBase, b.alignOfsToeF, b.alignCamberTarget].join(), 'drift,0,', 'clean');
  eq(tap(b, 'pro').alignBase, 'baseline', 'then baseline');
});
t('a held offset does not trap the button', () => {
  const held = ['alignOfsCamberF'], a = tap(drOf({ buildType: 'drift', alignOfsCamberF: -0.3 }), 'pro', held);
  eq(a.alignOfsCamberF, -0.3, 'kept'); eq(st(a, 'pro', held), 'applied', 'state'); eq(tap(a, 'pro', held).alignBase, 'baseline', 'second tap');
});
t('Beginner ignores stored adjustments: one tap always changes what it prints', () => {
  const a = drOf({ buildType: 'drift', alignBase: 'drift', alignOfsToeF: 0.2, alignManual: true });
  eq(st(a, 'beginner'), 'applied', 'state'); eq(tap(a, 'beginner').alignBase, 'baseline', 'tap');
});
t('under MANUAL a tap writes the suggestion and stays in MANUAL; TERRAIN is kept', () => {
  const a = tap(drOf({ buildType: 'drift', alignManual: true }), 'pro');
  eq([a.alignManual, a.alignManCamberF, a.alignManCaster].join(), 'true,-4.2,5', 'values'); eq(st(a), 'applied', 'state');
  eq(tap(drOf({ buildType: 'drift', alignAuto: 'terrain' }), 'pro').alignAuto, 'terrain', 'mode');
});
t('the offsets read as the design has them', () => {
  eq(M.alignOffsetsText(vals('baseline'), vals('race'), 'beamng').startsWith('camber −1.0°'), true, 'pair');
  eq(M.alignOffsetsText(vals('baseline'), vals('rally'), 'horizon').startsWith('camber F +0.7° · camber R +0.6°'), true, 'split');
  eq(M.alignOffsetsText(vals('baseline'), vals('baseline'), 'horizon'), '', 'none');
});
```

- [ ] **Step 2:** Run it. Expected: all fail. **Step 3:** Implement the four functions; run it again. Expected: pass.
- [ ] **Step 4: The card.**
  - Header on Forza's card and both of BeamNG's: `alignView.header`, now `AUTO · BASELINE`, `TERRAIN · DRIFT · ADJUSTED` or `MANUAL`. It names `alignBase`. `alignView.head` goes.
  - The button: one element, `<Hide id="align.base" inline>` around a real `<button aria-pressed>`, in a new `action` prop on `Card`, after the header text. It is on Forza's card and BeamNG's FRONT card.
    Text is `buildLabelOf(dr.buildType)`. Its title is `alignOffsetsText` from the baseline, then what a tap does. It is lit unless the state is `'off'`, and disabled when `alignBase` is in `heldFields(heldHere,uiMode).dr`.
  - One tap is one undo step: `commit(…,()=>setDr(p=>alignBasePatch(p,…)))`, labelled `apply DRIFT alignment` or `baseline alignment`.
  - Row brackets: a figure `{k:'aln.build',kind:'info',text:'[−4.2°]'}` in each row's meta, toe as `[+0.1° OUT]`. Shown only while the state is `'off'` and the suggestion differs from the printed value.
    `AlignCard` gains `casterMeta`. Add `aln.build`, "Build suggestion", to the figure list, on in every tier.
- [ ] **Step 5: Registries.** `HIDE_ITEMS`: `{id:'align.base',sec:'alignment',label:'Build suggestion (ALIGNMENT card)',fields:['dr',['alignBase']]}`.
  `HOLD_DEPS`: `align.base` for the five offsets. `HOLD_MODE_OPT['align.base']=alignBaseLabelOf`. Add to `tests-sections.js`: a held `align.ofsToeF` through a base change warns `BASELINE` → `DRIFT`.
- [ ] **Step 6: Smoke.** In every tier, in Horizon and BeamNG: pick DRIFT and the printed alignment is unchanged with brackets shown; tap and the values equal the brackets, which vanish; tap again and the first values are back;
  ↩ undoes one tap. At 375 px with OFFROAD applied and a nudge, the card does not scroll sideways and the button is inside it.
- [ ] **Step 7:** Run the suites and smoke, then look at the card at 375 px and at desktop width: the printed value must be the most prominent number in its row.
- [ ] **Step 8:** Docs: ALIGNMENT ("The ALIGNMENT output card"), HINTS, CODE_MAP. **Commit** `Alignment card: the build as a bracketed suggestion, one tap to apply`.

### Task 5: The sliders

**Files:** Modify `index.html`: `typicalBand` and the ALIGNMENT section. Test `tests/tests-typical.js`, `tests/browser/smoke.mjs`.

**Interfaces — Consumes:** `alignBaseLabelOf`, `camberTargetDefOf`, `restTargetDefOf`. **Produces:** `typicalBand(key,{neg,map,at,label})`, where `label` replaces the default text.

- [ ] **Step 1: Write the failing smoke check** (PRO, Horizon, baseline, DRIFT picked): Camber Target's mark reads `BASELINE` at −1.0 and its bracket reads `DRIFT −1.5`;
  after a tap the mark reads `DRIFT` at −2.5; ALIGNMENT's RESET brings `BASELINE` back.
- [ ] **Step 2: Implement.**
  - Camber Target and Rest Camber: `refs` marks the applied base's default, labelled by `alignBaseLabelOf`. The bracket is the current build's existing band, labelled with the build and its
    signed offset from the baseline; the offset is left out at 0.
  - Turn-in, Rear stability, Steering feel: `at` is (the suggestion's unrounded AUTO − the applied AUTO) in the drawn sign, so 0 once applied. Camber F and R keep `at` 0.
- [ ] **Step 3:** Run the suites and smoke. Docs: SLIDERS, and the ALIGNMENT "Camber Target" and "TERRAIN" sections.
- [ ] **Step 4: Commit** `Alignment sliders: marked at the applied base, bracketed for the build`.

### Task 6: Flags, hints and LOAD CODE

**Files:** Modify `index.html`: `flagsOf`'s `align.limit`, `alignHintLead`, LOAD CODE's `summary.align`, and hint text that says the build sets the alignment. Test `tests/tests-flags.js`.

- [ ] **Step 1: Write the failing tests.** With `frontBias` 60 and caster held at 7.0°:
  - TRACK applied at 4.5 Hz front (asks 7.3°; the baseline asks 6.7°): `fix[0]` is `Return to the baseline.` and the control is `align.base`.
  - Baseline at 5.5 Hz (asks 7.1°), and TRACK at 5.5 Hz, where the baseline would be held too: `fix[0]` is `Soften the front springs: less front Hz asks for less caster.`, control `ride.stiffness`, or `beg.stiffness` in Beginner.
  - Baseline, or any base, under TERRAIN: the springs advice, because TERRAIN's caster never reads the base.
- [ ] **Step 2: Implement.** "Return to the baseline" shows only where it clears the limit: AUTO (not TERRAIN), a build applied, and the summed
  `autoAlign.why.caster` with its first term swapped for 5.2 rounds to 7.0° or less. The camber advice stays.
- [ ] **Step 3: Hints.** `alignHintLead` takes its surface g from `dr.alignBase` and opens `Baseline alignment.` or `DRIFT alignment.` in place of `Recommended starting point.`
  The non-FWD sentence about toe on TRACK, DRIFT and DRAG goes when the base is `baseline`.
- [ ] **Step 4: LOAD CODE.** The ALIGNMENT row starts with the code's base: `DRIFT · no offsets`, `BASELINE · toe F +0.1°`; TERRAIN is named when set.
- [ ] **Step 5:** `grep -n "from build" index.html` and correct each alignment hint and tutorial line that says the build sets camber, toe or caster. Run the suites.
- [ ] **Step 6:** Docs: HINTS, TUTORIALS, VISUALS. **Commit** `Alignment: flags, hints and LOAD CODE name the applied base`.

### Task 7: Known issues, parity, and landing it

- [ ] **Step 1:** KNOWN_ISSUES: the build figures are still estimates; caster 5.2 and toe 0.0 are choices, not calibrations; under RANGE, a build pick can still move camber by 0.1° because its band moves the bars.
- [ ] **Step 2:** Run the suites and smoke one last time, then look at every tier in Horizon and BeamNG.
- [ ] **Step 3:** With the owner's go-ahead, push and open the susp-os PR. It lists every test changed on purpose, and says **susp-os merges first, then the helper**. Run `/code-review` on it.
- [ ] **Step 4:** `parity.sh` reads the sibling `susp-os/` checkout, not this worktree. Once merged and that checkout is on `main`, run `./parity.sh --sync` from the manager folder, commit the regenerated `solver.js` on a helper branch, and report the verdict.
