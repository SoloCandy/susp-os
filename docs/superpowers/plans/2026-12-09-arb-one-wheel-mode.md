# Plan — ARB Stiffness Mode **1-WHEEL %** (one-wheel coupling cap)

**Status: done**, merged in SoloCandy/susp-os#66.

## Context

ARB sizing is two-stage: a Stiffness Mode (`fe.arbMode`: `auto`/`basic`/`roll`/`share`/`man`)
sets the bar budget B (`rsAbBudget` in `computeTune`), and a Balance Mode (`fe.arbBalMode`) splits it
into the rear fraction `rF`. All four sizing modes price the bar in roll only. A bar also couples the two
wheels of an axle: you can't see it in heave, but it adds rate to single-wheel bump. On rally gravel that
coupling decides bar stiffness, and today users fake it with negative AUTO offsets. The new mode prices
the bar in single-wheel bump, as a **cap** on B, and shows the roll consequence next to it.

## Verification of the brief's claims (code and docs win)

- **The derivation holds, with no factor-of-2 problem.** `axleRollStiffness(hz,m,t) = (2πf)²·m·t²/2`
  (index.html, beside `rollMomentOf`), so the springs' wheel rate is `2·rsSp/t²`. For a bar of roll stiffness
  rsAb, the wheel rate in roll is `2·rsAb/t²`, which is the "linear rate" `snapArb`/`arbOut` already print for
  BeamNG (`2*rs/(track²)`). One wheel moving z twists the bar through half the roll differential, which adds
  `rsAb/t²`. So **r = rsAb/(2·rsSp)** per axle, and `Hz₁ = Hz·√(1+r)`. ✔
  Implementation note: do **not** reuse the BeamNG linear rate as the "bar's one-wheel rate". It's 2× that.
- **The calibration holds exactly.** With the bars in the springs' proportion, `r = s/(2(1−s))`. s = 15% gives
  r = 0.0882 (one-wheel Hz +4.3%), and s = 40% gives r = 0.3333 (+15.5%). ✔ Fixtures exist (`tests/fixtures/auto-golden.json`
  cars), so this becomes a numeric test (pre-click, so quantisation can't blur it).
- **r = 0.50 ⇔ rsAb = rsSp on the binding axle.** That's the same "bars ≤ half the roll stiffness" ceiling as
  `AUTO_SHARE_MAX` and `autoReachBudget`. That's the argument for the brief's 0–50% range.
- **BeamNG: no unit leak.** In physical modes `rsAbF = arbF` is wheel-referred roll stiffness in N·m/rad,
  and `rsSp` comes from wheel Hz in the same frame. ARB Motion Ratio and JBEAM ADJUST enter only at the output
  (`arbOut`/`arbOutAx`) and at MAN entry, never inside `computeTune`'s `rsAb`. So r is unit-free in all three
  games. Only Forza has `arbClickRsOf` (the click scale), and it's used only for the floor check.
- **Codec precedent checked.** `CODEC_VERSION = 4`, which PR #65 bumped because AUTO's *meaning* changed and
  old codes needed converting (`legacyAutoOffset`). Nothing converts here, so **no version bump**. Unknown
  field ids are skipped on decode, and `sanitizeTune` repairs an absent `arbWheelMan` to its default. Highest
  live id is 125, retired ids are 45, 64, 70, 71 and 84, so **126 is free** (re-confirm against
  `CODEC_LEGACY_FE` at implementation). The mode itself is a new enum index (6) in the *existing* id 15 `arbMode`, so it adds no
  storage. Stale-tab caveat: an already-open old build decodes index 6 as `undefined`, and sanitize turns
  that into AUTO, a silent fallback. That goes in CODEC.md.
- **BOTTOM G's precedent:** gated `uiMode!=='beginner'`, so INT/PRO, which matches the brief.

## Holes in the design, and how the plan closes them

1. **The Forza 1-click floor can beat the cap.** At r = 0.05 on a light car, `arbClickRsOf(ch,axle)` can exceed
   `2r·rsSp`. Then the cap can't be met at any budget. Like SHARE's `shareClamped`: report the achieved per-axle r
   and flag **FLOOR**. The slider line shows the floor r.
2. **Clicks and grid break the cap by half a step.** Rounding in `clk()`, the floor/ceiling pin re-solve and
   BeamNG's `snapArb` all run after the budget. The cap holds on the pre-click budget, and the flag uses the
   `arbShareTol` half-step tolerance.
3. **"Largest B" isn't a bisection in every Balance Mode.** Under NEUTRAL CANCEL with ARB Bias, one bar's
   stiffness can fall as B grows (slope `nf0 − bias`), so the feasible set need not be [0, Bmax].
   Definition: **B_cap = sup{B : every B′ ≤ B keeps both axles under the cap}** (the first crossing). The search
   domain is bounded, because `rsAbF + rsAbR = B` ⇒ `B ≤ 2r·rsSp`.
4. **The cap needs the split as a function of B.** Today the split is inline in `computeTune`, interleaved
   with the AUTO budget expansions. It gets extracted into one pure function (step 2), guarded by goldens
   taken before the refactor.
5. **"One-wheel Hz" is an index, not a mode frequency.** It assumes the body is held, the other wheel is
   grounded and the tyre is ignored (SUSP.OS's ride Hz convention). The glossary and PHYSICS.md say so.
6. **Several ternaries default to AUTO.** Example: `simUtil`'s `sh=arbMode==='share'?…:autoSh` would silently
   treat `'wheel'` as AUTO. Every `arbMode` branch (127 references) gets audited, and the three budget simulators branch explicitly.

## Design decisions

| Item | Decision |
|---|---|
| UI name | Button **1-WHEEL %**; control and glossary term **One-Wheel Coupling**. It fits `AUTO · BASIC · ROLL ° · SHARE % · MAN`. I avoided "BUMP", which the damper modes own (BUMP RATIO / BUMP BALANCE / BUMP ζ) |
| Storage | `fe.arbMode='wheel'` (`ARB_MODE_ENC.wheel=6`), `fe.arbWheelMan` = r in % (id 126) |
| Range / step / default | 0–50%, step 0.5 (as SHARE). **Default 10%**: the street-tune value (r ≈ 0.09) and the top of the gravel band, so a fresh tune here lands near the other modes' output. Switches seed from the car, so the default only reaches fresh or repaired tunes |
| Tiers / games | INT + PRO (`uiMode!=='beginner'`, like BOTTOM G's). All three games |
| Budget | The largest first-crossing B under the active Balance Mode with `rsAbF ≤ 2r·rsSpF`, `rsAbR ≤ 2r·rsSpR`. The readout names the binding axle: FRONT, REAR, or BOTH (EQUAL ROLL with bias 0 binds both; the split the brief rejects as a sizing shows up only when the user picks it as the Balance Mode) |
| Readouts (under slider) | `roll share 12.4% · binds FRONT` and `1-wheel Hz F 2.41 (+4.9%) · R 2.63 (+3.1%)`, from the **achieved** post-click per-axle r on `fHz`/`effectiveRHz`. FLOOR note when the floor beats the cap |
| ARB card header | Names the mode `1-WHEEL 10%`, like the others |

### Required interactions

- **Balance Target growth (MECH / CO-SOLVE): the cap is a hard ceiling.** B_cap is already the largest budget
  the cap allows, and the `autoReachBudget` growth stays AUTO-only, so nothing grows past it. MECH reaches the
  target iff `B_cap ≥ bReq`, where `bReq = max(rsSpR/K − rsSpF, K·rsSpF − rsSpR)`. On a miss, `mechReachNote` gains a clause
  naming the cap, like the existing floor/ceiling notes: *"The one-wheel cap holds the bars: raise 1-WHEEL % to
  N% to reach it."* N is the binding-axle r at `bReq·1.01`. If N > 50: *"…beyond 1-WHEEL %'s range; the
  springs are the lever."* The ceiling cause (`atCeil`) takes precedence, unchanged.
  For CO-SOLVE, `resolveCoSolveSpringShare`'s `simUtil` computes the capped budget per candidate `rsSpRs` (the
  rear cap moves with the rear springs), so Auto Spring Share and `computeTune` stay in agreement.
  NEUTRAL CANCEL's expansion stays AUTO-only, and `cancelOutOfReach` under this mode names the cap.
- **r = 0** returns B = 0 *before* `if(!physUnits&&arbMode!=='man'&&rsAbBudget<=0&&rsSp>0) rsAbBudget=rsSp*1e-6;`.
  Forza takes the vanishing-budget path and BeamNG keeps 0 (the MECH block's `rsAbBudget>0||arbMode==='auto'`
  guard skips it, as for SHARE 0%). It's tested as identical to SHARE 0%.
- **Mode-switch seed: use the max of the two axles' r** (which is the binding value; under the cap they're
  the same thing). Per axle, `r = rsAb/(2·rsSp)` comes from the *tune in force* in the `switchSeed` sense: the
  pre-click split of `tune.arbBudget` (expose the pre-click `rF` on the tune beside `arbBudget`). Under MAN it
  comes from `rsAbF`/`rsAbR` as today. Why max: at r = max the higher-r axle sits exactly on its cap and
  the other is under it, so `B_cap = B` and the printed tune holds. Min would make B_cap < B whenever the r's
  differ, and the switch would always shrink the bars. Holds exactly when both bars are non-decreasing in B on
  [0, B], which is every case except NEUTRAL CANCEL with a bias against the springs, and MAN (whose bars
  aren't a split). Those, and seeds above 50%, fall to `hold()`'s nearest landing and are added to
  KNOWN_ISSUES's switch list. Switches *out* of the mode read `tune.arbBudget` as before.

## Persistence and goldens (change protocol)

**Verified: no existing printed tune can move.** The new code runs only on `arbMode==='wheel'`, which no
code, save or preset can produce today: `ARB_MODE_DEC` has no index 6, and `sanitizeTune` maps unknowns to
the default. The one risk is the split refactor, so the goldens go first: commit 1 adds a snapshot golden of
`solveTune`'s ARB outputs (`arbF, arbR, arbBudget, mechBalance, rollDeg`, printed key) across the
golden cars × every Stiffness Mode × every Balance Mode × 3 games × ARB Bias {−30, 0, 30}, generated from
`main`. It and the existing `auto-golden.json`/`travel-golden.json` must stay bit-identical through every later
commit. Old codes and saves carry neither field, so nothing converts, and `arbWheelMan` repairs to 10.

## Implementation steps

Repos: susp-os on branch `feature/arb-one-wheel`, then the helper (rule 1). Pushing needs `add_repo`
(push) for SoloCandy/susp-os. Spec and plan get written first to `docs/superpowers/specs|plans/2026-12-09-arb-one-wheel-mode.md`.

1. **Goldens first** (above), plus `tests/tests-wheel.js` scaffolding that slices index.html like `tests-balance.js`.
2. **Extract the split:** `arbSplitOf(B, ctx) → {rF, cancelOutOfReach}` holds the WEIGHT/CHASSIS/EQUAL ROLL/
   CANCEL/MECH formulas. The AUTO budget expansions stay in the caller, because they change B, not the split. Place it before
   `computeTune`, inside the helper's REGION 1 (`// ── colour meanings ──` … `const arbRowMeta=`). The goldens stay green.
3. **`arbCapBudget(r, rsSpF, rsSpR, splitOf) → {B, bind}`** sits beside `autoReachBudget`. Fixed-split modes use
   the closed form `B = 2r·min(rsSpF/(1−rF), rsSpR/rF)`. Otherwise it scans [0, 2r·rsSp] (64 steps) and bisects the first failing interval.
4. **Wire it into the solvers:** the `computeTune` budget branch (and the returned tune gets the binding axle,
   per-axle achieved r, one-wheel Hz, FLOOR flag and pre-click rF), `simUtil` (MECH closed form), and
   `feelToPhysics.shareOf` (closed form with `barRear`). Audit every `arbMode` ternary (hole 6).
5. **Codec / sanitize:** add the ENC/DEC index 6, the `CODEC_FIELDS` id 126, a `sanitizeTune` clamp 0–50 with
   default `DEF_FE.arbWheelMan=10`, and the `ARB_MODE_DEC.includes` check (it then accepts `'wheel'`).
6. **UI:** add the seg button and `Hide id="arb.wheel"` Field with readouts, the section-registry row
   (`live: fe.arbMode==='wheel'`), the `'arb.mode'` option and description, the arb section copy fields, the card
   header label and FLOOR flag, `switchSeed` case `arb.wheel`, and the `mechReachNote` and CANCEL clauses.
7. **Helper:** run `./parity.sh --sync` and commit the regenerated `solver.js` on a helper branch. `EXPORTS`
   doesn't change, because the new functions are reached through `solveTune`. The helper's own code has no
   `arbMode` references. A `PLAN.md` line goes in if its in-game UI should later offer the mode.

## Docs and guides

- **PHYSICS.md:** a new section "ARB 1-WHEEL: one-wheel coupling" beside "ARB AUTO: natural roll" with the
  derivation, the √(1+r) reading, the first-crossing rule, the floor/tolerance, and the honest limit: *the
  model prices coupling as a rate ratio and does not model surface grip, so r is a budget, not a surface
  prediction.* Plus a row in "Mode-switch seeds".
- **Glossary:** a new `one-wheel-coupling` term (what r is, √(1+r), the limit), the `stiffness-mode` definition's
  mode list, and a short hint. **SLIDERS.md** row with `<!--@range fe.arbWheelMan-->`. **CODEC.md** gets id 126,
  enum 6, no bump, the stale-tab note. **HINTS.md**, **KNOWN_ISSUES.md** (index-not-mode, seed > 50%, CANCEL
  + bias seed, floor), **HISTORY.md**, **CODE_MAP.md** (new pure entry points), **README** tier list. I'll grep
  "AUTO, BASIC, ROLL °, SHARE %" across docs and the glossary to find every list.
- **Guides:** no new tutorial step. The INT ARB step's body (it lists the modes: "AUTO, BASIC, ROLL °, SHARE %
  or MAN") gets the mode added, with a TUTORIALS.md text update. Everything else ships in the manual
  surfaces (glossary, hints, PHYSICS).

## Tests (`tests/tests-wheel.js`, each written before its code)

- Goldens bit-identical (existing modes unchanged).
- Per-axle r computed from the solved `rsAbF/rsSpF`, `rsAbR/rsSpR`. Calibration on the golden cars: EQUAL ROLL
  with SHARE 15%/40% gives r = 0.0882/0.3333.
- Cap binding on each axle in turn: cases where FRONT binds, REAR binds and BOTH bind. At B_cap both axles are
  under the cap, and `B_cap·1.001` breaks the reported one. The closed form matches the scan. B_cap is non-decreasing in r.
- r = 0 gives budget 0, then output identical to SHARE 0% (all Balance Modes × games).
- MECH/CO-SOLVE: the budget never exceeds the cap (growth stopped). The target is reached iff r ≥ N. The warning
  names the cap and N. `simUtil`'s budget equals `computeTune`'s.
- Seed round-trip: AUTO/SHARE/ROLL/BASIC → 1-WHEEL keeps `printedTuneKey` (seed ≤ 50, non-CANCEL-bias).
- Codec round-trip of `'wheel'` + id 126. An old code (no id 126) repairs to 10.
- Forza FLOOR flag fires exactly when `arbClickRsOf > 2r·rsSp` on the binding axle.

## Verification

```
cd susp-os && f=0; for t in tests/*.js; do node "$t" || { echo "FAILED: $t"; f=1; }; done; [ $f = 0 ]
node tests/tests-docs.js && node tests/browser/smoke.mjs
cd .. && ./parity.sh --sync && ./parity.sh      # report the verdict (manager rule 2)
```

Then a browser check (Playwright screenshots in INT/PRO, Horizon and BeamNG): AUTO → 1-WHEEL leaves the bars
unmoved; 5% on a light Forza car shows FLOOR; MECH with an unreachable target names the cap and N; the
readouts match hand-computed values. Then a susp-os PR (template checkboxes, `/code-review`) and a helper PR
with the regenerated `solver.js`.
