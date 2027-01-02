# Ride Height Decoupled, with a Not-Set State (PR 1) Implementation Plan

**Status: done**, merged in SoloCandy/susp-os#61. The checkboxes below were never ticked.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ride Height F/R becomes its own input, valid under any CG Height Source, with a `null` "not set" state that greys out everything needing it, and no printed tune changes for existing builds or codes.

**Architecture:** One predicate, `hasRideHeights(ch)`, replaces `useRideHeightCG` as the gate for every travel consumer. Solves and readouts never fall back to 130/120 mm: a travel mode without ride heights lies dormant and runs on its plain control. Old data is migrated per record (`ch.schemaV`) and old share codes are told apart by a codec version bump.

**Tech Stack:** single-file `index.html` (React via Babel in the page, no build), Node test suites in `tests/*.js` that slice `index.html` by marker string, Playwright smoke test.

**Spec:** `docs/superpowers/specs/2026-12-07-ride-height-decouple-design.md` (PR 1 section; read "Anti-goals" and "Migration" before Task 1).

## Global Constraints

- No physics change in this PR: every build with ride heights set solves exactly as before.
- No solve, chart, answer line or garage figure reads a ride height when `hasRideHeights(ch)` is false. Remove every `rideHeight[FR] ?? 0.13/0.12` fallback.
- Legacy defaults are `0.13` (F) and `0.12` (R) m. `DEF_CH.rideHeightF/R` become `null`.
- Numbers clamp to `0.0127–1.22` m as now; blank or non-number is `null`.
- Codec ids are permanent: no id is added, removed or reused in this PR. `CODEC_VERSION` goes `1 → 2`; `decodeTune` accepts 1 and 2.
- `useRideHeightCG` keeps its name and storage key; it now means only "CG Height Source = ESTIMATE".
- Greyed copy (titles, ⓘ, Catch row): `Enter ride heights in CHASSIS`. WILL IT BOTTOM OUT? line: `CHECKING TRAVEL NEEDS RIDE HEIGHTS: ENTER RIDE HEIGHT F AND R IN CHASSIS.` Answer: `NEEDS RIDE HEIGHT`.
- Docs change in the same commits (AGENTS.md table). `node tests/tests-docs.js` after any doc change.
- Hints ≤ 260 characters (tests-docs enforces it).
- Before committing: `git fetch origin main`, check not behind. After the helper-coupled tasks: `../parity.sh --sync`.

## Review Focus

1. **Clearing a ride height while typing.** Each keystroke that empties a field flips travel modes dormant; springs and bump must not jump, and re-entering the same value must give the same `printedTuneKey`. → Task 5, `clear and re-enter keeps the printed tune`.
2. **A pre-change backup restored after migration.** Its entries must migrate once and only once; running migration twice gives the same record. → Task 4, `migration is idempotent`.
3. **Loading only the CHASSIS part of a v1 code** while the local tune is in LANDING. The v1 rule judges by the code's own `fe`; the local tune must not lose its ride heights to a code that never set them unless that is the rule's answer. → Task 3, `v1 chassis-only load uses the code's fe`.
4. **`0` or blank typed into Ride Height.** Blank is not set; a number clamps (0 → 0.0127). → Task 5, `blank is null, zero clamps`.
5. **An older cached SUSP.OS page given a v2 code.** It throws "Outdated or invalid tune code", which is the honest answer; v1 codes still load in the new app, and v3 is rejected. → Task 3, `decode accepts v1 and v2 only`.

---

### Task 1: Ride-height core — predicate, defaults, sanitize, migration

**Files:**
- Modify: `index.html` — `DEF_CH`, `sanitizeTune`'s `rideHeightF/R` lines, new helpers beside `landingRef` (pure region) and beside `sanitizeTune` (codec region).
- Test: `tests/tests.js` (predicate), `tests/tests-share.js` (sanitize, migration).

**Interfaces:**
- Produces:
  - `RH_LEGACY_F=0.13, RH_LEGACY_R=0.12` (pure region, next to `hasRideHeights`).
  - `hasRideHeights(ch) → boolean`: both `ch.rideHeightF` and `ch.rideHeightR` are finite numbers.
  - `travelModesOf(fe) → boolean`: `fe.rearHzMode==='shared' || fe.dampingMode==='landing' || fe.bumpBalMode==='catch' || fe.rideStiffMode==='bottomG'`.
  - `RH_SCHEMA=2`; `migrateRideHeights(ch, fe) → ch` (codec region). Returns `ch` unchanged when `ch.schemaV>=RH_SCHEMA`. Otherwise sets `schemaV:RH_SCHEMA` and:
    - **Local record** (`'useRideHeightCG' in ch`): ride heights → `null` when `ch.useRideHeightCG===false && !travelModesOf(fe)`; else kept. `cgHeightSet = ch.useRideHeightCG===false`.
    - **Code record** (no `useRideHeightCG` key): ride heights → `null` when both equal the legacy defaults and `!travelModesOf(fe)`; else kept. `cgHeightSet = ch.cgHeight!==DEF_CH.cgHeight`.
  - `DEF_CH`: `rideHeightF:null, rideHeightR:null, schemaV:RH_SCHEMA, cgHeightSet:false`; `useRideHeightCG:true` unchanged.
  - `sanitizeTune`: `rideHeightF/R` → `null` for non-numbers, else clamp `0.0127–1.22`; carries `schemaV` and `cgHeightSet` (local keys, no codec id).

- [ ] **Step 1: Write the failing tests**

```js
// tests/tests.js
assertEq('rh: both set', A.hasRideHeights({rideHeightF:0.13,rideHeightR:0.12}), true);
assertEq('rh: one null is not set', A.hasRideHeights({rideHeightF:0.13,rideHeightR:null}), false);
assertEq('rh: travel modes', ['shared','multiplier'].map(m=>A.travelModesOf({rearHzMode:m})), [true,false]);
// tests/tests-share.js
assertEq('rh: sanitize keeps null', sanitizeTune({ch:{...DEF_CH,rideHeightF:null}}).ch.rideHeightF, null);
assertEq('rh: sanitize clamps 0', sanitizeTune({ch:{...DEF_CH,rideHeightF:0,rideHeightR:0.12}}).ch.rideHeightF, 0.0127);
const old={...DEF_CH,schemaV:undefined,rideHeightF:0.13,rideHeightR:0.12};
assertEq('rh: MANUAL, no travel mode → null', migrateRideHeights({...old,useRideHeightCG:false},DEF_FE).rideHeightF, null);
assertEq('rh: MANUAL in LANDING keeps', migrateRideHeights({...old,useRideHeightCG:false},{...DEF_FE,dampingMode:'landing'}).rideHeightF, 0.13);
assertEq('rh: RIDE HEIGHT keeps', migrateRideHeights({...old,useRideHeightCG:true},DEF_FE).rideHeightF, 0.13);
assertEq('rh: MANUAL marks CG set', migrateRideHeights({...old,useRideHeightCG:false},DEF_FE).cgHeightSet, true);
const {useRideHeightCG,...codeCh}=old;
assertEq('rh: code at legacy defaults, no travel mode → null', migrateRideHeights(codeCh,DEF_FE).rideHeightR, null);
assertEq('rh: code with real heights keeps', migrateRideHeights({...codeCh,rideHeightF:0.2},DEF_FE).rideHeightF, 0.2);
const once=migrateRideHeights({...old,useRideHeightCG:false},DEF_FE);
assertEq('migration is idempotent', JSON.stringify(migrateRideHeights(once,DEF_FE)), JSON.stringify(once));
```

Export the new names from each suite's slice return list (`tests.js` mirror list; `tests-share.js` slices `DEF_CH`…`BRAKE_BIAS_SCALE` and the codec region, so `migrateRideHeights` must sit inside a sliced range).

- [ ] **Step 2: Run to verify they fail**

Run: `node tests/tests.js; node tests/tests-share.js`
Expected: FAIL, `hasRideHeights is not a function` / `migrateRideHeights is not defined`.

- [ ] **Step 3: Implement the Interfaces block's names in `index.html`.** Do not touch any reader yet: callers still pass ride heights through `??` fallbacks until Task 2.

- [ ] **Step 4: Run every suite**

Run: `f=0; for t in tests/*.js; do node "$t" >/dev/null || { echo "FAILED: $t"; f=1; }; done; echo $f`
Expected: the new tests pass. Suites that assumed `DEF_CH.rideHeightF===0.13` fail; fix those fixtures to set ride heights explicitly (they test something else), never by restoring the default. Expected final output `0`.

- [ ] **Step 5: Commit** — `Ride height: hasRideHeights, null default, per-record migration`.

---

### Task 2: Solves never read a missing ride height

**Files:**
- Modify: `index.html` — `landingRef`, `catchZetas`, `ownBumpBalMode`, `feelToPhysics`'s `rearHzMode==='shared'` branch and LANDING anchor, `damperMetrics`' catch, `landingDropOf`, `cgEstMmOf`.
- Test: `tests/tests.js`, `tests/tests-ride.js`.

**Interfaces:**
- Consumes: `hasRideHeights`, `RH_LEGACY_F/R` (Task 1).
- Produces: dormant behaviour every later task reads:
  - `landingRef(rideRef,fHz,rHz,ch)` → `null` when `!hasRideHeights(ch)`; callers treat `null` as dormant.
  - LANDING dormant: bump anchor = `fe.bumpZeta` (the INDEPENDENT value), as if `dampingMode==='independent'`.
  - EQUAL CATCH dormant: `ownBumpBalMode(m,dampingMode,hasRh)` returns `null` for `'catch'` when `!hasRh` (third parameter added; every caller passes it).
  - RIDE BALANCE SHARED dormant: Hz split as `rearHzMode:'multiplier'` with `fe.rearHzMult`.
  - `damperMetrics(...).catch` → `null` when not set. `cgEstMmOf(ch)` → `null` when not set.

- [ ] **Step 1: Write the failing tests** (`tests/tests.js`)

```js
// Tripwire: no fallback to 130/120. Grid every travel mode on a null-ride-height chassis.
const chN={...A.DEF_CH,rideHeightF:null,rideHeightR:null};
for (const fe of travelGrid)   // rearHzMode shared/multiplier × dampingMode landing/independent/ratio × bumpBalMode catch/same × rideStiffMode hz/bottomG
  assertEq(`null rh solves finite: ${feKey(fe)}`, allFinite(A.solveTune(chN,A.resolveFeEffective(chN,fe),'horizon')), true);
assertEq('LANDING dormant = INDEPENDENT at bumpZeta',
  A.printedTuneKey(solve(chN,{...fe0,dampingMode:'landing',bumpZeta:44})),
  A.printedTuneKey(solve(chN,{...fe0,dampingMode:'independent',bumpZeta:44})));
assertEq('SHARED dormant = MULTIPLIER', A.printedTuneKey(solve(chN,{...fe0,rearHzMode:'shared',rearHzMult:1.1})),
  A.printedTuneKey(solve(chN,{...fe0,rearHzMode:'multiplier',rearHzMult:1.1})));
assertEq('EQUAL CATCH dormant = SAME', ..., ...);
assertEq('cg estimate needs ride heights', A.cgEstMmOf(chN), null);
```

Plus: every existing `printedTuneKey` fixture with ride heights set is unchanged (the suites' current expectations, run unmodified, are the check).

- [ ] **Step 2: Run to verify they fail** — `node tests/tests.js`. Expected: the LANDING/SHARED/EQUAL CATCH equalities FAIL (they solve on 0.13 today).

- [ ] **Step 3: Implement.** `grep -n "rideHeight[FR]??" index.html` must return nothing afterwards outside `RH_LEGACY_*` and the v1 decode (Task 3).

- [ ] **Step 4: Run every suite** — expected all pass.

- [ ] **Step 5: Re-sync the helper** — `cd .. && ./parity.sh --sync`. Expected `PARITY OK`. Note the helper diff for Task 7.

- [ ] **Step 6: Commit** — `Ride height: travel modes lie dormant without ride heights`.

---

### Task 3: Codec version 2 and the v1 ride-height rule

**Files:**
- Modify: `index.html` — `CODEC_VERSION`, `decodeTune`, the decode → `sanitizeTune` path (`mergeTune` callers).
- Test: `tests/tests-share.js`.

**Interfaces:**
- Consumes: `migrateRideHeights` (Task 1).
- Produces: `CODEC_VERSION=2`. `decodeTune` accepts versions 1 and 2, throws the existing "Outdated or invalid" error for anything else. A v1 code's absent ids 65/66 decode to `RH_LEGACY_F/R` and its `ch` has no `schemaV`, so `migrateRideHeights(ch, codeFe)` (code-record branch) runs on it with the **code's own** `fe`. A v2 code's `ch` gets `schemaV:RH_SCHEMA` and absent 65/66 are `null`.

- [ ] **Step 1: Write the failing tests**

```js
assertEq('decode accepts v1 and v2 only', [1,2,3].map(v=>decodesOk(withVersion(code,v))), [true,true,false]);
assertEq('v1 code without 65/66, no travel mode → not set', decodeV1({fe:{}}).ch.rideHeightF, null);
assertEq('v1 code without 65/66 in LANDING → 130/120', decodeV1({fe:{dampingMode:'landing'}}).ch.rideHeightF, 0.13);
assertEq('v1 code: same printedTuneKey as before', printedOf(loadV1(fixtureLanding)), FIXTURE_LANDING_KEY);
assertEq('v1 chassis-only load uses the code\'s fe', loadParts(v1CodeLanding,{chassis:true}).ch.rideHeightF, 0.13);
assertEq('v2 round-trip keeps null', decodeTune(encodeTune({...DEF_CH},DEF_FE,DEF_DR)).ch.rideHeightF, null);
assertEq('v1 code carrying id 4 marks CG set', decodeV1({ch:{cgHeight:0.5}}).ch.cgHeightSet, true);
```

`FIXTURE_LANDING_KEY` is computed from the current `main` before the change and pasted in, like the suite's other golden keys.

- [ ] **Step 2: Run to verify they fail** — `node tests/tests-share.js`. Expected FAIL (v1 rule absent; version 2 rejected).

- [ ] **Step 3: Implement.** CODEC.md: version rule and a semantic-changes note for 65/66 (absent means not set from v2).

- [ ] **Step 4: Run every suite and `node tests/tests-docs.js`** — all pass.

- [ ] **Step 5: Commit** — `Codec v2: ride height absent means not set; v1 codes keep their ride heights`.

---

### Task 4: Persisted state and garage entries migrate on read

**Files:**
- Modify: `index.html` — new `repairCh` passed to `usePersist('suspos_ch_v8', DEF_CH, repairCh)`; `normalizeEntry`; backup restore path.
- Test: `tests/tests-garage.js`, `tests/tests-history.js` if it covers restore.

**Interfaces:**
- Consumes: `migrateRideHeights` (Task 1).
- Produces: `repairCh(ch) → ch`: `migrateRideHeights(ch, storedFe)`, where `storedFe` is read from `localStorage 'suspos_fe_v8'` the way the existing pre-React migration at `JSON.parse(localStorage.getItem('suspos_fe_v8')…)` does (null-safe; `DEF_FE` when absent). `normalizeEntry` runs `migrateRideHeights(entry.ch, entry.fe ?? DEF_FE)` when an entry has `ch`.

- [ ] **Step 1: Write the failing tests** (`tests/tests-garage.js`)

```js
assertEq('entry MANUAL, plain modes → not set', normalizeEntry(oldEntry({useRideHeightCG:false})).ch.rideHeightF, null);
assertEq('entry MANUAL in SHARED keeps', normalizeEntry(oldEntry({useRideHeightCG:false},{rearHzMode:'shared'})).ch.rideHeightF, 0.13);
assertEq('restored pre-change backup migrates once', twice(normalizeEntry)(oldEntry(...)), normalizeEntry(oldEntry(...)));
assertEq('entry printed tune unchanged', printedOf(normalizeEntry(oldEntrySharedManual)), OLD_KEY);
```

- [ ] **Step 2: Run to verify they fail** — `node tests/tests-garage.js`. Expected FAIL.
- [ ] **Step 3: Implement.** PERSISTENCE.md: `schemaV`, `cgHeightSet`, and the per-record rule.
- [ ] **Step 4: Run every suite and tests-docs** — all pass.
- [ ] **Step 5: Commit** — `Persistence: ride heights migrate per record, garage and backups included`.

---

### Task 5: The UI — CHASSIS, greyed modes, CG takeover

**Files:**
- Modify: `index.html` — every remaining `useRideHeightCG` travel gate (CHASSIS block, `SECTION_FIELDS` `live:` rules for `chassis.rideHeightF/R`, `chassis.cgHeight`, `ride.stiffMode`; `bottomGStep`'s `live`; `sagAvail`; `gAvail`; the RIDE panel toggle and slider; BUMP MODE LANDING button and Drop; EQUAL CATCH; Catch row; `visBottomAnswer`; `entrySummary`; `visGuideShown`'s need, renamed `cg` → `rh` in `TUTORIALS.visuals`); the CG sync effect; ride height field `onChange`.
- Test: `tests/tests-sections.js`, `tests/tests-ride.js`, `tests/browser/smoke.mjs`.

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces (behaviour):
  - Ride Height F/R always shown (INT/PRO CHASSIS), empty with placeholder `not set` when `null`. Blank → `null`; a number → clamped metres.
  - CG source buttons: ESTIMATE (label stays RIDE HEIGHT) greyed when `!hasRideHeights(ch)`. CG Height field shown whenever `!(ch.useRideHeightCG && hasRideHeights(ch))`.
  - CG sync effect writes `cgHeight` only when `ch.useRideHeightCG && hasRideHeights(ch) && !ch.cgHeightSet`. Typing CG sets `cgHeightSet:true`. Clicking ESTIMATE sets `useRideHeightCG:true, cgHeightSet:false`. Entering ride heights (not set → set) when `cgHeightSet` is true sets `useRideHeightCG:false`.
  - Clearing a ride height in LANDING first seeds `fe.bumpZeta = seedKeep(bumpAnchorOf(physics,tune,ch))`; in SHARED first seeds `fe.rearHzMult` from `holdHzMult` so the dormant fallback prints the same springs.
  - Greyed controls keep their place, `disabled`, title `Enter ride heights in CHASSIS`.

- [ ] **Step 1: Write the failing tests**

```js
// tests-sections.js
assertEq('ride height fields live in every CG source', liveOf('chassis.rideHeightF',{ch:{useRideHeightCG:false}}), true);
assertEq('stiffness mode needs ride heights', liveOf('ride.stiffMode',{ch:{useRideHeightCG:true,rideHeightF:null,rideHeightR:null}}), false);
// tests-ride.js (pure pieces: bottomGStep live, the clear-time seeds)
assertEq('clear and re-enter keeps the printed tune', keyAfter(clear,reenter), keyBefore);
assertEq('blank is null, zero clamps', [parseRh(''),parseRh('0')], [null,0.0127]);
assertEq('entering ride heights keeps a typed CG', cgAfterEnteringRh({cgHeightSet:true,cgHeight:0.5}), 0.5);
```

Smoke test: add a step that clears both ride heights and checks the page renders with no error in every tier and game.

- [ ] **Step 2: Run to verify they fail.**
- [ ] **Step 3: Implement.** `grep -n useRideHeightCG index.html` afterwards: only CG-source uses remain (the toggle, the CG field, the sync effect, `cgEstMmOf`'s caller, migration).
- [ ] **Step 4: Run every suite, the smoke test, and check in a browser**: Horizon, Motorsport and BeamNG at INT and PRO — a fresh tune (all travel modes greyed, CG field at 450 mm), entering ride heights (estimate takes over), a typed CG then ride heights (CG kept, source MANUAL), clearing one ride height in LANDING and SHARED (no change in the printed tune).
- [ ] **Step 5: Commit** — `Ride height: always shown, greys out what needs it, never overwrites a set CG`.

---

### Task 6: Words — glossary, hints, guides, docs

**Files:**
- Modify: `index.html` glossary (`ride-height`, `cg-source`, `bottoming`, `bottom-g`, `landing`, `sag-vs-load`), the WILL IT BOTTOM OUT? line, BEG/INT/PRO guide steps that say "RIDE HEIGHT → CG" (grep `RIDE HEIGHT → CG` and `CG Height Source`); docs: SLIDERS, PHYSICS (gating paragraphs), VISUALS (gates), HINTS, TUTORIALS (`need` rename, step text), KNOWN_ISSUES (the CG/ride-height entry), HISTORY (one "Changed" entry), README if tier lists mention the gate.
- Test: `tests/tests-docs.js`.

- [ ] **Step 1:** `grep -rn "RIDE HEIGHT → CG\|CG Height Source RIDE HEIGHT\|useRideHeightCG" index.html docs/ README.md` and list each hit that describes the old gate.
- [ ] **Step 2:** Rewrite each to the new rule using the Global Constraints copy. The glossary `ride-height` entry says: travel left at rest, used whatever CG Height Source says, can be not set.
- [ ] **Step 3:** Run `node tests/tests-docs.js`. Expected `0 failed`.
- [ ] **Step 4: Commit** — `Docs: ride height is its own input`.

---

### Task 7: The BeamNG helper

**Files (in `../beamng-helper`, its own branch `sync/ride-height-decouple`):**
- Modify: `susposHelper/ui/modules/apps/SusposHelper/solver.js` (regenerated), `tests/solver.test.js` (grid gains a null-ride-height chassis and a v1 code in LANDING without 65/66), `tests/chassis-code.test.js` if it asserts codec version 1, `PLAN.md` (CG caveat: MANUAL no longer costs travel features; codes now version 2).

- [ ] **Step 1:** `cd .. && ./parity.sh --sync`; then `cd beamng-helper && npm test`. Expected: failures only where tests assert version 1 or default ride heights.
- [ ] **Step 2:** Update those assertions and add the two grid cases; `npm test` passes.
- [ ] **Step 3:** `cd .. && ./parity.sh`. Expected `PARITY OK`.
- [ ] **Step 4: Commit in the helper** — `solver.js: re-sync with susp-os ride height decoupling`. Open its PR noting "merge after the susp-os PR".
