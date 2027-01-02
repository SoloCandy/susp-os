# SUSP.OS — Code Map

How `index.html` is organised, and — just as important — which code looks
dead but must not be removed.

The other docs in this folder describe the *domain* (physics, sliders, codec,
alignment). This one describes the *file*.

> No line numbers anywhere in this doc, deliberately — they go stale within a
> commit or two. Search by identifier instead.

---

## The file is one big `text/plain` script

`index.html` is not a normal script tag. The whole application lives in:

```html
<script id="app-source" type="text/plain"> … </script>
```

A small bootstrap at the end of the file reads that element's `textContent`,
runs it through `Babel.transform` (preset `react`, no plugins), and evaluates the result with indirect `eval` — indirect specifically so
errors stay catchable on iOS WebKit.

Two things about that compile are deliberate:

- **No `env` preset.** Every supported browser runs the modern syntax natively
  (`?.`, `??` and `??=` set the floor at Chrome 85 / Firefox 79 / Safari 14), and `env`
  took about 5 s of every load. Only JSX needs compiling.
- **`const`/`let` reach the browser as written.** Nothing turns them into `var`, so
  reading one above its declaration throws "Cannot access 'x' before initialization"
  instead of quietly yielding `undefined`: declare before you read. A module-level read
  blanks the page on load; a read in `App`'s render body, a dependency array or a
  `useMemo` body throws on the first render that reaches it, which the `ErrorBoundary`
  catches. A read inside a callback, effect or handler is fine as long as it runs after
  the declaration. `transform-block-scoping` used to hide these; see HISTORY.md before
  bringing it back.

**The compiled output is cached.** The bootstrap keeps one IndexedDB record
(database `susp-os-boot`, see [PERSISTENCE.md](PERSISTENCE.md)) holding the compiled
code beside the exact source and settings it came from, and runs it without Babel when
both still match. `babel.min.js` (~3 MB) is no longer a `<head>` script: it is injected
only on a miss — the first visit, and the first after a push that changes `#app-source`,
the Babel version or `OPTS`. A miss compiles, runs, and only then writes the record, so
a source that throws is never cached. Any IndexedDB failure is a miss, and a read that
hasn't answered in 1.5 s is treated as one.

**CDN scripts are hash-pinned.** React, ReactDOM and the injected Babel script all
carry an `integrity` hash (SHA-384) with `crossorigin="anonymous"`, so a CDN serving
different bytes is refused rather than run. `BABEL_SRI` is part of the cache key, so
a compile cached before the check existed is redone once. **Bumping a version means
replacing its hash** — hash the new file (`openssl dgst -sha384 -binary f | openssl
base64 -A`), ideally from two CDNs, or the app stops loading.

This is why there is no build step, and it shapes how failures appear:

| Failure | What the user sees |
|---|---|
| Cache miss and the Babel script can't load (offline, CDN blocked, hash mismatch) | `#pre-load` shows "Babel failed to load" |
| React or ReactDOM fails to load (including a hash mismatch) | `#pre-load` shows "Runtime error" (`React is not defined`) |
| Babel can't parse the source (JSX/syntax error) | `#pre-load` shows "Babel compilation failed" + the message |
| Source parses but throws while evaluating | `#pre-load` shows "Runtime error" + the message |
| React renders but a component throws | `ErrorBoundary` renders "SUSP.OS — Failed to load" |
| All good | `#pre-load` is hidden and empty |

Two consequences worth knowing when editing:

- A syntax error blanks the whole page. `#pre-load` is the first thing to
  check when the app won't load.
- You can compile-check the app from the browser console without rendering it:
  `await compileAppSource()` compiles `#app-source` with the bootstrap's own settings,
  loading Babel first when this load was a cache hit, and rejects on a syntax error.
  That is the cheapest gate available, and since CI runs only the Node suites (none of
  which compiles the JSX) and there is no linter, it is worth using after any JSX edit. A cache hit never needs Babel, so `Babel` itself is
  undefined after one.

---

## Region order

The source runs top to bottom in this order:

0. **Colour meanings** — first in `#app-source`, under the `── colour meanings ──` banner:
   `C_OS`, `C_US`, `C_WARN`, `C_ERR`, `C_GOOD`, `C_TAG`, `CAT_RAMP`, `LANE`, `T_MUTED`,
   `T_FAINT`, `SLI_FILL`. They come first because module-scope tables below them
   (`HZ_BAND_COLS`, `diffCtx`) read them at load. What each means is in
   [VISUALS.md](VISUALS.md); colour a value by its meaning through these, not a hex.
   The suites that slice `index.html` load this block first (up to `const KG_TO_LB=`), since
   their other slices read it; a new top-level constant that sliced code reads needs the same.
1. **Calibration constants and limits** — `DAMPING_CALIBRATION`,
   `TIRE_LOAD_SENS`, `MECH_BAL_GAIN`, `WIDTH_GRIP_EXP`, `TIRE_MECH_SCALE`,
   `MECH_BALANCE_TARGET`, `ARB_RS_SCALE`, `HZ_MIN`/`HZ_MAX`, `GAME_LIMITS`,
   `BRAKE_BIAS_SCALE`, `DIFF_BIAS_SCALE`, plus `PHYS_SNAP` and its helpers
   (`roundTo`, `mrDiv`, `snapPhys`) — the physical-unit slider grid, which lives
   up here rather than beside the output helpers because `computeTune` snaps to
   it before deriving the physics it reports. Changing any of these retunes the
   whole app; [PHYSICS.md](PHYSICS.md) carries the calibration table.
2. **Pure physics** — no React, no state, safe to lift out (see below). It ends
   with the retired Vehicle DNA core, kept as a converter, under `── DNA converter (retired DNA) ──`.
3. **Defaults and presets** — `DEF_CH`, `DEF_FE`, `DEF_DR` (alignment included), `migrateLegacyAl`,
   `PRESET_SAVES`, `LEGACY_PRESET_SAVES_V9`, `PRESET_DESC`, `presetExitOf`, `BUILD_PRESET_MAP`, then the
   Beginner panel's mappings (`buildPresetOf`, `begDampV`/`begDampZ`, `begBalMult`, `BEG_LOCK`,
   `begLockChanges`, `begLockFe`), then `DNA_ARCHETYPES`.
4. **Persistence primitives** — `mergeDefaults`, `usePersist`, then `GITHUB_MARK`, `LIVE_URL`,
   `DOWNLOAD_URL`, `appSourceOf` and `useDeployCheck` under a `── Deploy check ──`
   banner, then the undo / redo core
   `makeHistory` under its own `── Undo / redo history ──` banner (pure, no React), then the
   garage: the v2 entry model (`── GARAGE entry model ──`: `kindOf`, `migrateEntry`,
   `normalizeEntry`, `unifyLegacy`, `parseBackupV2`), kept as the migration source, and the
   car-folder garage (`── GARAGE folders ──`: `GARAGE_V3_KEY`, `normalizeRecord`,
   `migrateGarageV2`, `uniqueIds`, `parseBackup`, `freshId`, `arrivingIn`, `garageReduce`,
   `carEdited`, `buildLoadMode`, `buildAsCode`, `recordCode`, `importAsRecords`,
   `GARAGE_GROUPS`, `garageGroupOf`, `backupOf`, `restoreInto`, `samePayload`, `mergeInto`), all
   pure; then `autoTagsOf`. App holds the records and `currentCarId` and changes them only
   through `garageDo` → `garageReduce`.
5. **Shared components** — see the table below.
6. **Codec** — `CODEC_FIELDS`, `encodeTune`, `decodeTune`, `sanitizeTune`.
7. **Tutorial and glossary content** — the `TUTORIALS` object, then `GLOSSARY` and its
   helpers (`GLOSSARY_BY_ID`, `glossaryLabel`, `glossaryBridge`), the shared hint strings
   `HINT_LAYOUT` / `HINT_BUILD_TYPE`, then `TutorialPanel`. Tutorials are documented in
   [TUTORIALS.md](TUTORIALS.md); the glossary under [Glossary and hints](#glossary-and-hints).
   `GlossaryModal` and its tier helpers sit earlier, with the shared components.
8. **`App()`** — all remaining state, the derived `useMemo` chain, and the
   entire sidebar + output JSX.
9. **Bootstrap** — the compile-cache/Babel/eval block described above. It sits outside
   `#app-source`, so the deploy check never sees a change to it (see
   [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

### Pure physics entry points

These are pure functions of their arguments, in dependency order:

```
resolveFeEffective(ch, fe, build, ph)  → resolves the stored Balance Target (NATURAL /
                                         RANGE / GRIP / PHASE / MANUAL) into the absolute
                                         target (App's feEffective)
feelToPhysics(ch, fe)                  → resolves feel settings into physics
                                         (front/rear Hz, ζ per axle, ARB mode…)
computeTune(ch, physics, gameMode)     → springs, dampers, ARBs, balance
solveTune(ch, feEffective, gameMode, build, ph)
                                       → feelToPhysics + computeTune, repeated in the
                                         target modes until the DISPLAYED balance
                                         meets the target; every caller goes through it.
                                         Returns the target it aimed at as `target`
                                         (RANGE's, GRIP's and PHASE's move with stiffness in Forza)
computeDiff(ch, fe, dr)                → differential locks (independent)
computeAlignment(ch, tune, layout, …)  → camber/toe/caster (auto 'corner', or 'terrain' with the
                                         Rest Camber: terrainWhyOf, no roll term), from the tune and the camber
                                         target (camberTargetOf: dr.alignCamberTarget, null =
                                         CAMBER_TARGET_BY_BUILD's for dr.alignBase, the baseline
                                         or the build applied)
                                         (each through alignRound, 0.1°, no band: alignOut
                                         holds it to the game's span, alignSpan). Also returns
                                         why (the terms each value sums, for the card hint) and
                                         roll (alignRollOf: the roll it aims at, RALLY/OFFROAD
                                         scaled by ALIGN_SURFACE_G; every dyn figure reads it)
                                         and auto. TERRAIN's Rest Camber: restTargetOf /
                                         restTargetDefOf (TERRAIN_REST_BY_BUILD)
alignModePatch(p, mode, autoOf, tier, gm) → the dr patch for the AUTO · TERRAIN · MANUAL control
                                         (App's setAlignMode): offsets kept between AUTOs, MANUAL
                                         translated against the AUTO picked
alignSuggestionOf / alignBaseState / alignBasePatch / alignOffsetsText
                                       → the build's suggestion: its values, whether it is the one
                                         applied, what a tap on the card's button writes, and its
                                         distance from the baseline in words
```

Balance Target helpers: `balTargetModeOf` (normalises the mode, legacy `'manual'` → NATURAL),
`balanceBandOf` (the Balance Guide RANGE band: the build's grip-margin band from
`BALANCE_BAND_MARGINS` carried to mech balance at a given K — the RANGE row, the target sliders'
zones, the Balance Guide's MOVE line and RANGE mode all read it; App holds one `balanceBand` at the tune's K), `balTargetAnchorOf` (the unclamped RANGE/GRIP/PHASE anchor at a given K — Balance Offset is
measured from it),
`balTargetAnchoredOf` (RANGE/GRIP/PHASE target at a given K: anchor + offset, clamped).
PHASE: `phaseInOf` (normalises the brake bias or ENTRY BRK target, drive split and EXIT Load
App hands in as `ph`; without `ph`, BRK 0 and the layout's own drive split), `idealDriveFOf` (the
traction-neutral drive split, which the recommended AWD split also starts from), `phaseRsOf` (the
roll-stiffness fraction the margins read from a tune), `exitSplitOf` (POWER SPLIT's SOLVE EXIT:
the whole split whose DRIVE is nearest a target, solved in App and handed to `computeDiff` in
place of the stored split, PRO only and idle under PHASE), `phaseTermsAt` (BRK and
DRIVE at a split — `phaseMargins` reads it too, so the target balances the figures the panel
shows), `phaseMidOf`, `gripMarginSplitOf` (the split at a given grip margin), `phaseSplitOf`
(PHASE's split, a short fixed point with a one-entry memo) and `phaseNeutralOf`, which carries it
into display space through `splitDisplayOf` exactly as `gripNeutralOf` does. `awdCenterOf` is
the AWD centre split `computeDiff` applies, shared so App's PHASE inputs can read it before the
diff exists (`awdCenterOf(ch, dr, gm)`); on a Sport diff it is `SPORT_AWD_CENTER`, a stand-in, whatever split is stored. `recommendedCenterOf` is the recommended split and its parts. AUTO stores its split as a nudge from it (`dr.diffCenterOfs`): `autoCenterOf` applies REC plus the nudge, `centerOfsFor` turns a rear % into a nudge, `drCenterOfsOn` converts a record from before the field. **`diffCenterOfs` null stays on purpose**: it marks such a record (a build-only garage entry, an old code before `mergeTune`), and AUTO then applies its absolute `diffCenter`, so a path that misses a conversion can never move a split. `splitRecLabel` names the distance for POWER SPLIT's readout and the output's tag. `diffTypeOf` is
the diff type the game applies (`DIFF_TYPES_BY_GAME`); `computeDiff`, `diffView`, the DRIVETRAIN
controls, the garage chips, `measureDNA` and the hide-item gates read it, never `dr.diffType`
directly, so a Motorsport or BeamNG tune never acts on a stored Horizon type. App builds `phaseIn` ahead of the solve from nothing the tune decides, and passes it
to `resolveFeEffective`/`solveTune` only while PHASE is the mode (`phaseInLive`).

Supporting: `rsToHz`/`hzToRs`, `flatRideRearHz`, `flatRideSharedHz`,
`solveSpring`, `solveDampRaw`, `settleZetas`/`forceZetas`/`balModeZetas`
(Damping Balance Mode's front/rear split — `balModeZetas` is the by-mode
dispatcher; `splitDampZetas` wraps it with STANDARD's 2^(bias/50) ratio and the clamp, `dampBiasShort` beside it flags a SYNC/HYBRID split held at critical damping short of its bias, `leastRockB` finds LEAST ROCK's place from the bump and delay `leastOf` gives it,
`floorDampPair`, which lifts both axles together off the 1% floor (`DAMP_ZETA_FLOOR`, every ζ setting's, LANDING's included) so the split survives,
and is called once per stroke: the rebound anchor, then the bump anchor unless RATIO
bump on SAME just scales the rebound pair. `ownBumpBalMode` resolves BUMP BALANCE,
null for SAME and for EQUAL CATCH outside LANDING; `catchZetas` is EQUAL CATCH's per-axle
landing solve, used in place of `splitDampZetas` for bump, with the floor kept in drops at the game's own
softest bump, `catchFloorOf`), `damperMetrics`
(the DAMPERS table's per-axle readings off a tune's final ζ and Hz: rebound/bump ζ, settle, force share,
bump settle and bump force, roll ζ, catch — one source, so any other readout of what a balance mode
equalises quotes the table's figures) with `damperTargets` (which of those keys Damping Balance Mode and
an own BUMP BALANCE equalise — the table's highlighted rows), `peakCompressionFactor`/`landingTravel`/
`landingCatchDrop`/`landingBumpZeta`/`landingRef`/`clampLandingPct`/`landingSeedPct` (BUMP MODE → LANDING: the drop-height
solve and the per-axle Catch figure; `landingSeedPct` is the drop a bump catches, the LANDING
button's seed; `bumpAnchorOf` / `seedKeep` are the anchor
the solve split and the 0.001 rounding every BUMP MODE button seeds with (`bumpModeSeed`; `bumpBaseOf` is the rebound anchor BUMP RATIO is a % of, on the solved rear Hz under MANUAL rebound); `BUMP_STOP_ZONE` is the travel kept clear, shared with the SAG
chart's shading — see PHYSICS.md "LANDING bump mode"), `bottomGOf`/`hzOfBottomG` (the g that bottoms an axle from rest, and its inverse: BOTTOM G's, the SAG chart, the garage chips and SOLVED SPLIT all read these), `sagLinesOf` (the SAG vs LOAD chart's per-axle lines), `bottomRiskOf`/`visBottomAnswer` (WILL IT BOTTOM OUT?'s grades and answer), `legacyLandingPct`/`migrateFeTargets` (convert a pre-v3 BOTTOM G's or LANDING target to the static model, so the tune it printed stays put; `decodeTune`, `repairFe`, `migrateEntry` and `buildFeOnLoad` call them, `storedCh` gives `repairFe` the chassis), `cornerMasses`,
`rollCenterHeight`, `axleRollStiffness` (one axle's spring roll stiffness from
its Hz — unrelated to `hzToRs`, the legacy Ride Stiffness slider mapping),
`rollMomentOf`, `clampBalTarget` (the Balance Target's stored `BAL_TARGET_MIN..BAL_TARGET_MAX` band, 0.05..0.95, which the Balance Guide strip spans under SHOW FULL — by default it zooms to its markers, see `guideFull`; its controls step and round by `BAL_TARGET_STEP`, 0.005, through `roundBalStep`;
`sanitizeTune` clamps the stored DELTA instead), `clampHz` (the HZ_MIN..HZ_MAX band — callers that also
REPORT a clamp still test their own raw value), `wheelStepOf` (one FeelSlider wheel
notch — it steps from the slider's bound value, which is why every slider binds the value
it stores), `hasBalTargetSolve` (is anything
solving toward the Balance Target — ARB balance mode MECH/CO-SOLVE, or Rear Hz
Mode MECH even under MAN ARB; under MANUAL springs only ARB balance MECH), `mechSpringSplit` (RIDE BALANCE MECH outside CO-SOLVE: the target
conversion, WEIGHT/CHASSIS bar dilution and the bisected spring Hz ratio both Ride Reference paths of
`feelToPhysics` share; MAN ARB's closed-form solves stay per path, and read the bars through
`manArbRsOf`), `neutralCancelOf` (NEUTRAL CANCEL as the bars run it, MAN excluded; App hides RIDE BALANCE MECH under it and its `dropHzMech` carries a stored MECH to MULTIPLIER), `autoReachBudget` (AUTO's bar budget grown to reach a MECH/CO-SOLVE target; `computeTune` and
`resolveCoSolveSpringShare` both call it, so Auto Spring Share judges the budget the tune gets), `arbSplitOf` (every Balance Mode's front/rear split of a bar budget, from `computeTune`'s `arbSplit` context: the one copy, which `computeTune` reads at its final budget and `arbCapBudget` at each budget it tries), `arbCapBudget` (ARB Stiffness 1-WHEEL %'s budget: the largest first-crossing B whose split keeps each axle's bar at or under 2r × its springs' roll stiffness, and the binding axle; `computeTune`, CO-SOLVE's `simUtil` and `feelToPhysics`'s `shareOf` all call it) and `wheelCouplingOf` (one axle's r = rsAb/(2·rsSp), read into `tune.arbWheel` in every mode),
`manArbIn` / `manArbRsOf` (MAN's typed bars clamped as `computeTune` reads them,
and as roll stiffness), `crossArbUnits` (carries MAN bars across a click/physical game-mode
change; the game-mode selector and `mergeTune`'s SPRINGS-without-ARB case call it), `crossDampUnits` (the same for
MANUAL dampers, called beside it), `heldFeValues` (what HOLD puts back over a load, MANUAL dampers in the units of the game it
ends in; `holdWrite` and `matchCode` call it), `repairManual` (a MANUAL mode without both values back to its default),
`dampBiasFor` (the unrounded bias giving a front/rear ζ split under a Balance Mode; `matchDampBias` rounds it), `sameBumpBias` (the Bump Bias a BUMP BALANCE click out of SAME starts from), `holdBump` (the search it and `bumpModeSeed` share under MANUAL rebound: the value that leaves the printed bumps least out), `nudgeSeed` (the nearest value that holds a printed tune, for that search and for the switch into MANUAL rebound), `manualExact` /
`manualEquivalents` (a MANUAL tune's nearest HZ, CHARACTER and BUMP RATIO values, unrounded and to 0.001; `encodeTune` sends the
rounded ones for older versions), `manualOf` (MANUAL springs, rebound
and bump as typed pairs, or `null`: the one test for "is MANUAL on", so never compare a mode with `'man'` instead), `manSpringAt` / `manDampAt` (a game menu value
to what a MANUAL field stores, the inverses of `springOutAx` / `dampOut`; the sidebar's `manBoxes` writes through them),
`manOutAx` (one stored value as its box and the output print it, held as `manualOf` holds it), `manPairText` (a typed pair as the output prints it: every header, summary and garage line that names one), `manRefHz` (the Hz
typed springs give on a chassis, for the garage's chip and summary),
`hzOfSpring` (a wheel rate's Hz), `refZeta` (the anchor ζ a typed pair amounts to on a Ride Reference), `bumpLikeRebound` / `bumpOfRebound`
(bump under MANUAL rebound; `feelToPhysics` and `computeTune` both call them), `tyreWidths` / `tireCorrOf` (section widths with the 265 mm
fallback, and the tyre-width mech-balance correction), `arbScaleOf(ch, axle)` (one axle's ARB click scale: MEASURE ARB's value — the rear's own when
`measuredArbClickR` is set — or `ARB_RS_SCALE`), `arbClickRsOf(ch, axle)` (that scale times the axle's
track²: every click↔roll-stiffness conversion goes through it), `arbScaleSplit` / `fmtArbScale` (whether
the stored scale is a front/rear pair, and how the card prints it), `arbScaleStale` (true when a measured scale's recorded MEAS. NAT BAL or Hz no longer matches the chassis, or `arbTyreStale`: the car's tyre has moved more than `TYRE_HZ_STALE_TOL` from `measuredArbTyreHz` — drives the ARB SCALE SETUP card's and sidebar's RE-MEASURE flags), `arbProbesOf` (step 2's four bar setups),
`arbProbeBalOf` (the display model a step 2 reading is compared against, as a function of front
and rear scale), `fitArbScales` (step 2's fit: one shared scale when one explains every reading
within rounding, else a front/rear pair, with per-reading residuals and a misfit flag),
`arbReadReachable` (whether any pair could produce a reading — the CHECK marker), `solveArbScale`
(the one-reading, one-scale bisection on the same model), `natGeomOf` (the track-width/corner-mass estimate on its own — the solvers' model
roll-stiffness natural, and the shared term in the two below), `natRsOf` / `natDisplayOf` /
`natDisplayModelOf` / `measuredNatBalOf` (natural balance in roll-stiffness space and in display
space, the model's display prediction, and the clamped reading — there is deliberately no
unqualified "natural" function; see [PHYSICS.md](PHYSICS.md)), `natOffsetOf` (MEASURE NAT BAL's gap from the
geometric estimate with the tyre term taken out — 0 when not measuring; the one
definition all four solve sites use), `natBalRefOf` / `natBalStale` (the model's own prediction
at the moment a reading was taken, and whether it has since moved by at least `NAT_BAL_STALE_TOL`
— the step-1 counterpart to `arbScaleStale`; note `natDisplayOf` returns a reading
*verbatim* (or SPRING SPLITS' refined one) and never consults the chassis, which is exactly why the guard is needed), `tyreRollStiffness` / `inSeries` / `displayRsBalance` (the
tyre-series balance Forza displays — `computeTune`'s `mechBalance` and MEASURE ARB — at the car's own tyre, `tyreHzOf`; `displayRsBalanceAt` takes the tyre Hz explicitly and is what the tyre fit calls, since asking the car would ask the fit), `tyreFitOf` / `tyreHzOf` / `fitTyreHz` / `tyreSplitBalOf` (SPRING SPLITS: the joint fit of a car's tyre Hz and a refined natural from the stored split readings, a posterior over a log-Hz grid with a 1σ and a range, memoised because `displayRsBalance` runs in every solve loop; a car with no splits returns before the memo, so the default path is two property reads — see [PHYSICS.md](PHYSICS.md#per-car-tyre-stiffness-spring-splits)), `splitBandOf` (where a split row's reading can land given the rest of step 1 — `fitTyreHz` called directly on the other rows, never through `tyreFitOf`, whose one-entry memo the full fit needs), `tyreSplitSdOf` (how tightly a set of split Hz pins the tyre), `normCdf` / `erfcNR` / `logSoftPos` (the fit's soft-edged window length), `measuredNatBalOf` (the reading, or the fit's refined natural when splits are measured — every natural anchor reads through it, so it all moves together), `displayNatOffsetOf` / `displayNatOffsetAt`
(MEASURE NAT BAL's offset for that display, anchored at the stored `measuredNatBalHz` on `natAnchorRsOf`'s setup — equal springs plus `MEASURE_BAR_CLICKS` per bar, since every reading is taken with the bars at 1; the `At` form takes the click scales and tyre explicitly, for the fits solving for them), `fitArbScalesStable` / `withArbScale` (step 2's fit iterated with SPRING SPLITS' tyre until the rounded scale stops moving — the two read each other through the 1-click bars — and the car as MEASURED stores a scale), `autoArbShare` (ARB Stiffness Mode AUTO's bar share of
total roll stiffness — one definition shared by `feelToPhysics`,
`resolveCoSolveSpringShare` and `computeTune`), `parseTyre` (memoised by string over
`parseTyreRaw` — it sits on the grip model's hot path; see [DNA.md](DNA.md)), `axleLatG` (each axle's lateral
capacity per unit of its own weight, optionally under braking or drive — the grip model's core),
`mechBalanceLLT`, `balanceFromRsBal`, `gripMargin` / `phaseMargins` / `ENTRY_G` / `EXIT_G` (PRO's
Handling Balance in grip-margin percent, by phase; see [FORMULAS.md](FORMULAS.md) "Phase margins"),
`loadTransferOf` (PRO's LOAD TRANSFER readout, from `latLoadTransfer`; see [FORMULAS.md](FORMULAS.md)),
`axleGrip` (`axleLatG`'s raw axle forces before the friction circle), `gripUseOf` (PRO's GRIP USE
prediction, by phase), `gripBrakeBiasOf` (BRAKES' GRIP Centre: the straight-line brake bias at which
both axles reach their limit together), `brakeRecOf` (BRAKES' REC Centre and the terms that build it,
the build's offset among them; App read it inline until it moved here to be sliced and pinned), `entryBrakeBiasFor` (BRAKES' ENTRY Centre: the bias that
puts ENTRY's BRK on a target) and `driveFrontOf` (the front axle's share of drive, shared with `phaseMargins`),
`gripNeutralSplitOf` (the roll-stiffness split at which the grip model reads neutral — the
reference `computeTune`'s `bChassis` measures from; see [FORMULAS.md](FORMULAS.md)),
`gripMarginSplitOf` (the split at which the grip margin reads a given value — PHASE's target
and the RANGE band's edges), `balanceBandMargins` / `BALANCE_BAND_MARGINS` (the RANGE band per
layout and build, in grip-margin percent) and `bandSplitOf` (`gripMarginSplitOf` for a band edge,
remembered per chassis object in a `WeakMap`, since RANGE mode reaches it on every solve),
`resolveArbBalTarget`, `gripNeutralOf` (grip-neutral mech
balance — what GRIP's Balance Offset and DNA's `balanceOffset` measure from; in a Forza mode it
depends on total roll stiffness, passed as `rollKOf(tune)`, and falls back to the MEASURE NAT BAL
probe springs without one), `rollKOf` (a tune's total roll stiffness, springs plus bars —
independent of the F/R split, which is why `solveTune` can aim GRIP at the neutral at each run's
own stiffness and return it as `target` without chasing itself),
`balanceEnvelope` (which fitted bounds the current tune sits outside, each flag
carrying a `hard` severity — feeds the PRO-only FIT? badge in the Handling Balance header; only a `hard` one raises the `model.fit` flag,
the only place the app says a figure is extrapolated; `hard:false` is an
unverified extrapolation of a fit, `hard:true` means the model has stopped
answering correctly; the flag words the two differently) and `cgEstMmOf`
(the unclamped ride-height CG estimate, `null` without both ride heights, shared by App's sync effect and the
envelope's saturation check so the clamp and the flag for hitting it cannot
disagree),
`computeOscillation`
(damped step response — sample points for the VISUALS DYNAMICS chart; pure,
takes Hz + rebound/bump ζ + a duration; exact, one closed-form `strokeOf` per half-cycle), `cycleResidual` (the DYNAMICS RIDE view's
CYCLE 2 readout: what one full cycle of that trace leaves, the closed form
`exp(−πζ/√(1−ζ²))` per stroke multiplied, rebound then bump, so it takes no Hz; null when
either stroke is ≥ 100%. The chart feeds it the same per-axle ζ it draws), `traceSettle` (the
±10%-band settle time of that trace, solved from the strokes; null past `DYN_WINDOW_MAX` —
shared by the DYNAMICS chart's dashed markers, the ride answer line and the DAMPERS table's
Settle-row MEAS hover so all quote the same number), `traceCross` (its first ride-height
crossing, the chart's ring), `dynWindowOf` (the chart's time window and tick step, from
`DYN_WINDOWS`), `bumpMphOf` / `bumpDelayOf` / `rockBackOf` (its BUMP view: the speed assumed, how late
the rear starts, passed to `computeOscillation` as `delay`, and the largest nose-down lean, over a fixed span),
`landingPeakOf` / `landingStrokeOf` / `landingWindowOf` / `landingTraceOf` (the LANDING chart
under WILL IT BOTTOM OUT?: an axle's peak as a fraction of its travel to the bump stops, from
`landingCatchDrop`; the closed-form bump stroke to that peak; the shared window; and the trace,
that stroke followed by `computeOscillation` scaled by the peak), `landingContactOf` (when and how fast an axle reaches its
stops), `landingDropOf` (the 100% test landing), `landingStopsOf` (the one judge of a landing) and `landingViewOf` (the test landing for both
ends, read by everything that shows it), `landingClipOf` (it as a clip, for the pill's car and the LANDING chart),
`resolveCoSolveSpringShare`
(CO-SOLVE's Auto Spring Share search) and `coSolveRearOf` (the rear Hz CO-SOLVE
solves for a front Hz, unclamped, from that search — `computeTune` clamps it into
`effectiveRHz`, and `feelToPhysics` bisects on it to honour a REAR or SHARED Ride
Reference, so the slider and the solve answer to one function), `rideRefSwitch`
(the RIDE REF. buttons' fe: re-anchors on the pre-snap Hz, solves the candidate,
and rehomes the Ride Balance mode when re-anchoring alone would move the car; `holdHzMult`
is the 0.0001 ratio grid it and `holdHzRatio` seed, rounded outward per `hzStopDir` when the
derived axle sits on a band stop), `switchSeed` (what a mode button writes: ARB BASIC / ROLL ° /
SHARE % / 1-WHEEL %, Rebound Mode, Ride Balance MULTIPLIER / INDEPENDENT, each from the value the car is on —
the ARB modes from `computeTune`'s `arbBudget` — through `holdSeed`, the fewest decimals for
which `printSeeded`'s trial solve prints, by `printedTuneKey`, the tune on screen, or failing
that what the exact value prints; App's `seedSwitch` calls it, and `hzRatioRef` holds a function
that does, given the fe the switch lands in, for the tier-drop and CANCEL MECH → MULTIPLIER
paths, so its trial solves run only when one fires; it hands a switch into MANUAL to `manualInSeed`
and, for a group on MANUAL, one out of it to `manualOutSeed`, which runs `manualOutTries` in order;
see PHYSICS.md "Mode-switch seeds"),
the **mode-suggestion finders** right after it (`arbSuggestion`, `dampSuggestion`, `brakeSuggestion`,
`targetSuggestion`, under `── Mode suggestions ──`: each finds the bias at which another mode gives
the output the user's bias gives, by `bisectFor` on the solver or closed-form, and `suggestSeed`
holds USE's patch to the printed tune as `switchSeed` does; App's suggestion effect runs them 300 ms
after the last change and `suggestLine` draws `ModeSuggest`; HINTS.md "Mode suggestions"),
the **damper pill's arithmetic** after those (under `── Damper pill (experimental) ──`, outside the BeamNG
helper's sliced regions; every function takes the solve as `ctx = {ch, fe, physics, tune}`: `pillAskOf` is the ζ
pair each stroke asks for before clicks, by the branches of `computeTune`'s two splits, `pillDotOf` / `pillPairOf`
turn a pair into a dot and back, `pillCentreOf` is where a balance sits, `pillMidOf` the middle of the pill,
`pillPatch` the `fe` patch that puts a dot somewhere, `pillNudge` an arrow key's (at least one step on MANUAL, where a soft damper's press would round back to nothing), `pillHold` the one that holds a line, `pillCarry` the bias a pick of a balance keeps (0 for the one already held), `pillLockable` whether a dot has a balance the lock can hold and `pillBiasOf` the bias it holds (`pillPatch`, `pillNudge` and `pillType` take `locked`), `pillSnapOf` the line a
dropped dot takes, `pillType` the patch for one axle typed, `pillTag` B's landing figure and `pillBarFull` the landing card's scale, `pillRockField` the rock shading's grid, 10% contour and 1% cool zone (`contourOf`, `underOf`), with bump from `pillBumpRule`, `pillCarOf` how the car stands (scale, tyres, gaps, lift) and `pillCarClip` its two clips as poses over time (`PILL_CAR` the box they fit), `pillX` / `pillY` / `pillWide` the one mapping everything
on the pill is drawn with; `pillPrinted` the tune as it prints and `pillReport` the line saying what a change did to it, `pillWords`, beside `SLIDER_GUIDE`, puts the mode guide's text in the pill's names; a change to either split must be made in `pillAskOf` too, which `tests-damp-pill.js` checks),
the **Balance Guide readouts** after those (under `── Balance Guide readouts ──`, outside the
BeamNG helper's sliced regions: `fmtGuideSigned`, `fromPlatformOf`, `fromGripNeutralOf`, `rangeStatusOf`,
`barsAtLimitOf`, `GUIDE_REQUEST_MISS`, `staggerTermOf` with `GUIDE_STAGGER_WARN`
(the CHASSIS block's width-term warning) and `balanceMoveOf` (the MOVE line, with
`BAL_OFFSET_MAX`), the text PRO's Balance Guide prints
under its YOUR TUNE strip, sliced by `tests-balance.js`),
the **share mode matching** after those (under `── Share mode matching ──`, `── Share mode
matching: the selectors ──` and `── Share mode matching: the picker ──`, just before
`mergeDefaults` and outside the BeamNG helper's sliced regions: `targetsOf` reads what a tune
did, `scoreOption` marks a candidate ✓ / ~ / ✗ against it with `MATCH_CAUSE`'s reason, one
`match*` solver per selector writes each option's patch, `MATCH_SELECTORS` orders them
(and says when a pick leaves the row below nothing to choose, `hiddenBy`), `matchMan` sets a MANUAL pair,
`matchCode` runs them for LOAD CODE, `matchPatchOf` is the fields the picks write, `mergeMatched` the merge APPLY and TO GARAGE take for a code, and
`matchIncoming` keeps the reader's game; `MATCH_COPY` is the picker's words, quoted in HINTS.md
"LOAD CODE matching"; `switchSeed`'s closed forms come from `seedSpecOf`, shared with the
matchers),
`settleRefHz` (the Hz SETTLE TIME times rebound on, shared by the back-solve and its seed) and
`bottomGStep` (BOTTOM G's one decision per fire — resolve, mirror or stay dormant
— which App's effect only feeds and applies; pure so `tests-ride.js` can drive
it). `computeCheck` backs the TUNE CHECK reverse calculator, and beside it are DECODE's functions, each
taking the live tune as `ctx` and only the groups typed (springs, dampers, bars, alignment): `decodeCurrent`
reads the tune as the output cards print it, `decodePatch` is the import as `{fe, dr}` fields, each half left
out when nothing in it was typed (given the layout's holds, less the ARB Balance change that goes with springs
or bars a hold refuses), `decodeImport` puts that over the tune, `decodeResult`
solves what that would leave on the car (layout holds and Beginner's lock included), `decodeStage` turns the groups
ticked in LOAD CODE into `matchCode`'s `sender`, `reader` and `sel`, and `decodeRows` sets
typed against result, a mark and its reasons per row, with a `note` on an untyped row whose mode the import changes by ending CO-SOLVE (the words in `DECODE_LIMIT_COPY`; `tests-decode.js`).
Each takes the fe patch of the modes picked in LOAD CODE last (`over`), so the table, APPLY and TO GARAGE read one tune.
INT and PRO import into MANUAL through `manSpringAt` / `manDampAt`. `decodeFe` is Beginner's, which has no
MANUAL: it converts the numbers to the modes Beginner runs, `decodeLimits` naming why they won't all come
back, both reading what the import aims for from `decodeAim`.

In `App()` the chain is `resolveFeEffective` → `solveTune` (`feelToPhysics` →
`computeTune`, repeated for the Forza target modes) → everything else, each in its
own `useMemo`. The funnel's output is `feResolved`; `feEffective` is that with
`solveTune`'s `target` written back as `arbBalTarget`, so every marker shows the
target the tune actually aimed at. Vehicle DNA's resolver (`dnaEvaluate`, the converter's) calls `solveTune`
too, so a converted DNA and the live tune agree.

**Vehicle DNA core** (see [DNA.md](DNA.md)): `sanitizeDNA` normalises a DNA;
`compileDNA` turns its axes into an `fe`/`dr` patch; `measureDNA` reads the axes back
off any tune; `dnaTolerances` sizes a hit from the game's quantisation; `dnaEvaluate` runs one
compile through exactly App's chain; `applyDNA` compiles and resolves conflicts in the DNA's
`keep` order. Constants: `DNA_AXES`, `DNA_YIELDABLE`, `DNA_MAX_MOVES`. Vehicle DNA is retired: the
editor, MY DNA, the applied link and its read-outs are gone, and the core is only a converter.
`dnaAsBuild` (under `── GARAGE folders ──`) runs `applyDNA` on `DEF_CH` and makes the result a
build made on the default car: the FACTORY BUILDS (`factoryBuilds`, from `DNA_ARCHETYPES`), saved
DNAs (`dnaRecordAsBuild`, `convertSavedDna`, `dnaRetireStep`) and pasted `DNA-` codes
(`dnaCodeAsPending`) all go through it.

---

## Components

| Component | Rendered in |
|---|---|
| `Hint` | everywhere — the ⓘ affordance. Portaled `role="tooltip"`; mouse hover opens it and a mouse click never closes it, a tap or pen tap toggles it, keyboard focus opens it; a press outside, scroll, resize, blur or Escape closes it (Escape wherever focus is, unless a box used the key first; it is consumed, so a dialog underneath stays open). It opens below its ⓘ unless `above` is set (from `Card`'s `hintAbove`, used by `SuspensionCard` so the tooltip does not cover the Anti-Roll row) and there is room, in which case it anchors by its bottom edge above the ⓘ. An optional `term` (a `GLOSSARY` id) adds a "TERMS: … ›" link that opens the glossary at that entry through `glossaryBridge.open` — the tooltip then takes pointer events, so the mouse can cross onto the link, and Enter on an open ⓘ follows it. Every component that takes a `hint` prop (`Field`, `FeelSlider`, `VisTrack`, `Toggle`, `Card`, `SuspensionCard`, `AlignCard`, `DiffCard`, `BiasSeg`, `DirSeg`) also takes `hintTerm` and passes it on as that `term`; `HandlingVerdict` and `PhaseVerdict` key theirs in a `hintTerms` object beside `hints`, and a RESPONSE factor row takes an optional `term`. `BiasSeg` and `DirSeg` draw no ⓘ when `hint` is empty. Inside an ancestor marked `data-hint-bound` (only `zone-output`) the tooltip is clamped to that element and starts at the ⓘ instead of centring on it, so an output-panel hint cannot spill over the sidebar or cover the row labels to its left; every hint's text is quoted in [HINTS.md](HINTS.md). An ⓘ inside `.sidebar-scroll` opens its tooltip beside the sidebar, level with the ⓘ, whenever the window has room for it, so it covers the output panel rather than the inputs round the ⓘ; otherwise it opens below (or above) as everywhere else. `pad` gives an ⓘ that directly follows label text (`Field`, `FeelSlider`, Ride Balance) the same 4px lead a flex row's `gap` gives the rest |
| `TermLink` | the same "TERMS: … ›" link inline, for footers and notes that have no ⓘ; `label` overrides `glossaryLabel(id)` |
| `Field` | numeric inputs across all sections. Its box is a `NumBox` and its slider a `SliderTrack`, as `FeelSlider`'s are; `logScale` (the weight sliders) passes `SliderTrack` a `scale`. Its wheel stepping is its own `stepBy`, not `wheelStepOf`: the log-scale step grows past 6000, the lb midpoint, which never applies in kg. A `Field` with a slider prints its `min` / `max` under the track (`fieldEnd`). `boxRange` lets the box (and its ↑/↓ and wheel) pass the slider's ends (Front Weight Bias: slider 30–70 %, box `CH_MIN.frontBias`–`CH_FRONT_BIAS_MAX`); `usual` is a [lo, hi] in the box's units outside which an amber `field-unusual` line says the value is unusual for a car and keeps it (`CAR_USUAL`), never a clamp. `stacked` (paired F/R fields sharing a row) gives the label line a fixed 18px height, so an `onCopyFront` field's `= F` button (`CopyFrontBtn`, which the tyre size boxes show as `= FRONT`; the full word truncates a stacked rear label) doesn't push its box below its partner's |
| `NumBox` | Field's always-visible number box on its own: shows the value, commits an edited draft on Enter/blur clamped to `min`/`max`, never commits an unedited draft. **Keys:** Enter commits and moves to the next box (`focusNextBox`; Shift+Enter back) in page order through `.sidebar-scroll`'s open sections, the tyre-size boxes (`.tyre-in`) included and sliders, ⓘ and buttons skipped. The next box is focused at once, inside the key event (which blurs and commits this one), not after a blur and a frame: iOS raises the keyboard only for a focus inside a user gesture, and the gap let the phone tab bar flash back (`kbOpen`); it is looked up again a frame later only if the commit's re-render removed it; `enterHintOf` sets `enterkeyhint` on focus (a phone keyboard's Next, Done on the last box). Outside the sidebar Enter just commits. ↑/↓ step and commit as a wheel notch does, by `stepper(v, dir)` (Field passes its wheel rule, FeelSlider `wheelStepOf` at its `step` unless its box shows another quantity), else `wheel`, else one unit of the last decimal, ×10 with Shift, from the typed number if there is one; an unset box with no seed takes `min` on the first press; the browser's own stepping moved only the text, by 0.01 on a two-decimal box. Escape puts back the value the box had on focus (`startRef`), typed or stepped, and stays, consuming the key so the layout panel or a modal stays open; with nothing to put back it leaves the box. The tyre boxes copy Enter and Escape (the size on focus is kept on the element, `_start`, since they commit as you type; a blur from switching windows keeps it, as `awayRef` does here). An opt-in `wheel` step makes the wheel over the focused box step and commit each notch (`wheelStepOf`, as Field does), so anything reading the value follows it live; SPRING SPLITS' spring-rate boxes use it, and reading boxes leave it off so a stray wheel can't change a reading. An empty value (non-finite) shows `placeholder`. A `seed` (MEASURE's readings: the value the app expects) replaces that placeholder, greyed, and fills the box on focus; a seeded box — or one with `commitOnEdit` — commits only once it has been **edited** (`editedRef`), not when its draft differs, so tabbing through leaves the reading unset and typing the expected value itself still commits. "Edited" comes from `onInput`, not `onChange`: React drops an `onChange` whose value equals the last one it saw, so pasting a box's own text over itself wouldn't count. `seedOnFocus` (MEASURE step 2) commits the seed the moment an unset box takes focus, and Escape in that same visit hands `onCommit` `null` to unset it again, consuming the key. `undoOf` is for a box whose commits change more than its number: called on focus, it returns what Escape runs in place of committing the old value, and that function returns whether anything had changed. A blur caused by the window losing focus (alt-tab to the game: `document.hasFocus()` false with the box still `activeElement`) commits nothing and keeps the draft (`awayRef`), and the focus the browser gives back on return leaves it alone; the next real blur commits it, as does focus landing elsewhere first. `onEnter` runs after Enter commits, in place of `focusNextBox`, and is handed the input, already blurred (MEASURE's readings, `focusNextRead`). Focus selects the box's text a frame later, and **only if the box still has focus** — that `activeElement` check looks redundant but is load-bearing: `select()` focuses an unfocused input, and without it two boxes focused in one frame stole focus from each other every frame until a reload ([HISTORY.md](HISTORY.md)). Every `.num` box keeps a visible border, so an empty one still shows where it is. Rendered by every `Field` and `FeelSlider`, and by Tune Check's MEAS. NAT BAL. The unit beside every `.num` box (`NUM_UNIT_STYLE`) keeps a two-character slot even when empty, so boxes with `lb`, `%` or no unit end at one right edge; `.sidebar-scroll` reserves its scrollbar gutter (`scrollbar-gutter: stable`) so that edge, and every selector's column count, doesn't jump when a section opens (12 px on desktop, a 4 px bar on a phone) |
| `FeelSlider` | BEG feel sliders and every INT/PRO slider that isn't a `Field`. Always renders a `NumBox` beside the label, CHASSIS-style; `readout` is secondary text to its left; the track is a `SliderTrack`, given its `bands` / `refs`. `box` sets the unit and can override `value`/`onCommit`/`min`/`max`/`dp` where the stored field isn't the slider's (Target Speed, POWER SPLIT, INDEPENDENT's effective Hz) |
| `OptionSeg` | every option selector in the sidebar: a `role="group"` of `.tog` buttons in equal columns. Under it, for a control `MODE_GUIDE` covers (keyed by the `Hide` id it reads through `HideIdCtx`), `GuideLine`: the picked option's `line` (by the selected button's `data-opt`) and a `ModeCompare` toggle (below); `guide` names the guide key for a selector outside a `Hide` (BEG's Build and Balance Mode), and `guidePick` the picked key where it carries a variant (Balance Mode's `weight.same`, `neutral.equal`). Both are hidden when the layout's MODE NOTES is off (`layoutCtx.modeNotes`; always on during a guide and in BEG). Spring Share is not an `OptionSeg`, so its `GuideLine` (`arb.springShare`, AUTO on / off) is drawn by hand under its slider. The line takes over the grid's bottom margin, so a control's spacing is the same with or without it. One row while the longest label fits a column, otherwise the fewest balanced rows (6 → 3 + 3, 5 → 3 + 2), never a 5 + 1 wrap. It measures its own width (`ResizeObserver`) and estimates label width from character count (`SEG_CH`, `.tog`'s 11px mono plus tracking, rounded up to 8 px because the 6.6 px advance renders as 7 wherever glyphs snap to whole pixels), so a new label needs no tuning. Every button it renders gets `aria-pressed` from its `on` class, so a screen reader hears which choice is selected. Inside a `Hide` it also drops the layout's hidden choices (`HIDE_OPTS`, by each button's `data-opt`) before counting columns, keeping the selected one (`.opt-kept`, dashed) and, in the edit view, fading them all (`.opt-off`). Distinct from PhaseVerdict's local `Seg`, a `BiasSeg` preset |
| `ModeSuggest` | the faint mode-suggestion line under a bias slider: `≈ MODE at n · why · USE ✕`, from App's `suggestLine(key)`, which shows a result only while the state it was found on is still the state (`suggest.fe`/`dr`/`ch`/`uiMode`), so USE can't apply a stale patch. USE is one `commit`; ✕ hides it in `suggestHidden` (session state) until the bias moves by the setting's `near` or its mode changes. Returns nothing when the layout's MODE NOTES is off |
| `Toggle` | a labelled `OptionSeg`: the label and ⓘ on their own line, the buttons under it. Hand-built selectors (Stiffness Mode, Balance Mode, Ride Balance, Diff Type, …) follow the same label-above layout around their own `OptionSeg` |
| `ModeCompare` | the `COMPARE ▸` toggle `OptionSeg` draws under a selector `MODE_GUIDE` covers, and the section it opens inline (component state, open until closed; the toggle is a bordered chip, `.guide-tog`, 34 px tall on a phone, and the section `.guide-body`, 12 px, both shared with `SliderGuide`): the side-by-side table (`cols`, `rows`), the table's `note`, `decides`, `whyMode`, one row per option (`.guide-fold`, shut at first, component state) that opens its text from `GUIDE_PARTS` (Pick this if / Feels like / Typical use / Don't use when / Watch out), and in INT the guide's `proLine`. It lists only the options the selector offers, read from its buttons' `data-opt` (an option key's base, before any `.variant`), so a tier or game without a choice doesn't describe it; labels come from the guide's `label` or `HIDE_OPTS` (`guideLabelOf`), `(PRO)` from `HIDE_OPTS` tiers (`guideProOnly`). `MODE_GUIDE` sits beside `HIDE_OPTS`, which it mirrors: `tests-sections.js` checks every `HIDE_OPTS` control but Chassis Layout has an entry, each with every choice in all five parts and a table row, and that the two entries outside `HIDE_OPTS` (`beg.balMode`, `arb.springShare`, every option labelled) are drawn, and `tests-docs.js` that HINTS.md quotes every text and gives every table. An entry written ahead of its choice stays hidden until the selector offers it (`GUIDE_PENDING` in `tests-sections.js` lists any such) |
| `GuideLine` | the picked option's `line` (`data-mode-note`) and its `ModeCompare` toggle, for one `MODE_GUIDE` key; nothing when the layout's MODE NOTES is off. `OptionSeg` draws it under every selector the guide covers; Spring Share's AUTO button draws it by hand (`arb.springShare`, `offered` AUTO and AUTO OFF). It owns COMPARE's open state, so the build-mode nudge it draws (`data-build-nudge`, when `nudge`) can open COMPARE at the ◆ block (`seek`) |
| `BuildModeCtx`, `BUILD_MODE`, `BUILD_MODE_NONE`, `DIFF_TYPE_BY_BUILD`, `DIFF_REC_REASON`, `buildModeOf`, `buildModeOffered`, `buildModePickOf`, `buildNudgeOf`, `buildNudgeLabel`, `buildModeColorOf`, `SUGGEST_SEC`, `SUGGEST_HOST`, `suggestedSecsOf`, `buildModePresetNote` | the build-mode marks ([HINTS.md](HINTS.md#build-mode-marks-int--pro)). The table and helpers sit right after `MODE_GUIDE`, outside every region the BeamNG helper slices, so they need no `solver.js` re-sync; `buildModePresetNote` sits after `buildPresetOf`, which it reads. `DIFF_TYPE_BY_BUILD` is also what App's `recommendedDiffType` reads, so DIFF TYPE's ◆ and the recommendation are one table. App builds `BuildModeCtx` (`null` in BEG) after `suggestLine`: `nudges` is `buildNudgeOf` per section, given the layout's `isHidden` and MODE NOTES and the set of sections showing a mode suggestion, or, while the `suggest` snapshot is stale, the last current set (`suggestedSecsOf`, kept in a ref). `OptionSeg` puts `data-build-mode` on the ◆ option's button, with `--bm-col` from `buildModeColorOf` (grey on Balance Target, beside the Balance Guide), and hands `GuideLine` the entry; `ModeCompare` draws WHY FOR <BUILD> (`data-guide-why`). Display only: nothing stores it and no solve reads it (`tests-build-mode.js`) |
| `PhaseTag`, `SLIDER_PHASE`, `PHASE_TAGS` | the small ENTRY / MID / EXIT / BUMPS tag beside a balance slider's label, drawn by `FeelSlider` and `Field`: from `SLIDER_PHASE` by the `Hide` id the slider sits in (`HideIdCtx`), or a `phase` prop (BEG's Balance and Throttle, outside a `Hide`); its `title` from `PHASE_TAGS`. Skipped where the label already is the phase (the diff's Exit and Entry). The glossary's `balance-phases` entry is the long form; `tests-sections.js` checks every tagged id is a `HIDE_ITEMS` row whose `Hide` draws a slider |
| `SliderGuide`, `SLIDER_GUIDE` | the `EACH END ▸` toggle under a balance slider, Beginner's four, and INT/PRO's stiffness, rebound, bump, camber offset and toe offset sliders (Settle Target and Bump ζ share Rebound ζ's and Bump Ratio's entry), and the section it opens inline (component state, open until closed; styled as `ModeCompare`'s, `.guide-tog` and `.guide-body`): each end under the slider's own end labels (`ends`, `left`, `right`), Typical use (`use`) and When to stop (`past`). `FeelSlider` draws it last in its wrapper and `Field` under its track (not with `noSlider`), from `SLIDER_GUIDE` by the `Hide` id (`HideIdCtx`), or a BEG slider's `guide` key (`beg.*`); nothing when the layout's MODE NOTES is off. `tests-sections.js` checks each entry's `Hide` draws exactly one slider at a time (so no second slider picks the toggle up), every part is there, and `ends` match the slider's own end labels where those are words |
| `SliderTrack` | the track under every `Field` and `FeelSlider`: the range input, its fill, the markers, their label row and the end labels; the label row and box above stay with each caller. Markers are of two kinds. `bands` are zone rows (see the Zone tables below), with a tick at each inner edge, each label centred in its region, and the active region underlined, its label bright. `refs` (`{value, label?, prio?}`) are fixed points, always drawn, a labelled one a button that sets the slider to it and bright while the value sits on it. They replaced a single `markers` prop whose ticks lit once the value passed them, which read backwards wherever a label named the region below its tick (Settle Target). After layout, labels that collide are hidden by priority (a ref the value sits on, the active region, refs by their `prio`, the other regions) and pulled inside the track's ends, re-run only when the active region, the labels or the track width change. A third marker, `typical` (`{lo, hi, label, snap?}`), is the build's TYPICAL bracket: a thin ⊓ over the band in a row of its own under the labels, its label under it, brighter while the value is inside; the caller gets it from App's `typicalBand` (see `BUILD_TYPICAL` below). While the value is outside (and the track unlocked, and `snap` not false), the bracket row is a button that calls `onChange` with the nearer edge rounded inward to `step` (`snapTo`); the PRO balance targets' `_typ` passes `snap:false`. `aria-valuetext` is the caller's `valueText` plus the active region's or reference point's label, and `inside typical` / `outside typical` where there is a bracket. `flip` draws the track mirrored, max on the left, for a slider whose stored value runs against the direction rule (Settle Target, Decel; [SLIDERS.md](SLIDERS.md#the-direction-rule)): the range input's value is `min + max − value` (on a scaled, log track, `1 − t`, mapped back through `fromT(1 − t)`), while `value`, `onChange`, `bands` and `refs` stay in stored units and the active region is found on the stored value. `Field` and `FeelSlider` pass `flip` through and step the wheel the way the thumb moves; `Field` also swaps its printed ends |
| `BUILD_TYPICAL`, `typicalOf`; App's `typicalBand` | the TYPICAL bands per build, beside the zone tables: `BUILD_TYPICAL[row][build] = [lo, hi]`, a band for every build, `{FWD, RWD, AWD}` for a row that differs by layout, each row with a `src` naming where its numbers come from. `typicalOf(row, build, layout)` reads it; App's `typicalBand(row, {neg, map, at})` puts it in the slider's own space and adds the label (`settleBandOf`, `hzToBottomG` and `hzManOf` are maps that draw another row's band on Settle Target, Bottom-Out and INDEPENDENT Hz; `bumpFloorNote` is the line shown when Forza's 1 click is over the Bump ζ band), and every slider passes its result as `typical` (INDEPENDENT's Hz through `hzManOf`, the centre split from REC with `at`). The PRO balance targets take theirs from `balanceBandOf` instead. Guidance only, read by nothing but the sliders — `tests-typical.js` holds it to that. See [SLIDERS.md](SLIDERS.md#typical-bands-per-build) |
| Zone tables (`HZ_ZONES`, `ZETA_ZONES` with `ZETA_REFS`, `BUMP_ZETA_ZONES` with `bumpZetaBand`, `SETTLE_ZONES` with `settleGrade`, `WEIGHT_BIAS_TYPICAL`, `BIAS_CENTRE_LABEL`, and the builders `zoneAround` / `typicalMarks`) | module-level `[lo, hi, colour, label]` rows. `zoneAround(lo, hi, label)` makes a one-region table for a single band (a layout's or diff type's TYPICAL); `typicalMarks(r)` turns a `diffRangesOf` pair (from `DIFF_TYPE_RANGES` / `DRIFT_BUILD_RANGES`) into SliderTrack props, a point where the pair is one value — the shape `VisTrack`'s and `SliderTrack`'s `bands` both take — so a slider and the readout or VISUALS track grading the same quantity read one table. `tests-docs.js` fails if a graded slider stops passing its table by name, or any slider passes a literal bands array. `SliderTrack` ignores the colour column: it shows the active region by brightness |
| `SliderEnds`, `sliderPosOf`, `withUnit` | the end labels under every slider (`FeelSlider`'s `leftLabel` / `rightLabel`, `Field`'s range), the CSS `left` that lines a tick or label up with the thumb's centre at a value, and a number with its unit, spaced as the end labels are (none before `%`, `°`, `×`, `÷`) |
| `Sec` | the ten collapsible sidebar sections (`div.stog` header), MY CONTROLS included. A click anywhere on the header row toggles it, but the control is the title's own `<button className="stog-btn" aria-expanded>`, with RESET a separate button beside it: no handler on the title button, its click bubbles to the row. The row was once a `role="button"` div with an Enter / Space handler, which swallowed Enter on RESET (collapsing the section instead) and left the header without a name in the accessibility tree. Every call spreads `{...secProps(key)}` from `App`: `hid` (its `SECTION_VIS` key), `vis` (`show` / `stub` / `none`, from `secVis`) with `onShow`, and `hiddenChanged` / `onShowHidden` for the line about changed controls hidden inside it, and `pinned` / `onPinJump`: how many of its controls show in MY CONTROLS. With any, its body stays mounted out of sight while it is shut or hidden (the pinned controls are built there), and when open it starts with "★ n in MY CONTROLS" and GO. RESET is a two-click button at least 64×26 px: the first click turns it into a filled amber SURE? for 5 seconds. In the layout edit view (`LayoutCtx.edit`) the header still collapses and expands it, and RESET's place holds a HIDE / SHOW button of the same size for the whole section; a hidden section stays shut and faded until it is shown again. Hooks run before the early returns, so a section's hook order never changes with its visibility |
| `HiddenStub` | the one-line notice for hidden settings that still apply: amber dot, optional title, `text`, SHOW. Used for a whole hidden section that `sectionChanged` says differs from its defaults ("hidden · changed settings still apply"), and for changed controls hidden inside a shown one (`hiddenChangedIn`) |
| `LayoutCtx`, `Hide` | the layout edit view. `LayoutCtx` (beside `HideIdCtx`, which tells an `OptionSeg` which `Hide` it is in) is `{edit, guide, visGuide, isHidden(id), toggle(id), isPinned(id), pinOn, togglePin(id)}`, provided by `App` (an empty hidden list while a guide runs, and `guide` set; while the VISUALS guide runs, `visGuide` set and VISUALS' own `visuals.*` ids shown). `Hide id` wraps one hideable part: in the regular view it renders its children unwrapped, or nothing when hidden; in the edit view the children sit `inert` under a full-cover `.hz-btn` that toggles the id, inside a dashed indigo outline (faded and grey-dashed when hidden). The edit view also frames the sidebar and `zone-output` (`.layout-editing`) and pins the sidebar's ✎ EDITING LAYOUT bar (`data-layout-edit-bar`), so it reads as a different mode without hover — touch has none. While a guide runs it renders the edit view's two levels without the button or `inert`, carrying `data-hid`, so a step's spots can find the part (see [TUTORIALS.md](TUTORIALS.md#spots-single-controls-cards-and-bar-parts)); while the VISUALS guide runs, only its `visuals.*` parts do. `inline`, `style` and `bodyStyle` only shape those wrappers. A pinned id (`isPinned`, while `pinOn`) renders through a portal into its MY CONTROLS slot instead; in the edit view a pinnable part gets a ☆ / ★ button (`togglePin`). See "MY CONTROLS" under Layouts. **Never nest one `Hide` in another**: the inner one would be inert. That is why `Card` and `Sec` carry their own header toggles |
| `LayoutPanel` | the layout panel (── LayoutPanel ──, before `MenuButton`). Rendered by `App` while `layoutPanel` holds a tab, absolute over the tune pane beside the garage drawer's slot (full width on a phone, above the views, under the header). It is not modal and owns only view state (open section rows, a two-tap delete, a status line): every change goes straight to `layoutStore` through props, so the sidebar and output update live. The SIDEBAR / TUNE / VISUALS tabs list `HIDE_ITEMS` by `sec` and `label`, filtered by `hideIdApplies(id, tier, game)`, as checkboxes (ticked = shown); the SIDEBAR tab also reorders sections and sets START OPEN and JUMP CHIP per section (`editLayout` is `App`'s `editActiveLayout`); LAYOUTS holds the tier × game assignment, rename, DUPLICATE, DELETE, NEW, EXPORT ALL and IMPORT (`importLayouts`). Escape or DONE closes it; so do a guide starting, BEG, opening the garage, and on a phone any tab |
| `hid` on `OutRow` / `Card` | the output panel's hideable parts. `OutRow hid` goes through `Hide`; `RowGroup` drops hidden `OutRow` children (by their `hid` prop) in the regular view and renders nothing once none are left. `Card hid` puts the toggle on the header only, so the rows stay clickable. `Card` always puts `data-hid` on its root, for guide spots. `SuspensionCard` / `AlignCard` / `DiffCard` take `hid` and give their rows theirs |
| `SrcHead` | `group` (`HIDE_ITEMS` ids) drops the header in the regular view once everything under it is hidden |
| `SrcHead` | a group header inside a `Sec` naming where its inputs come from. PRO's CHASSIS uses three: FROM THE GAME, LOOK UP ONLINE and ESTIMATES (the last only when MANUAL CG or `physMode` puts something in it). Below PRO CHASSIS has none |
| `Card` | section wrapper in the output panel (title, ⓘ hint, `headerRight`) |
| `OutRow`, `RowGroup` | the output panel's value rows and their bordered groups — single column for Forza (`horizon`/`motorsport`), capped at 680 px and centred (`.forza-out`), and from 960 px of panel width its cards flow into two CSS columns (`.forza-cols`); assembled into the BeamNG two-column layout's cards below when `physMode`. A `meta` entry is a string or `{text, on}` (always shown; `on` brighter, as BeamNG's `≈` and NEEDS <0 tags use), or an output figure `{k, kind, text}` that `useFigs` shows by the layout's `figs` (see Output figures under Layouts). The meta figures share one wrapping box, so on a phone they fold under the label rather than push the value off the card. `OutRowBody` also marks a changed value: it reads `OutGenCtx`, `{gen, round, off, inline}` from App (`outGenCtx`), run by the active layout's CHANGE MARKS (`marks`, see "Change marks" under Layouts; `MARKS_DEF` in BEG and during a guide). `gen` steps whenever `ch`, `fe` or `dr` changes identity; `round` steps on the first edit after a round closed (every edit under LAST EDIT), and again, with `gen` unchanged, when a closed round's hold runs out, which clears the marks. Each row keeps, in a ref, its text (value and unit) from when the round began, and gets a blue left edge and a "was …" title while its text differs from it — so the mark covers the whole round, not just the last slider tick, and drops off a value moved back to where it began. With `inline` (the layout's "WAS" READOUT on INLINE, or AUTO on a touch screen: `NO_HOVER`, `(hover: none)` read once at load) it also draws `was …` (`data-was`) in its figures box, without the unit when that hasn't changed. `off` (OFF) marks nothing. A units toggle changes no generation: an unmarked row takes the new text as its base, and a marked one keeps its "was" in the units it had. The ref is written during render on purpose: it is idempotent for one generation, so a re-render never moves the mark |
| `dampView` (App, not a component) | the DAMPERS output built once for both layouts: the header (balance mode and bump source, never an intermediate solve value; a MANUAL stroke's typed pair), each damper row's `note` and `meta` from `damperMetrics`/`damperTargets`. Its warnings are `flagsOf`'s `damp.*`. The Forza DAMPERS card, the BeamNG `SuspensionCard` rows and the suspension mode line all read it |
| `arbView`, `springView` (App, not components) | the ANTI-ROLL BARS and SPRINGS output built once for both layouts, like `dampView`. `arbView`: header = stiffness mode · balance mode · achieved roll, read from `physics` (so MAN's CO-SOLVE-to-WEIGHT override shows as MAN); rows' `% roll` (`arb.roll`) and `% ARB` (`arb.share`) are info figures, `set` while the balance mode sets one (EQUAL ROLL the first, WEIGHT and CHASSIS the second), note FLOOR/CEILING from `arbStopOf`, which the flags reuse. `arbView` and `springView` also return `head`, the same header in words for the Forza cards, and each row a `metaF` that spells out `% roll` / `% ARB` ("of axle roll", "of both bars"; `arbRowMeta`'s `long` flag); BeamNG's cards and suspension mode line keep `header` and `meta`, whose narrow per-axle rows the long form would wrap. `springView`: header = Ride Balance mode with its setting (CO-SOLVE's Spring Share in its place) · ride reference; SHARED quotes the g the solve ran on, from Ride Stiffness, not the stored `rideBottomG`. Rows carry `% roll`, Hz, bottom-out g (with ride heights known), the rear's R/F ratio and static sag, each with its kind, and flag CLAMPED (the axle the Hz band clamped, `hzClampedOf`) over LIFT RISK over the Hz band. The Forza cards, the BeamNG `SuspensionCard` rows and the suspension mode line read them |
| `alignView`, `brakeView`, `diffView` (App) | ALIGNMENT, BRAKES and DIFFERENTIAL output for both layouts. `alignView`: header (AUTO or TERRAIN · the base applied, `· ADJUSTED` while something set by hand moved it, or MANUAL), `action` (the build's suggestion button, `Card`'s `action` prop, on Forza's card and BeamNG's FRONT one), the suggestion's value in brackets on each row, camber rows' `dyn` (from `camberGainOf`, the gain `computeAlignment` uses), toe IN / OUT, caster's steer camber, an `AUTO x°` tag on any row moved off `autoAlign`, LIMIT notes and the `why` terms for the card hint. The alignment itself is `align = alignOut(autoAlign, dr, uiMode)`. `brakeView`: header (the Centre, or STOCK), the row's centre and shift, PRO's GRIP bias beside REC or ENTRY (`gripBrakeBias`), and LIMIT when the 40–68% clamp moved a REC/GRIP bias. `diffView`: header (AUTO/MANUAL · type · MATCH CHASSIS) and `meta(v)`, the effective lock on non-Race types (`metaF(v)` on the Forza card: "acts like N% RACE"). `brakeView`, `diffView` and `dampView` also return `head`, the header in words that the Forza cards show; `header` stays for BeamNG. BeamNG's per-axle alignment and diff cards each carry the short `header`, as does its single BRAKES card. `HINT_BRAKES_OUT` is the BRAKES hint both layouts share |
| `flagsOf` | every warning about a tune, decided in one place: `flagsOf(ctx)`, a pure function outside `App`, between the `── flags: every warning about the tune, in one list ──` and `── end of flags ──` banners. Its header comment defines a flag's fields; `App` calls it once per render with values it already has (`flags`), and nothing in it solves. A figure that needs solving comes in through `ctx`: `arbAdviceOf`, in the same block, re-solves the tune to find the ARB Share % or 1-WHEEL % a Missed flag suggests, and `App` memoises it. The page has no other warning text about a tune: a new one is a new flag, not a box |
| `FlagsPanel`, `flagGroupsOf`, `flagButtonOf` | the FLAGS list: groups MISSED, RISK, CHECK, each in the sidebar's section order. It ignores what the layout hides. A hidden control's GO TO CONTROL reads SHOW IN LAYOUT and unhides only when tapped; SHOW RESULT (`flagResultOf`) takes the first source that is on show and is not the control. × puts a Risk or Check away (`flagsGone` in `App`, `{id: fp}`; `flagGone`): it leaves the count, its marker turns faint, and it comes back when its `fp` changes. Session only, and a Missed has no × |
| `flagMissedAt`, `flagRowsMissed`, `hzClampedOf` | what may be amber. A tune figure is amber only while a Missed flag names it in `sources`; the DAMPERS table's rows go by the flag's `rows`, since the whole table is one spot; Hz read-outs by the axle that clamped. Don't colour a figure from its own threshold: `warnOver` did, and is kept, unused, only because the BeamNG helper slices that region |
| `FlagMark`, `FlagCtx`, `FlagBadge` | the badge button a flagged figure wears, opening the panel at its flags. One per figure, at its worst flag's level, faint once all its flags are dismissed. Output rows (`OutRowBody`) and `Field`s take theirs from their `Hide` id by themselves, and a row's tag in `FLAG_TAGS` (CLAMPED, FLOOR…) becomes part of it; elsewhere a `FlagMark` is placed by hand, by spot or by one flag's id |
| `goToSpot`, `flagSpotWhere`, `showSpot` | a flag's link: open what holds the target (section, VISUALS group, results, phone view), then scroll its own scroller, light it for two seconds (`data-flag-lit`) and give it the keyboard. Targets are `data-flag-spot="<HIDE_ITEMS id>"`, which `Hide` and `VisPart` put on the plain elements they hold (`flagSpotted`) and `Field`, `FeelSlider`, `Toggle`, `OutRowBody` on their roots; Beginner's controls, outside any `Hide`, use `flagAt` or `guide`. Not `data-hid`: the guides' and the edit view's styles match that one |
| `DamperPill` | DAMPERS as two dots on a pad, experimental and off by default (`pillUI`, `suspos_damp_pill_v1`; [the design](superpowers/specs/2026-12-28-damper-pill-design.md)). While `pillOn` it replaces the standard controls, which come back in the edit view (it finds them by id) and stay mounted under `display:none` while one is pinned, since a pinned control is built by its home section. `damperTable` (App) draws the DAMPERS table in the section or, with the pill on, in VISUALS; `spotHome` sends its flag links there. Inside, `view` is the middle as drawn: it slides to `pillMidOf` when the held line changes and stands still through a drag. A drag works from the solve it started on, through `setFe`; the snap on release goes through `setFeRaw`, because the undo step has closed with the pointer by then and already holds the "before". `PillBox` is a typed figure on it. B's tag (`pillTag`) takes no pointer events. `layers` is `pillUI`: its `rock` switches the shading. A change to bump hands the landing before it to App (`onGhost`), for the LANDING chart's dotted line. The rock grid is kept until something it hangs on changes (`rockKey`), which moving R is not, and is drawn as a small picture the browser smooths (`pillRockImage`). `PillCar` plays `pillCarClip` straight onto its drawing, no state (its landing from `landingClock`), and draws the wheels behind the body; a new drag, a fold or an unmount stops it. App's `dampWasRef` holds the dampers as printed when a damper setting last changed, for the note that a car change moved them; it lives in App because DAMPERS may be folded while CHASSIS is edited. Under it, WHAT STAYS PUT switches modes through the standard buttons' own `seedSwitch` and `bumpSwitch`, so the printed tune stays; its Balance goes through `pillHold`. ★ LOAD writes `pillPresetPatch`: the build's preset, over DAMPERS' own fields only. Its three guides are rows that open under themselves, one at a time (`guide`); `pressed` keeps the row just pressed still when one above it shuts. The balance strip under the pad (`[data-pill-strip]`) holds a line for the dot last touched, through `pick`; the names on the pad are text. The status line reads `FlagCtx` and raises nothing itself; with no flag it shows `said`, the tune as printed before the last change made here, set against now (`pillReport`). `said` goes after 6 s or once `tune` is a new object, bar the first 200 ms, when a drag's last move may still be solving. The dots, boxes and dropdowns carry the standard controls' `data-flag-spot` ids, several to a part (`showSpot` matches one of a list), so GO TO CONTROL lands on them, and `controlHiders` ignores a layout that hides a DAMPERS control while the pill is on |
| `SuspensionCard`, `AlignCard`, `DiffCard` | BeamNG-only (`physMode`) output cards — per-axle shells built from `OutRow`/`RowGroup`/`Card`. `SuspensionCard` merges the Forza ARB+SPRINGS+DAMPERS cards into one card per axle; `AlignCard` shows Caster on the front side only (no rear caster slider in BeamNG), and the rear card takes `fit` so it ends after Toe; `DiffCard` is a per-axle differential card with the Forza card's hint and `diffView` header. Each card's sections are `Pair` blocks (`data-pair`), which `BeamngGrid` (the 2-column `.beamng-grid`) holds level with the same section in the other column after every render and on resize, so a row that wraps on one side does not push the rows below it out of line; in one column it clears them. Grid order: FWD diff · Brakes, Brakes · RWD diff, or Brakes · Center / Front · Rear diff, then suspension and alignment pairs; no placeholder cells. BRAKES is one row, so its `Card` takes `fit` too (`align-self: start`) and sizes to itself rather than stretching to the diff or CENTRE SPLIT card beside it. Anti-Roll and Spring share one bordered box and the two dampers the next; each row is still its own `Pair` (a `Pair` passes its row's `hid` up so `RowGroup` still drops a hidden row). The rows themselves come from `beamngSuspRows` (with `arbReadsSoft` and `belowTag`), a plain helper beside `BeamngGrid`. The rest of the layout (suspension mode line, soft-ARB note, CENTRE SPLIT card) is inline JSX in `App` — see the `physMode` branch in the output panel. The suspension mode line (`out.summary`, INT+) is a full-width grid row right above the suspension cards carrying the ARB, SPRINGS and DAMPERS headers, which a per-axle card would repeat front and rear; the other headers sit on their own cards |
| `CENTER_REASON`, `powerSplitHint` (App) | why the build's recommended centre split leans the way it does, in POWER SPLIT's (and MANUAL Centre Split's) hint beside its REC mark; PRO adds the traction-neutral split and the build's bias. It replaced the output's CENTRE SPLIT box, removed with the RECOMMENDED diff-type box (`DiffTypeRec`, `CenterSplitRec`); DIFF TYPE's ◆ carries the type. `BUILD_LABEL` / `buildLabelOf` is the build-type name every recommendation line and `alignView` print |
| `Readout`, `Stat` | Tune Check and sidebar readouts — **not** the output panel any more (it moved to `OutRow` so each value is one scannable line to transcribe into a tuning menu) |
| `BiasSeg` | one contributor row in the expanded Handling Balance panel. `scale` is the value that fills a half and `dead` the band read as nothing — the defaults are BEG/INT points; `PhaseVerdict` passes grip-margin percent figures. `muted` greys a row that is context, not a setting (PRO's PITCH). `digits` sets the value's decimals (1; PRO's `Seg` passes 2). `tick` draws a position instead of a fill and drops the share column — the CAR STARTS row, the chassis lean the tuning rows move from |
| `DirSeg` | a contributor with a direction but no calibrated size — PRO's diff lock and damping rows. Shows toward OS / toward US / —, with a blank where a sized row has its figure (it used to say NO SIZE), so the arrows line up with the bars. PRO's PITCH rows pass `scale={40}` to `Seg`, a quarter of the others' scale, so a ±15–20% pitch figure does not fill the row |
| `LandingChart`, `landingClock` | WILL IT BOTTOM OUT?'s LANDING chart, and the one clock it shares with the pill's car (`playLanding`), so ▶ on either plays both. Both follow it by ref, not state |
| `VisQHeader`, `VisSub` | the VISUALS column's question-group header (the question, its answer line from a `vis*Answer` helper under the `── VISUALS: answer lines ──` banner, ▲/▼ and PIN) and the title row each chart keeps inside its group. The groups (`VIS_KEYS`: `visDna`, `visLean`, `visGrip`, `visRide`, `visBottom`, `visTyre`) are built in `visualsBody`, which computes the answers (`visAns`) only while VISUALS is drawn. The charts that are inline SVG rather than components are `App` closures called as functions, like `visualsBody`: `visDynBody` (DYNAMICS, RIDE / ROLL / BUMP), `visSagBody`, `visLoadBody`, `visGripUseBody`. `VIS_KEYS`, `VIS_HIDE_MIGRATE`, `VIS_PIN_MIGRATE`, `migrateVisHidden` and `repairVisUI` sit after `HIDE_BY_ID`: the per-mechanism groups' hide ids and pins carry over through them ([PERSISTENCE.md](PERSISTENCE.md)) |
| `VisRollSplit`, `VisSuspTracks` (over `VisTrack` and the `visGhost` helper) | the VISUALS column — `VisRollSplit` and the ARB track in WHICH WAY WILL IT LEAN? (`open.visLean`), the RIDE Hz and ζ tracks in HOW DOES IT RIDE AND SETTLE? (`open.visRide`); `VisSuspTracks`' `parts` prop picks which, both fed `suspTrackProps()`, and `dampZetasOf` gives it and the ride answer one ζ and CROSSED test. `VisRollSplit` draws the split divide at `tune.mechBalance`, the display-space value the MECH BALANCE strip plots, so its NAT/TGT ticks match that strip; the springs/ARBs shading within each end uses model-space stiffnesses and is a share of that end only. `VisSuspTracks` renders ride Hz, ARB, REBOUND ζ and BUMP ζ as F/R rows on shared tracks; the Hz and ARB ghost rings (NAT grey, target green) sit on the derived axle, the one Ride Reference does not fix, and BUMP ζ's ring is each axle's rebound. REBOUND ζ and BUMP ζ are one hideable part (`visuals.q.ride.damp`) on one 1–200% axis. `VisTrack` rows are `{v, text, warn, ghosts}`: its old `v2` second marker went with the single DAMPING ζ track, so don't add it back to compare two values; use a ghost ring. These replaced the `SpringDial` / `ArbDial` / `DampingDial` arc dials. What each group draws, marker by marker, is in [VISUALS.md](VISUALS.md). **DYNAMICS** (the `computeOscillation` step-response chart), **LANDING** and **SAG vs LOAD** are inline SVG in `App` closures rather than components — same as the BeamNG layout above. IS THE TYRE FLAT ON THE ROAD? (`visTyre`, Forza modes) is two components, `VisCamberRoll` and `VisAlignStrips` (with `ALIGN_STRIP_SPAN`). DYNAMICS' time window comes from `dynWindowOf`, over both views' axles; the trace is exact and doesn't depend on it |
| `HandlingVerdict` | expanded handling-balance panel, **BEG and INT**. In INT it takes `alignBal` (`alignBalanceOf`: CAMBER, TOE F, TOE R rows, sized like DAMP) and `phases` (`intPhase`, the three figures at its top); its `total` is INT's MID, BEG's `bNet`. Its dominant-contributor tips name only controls the tier can see: BEG gets the Balance slider (and, for diff, where the lock comes from), INT gets ARB Bias, Damping Bias, the RIDE multiplier and EXIT/ENTRY. It has no brakes row when BRAKES is on STOCK (a null `bBrakeEntry`). The brakes tip explains the BRAKES card's computed bias, which every tier shows, and deliberately does not tell the user to move it — the bar and the card use different neutral points ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)). `GroupSection` is called as a function, not rendered as `<GroupSection/>`: a component defined in the body remounts its rows (and their ⓘ) on every `App` render ([HISTORY.md](HISTORY.md)) |
| `mechReachParts` | a plain helper, not a component: the cause and fix `arb.balTarget` gives when the bars solve for the target. It works out which bar is at its ceiling or floor from `tune.arbF`/`arbR` against `lim.arb`, and names the fix for the active stiffness mode and CO-SOLVE's Spring Share. `mechReachOf`, `arbStopOf`, `mechReachLever` and `dampNoteOf` (the DAMPERS rows' SHORT / CROSSED / OVERDAMPED / UNDERDAMPED) sit in the same block, shared by the flags and the views that draw the same facts |
| `PhaseVerdict` | expanded handling-balance panel, **PRO**: tips, then ENTRY / MID / EXIT / TRANSIENT rows from `phaseMargins`, with alignment's TOE F / TOE R / CAMBER as direction-only `DirSeg` rows. `PhaseHeadline` (with `balWord`, `PHASE_STRONG`, `PTS_NEUTRAL`, `PTS_STRONG`) is the INT/PRO bar header: the three phases in words. `PHASE_NEUTRAL` (±1%), `signOf` and `fmtPct` sit beside it. `App` computes `phase` only when `uiMode==='pro'`, and the headline, stacked bar and ENTRY/MID/EXIT strip all switch on it being non-null. Its `Seg` (a `BiasSeg` at the phase scale) is module-level, just above it, for the same reason as `HandlingVerdict`'s `GroupSection` |
| `EntryCard` | one garage record inside the GARAGE drawer: a car (folder toggle, CURRENT, EDITED with UPDATE CAR, LOAD CAR), a build (LOAD BUILD, MOVE) or a corrupt record. The drawer draws a car's builds under its card |
| `CheckerModal` | TUNE CHECK (DECODE / MEASURE). For DECODE it takes the live tune as App solved it: `fe`, `dr`, `tune`, `align`, `phaseIn` (`phaseInLive`, exactly what App hands `solveTune`, or YOU GET would differ from the output on a PHASE target), `tier` (`uiMode`) and `held` (`heldFields` of the active layout's holds). `onLoad({gameMode, vals, typed})` hands what was typed to App's `stageDecode`, which opens it in LOAD CODE; nothing is written here. **The overlay has no backdrop-click close, unlike every other modal — that is deliberate, not a missing handler:** MEASURE's two ARB readings are component state taken one at a time with a trip into the game between them, and a stray click on the dim margin used to discard them silently. ✕ and Escape are the ways out (`useDialog`), and CHECK always opens it on DECODE. They stay component state rather than lifting to `App` because `probeHz` re-seeds per car from `ch.measuredNatBalHz` on open and `App` has no car identity to re-seed against; instead the work in progress — DECODE's typed tune, step 2's readings, and a Measure Hz moved before step 1 is saved — is mirrored to sessionStorage through `ckSessGet`/`ckSessSet`, each keyed so it only comes back where it still applies (keys in [PERSISTENCE.md](PERSISTENCE.md)). Because closing the window does not reset DECODE, step 1 carries a **START OVER** button once anything is typed, which clears it. MEASURE is one column of two numbered steps — `STEP 1 · NAT BAL SETUP`, then the optional `STEP 2 · ARB SCALE SETUP`, which is locked until step 1 has a reading because `solveArbScale` needs it. Every reading is a row in a table laid out as the trip into the game — what to set, the box for what the game shows, and a status from one vocabulary, `fitStatus` (NOT SET / SET / FITS / OFF ±n, plus RETAKE and CHECK set by the caller). Step 1's table holds every reading taken with the bars at 1: the NAT BAL row, whose one Hz box across both axles *is* Measure Hz (`probeHz`, wheel-stepped), then in Forza modes (`tyreOk`) the two optional **SPRING SPLITS** rows, each with its own front and rear spring-rate `NumBox` in the UNITS spring unit, at the decimals the NAT BAL row prints its rates at (`splitDp`, so 0.1 lb/in), wheel-stepped live by the unit's step and held to the rates of `HZ_MIN`/`HZ_MAX` rounded inward, editable per car because a car's spring range decides what it can reach. The state is the rate, in lb/in (`splitLbin`, seeded from the stored row's Hz or `TYRE_SPLIT_DEF` snapped to the printed rate), and `splitHz` derives the Hz the fit and the stored row use from it on the corner mass. Holding the rate keeps a typed rate through a weight edit in DECODE; a read row instead follows its stored Hz through one (an effect keyed on the corner masses' values), since its reading is stored as Hz. The Hz sits under each rate, a status under each reading. Four columns, and the `.ck-reads` CSS narrows the boxes inside both steps' tables, because three boxes and a row tag a row is a phone's width and `.num` is 80 px everywhere. Split reading boxes are disabled until NAT BAL is typed, since the fit needs it. A reading is stored with the Hz it was typed at (`setNat`, `setSplitBal`) and the fits use those, so moving a row's Hz afterwards clears nothing: the row reads RETAKE (`arbHzMismatch` for NAT BAL, `splitRetake` for a split, judged on the printed rates rather than raw Hz, which a row stored from the old Hz boxes or in another unit doesn't round-trip to) and one note under the table says the reading stays in use until a new one is typed. That replaced an `arbHzMismatch` paragraph in each step and a split Hz edit that cleared its row, where one wheel notch threw a reading away. Seeds: NAT BAL's is `natEst` (the display at the live Measure Hz, bars at 1), a split's is `splitExpect` — one tyre's answer, so an untaken split's status is instead the range every plausible tyre gives (`splitBand`, from `splitBandOf`), a read split outside it by more than the rounding is CHECK (`splitBad`), and a line under the split rows prints `tyreSplitSdOf` for their Hz as set — step 2's is `arbExpect` (`arbProbeBalOf` at `arbSolveHz`, with `arbPartialScaleOf`'s one-scale fit of the readings typed so far once there are any, else the scale in use). Step 2's boxes are `seedOnFocus`: focusing one — a click, or Enter's hand-off from the row above — enters its seed, since after a reading or two the rest usually match it; Escape in the box unsets it again. NAT BAL and the splits keep the edited-only rule. NAT BAL's box is `commitOnEdit`, so retaking it at a new Measure Hz commits even when the number is the same. Enter in any reading box (a `data-ck-read` wrapper) moves to the next enabled one down the tab — NAT BAL, the splits, then step 2 — through `ckProbeRef` and `focusNextRead`; NumBox hands `onEnter` its input because the box has already blurred by then. Step 1 ends in an **IN USE** block: the natural (`measuredNatBalOf`, three decimals once splits refine it) and, in Forza modes, the tyre (`tyreHzOf`, with the fit's 1σ in the note under it, dropped on a misfit), with CLEAR SPLITS (`TYRE_SPLITS_CLEARED`) and CLEAR; step 1's CLEAR and the sidebar's ✕ both write `NAT_BAL_CLEARED`, which drops the splits with the reading. The intro (`CkIntro`) names only what the game has: BeamNG has neither splits nor step 2. Step 2's note prints step 1's springs at `arbSolveHz`. `arbReads` is mirrored to sessionStorage (`suspos_ck_arb_reads_v1`, see [PERSISTENCE.md](PERSISTENCE.md)), keyed to the step-1 reading, so closing the window mid-set no longer loses it. Each step's `Card` `headerRight` carries its own state chip (NOT SET / SET n / DEFAULT n / RE-MEASURE n) — step 1's goes amber on `natBalStale` and step 2's on `arbScaleStale`, so both steps flag a reading the chassis has moved out from under, and step 1's amber block also says the ARB scale below rests on it. The module-scope `CkPhase` / `CkChip` / `CkNote` / `CkWarn` / `CkIntro` helpers exist so both steps — and both **tabs** — share one rhythm: what to set, then what to type back. (They were local to this block until DECODE became numbered steps too.) Step 2 ends in a **SCALE IN USE** toggle (`DEFAULT 540` / `MEASURED n`) rather than APPLY/RESET buttons — `DEFAULT` nulls the stored reading to hold `sanitizeTune`'s flag-off-means-null invariant, and `MEASURED` is disabled until `arbCanMeasure` (a fresh set of readings, or a scale already applied). MEASURED writes `measuredArbPatch`: the scale, the NAT BAL it was fitted on, and `measuredArbTyreHz`. Once in use it **follows its readings**: an effect keyed on `autoSig` (step 2's readings, NAT BAL, and the split readings with their Hz) re-stores the patch after an edit made in the window, when all four readings are in and the scale's own NAT BAL is still the one in use. It never fires on open — `autoSigRef` starts at the opening signature — so a car opened on readings that now fit differently shows the "readings above now give n" line and waits for the tap. Without it, taking the splits after step 2, the order with fewest spring changes, always ended on an amber RE-MEASURE. `arbSolveHz` anchors both solves to `ch.measuredNatBalHz`, never the live `probeHz`. A stale scale whose NAT BAL was cleared renders a `USE DEFAULT` button inside the locked branch — without it that state has no way back to the default, since every other route to the toggle needs step 1. DECODE is the same two-numbered-step column: `STEP 1 · TUNE INPUTS` (mass, then alignment, bars, springs, damping, each under its own `CkPhase`; the owner's order) then `STEP 2 · DECODED TUNE`. DECODE's state is only what was typed (`entry`, `{gameMode, typed, vals}`): an untyped group shows `decodeCurrent`'s values on every render, so a weight edit moves its boxes, and the first edit in a group copies the values shown before applying itself. The boxes are `Field`s with `commitOnEdit`, so typing the number already shown still enters the group. Damper and bar boxes have no `max`: a number past the game's range stays on screen with its reason. Mass is not a group, since it writes to `ch`. Escape in one of those boxes puts back the whole `entry` its focus began with (`undoEntry`, NumBox's `undoOf`), since ↑/↓ and the wheel take the group as they step. Step 2 has no readouts, table or buttons until a group is typed; then the Hz and damping ratios (springs or dampers typed; the untyped half is read off the result), `DecodeTable` drawing `decodeRows`, and under a **WHERE IT GOES** phase the two buttons, each with its own line of what it touches: IMPORT TUNE writes the patch in one `commit`, SAVE TO GARAGE keeps it as a build for later. `DecodeTable` has a `<tbody data-row data-mark>` per output, so the reasons under a row belong to it. In Beginner, springs typed write `rideRef:'front'`, so the patch anchors ζ and bump on the **front** axle: STANDARD's exact-anchor axle follows Ride Reference, and the two have to move together, and once didn't. Dampers typed alone keep the tune's own Ride Reference and are anchored on it ([HISTORY.md](HISTORY.md)) |
| `useDialog(ref, onClose)` | the keyboard half of a modal dialog, on `CheckerModal` and, through `DialogBox` (a `<div>` that calls it, for a dialog drawn inline in `App`), the data modal. Focus moves to the element on open and back to the opener on close, or to ⋯ (`MORE_MENU_SEL`) when the opener has gone or is hidden. Tab wraps inside over `dialogStops`, which skips hidden and disabled controls, and carries on from the last control when a box has blurred itself. Escape calls `onClose` unless a box or tooltip used it, or another `aria-modal` dialog has opened above, which then gets the Tab trap instead. Its key listener is on `<html>` and stops Escape there: past React's and `Hint`'s, short of the `document` ones, so the layout panel and the edit view don't close too. Every other key goes on, so Ctrl+Z and redo work with the dialog open |
| `GlossaryModal` | glossary lookup (GLOSSARY under the header's ?, or ⋯ on a phone). zIndex 1100, above every other modal, the ⓘ tooltip and the tutorial card. Opens on ALL. Each group is split by `TierRule`s into BEGINNER, INTERMEDIATE and PRO sections, entries in `GLOSSARY` order inside each. A BEG / INT / PRO chip filters with one of two scopes: ONLY (the default) shows that tier's own entries, then an "ADDED AT …" section holding just the paragraphs that tier adds to lower-tier entries (`data-glossary-add`, title links to the whole entry); UP TO shows every entry at or below the tier and hides `[INT] `/`[PRO] ` paragraphs above it. Filter and scope are session state, not persisted, and search runs inside them. `focus` (a `GLOSSARY` id) scrolls to and flashes that entry on open; SEE buttons jump the same way, widening the filter or clearing the search when either hides the target. Scrolls by `offsetTop` inside its own scroller, never `scrollIntoView` (it can move the page behind on mobile). Escape closes it from a capture-phase document listener, so nothing underneath sees the key. Its `role="dialog"` and `aria-modal` are how `useDialog` knows it has opened over Tune Check. `App` owns the wiring: `glossaryBridge.open(id,{from,keyboard})` sets `glossaryFocus` and re-keys the modal per focus, and on close focus returns to `from` only when the link was used from the keyboard. The box has a fixed height so the search field never moves. Group headers (`data-glossary-group-hdr`) are sticky and a section strip (`data-glossary-goto`) jumps between them; a search replaces the groups with one ranked list (name hits, then text hits) with a hit count and `<mark>` highlights. SEE chips and ADDED-AT titles push onto a Back stack (`data-glossary-back`, Backspace or Alt+←); with the stack empty, BACK on a modal opened at an entry closes it. ONLY / UP TO pressed under ALL apply to the reader's own tier |
| the data modal | SHARE (COPY CODE / COPY LINK) / LOAD CODE / BACKUP / RESTORE (inline in `App`, not a component). LOAD CODE stages into `pending` and applies through `mergeTune` — see the share-parts suite below. A tune from DECODE stages there too, as `{from:'decode', gameMode, vals, typed, on}`: only the typed numbers, rebuilt over the live tune on every render, with `on` its own ticks. It is written by `decodePatch`, not `mergeTune`, because typed springs also change ARB Balance, which is in the ARB part. RESTORE stages too, in its own way: one `chosen(kind)` predicate drives both the per-row counts it prints (`3 restored, replacing your 1 entry`, amber where something of yours drops) and the entries actually dropped, so the summary can never describe a different restore than the one that runs. It is the only action that replaces entries the garage cannot undo, hence the net-effect box and the two-tap `ConfirmBtn` |
| `TutorialPanel` | the guided tours. The body (`data-tut-body`) is `white-space: pre-line`, so a `\n` in a step's `body` is a line break. In BeamNG a step's `bng`, where it has one, replaces `body` (the `game` prop). A step's optional `glossary` ids render a TERMS row of links (`data-tut-terms`) under the body that open the glossary at that entry; this replaced the old per-step `terms:` field and the INT guide's two "Key Terms" steps |
| `OverwriteBtn` | *(no current call site — `useTwoTap`, the hook behind it, is what the garage reuses)* |
| `MenuButton`, `MenuItem`, `MenuHead` | The desktop header's menus (the game · level chip, ⋯, ?). `MenuButton` is a `tbtn` that opens a `role="menu"` panel under it: a click toggles, Escape (focus back to the button) or a press outside closes, an item's `onClick` gets `close` through the render-prop. Opened from the keyboard it focuses the first item and the arrow keys walk them. `force` holds it open and ignores outside presses — a guide step spotlighting an item. `MenuItem` is one row (label, optional note and tag, `tone` for RESET's red); `MenuHead` a group caption |
| `ConfirmBtn` | A labelled full-width two-tap button (`RESTORE` → `SURE?`), the same idea as `OverwriteBtn`'s glyph. It exists as a component because `useTwoTap` is a hook and its caller — the RESTORE panel's REPLACE; MERGE takes one tap — is an IIFE inside `App`'s render |
| `ErrorBoundary` | wraps the app |

The GARAGE drawer itself is inline JSX in `App` (it needs a dozen handlers off
`App` state); only the per-entry card is factored out. `Sec`'s count above is
hardcoded prose — verify it rather than trusting it after any section change.

Note `HandlingVerdict` / `PhaseVerdict` and the RESPONSE factor breakdown render **only** when
the handling-balance panel is expanded, the VISUALS tracks render **only** inside
VISUALS (hidden entirely in BEG), and the GARAGE drawer renders behind a toolbar
toggle. None of them are reachable from a cold page load, which matters when
testing.

### Glossary and hints

**`GLOSSARY`** is an array of groups (`{group, terms}`) in the app's own section order —
Geometry & Weight, Balance Target, Alignment, Roll & Anti-Roll Bars, ARB Modes,
Ride & Springs, Ride Setup, Damping, Brakes, Differential, Handling Balance, Readouts &
Visuals, Tools — not alphabetical. Each entry is `{id, term, tier, short?, def, see?}`:

- `id` — kebab-case, the handle every link uses (`hintTerm`, `term`, a tutorial step's
  `glossary`, a `see` list). Renaming one breaks every link to it silently: an unknown id
  labels its link with the raw id and the jump does nothing.
- `tier` — the **lowest** tier that can see the thing the entry describes, not who it is
  written for.
- `short` — optional link label; `glossaryLabel` uses it, else `term` minus a trailing
  parenthetical.
- `def` — paragraphs split on a blank line (`\n\n`). A paragraph opening `[INT] `
  or `[PRO] ` applies only from that tier up; `glossParas` turns the label into a badge and
  the brackets are never shown.
- `see` — related ids, rendered as SEE buttons that jump within the modal.

`GLOSSARY_SUM` (beside `GLOSSARY`, keyed by id) holds each entry's one-line summary, shown first
and searched. It is kept apart so def edits and summary edits never touch the same line, and
like an untagged paragraph it must hold for the entry's own tier. Titles read as the app prints
the name, then an optional `(…)` qualifier in Title Case, rendered small and grey.

`GLOSSARY_BY_ID` resolves an id; `glossaryLabel(id)` is the text of a "TERMS: … ›" link;
`glossaryBridge.open` is a module-level slot `App` fills so a `Hint` or `TermLink` deep in
the tree can open the modal without prop drilling. Beside `GlossaryModal`: `TIER_RANK`
(the filter's ordering), `TIER_NAME`, `TIER_COLOR`, `TierBadge` and `TierRule` (the only
place tiers are coloured — the BEG/INT/PRO buttons are plain `.tbtn` / `.tog`) and
`glossParas`. `TierBadge` has two looks that must stay distinct: solid for an entry's own
`tier`, outlined `INT+` / `PRO` on a ruled block (`para`) for a tagged paragraph. Group names
carry no tier — the tags do. The modal's filter
chips and search are session state; nothing about the glossary is persisted.

**Where depth lives.** A hint (`Hint` text, a verdict tip, a `title`, a tutorial body) is
the one-line version: what the control does and which way it moves things, kept to about
200 characters (tips 160, `title` tooltips 120, tutorial bodies 320). Mechanism, formulas,
edge cases and the "why" go in the glossary entry the hint links to. When a hint grows past
that, move the detail into the entry rather than widening the tooltip. Always-visible guidance under a control, such as
the mode guide (`MODE_GUIDE`: the picked mode's purpose under a selector, beside an ⓘ that keeps the mechanism, with a
COMPARE section behind a toggle), is quoted in HINTS.md like a hint, but checked by its own `tests-docs.js` check rather
than `ANCHORS`, because its tables are markdown tables, not quotes. Other such constants have no `hint` in their names, so
`tests-docs.js` finds them through `ANCHORS` entries: a new piece of such text needs one too. `tests-docs.js`
enforces looser ceilings (hints and tips 260, `title` 160) so a template hint whose
interpolated value runs long doesn't fail the suite; the targets above are the habit.

**The tier-context rule.** A hint names only controls and readouts that every tier
rendering it can see — a control shown at INT and PRO must not tell an INT user to use a
PRO-only setting. Where a hint genuinely differs by tier, the existing `uiMode` branches in
the hint expression stay (the ARB
Balance Mode hint's PRO-only modes, `HandlingVerdict`'s BEG/INT tips); do not collapse them into one string. The glossary does the reverse: its
untagged paragraphs must hold for the entry's own tier, and anything higher goes in an
`[INT] `/`[PRO] ` paragraph.

---

## Sidebar zones and tier gating

Every spotlightable region carries an `id="zone-…"`, used by the tutorial
system for focus/dimming. There are 24 in the source; which exist in the DOM
depends on the tier.

- **All tiers**: `zone-garage` — the right-side GARAGE drawer (on a phone, the GARAGE view). It is *not* part
  of the sidebar, so it sits outside the per-tier lists below and is the only
  zone present at every tier regardless of panel.
- **All tiers**: `zone-toolbar` — the tune's actions. On desktop it is the header's action
  group (↩ ↪ SHARE ⋯, with CHECK and RESET inside ⋯); on a phone it is the phone header's
  ↩ ↪ ⋯, with SHARE inside ⋯ too. Exactly one of the two renders (`isMobile`), so the id and the
  `tb.*` spot ids serve both, and every guide step that focuses `toolbar` works at either width.
  `actMenuForced` opens ⋯ for a step that spotlights something inside it.
- **BEG** renders its own panel in three headed groups (1 · YOUR CAR, 2 · WHAT IT'S FOR,
  3 · FEEL): `zone-layout-build` (Layout only, despite the name), `zone-weight`,
  `zone-build-type` (Build and USE ALL), `zone-ride-stiffness` (Stiffness), `zone-balance`
  (Balance and its Balance Mode), `zone-character` (the Damping slider, which replaced
  Character; the id stayed so tutorials and layouts keep finding it), `zone-throttle`, plus
  `zone-output` and `zone-balance-bar`. No `Sec` sections at all, and no VISUALS. The panel's
  sliders are thin mappings onto stored fields (Balance through `begBalMult`, Damping through
  `begDampZ`, Throttle the EXIT field with EXIT's FWD flip), so Beginner stores nothing of its own
  and a tune moves between tiers unchanged. Its modes are one table, `BEG_LOCK`, spread by
  `loadPreset`'s Beginner branch and by `begLockFe`, which first turns MANUAL springs and dampers into
  HZ, MULTIPLIER, CHARACTER and BUMP RATIO (`manualEquivalents`). The tier effect writes `begLockFe`, on
  entering Beginner and whenever a MANUAL mode turns on there (`begManual`: a build, code, backup or ↩);
  so does `switchTier`, inside an undo step when entering Beginner changes anything (`begNote` says what). Throttle's MANUAL lock and its
  "Diff set by hand in Pro." line are live, not dead: the tier effect clears `diffManual`, but a
  share code or garage load can bring a MANUAL diff in at BEG (see "Leaving PRO" below), and then
  EXIT does nothing, so Throttle locks rather than move a value that isn't applied.
- **INT** switches to the sectioned sidebar: `zone-mine` (MY CONTROLS, only while the layout pins
  something; never during a guide), `zone-chassis`, `zone-build`,
  `zone-brakes`, `zone-alignment`, `zone-drivetrain`, `zone-arb`, `zone-feel`, `zone-damping`,
  plus output and balance bar, and `zone-visuals` — not in the sidebar but its own column
  or view (`visualsPanel`), present only while VISUALS is shown.
- **PRO** adds `zone-balance-target`, and unlocks extra
  controls inside the shared sections (CHASSIS geometry, ARB MECH/CO-SOLVE,
  RIDE BALANCE MECH). PRO's CHASSIS is grouped by data source with
  `SrcHead` headers, and holds the MEASURE NAT BAL entry point under FROM THE
  GAME, where the stale NAT BAL and ARB scale flags lead.
- **All tiers**: `zone-flags` — the FLAGS panel (`FlagsPanel`), in GARAGE's slot: only one of the two is
  open. Always mounted, like `zone-garage`. A guide starting closes it.
- **INT and PRO**: `zone-layout` — the LAYOUT panel (`LayoutPanel`), present only while it is open.
  Only the Layouts guide (`TUTORIALS.layout`) focuses it, through the `lp.*` spot marks on the
  panel's parts.

### Leaving PRO: what the tier effects reset

Two effects in `App` run on `uiMode` and `restoreTick` below PRO:

- **Geometry scaling** writes wheelbase and both track widths from Weight. Those are PRO-only
  inputs, so below PRO they are a function of Weight, and leaving PRO rescales them. CG Height is
  deliberately not in it: it is an input at INT (MANUAL CG) or follows ride height, and scaling it
  overwrote a typed value on every weight edit and every load.
- **The tier fallback** is one effect with one write per store: `fe` (BEG's simple-mode lock, then
  ARB Balance Mode MECH / CO-SOLVE / CHASSIS → WEIGHT and RIDE BALANCE MECH → MULTIPLIER), `dr`
  (`diffManual` off; POWER SPLIT's SOLVE EXIT needs no reset, since below PRO it is not applied). Alignment has no entry: INT has the whole section, and
  `alignOut` reads pure AUTO at BEG without touching what is stored. **Keep it one write per store**, so the lock and
  the fallback land together. The BEG lock was once a separate effect, and back when `usePersist`'s
  `set` applied updaters to the render-time value it was erased on every switch to BEG. Same-tick
  updaters compose now (see [PERSISTENCE.md](PERSISTENCE.md)).

Nothing is restored on returning to PRO. A PRO-only setting that arrives *below* PRO by a share
code or garage load (neither changes `uiMode`) stays until the next tier change, so the loaded
tune computes as its author made it. The screen says so instead of hiding it: a
MANUAL diff below PRO, which has neither the AUTO sliders nor the PRO-only lock fields, gets a
note in DRIVETRAIN listing the locks in use instead of a blank diff section.

### Tier differences that look like gaps but aren't

- **FRONT AXLE EXIT shows for a SPORT diff** (AWD, INT+) while ENTRY and CENTRE POWER SPLIT hide.
  EXIT drives front *accel* lock, which a Sport diff has (the card shows a live Front Accel);
  ENTRY drives decel lock and POWER SPLIT the centre lock, which Sport lacks (N/A on the card).
  Hiding FRONT EXIT would leave `diffFrontExitBias` moving an output with no control.

`zone-presets` no longer exists. It was duplicated across the BEG panel and the
INT/PRO BUILD section (safe only because the two were mutually exclusive on
`uiMode`); both copies went when the factory presets moved into the GARAGE panel.

Sections are collapsed on load, except those the active layout starts open (its `startOpen`, read by
`open`'s initialiser, so only a load applies it) — `open` is plain `useState`, not persisted.

`open` holds two unrelated kinds of flag. The collapsible **sidebar sections** —
exactly one per `Sec`, ten — are listed in `SECTION_KEYS`
beside the initialiser. The rest are not sections: `balanceExpanded` (the balance
detail overlay), `factoryOpen` (the GARAGE factory list, presets and factory builds), the `vis*` groups
inside VISUALS, and `visuals` itself. **`visuals` stays in the initialiser though nothing reads it:**
VISUALS left the sidebar for its own column or view and left `SECTION_KEYS` with it (so collapse /
expand all don't open or close it), but it keeps its `SECTION_VIS` row, because stored hidden lists name
it, and the guide effect writes an `open` key for every `SECTION_VIS` row.

**Collapse / expand all walk `SECTION_KEYS`, not `Object.keys(open)`.** They are COLLAPSE and
EXPAND under SECTIONS in the header's ⋯ (`moreItems`), once the sidebar's SECTIONS `−`/`+`.
They used to blanket-toggle every key, which reached every one of those: `+` popped the
balance overlay and every visualisation card open, `−` closed the factory list.
Neither is a section, and the blast radius grew
with every flag added to the object.

**Adding a `Sec` means adding its key to `SECTION_KEYS` *and* to the initialiser.**
A section missing from either is skipped by expand-all while still collapsing and
toggling normally, so nothing looks broken. `alignment` was missing from the
initialiser and behaved exactly that way: it read as falsy, its own header worked,
and the only symptom was `+` not opening that one section, in PRO only — with a
tutorial step that writes the key papering over even that. `tests-docs.js` checks
the initialiser against every `open.*` and `tog('...')` use in the source.

### Section jump bar

INT and PRO draw a row of chips at the top of `.sidebar-scroll`, sticky, one per section this
tier renders and `secVis` shows, in `sidebarOrder`, except those the active layout leaves off
(`noChip`; a hidden section, or its stub, gets none either, and `visuals` never does). Chip text is the row's `label`, or `JUMP_LABEL` where that is too long. A chip runs
`jumpTo(key, true)`: it toggles the section like its header (opening one makes it the active one,
so VISUALS follows, as `tog` does), and after that render scrolls the section's `zone-*`
(`SEC_ZONE`) to just under the bar, so a section closed from above the view isn't left out of
sight. MY CONTROLS' GO calls `jumpTo('mine')`, which only opens.
The scroll divides out `uiZoom`, since `getBoundingClientRect` is zoomed and `scrollTop` is not,
and waits on a timeout rather than an animation frame, which was skipped outright in testing.
Lit chips are the open sections, and carry `aria-pressed`. A last chip, ✎, opens the layout panel. The row wraps (two lines at the
sidebar's usual width) instead of scrolling sideways, so no chip is out of sight with a mouse.
It is not drawn in the edit view, whose pinned bar takes the same place, or while a guide runs,
since the guide scrolls and spotlights sections itself and a sticky row would sit over the
section it scrolls to the top.

### Layouts: the layout panel and the on-page edit view

What is hidden, and what is held, lives in **layouts** (── Layouts ──): named sets of a hidden
list and a held list, `suspos_layouts_v1`. Each tier with the edit view (INT, PRO) picks one per game in
`assign`, so FH, FM and BeamNG can differ. `App` resolves the **active layout** from `uiMode` and
`fe.gameMode` (`layoutGame`); BEG has none. `hiddenHere` is its hidden list filtered to ids this
tier renders (`hideIdValid`), and is what `LayoutCtx`, `secVis` and the stubs read; `heldHere`
is the held list filtered the same way, which HOLD reads;
`hiddenCount` counts only what this game can show (`hideIdApplies`, which also reads a row's
`games`). A layout may hold ids of every tier, so one layout can serve INT and PRO. Every edit
goes through `editActiveLayout` (`setManyHidden`, `setSecHidden`, `showAllHere`, `toggleHold`,
`holdAllHidden`, `releaseHolds`).

Two ways to edit it:
- **The layout panel** (`LayoutPanel`, `layoutPanel` = its open tab): LAYOUT… under SECTIONS in
  ⋯, the ✎ chip at the end of the jump bar, or LAYOUT on the output panel's "N output parts
  hidden" note (TUNE tab). It lists every part by its `HIDE_ITEMS` `label`, other modes' parts
  included, so a control can be hidden without first selecting its mode, and marks a hidden part
  that still applies (`layoutChangedIds`, from `sectionChanged` / `hiddenChangedIn`).
- **The on-page edit view** (`layoutEdit`, EDIT ON PAGE in the panel): it opens the sidebar
  (`goView('inputs')` on a phone), and while it is on ⋯'s item reads ✓ DONE EDITING. The top of
  the sidebar becomes a pinned bar (✎ EDITING LAYOUT, the layout's name, SHOW ALL, DONE) over a
  banner; a strip with a second DONE sits at the top of `zone-output`. Every hideable part is
  drawn, and a click toggles it in the active layout. Sections stay collapsible there (VISUALS
  included); a whole section hides through the small HIDE button in its header. It exits on DONE,
  Escape, a tier change, or a guide starting. It replaced the SECTIONS modal, which could hide
  whole sections only.

Neither runs during a guide or in BEG, and each ends the other.

**Section order, start-open and chips.** Besides `hidden` and `held`, a layout holds `order`
(every `LAYOUT_SECS` key once), `startOpen` and `noChip` (subsets). The sidebar's section blocks
are written in their default order, each wrapped as it stands in a keyed fragment of one map,
`secEl`, which the render draws in `sidebarOrder`: the active layout's `order`, or `LAYOUT_SECS`
in BEG and while a guide runs (steps place their cards by where a section sits as well as by its
id). The page order is the drawn order, so Tab follows it. `startOpen` is read once, by `open`'s
initialiser. In the panel's SIDEBAR tab each section has a ⠿ handle (pointer events, so mouse,
pen and touch alike, with `touch-action: none`; the list redraws in the landing order while it
moves and scrolls at its edges), ↑ ↓, START OPEN and JUMP CHIP; RESET ORDER restores
`LAYOUT_SECS`. A tier moves only the sections it renders: BALANCE keeps its slot while INT
reorders around it, so one layout serves both tiers.

**Output order (`outOrder`).** A layout orders the output panel per family of games
(`outFamily`): Forza (Horizon and Motorsport) moves its six cards, keyed by their `HIDE_ITEMS`
ids, and BeamNG moves its front | rear grid's three rows (`bng.drive`: brakes and diffs,
`bng.susp`: the mode summary, both suspension cards and the ARB caveat, `bng.align`) whole, so a
front card always sits beside its rear one and `BeamngGrid`'s pairing still lines up. The Forza
cards are wrapped like the sidebar's sections, each as written in a keyed fragment of `outEl`;
the BeamNG rows are fragments inside the grid, which add no grid items. `outOrder` is the
layout's, or `OUT_ORDER_DEF` in BEG and during a guide. The panel's TUNE tab has CARD ORDER ·
FORZA or ROW ORDER · BEAMNG (↑ ↓, RESET ORDER) for the current game.

**Output figures (`OUT_FIGS`, `figs`).** The smaller numbers beside an output value, and the line
under each Forza card, are output figures: `OUT_FIGS` lists each by a permanent key (`spr.hz`,
`dmp.bratio`, `brk.grip`…) with its card, panel label and gates (`tiers`; `forza` for the card
lines; `def:false` for the ones off under AUTO). The view builders (`springView`, `arbView`,
`dampView`, `alignView`, `brakeView`, `diffView`) write each row's figures as `{k, kind, text}`,
and `kind` is worked out from the modes the solve ran: `set` when the figure only repeats a
sidebar setting (the Ride Ref axle's Hz while Ride Stiffness is in Hz, the multiplier under
MULTIPLIER, the reference axle's ζ under CHARACTER, a figure a balance mode evens exactly on the
other axle), `solved` when the solver worked it out from other settings, `info` when no setting
reaches it. `outFigShown` is the rule: AUTO drops `set`, shows `solved`, and shows `info` unless
`def:false`; a layout's `figs` map (`{key: 'always' | 'never'}`, an absent key = AUTO) overrides
it, front and rear together. **AUTO is per tier**: a figure's `auto` (`{tier: 'always' | 'never'}`)
is that tier's AUTO, ahead of the kind rule. It is how each tier's output is pitched, and it is
code, not stored, so it reaches every existing layout with no migration. BEG, which has no layout,
keeps Hz, the rear's ratio, rebound ζ and bump ÷ rebound even where they repeat a setting, and
drops the roll shares, settle times, dynamic camber, caster's steer camber and `acts like`; INT
drops the roll shares, bump settle time and caster's steer camber; PRO has none. Change a tier's
output here, not by seeding a layout. The panel tags a figure this tier's AUTO drops with the
first tier up that shows it (`outFigAutoFrom`), so a dropped figure points at the next level.
App passes `{figs, tier}` through `OutFigCtx`: the active layout's `figs`, or `OUT_FIGS_AUTO` in
BEG and during a guide (which therefore show the tier's AUTO); `useFigs` filters, and `FigSpan`
draws a solved figure bright, an info one muted and a set one (shown only by ON) faint; a set
figure shown by a tier's `'always'` is drawn muted, since the tier shows it on purpose. `cardFigs` (App) builds the
Forza cards' `CardFigs` line: each card's balance effect, the Handling Balance bar's own term for
it by phase (INT points from `tune.bSp`, `tune.bAb`, `bDampBias`, `bBrakeEntry`, the diff's
`bDiffDecel` / `bDiffAccel` and `alignBal`; PRO grip-margin % from `phaseMargins`, with a
direction only for damping, diff lock and alignment, as `DirSeg` gives), and the ARB card's front
share of all roll stiffness. BEG draws no card lines. BeamNG's rows read the same builders, so
they follow the rule, but it has no card lines yet. The panel's TUNE tab lists FIGURES per card
with AUTO / ON / OFF (`.lp-seg`) and ALL AUTO. `tests-sections.js` checks every key the render
writes against the table, the rule, `repairFigs`, the gates, and each card's line.

**Change marks (`marks`).** A layout's `marks` (`MARKS_DEF`, `repairMarks`) run the output's
changed-value marks (`OutRowBody`). `end` (`MARK_ENDS`) is what ends a round of edits: `both`
closes it `idle` s after the later of the last edit and the last window change while the window
has focus, or `away` s after it while it hasn't, so every switch to or from the game restarts the
clock; `timer` closes it `idle` s after the last edit and ignores windows; `window` closes it the
moment the window loses focus; `edit` makes every edit a round (only the last edit's changes
show); `off` marks nothing. A closed round's marks hold `hold` s and clear — counted from the close
or, except under `timer`, from the return to the window, and paused while away — or until the
next edit when `hold` is null. `was` (`MARK_WAS`) is how a mark gives the old value: `auto`
(inline where `NO_HOVER`), `inline`, `tip`. Times are whole seconds, `MARK_S_MIN`..`MARK_S_MAX`.
App runs it from `outPhaseRef` (`open` / `closed` / `clear`), `outGenRef` (`at`, `editAt`),
`outClosedRef` and `outAway` (window blur with the document unfocused, or the tab hidden), one
timeout re-armed by each edit, phase step, window change and `marks` edit. The panel's TUNE tab
edits it under CHANGE MARKS, listing only the times the chosen `end` uses.

**Hidden choices (`HIDE_OPTS`).** A selector's single choices can be hidden too. `HIDE_OPTS` maps
a control's `HIDE_ITEMS` id to its choices, `[value, label, {tiers, games}?]`, and a choice's id
is `control:value` (`arb.balMode:mech`), stored in `hidden` like any other id and as permanent:
retire one, never reuse it. `optOf` reads one back; `hideIdValid` / `hideIdApplies` take a
choice where its control applies and its own gates allow (CHASSIS / MECH / CO-SOLVE are PRO,
BASIC is Forza's). Each choice button carries `data-opt="value"`; `Hide` provides its id through
`HideIdCtx`, and `OptionSeg` drops the hidden ones before working out its columns, so the rest
close up. The choice selected now always stays, dashed and titled, so a selector never reads as
having nothing picked; switching away hides it. The panel shows a control's choices as chips under
its row (lit = shown). A choice never holds anything for PERSIST. `tests-sections.js` checks every
`data-opt` against the table and every listed control for tagged buttons.

**VISUALS parts.** Inside a VISUALS question group (`Hide id="visuals.q.<group>"`, in
`VIS_HIDE_ID`), `VisPart id` hides one chart (a `HIDE_ITEMS` row `visuals.q.<group>.<part>`, one
segment below its group's row, which `tests-sections.js` checks). It is not a `Hide`, because the
group is one and Hides don't nest, so it has no edit-view toggle; the panel's VISUALS tab lists it
under its group. Lift and ⚠ lines stay outside every `VisPart`. While the VISUALS guide runs it wraps its chart in a `data-hid` div (a flex column, so a child's `alignSelf` still applies) for the guide's spots; otherwise it adds no element. The per-mechanism ids these
replaced (`visuals.ride`, `visuals.ride.hz`, …) are retired: `repairLayout` maps them through
`migrateVisHidden` before `hideIdKnown` drops unknown ids, and none is reused.

**MY CONTROLS (`mine`).** A `SECTION_VIS` row with no fields, first in `LAYOUT_SECS`, and a
`Sec` of its own in `secEl`, drawn only while the active layout pins something this tier and
game can show (`minePins`, `mineShown`) and never during a guide. A layout's `pins` are
`HIDE_ITEMS` ids of sidebar controls (`pinnable`: not ⋯, output, bar or VISUALS parts). **A
pinned control is still built by its home section**: `Hide` finds its slot
(`[data-pin-slot="id"]`, one per pin in MY CONTROLS' body) after each commit and portals its
children there, wrapped in `data-pin-home` so `noteActiveSec` credits the home section, not
MY CONTROLS. So every prop, closure and handler stays as written, and nothing about a control
has to be duplicated. The price is that the home section must render its body: `secProps`
passes `pinned` (how many of its controls are on show in MY CONTROLS), and `Sec` keeps the body
mounted with `display:none` while it is shut, a stub or hidden outright. That is also what lets
a layout hide ANTI-ROLL BARS and keep ARB Bias. An open home section starts with "★ n in MY
CONTROLS" and GO (`jumpTo('mine')`).

`pinOn` (MY CONTROLS shown, not the edit view, not hidden) gates the portals; otherwise pinned
controls stay at home. In the on-page edit view every pinnable part carries ☆ / ★ (`.hz-pin`)
and MY CONTROLS shows only a note. A pin applies only where its control renders, so one whose
mode isn't selected leaves an empty slot (`:empty`, no room). Pinning shows the control if it
was hidden, and a layout's first pin adds `mine` to `startOpen` and opens it. A pinned control is
in sight, so a hidden home section whose only changes are pinned leaves no stub
(`sectionChanged`'s `pinned`). Pinning and holding are separate: a pinned control can be held. MY CONTROLS is
never the active section (`tog`, `jumpTo`), and the guide effect leaves its open state alone.

Two tables under `── Section visibility ──` say what can be hidden:

- **`SECTION_VIS`**: every sidebar section, which tiers render it, and the fields it owns.
  It drives each `Sec`'s RESET (`sectionDefaults`; DRIVETRAIN lays `drBuildDefaultsOf` over it,
  the build's diff type and REC split), whether a whole hidden section leaves a
  stub (`sectionChanged`), and which stored keys survive a reload (`repairLayouts`). A new
  `Sec` needs a row here as well as in `SECTION_KEYS`, and its block an entry in the render's
  `secEl` map (see "Section order" below), or it never renders — `tests-sections.js` checks the
  map against `LAYOUT_SECS`. Its row also puts it in `LAYOUT_SECS`, so stored
  layouts take it in next to its default neighbour (`repairSecOrder`).
- **`HIDE_ITEMS`**: every single part, one row per `<Hide id>` / `hid=` in the render. `sec`
  is its `SECTION_VIS` key, or `toolbar` / `output` / `bar`. `label` is its name in the layout
  panel; `games` (`GAMES_FORZA`, `GAMES_BNG`, or Horizon alone for the diff type) lists the games
  it renders in where that is not all three, so the panel doesn't offer a part this game can't
  show. Both are display only and may change; `tests-sections.js` requires a label on every row. `fields` (`[state, keys]`) are
  the settings the control writes. They belong to its own section or to no section's RESET
  (`arbManF`/`R` and `springShareAuto` are in none). `live(st, tier)`, where given, says the
  fields apply right now: CG Height is computed while its source is RIDE HEIGHT, and Rebound ζ
  does nothing under SETTLE TIME. `tiers` defaults to the section's. **Ids are stored, so they
  are permanent: retire one, never reuse it.** A retired id goes in `HIDE_RETIRED` (after
  `HIDE_BY_ID`); `tests-sections.js` fails if one comes back as a row or a guide spot, and a stored
  layout that hid one drops it on repair. `tbCheck` was a `SECTION_VIS` row
  before this table existed and keeps its spelling (as did `tbDna`, now retired with Vehicle DNA). A control that renders in two branches
  (INT and PRO variants, or Forza and BeamNG output rows for the same quantity) shares one id.
  Its two targets in different Balance Target modes are separate ids, because each applies
  only in its own mode.

A new control needs a `<Hide id>` and a `HIDE_ITEMS` row; `tests-sections.js` fails on an
id in either place without the other.

`sectionChanged` and `hiddenChangedIn` share their gates (`liveKeys`): BALANCE counts only
while `hasBalTargetSolve`, below PRO BRAKES counts only `brakeStock` and `brakeBiasShift`, and
on STOCK only `brakeStock`.
`hiddenChangedIn` is what a shown section's "N hidden settings changed" line counts, and its
SHOW brings back exactly those ids. A hidden setting that still changes the tune is never
silent.

**Never hideable, on purpose:** the FLAGS panel and its button (it lists what is wrong whatever the
layout hides), the balance bar's headline (it opens the breakdown) and the FIT? badge.
Read-outs that are only information (`balance.guide`, `ride.hzStrip`, `dampers.table`) are
hideable. The ones that carry their own clamp or ⚠ state (RIDE's MECH and SHARED solved
read-outs, the ARB NEUTRAL read-outs) are not.

`App`'s `secVis(key)` and `LayoutCtx` both treat everything as shown while `guideOn` (a tier
guide or the balance guide) is set, so a guide's spotlight always finds its zone and its
spots. LAYOUT… is disabled during either guide, a guide starting closes the panel and the edit
view, and BEG never hides anything. The Layouts guide (`TUTORIALS.layout`, App's `lpTut`) is the
exception: it is about the reader's own layout, so it is not `guideOn`. It opens from the LAYOUT
panel's ? GUIDE, runs over the open panel (a step's `lpTab` turns the panel to that tab, and
the card docks left of it as for the GARAGE), and closes with the panel. The VISUALS guide
(`TUTORIALS.visuals`, App's `visGuide`, `{step, shown, snap}`) is not `guideOn` either: it shows
VISUALS' hidden groups and charts through `LayoutCtx` and leaves the sidebar's layout alone. See
[TUTORIALS.md](TUTORIALS.md#visuals-guide).

**HOLD: chosen settings keep their values.** Each layout's `held` list names input sections and
controls (`holdable`: a `LAYOUT_SECS` section other than MY CONTROLS, or a control in one with
`fields`), independent of `hidden`: a setting can be hidden, held, both or neither. Everything in
the active layout's list valid in this tier (`heldHere`) keeps its value through every
`commit()`: a FACTORY preset, LOAD BUILD / LOAD CAR, LOAD CODE, CHECK's import and ⟲
RESET all go through it. `heldItems(held, tier)` expands a held section to its controls with
fields in this tier, and `heldFields(held, tier)` turns the list into `{ch, fe, dr}` keys: a held
section's own fields plus every item's, which is how a held ANTI-ROLL BARS holds `arbManF` /
`arbManR` (outside its RESET). `live` is not consulted. The toggles are HOLD in the panel's rows
(beside hide and ☆), `.hz-hold` beside ☆ in the on-page edit view, and HOLD beside HIDE on an edit
view section header; `LayoutCtx.heldBy(id)` says `self`, `sec` or nothing. In the regular view a
control held on its own wears `.held` (a 2px bar outside its left edge, drawn by `Hide`'s
wrapper as the guide branch draws its own), and `Sec`'s header a HELD / n HELD tag. HOLD ALL
HIDDEN adds every holdable hidden id, PERSIST's old effect in one step. A layout stored before
HOLD, or built by `legacyLayouts`, with PERSIST on gets its hidden ids that can be held, less its
pins (`repairHeld`); the `persist` flag is then dropped.

The hold is applied in the recording setters (`setCh` / `setFe` / `setDr` →
`holdWrite`). While `inCommitRef` is set, a write keeps each held key at its pre-commit value
(`snapRef.current`, through `heldFeValues` so MANUAL dampers follow a change of game) and records it in `keptRef` (each kept key → the value the load wanted), and
every other key the commit changed in `changedRef` (→ [before, after]). `commit` then sets
`holdNote` (the sidebar's "HOLD kept n…" line, naming the layout that held), or clears it.
`holdWarnings` adds one line per held control the commit kept whose mode (`HOLD_DEPS`, each held
value's mode control in its own section) the same commit changed, named in words by
`holdModeLabel`. The six MANUAL values (`ride.manF`/`manR`, `dampers.rebManF`/`rebManR`, `dampers.bumpManF`/`bumpManR`) are in
their mode control's `fields` as well as their own rows, so holding the mode holds its numbers; the warning looks at the mode
field alone (`MAN_KEY_GROUP` lists which `manualOf` group each value belongs to, and `liveKeys` ignores the values of a group that is off).
`arbBalRun` and `rideBalOn` give those rows' `live` the ARB Balance Mode and Ride Balance as they run. A mode with two fields counts a change to either: ALIGNMENT's is `alignManual`,
then `alignAuto` (AUTO or TERRAIN). LOAD ALL (`loadAllHeld`) applies `keptRef`'s values as a commit of its own with
`bypassHoldRef` set, so one ↩ returns to the held result. A load that switches game
is held by the layout active before it. It is applied per write, not as a second update after the
load, because each write is compared with the pre-commit snapshot: a second update could not tell
the load's changes from the held keys'.
`holdWrite` returns an updater, so `usePersist` applies it to the latest value and several
setters in one commit compose; each one's held keys still go back to the pre-commit snapshot.

What it does not cover, on purpose:
- a section's own ↺ RESET (an explicit request for that section, not a `commit`);
- tier, game-mode and validity effects (they keep the tune valid);
- undo / redo (the history step was taken before the load, with the held values in it).

**Guide spots reuse these ids.** A tutorial step's `spot` list names `HIDE_ITEMS` ids, plus
`SPOT_MARKS` (under `── Tutorial spotlights ──`, after `repairHidden`) for parts the edit
view can't hide, drawn as `data-spot="…"`. `SEC_ZONE` maps an item's `sec` to its `zone-*`
key, and the `[tutMode, tutStep]` effect opens sections from it. `spotCss(spot, zones)` is
the stylesheet `App` renders while a step has spots. So a `HIDE_ITEMS` id is also a
tutorial target: retiring one means checking `TUTORIALS` too, which `tests-sections.js`
does. See [TUTORIALS.md](TUTORIALS.md#spots-single-controls-cards-and-bar-parts). The stored layouts are `suspos_layouts_v1`; see
[PERSISTENCE.md](PERSISTENCE.md).

---

## Header layout

**Desktop (`!isMobile`, 768 px and up)** is one row, `desktopHeader()`, grouped by job:

```
SUSP.OS │ INPUTS VISUALS │ ··· │ HORIZON · PRO ▾ │ ↩ ↪ SHARE ⋯ │ ? GARAGE
```

- **Panel switch.** INPUTS toggles `sidebarOpen`. VISUALS is `toggleVis` (the column's
  `visUI.dock` at `VIS_COL_MIN` and up, the swap view's `visView` below, where VISUALS again, or
  the view's own TUNE ›, goes back to the tune). There is no TUNE button: at the column width it
  could only ever be on, and below it it repeated VISUALS' toggle. BEG, with no VISUALS, shows
  INPUTS alone.
- **Game · level chip** (`MenuButton`): GAME and LEVEL as `OptionSeg` rows (`switchGameMode`;
  `tryAccessMode`, which keeps the 🔒 gating and calls `switchTier`, with `lockTitle`), then UNITS…, which opens the units
  modal and shows the current units under it.
- **Actions**, `zone-toolbar`: ↩ ↪ (`tb.undo`), SHARE (`tb.share`, `openShare`) and ⋯, which holds
  CHECK (`tbCheck`), then in INT / PRO a SECTIONS group (LAYOUT…, COLLAPSE,
  EXPAND), then ⟲ RESET (`tb.reset`) — RESET away from undo. `actMenuForced`
  holds ⋯ open while a guide step spotlights one of those. In the edit view, hidden
  `tbCheck` shows inside ⋯ with the usual HIDE / SHOW treatment.
- **? menu:** GUIDE (`askTut`), GLOSSARY (`glossaryBridge.open`, focus returning to ?), then
  SOURCE — or ↻ RELOAD / ↓ DOWNLOAD while `useDeployCheck` reports a newer version, when ?
  also carries a green dot.
- **GARAGE** stays a button of its own at the right.

The header wrapper has `position:relative; zIndex:300` so the menus overhang the body (above the
garage drawer's 200, below the tutorial card's 700 and the modals).

**Widths.** The desktop runs at 1.1× zoom (`uiZoom`), so 768 px is 698 px of layout. Below
1000 px (`hdrTight`) the chip shortens the game to FH / FM / BNG and the wordmark and gaps
shrink; below 900 px the wordmark goes. Measured spare width (the flex spacer) with an empty
garage: 91 px at 768, 138 at 900, 140 at 1000 — room for a three-digit GARAGE count and the
MOTORSPORT label. **Re-measure the spacer at 768 and 900 before adding anything to the row.**

**Phones (`isMobile`)** get one 48 px row, `phoneHeader()`: SUSP.OS, the same game · level chip
(short game name), and `zone-toolbar` with ↩, ↪ (from 360 px; below it REDO moves into ⋯) and
⋯. On a phone ⋯ holds SHARE, then the same `moreItems` as desktop, then the help items, and carries the
update dot, since ? has no room of its own. Both menus open as a `sheet`: fixed 10 px in from
the screen edges, because a panel hung off a button near the edge of a 320 px screen would
run off it. ☰, VIS, GARAGE, TERMS and the GitHub button left the phone header for the bottom
tab bar and ⋯; see "Phone views" below. Measured with no overflow at 320 px.

This replaced `headerCompact`, a width flag (finally `< 1040`) that moved the units, game and
tier controls between header row 1, header row 2 and the top of the sidebar, three gate sites
that had to stay in sync. Placement is `isMobile` alone now.

A container-shaped decision elsewhere follows the same precedent rather than
reusing a viewport flag: the BeamNG output grid collapses to one column on a
`@container (max-width:580px)` query against the output panel's own width,
because that width depends on sidebar state rather than window size. `auto-fit`
was tried and rejected there — on wide monitors `minmax(280px,1fr)` grows to
three or four columns, which breaks the front/rear pairing the layout exists
for. A fixed two-column template plus the container query is the only way to cap
it at exactly two without an unwanted `maxWidth` margin cap.
Forza's output uses the same query in the other direction: `.forza-out` caps its
single column at 680 px so a value stays near its label, and `@container (min-width:960px)`
lifts the cap and flows the cards into two CSS columns (`.forza-cols`) instead. CSS
columns, not a grid, because the six cards differ in height and a grid row would leave a
gap under the shorter one; Forza has no front/rear pairing to keep in line. The container
is the plain `containerType` div around the output; `.forza-out` sits inside it, since an
element cannot query its own width.

The update state lives inside a menu at every width (? on desktop, ⋯ on a phone), so it never
changes the row's width.

### Phone views

Below 768 px the body shows one full-screen view at a time, picked by the bottom tab bar
(`phoneTabs()`): **INPUTS · VISUALS · TUNE · FLAGS · GARAGE**. VISUALS is there only where VISUALS is
(INT / PRO, not hidden in the edit view); GARAGE carries its entry count and
FLAGS its flag count, amber while something is MISSED.

- **No view state of its own.** `mobileView` is read off the flags the rest of the app —
  the guide effect above all — already sets: `garagePanelOpen`, `flagsOpen`, then `sidebarOpen`, then the
  VISUALS swap (`visShown` below `VIS_COL_MIN`), else the tune. `goView` writes them together.
  So guide steps' `sidebar:'open'` / `'close'`, a `garage` focus and a `visuals` focus pick the
  INPUTS, TUNE, GARAGE and VISUALS views with no guide change.
- **Panes are stacked and stay mounted.** INPUTS is the sidebar as a full-width absolute pane,
  GARAGE `zone-garage` and FLAGS `zone-flags` the same, all hidden by `visibility` (no slide); VISUALS and TUNE share
  the output panel as on a tablet. Each keeps its scroll position across tabs. While INPUTS, FLAGS or
  GARAGE is up, `zone-output` and `zone-visuals` under them hide by `visibility` too
  (`phoneCovered`), so no tune card can show through and none is in the tab order.
- **The balance bar stays under INPUTS.** The inputs pane stops `barH` above the bottom (a
  ResizeObserver on `zone-balance-bar`, plus a layout effect that re-reads it before paint on
  every phone render, since the bar folds in the same render that switches the tab), and the
  bar shows only its summary there: the headline, plus a row of the springs and bars (SPR F / R,
  ARB F / R) in the game's own units, live while a slider drags, since the cards that carry them
  are under the pane. That row is drawn only where the stack is folded (`isMobile&&sidebarOpen&&
  !guideOn`), so TUNE never shows it twice. Its values come from `springOutAx` / `arbOutAx`, the
  same calls the SPRINGS and ANTI-ROLL BARS cards, BeamNG's `beamngSuspRows` and RIDE's SPR strip
  make, so none can drift. A taller bar needs nothing more: `barH` moves the pane. Tapping the bar
  opens TUNE with the stack open. GARAGE covers it. The bar's safe-area padding moved to the
  tab bar.
- **Keyboard.** While a text-like field has focus (`kbOpen`, from `focusin` / `focusout`) the
  tab bar steps aside, as the VISUALS footer once did through `sbTyping`.
- **Touch sizes.** The phone block at the **end** of the `<style>` sheet (`max-width:768px`) holds
  every phone override of a base rule; one placed before its base rule loses on source order, as
  `.tog`'s, `.tbtn`'s and a `.num` width once did, silently. It raises the slider thumb to 22 px
  through `--thumb`, which `sliderPosOf` places ticks and labels by, gives the jump chips 32 px,
  and gives the small marks a larger invisible hit area (`::after`) without moving any row: the ⓘ
  (`.hint-i`), `= F` / `= FRONT` (`.copy-front`) and a slider's reference labels (`.sli-ref`,
  downward only, since the slider is above). The tyre-size boxes (`.tyre-in`) go to 16 px there,
  below which iOS zooms the page on focus. `isMobile` and `sidebarOpen` start from the launch
  width, so a phone's first paint is already the phone layout.
- **Focus.** A focused `.num` or `.tyre-in` box gets an indigo (`#818cf8`) border, the colour of the
  app's other focus marks, and a slider focused from the keyboard (`:focus-visible`) a ring round
  its thumb; `.sli` has `outline:none`, so it showed nothing before. A box's and slider's
  accessible name is its label's text (`labelText`), which skips any aria-hidden part, so a
  label that is a fragment still names them.

It replaced an 88%-wide sidebar drawer with a backdrop and swipe-to-close, a full-width garage
overlay with its own backdrop, and VISUALS' ‹ INPUTS / TUNE › buttons.

---

## Deploy check: `useDeployCheck`

The GitHub source link changes once a newer SUSP.OS is live, so an open tab learns of a push.
On a phone it is the header's GitHub button, as below. On desktop it is the last item of the ?
menu (SOURCE becomes ↻ RELOAD or ↓ DOWNLOAD), and ? carries a green dot so the change is seen
with the menu shut. It returns `null`, `'reload'` or `'download'`:

- **`'reload'`** — the page is served over http(s), i.e. GitHub Pages. The link
  becomes a button that keeps the GitHub mark, adds ↻, turns green (`.tbtn.update`),
  and calls `location.reload()`.
- **`'download'`** — the page is a downloaded copy opened as `file://`. Reloading
  would reread the same old file, so the link stays a link, turns green, adds ↓, and
  points at `DOWNLOAD_URL` (GitHub's view of `index.html`, which has a download
  button). Its tooltip says to save the new file over the old one, because a file://
  copy's localStorage belongs to that file's origin, not to the Pages site; SHARE →
  BACKUP is the safe route.

It never reloads or downloads on its own.

How it decides:

- **It compares the app, not a date.** `#app-source` is a `text/plain` script that
  Babel compiles a *copy* of, so its `textContent` is still the exact source this tab
  loaded. `appSourceOf` pulls the same element out of the fetched file with
  `DOMParser`. Any difference lights it, a comment-only edit included. A push that
  leaves `#app-source` alone — docs only, or CSS in `<head>` — does not.
- **The date only gates the download.** A `HEAD` with `cache: 'no-store'` reads
  `Last-Modified`, and only a date strictly newer than `seen` costs the full `GET`.
  `seen` starts at `document.lastModified` when served — the copy *this tab* loaded,
  cache included, which is why a HEAD fetched after load was rejected as the
  baseline — and at "none" off file://, so a downloaded copy's first check always
  GETs. A newer date with identical source (a docs-only deploy) moves `seen` to the
  GET's own date, not the HEAD's, so a GET that hit a stale edge can't skip the new
  copy. A CDN edge still serving an older copy reads equal or older and is ignored.
- **Target**: `location.pathname` when served; `LIVE_URL` (the Pages site) off
  file://. That cross-origin read from origin `null` works because Pages sends
  `Access-Control-Allow-Origin: *` and `Last-Modified` is a CORS-safelisted header.
- **When**: every `DEPLOY_CHECK_MS` (5 min) while the tab is visible, on
  `visibilitychange` / `focus`, and once at open off file://, throttled to once a
  minute. It stops once lit.
- **It is inert** on any other protocol, on a server that sends no `Last-Modified`
  (`document.lastModified` reads "now", the HEAD's date parses as `NaN`), and when
  offline or blocked (the fetch throws; it tries again next tick).
- **Reloading loses nothing.** All state lives in `usePersist` keys (see
  [PERSISTENCE.md](PERSISTENCE.md)), which is what lets the button reload without
  asking first.

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md) for what it misses.

---

## Undo / redo

`makeHistory` (module level, `── Undo / redo history ──`) holds two stacks of
whole-state snapshots `{ch, fe, dr, al}`. App drives it from the
`── Undo / redo wiring ──` block. The ↩ / ↪ buttons live in `zone-toolbar` (the desktop
header's action group, or the phone header's); Ctrl/⌘+Z undoes, Ctrl/⌘+Shift+Z and Ctrl+Y redo, except while a text field
has focus (the browser's own text undo wins there).

The car you're on (`currentCarId`) is not in the snapshot, because SAVE CAR and deleting a car
change it outside undo. A LOAD CAR step carries it instead: `garageLoadCar` maps the snapshot its
step saves to the car you were on (`carStepsRef`, a WeakMap keyed by the snapshot object), and
`undo`/`redo` call `restoreCarOf`, which sets that car again when the snapshot they restore is
one of those (and marks the snapshot they leave, so the way back works). `makeHistory`'s `keep`
predicate (the WeakMap's `has`) stops `close`, `undo` and `redo` from dropping such a step as a
no-op: a LOAD CAR between two cars with one chassis leaves the snapshot unchanged.

**Two kinds of setter, and which one to use matters.** `setCh`/`setFe`/`setDr`
record: every user-facing call site uses them, including `pCh`/`pFe`/…
and props passed to components. `setChRaw`/`setFeRaw`/`setDrRaw` bypass
history and are for effects that *derive* state — the mount migrations, RIDE HEIGHT
→ CG, BEG/INT geometry scaling and mode fallbacks, BOTTOM G, the ARB ceiling reclamp — and
for the restore itself. The ARB unit conversion across a click/physical game-mode change is
not an effect: the game-mode selector does it (`switchGameMode` → `crossArbUnits`, and `crossDampUnits` for MANUAL dampers) in the
same recorded update, because an effect on `physMode` cannot tell a switch from a load. An effect that
used a recording setter would open a step of its own whenever it fires, and would
empty the redo stack right after an undo.

**Steps.** A discrete action — factory preset LOAD, LOAD CAR / LOAD BUILD, share-code
OVERWRITE, CHECK's import, RESET of the tune —
calls `commit(label, fn)` and is exactly one labelled step. Anything else is a
*burst*: the first recorded change saves the state before it, and the burst ends
on a window-level `pointerdown`, `pointerup`, `focusout`, or 600 ms without a
change (not while a pointer is still held). One slider drag is one step, and so
is a mouse-wheel run on a focused control.

**Restores and effects.** A restore writes through the raw setters, then:

- sets `restoringRef`, which BOTTOM G's RIDE REF. mirror (`bottomGStep`'s `restoring`) checks and skips. The
  snapshot already holds its output; running it again applies it twice. The ARB
  unit conversion was once such an effect and had exactly that bug on undo (see
  HISTORY.md); it now runs only from the game-mode selector, which a restore never
  goes through.
  The last effect in App clears the flag — **keep it last**.
- bumps `restoreTick`, a dependency of the BEG/INT geometry scaling and tier
  fallback effects, so a snapshot taken in PRO and restored in BEG or INT
  is brought back inside that tier. It is declared right after the persisted
  state because those effects' dependency arrays read it further down, and a
  read above its declaration throws.

The UI tier, section open state, units and every garage
entry are deliberately outside history — see KNOWN_ISSUES.md.

---

## localStorage

All keys are namespaced `suspos_`. The one store outside localStorage is the
bootstrap's compiled-code cache in IndexedDB, which sits outside the app and holds no
user data — see [PERSISTENCE.md](PERSISTENCE.md). Versions are per-key; see
[PERSISTENCE.md](PERSISTENCE.md) for when to bump one (removing a field never
requires it — the stale key is simply ignored).

`suspos_ch_v8`, `suspos_fe_v8`, `suspos_dr_v8` (+ `suspos_al_v2`, read-only, `migrateLegacyAl`),
`suspos_units_v2` (+ `suspos_units_v1`, read-only), `suspos_uimode_v1`, `suspos_zoom_v1` (read-only now),
`suspos_tutorial_seen_v1`, `suspos_tutorial_step_v2` (+ `suspos_tutorial_step_v1`, read-only), `suspos_baltut_seen_v1`, `suspos_onboard_v1`,
`suspos_garage_v3`, `suspos_car_v1`, `suspos_garage_ui_v1`.

Special ones — a four-deep migration chain plus its two sentinels:

- **`suspos_saves_v9`** — read-only legacy preset slots. Never written.
- **`suspos_garage_v2`** — the garage before cars held builds. Read-only: the v3
  migration effect reads it once, while `suspos_garage_v3` is absent, and nothing writes it. On a
  later load, once v3 reads back holding the garage, the same effect removes it (`dropGarageV2`).
- **`suspos_builds_v1`** and **`suspos_garage_v1`** — read-only legacy save
  lists. No UI, no React binding; the unified migration's two `getItem` calls
  are their only readers.
- **`suspos_builds_migrated_v1`**, **`suspos_garage_unified_v2`** — sentinels,
  not data. Presence means that link of the chain already ran.

`usePersist` merges a stored object over the defaults (`{...initial,
...parsed}`), so a partial object in storage is valid and missing keys fall
back to their default. A key that is *present but invalid* is not checked —
`usePersist`'s optional third argument `repair` is the opt-in for that, run once
before the first render; `ch`, `fe` and `dr` pass `repairCh`, `repairFe` and `repairDr` (their migrations, then every saved mode
against `PERSISTED_MODES`) and the
layouts pass `repairLayouts`, among others. See
[PERSISTENCE.md](PERSISTENCE.md).

Its fourth argument, `shared`, is for a key two open tabs may both write; only the garage passes it. `follow`,
inside the hook, takes what another tab stored before each function update and on the `storage` event.

`storageFull` is a module-level store beside `usePersist`, not React state: every
`usePersist` instance writes to it (`noteStorageWrite`) and the App reads it through
`useStorageFull`, which subscribes and re-renders on change. It drives the
`data-storage-full` banner, the first child of the App's main column; `gen` counts
refusals so ✕ (`storageDismissed`) hides the banner only until the next one. New garage entries and
RESTORE go through `usePersist`'s checked write (`trySet`; `garageAdd` in App) instead, and a refusal
shows `NotSaved` beside the button, held in App's `notSaved` until something it depends on changes. The refusal's
own commit doesn't count: it can redraw the garage with another tab's save.

---

## Intentionally-retained legacy — do not remove

Everything in this section **looks** dead to a search-based audit and is not.
Each entry is load-bearing for users with existing saved state or shared
codes. If you are cleaning up dead code, this is the list to check first.

**`LEGACY_PRESET_SAVES_V9`** — the six factory presets as they stood before the one-per-build
rebuild (STREET, TRACK, RALLY, DRIFT, MOTORSPT, X COUNTRY). Nothing loads them: they are
`suspos_saves_v9`'s default and the one-time MY BUILDS migration's comparison, which decides whether
an old browser's preset slot was customised. Comparing with today's `PRESET_SAVES`, or deleting this
copy, would import every untouched old slot into MY BUILDS. `tests-presets.js` fingerprints it.

**The DNA converter** (`── DNA converter (retired DNA) ──`: `DNA_AXES`, `sanitizeDNA`, `decodeDNA`
and the codec ids, `compileDNA`, `measureDNA`, `dnaTolerances`, `dnaEvaluate`, `applyDNA`) and
`DNA_ARCHETYPES` — Vehicle DNA is retired and no UI reaches these by name, but `dnaAsBuild` runs
them for the FACTORY BUILDS, for every saved DNA a garage or backup still holds
(`dnaRecordAsBuild`), and for a `DNA-` code pasted into LOAD CODE (`dnaCodeAsPending`). Deleting the
core breaks all three, and old DNAs and codes would arrive as corrupt records or errors.
LOAD CODE matching does not call it: it keeps its own copies of `measureDNA`'s reading and
`dnaTolerances`' formulas. `tests-dna.js` exercises it.

**The CG check in `balanceEnvelope`** (`CG_EST_MIN`/`CG_EST_MAX`) — since CG Height lost its ceiling,
`CG_EST_MAX` is `Infinity` and a ride-height estimate (a tyre radius plus a ride height) can't fall
below `CG_EST_MIN`, the 10 mm floor, so the hard CG flag never fires on a real chassis. It stays as
the guard for a floor the estimate is clamped to; `tests-balance.js` checks it stays quiet.

**`legacyAutoShare`, `legacyAutoOffset`** — ARB Stiffness AUTO's old 7 %/° curve and the search
that turns it into the natural-roll AUTO's offset. No solver runs the old curve; `decodeTune`
(codec v1–v3) and `migrateFeTargets` (fe schema below 3) call `legacyAutoOffset` so an old AUTO
code, stored record or garage entry prints the bars it always did. Deleting them moves every one.
`feAtBottomG` is shared with `legacyLandingPct`: both solve at the Hz App resolves BOTTOM G's to.

**`suspos_hidden_v1`, `suspos_persist_v1`, `repairHidden`, `DEF_HIDDEN`** — the per-tier hidden
lists and the single PERSIST switch from before layouts (PERSIST on becomes held lists,
`repairHeld`). Nothing writes them, and only
`legacyLayouts` reads them, to build the INT and PRO layouts the first time. `suspos_layouts_v1`
is not written until a layout changes, so until then every load rebuilds from these keys; deleting
them, or the read, silently empties a user's layout. They also let an older copy of the app keep
its own lists.

**`VIS_HIDE_MIGRATE`, `VIS_PIN_MIGRATE`, `migrateVisHidden`, `repairVisUI`'s `v` check, and
`VIS_UI_DEF` having no `v`** — the VISUALS regroup's id and pin migration. The old
per-mechanism ids (`visuals.ride`, `visuals.dynamics`, …) are retired, so these maps look dead,
but stored layouts, layout files, `suspos_hidden_v1` (through `repairHidden`) and pins saved
before the regroup still carry them: removing a map silently unhides a chart or drops a pin.
The default's missing `v` is deliberate: `usePersist` merges the stored value over its default
before `repairVisUI` runs, so a `v: 2` default marks every stored value as already migrated —
a bug caught before the regroup merged ([PERSISTENCE.md](PERSISTENCE.md)).

**`arbBalMode: 'man'`** — a retired enum value. It stays at its original index
in `ARB_BAL_MODE_DEC` so old share codes still decode to the right string;
`sanitizeTune` then rewrites it to `'manual'`. There is a second, separate
migration for persisted state in `App()`. Removing either breaks old codes and
old saves respectively.

**`arbBalMode: 'manual'`** — deliberately invisible. It behaves exactly like
`'weight'` but is not one of the Balance Mode buttons, so nothing lights up
while Stiffness Mode is MAN. TUNE CHECK's import is its live producer. A
value that no UI control sets is the intended design here, not an oversight.

**`ARB_MODE_DEC` index 3** — decodes a retired `'balance'` value to `'auto'`.
Index 4 is `'man'`, relocated from `ARB_BAL_MODE`. Both positions are frozen.

**`TUT_V1_TITLES` and `tutProgressFromV1`** — read the retired
`suspos_tutorial_step_v1`, whose bare indices count each guide as it stood then, to seed
`suspos_tutorial_step_v2` by title. `TUT_V1_TITLES` is that frozen list of titles: a `_v1`
index names a title, found wherever it sits now; one whose step has since gone (PRO's Alignment
Mode, moved to INT; the steps the guide revamp merged) resumes at the next `_v1` step that remains. It replaced
`TUT_ADDED_SINCE_V1`, a list of steps added since, which could not express a step leaving a
guide. Removing them resets the RESUME point of anyone who last saved under `_v1`.

**`migrateToeSign` and `dr.alignToeV2`** — the one-time fix for MANUAL toe saved before Forza's sign was checked (Forza's + is toe-out). The flag looks like dead state, but it is what stops the negation running twice: removing it, or defaulting it to anything but `true`, flips every Forza MANUAL toe on each load. See [ALIGNMENT.md](ALIGNMENT.md) "Toe sign".

**`migrateLegacyAl` and the `suspos_al_v2` key** — alignment moved from its own `al` state into
`dr`. `migrateLegacyAl`, `suspos_dr_v8`'s repair, reads the old key while the stored `dr` lacks
`alignManual`, so a saved MANUAL alignment survives the move. It still honours the legacy
`alignManual` boolean of `al` for state saved before `al.mode` existed. It looks dead once
everyone has written a new `dr`, but nothing proves that, so it stays. See
[ALIGNMENT.md](ALIGNMENT.md).

**`arbBalTargetMode` / `arbBalDelta` / `arbBalAbs`** — fully live; they drive the
PRO Balance Target modes (RANGE, GRIP and PHASE share `arbBalDelta`; MANUAL reads
`arbBalAbs`; PHASE also reads `phaseExitG`). Easy to mistake for orphans because the names suggest a superseded
target system.

**The `'manual'` value of `arbBalTargetMode`** — no button writes it any more, and
it is *not* the MANUAL mode (that is `'abs'`). It is how NATURAL was stored before
RANGE and MANUAL existed. `balTargetModeOf` reads it (and anything unknown) as
NATURAL, and codec id 53 keeps `manual:0` in its encoder, because persisted state
reaches the solver without passing `sanitizeTune`. Deleting either strands every
saved NATURAL tune.

**`CODEC_VERSION`** — do not bump casually. `decodeTune` throws on any
mismatch, which invalidates every share code in existence.

**Codec ids** — permanent. If a field is ever removed, retire its id in
[CODEC.md](CODEC.md) and in the "Retired ids" comment rather than reusing it.
No id has been retired so far.

**The `rsToHz` 0–100 → Hz conversion** — migrates saves from before Ride
Stiffness stored Hz directly. Also called by `autoTagsOf` before `hzCtx`: without
it a legacy `rideStiffness: 50` classifies as RACE instead of ROAD. That failure
only shows on old entries, so it survives testing on fresh data.

**`suspos_garage_v1` and `suspos_builds_v1`** — the pre-unification save lists.
They have no UI and no React binding any more; the unified migration effect's two
`getItem` calls are their **only** readers, which is exactly what makes them look
like dead keys. Deleting them, or that effect, silently loses every saved chassis
and build for anyone who hasn't opened the app since the unification. Same for
the two sentinels — clearing one causes its migration to run a second time.

**`suspos_saves_v9`** — first link of the same chain
(`suspos_saves_v9` → `suspos_builds_v1` → `suspos_garage_v2` → `suspos_garage_v3`). Removing
a middle link breaks the tail for users who skipped a version. `suspos_garage_v2` is now the
third such link: no React binding, read once by the v3 migration effect, never written, and
removed on a later load once v3 holds the garage (`dropGarageV2`), so it isn't stored twice. It is
the one link that deletes its source: the earlier ones are small, and v2 is the whole garage.

**`parseBackupV2`, `normalizeEntry`, `migrateEntry`, `unifyLegacy`, `kindOf`'s derived kinds** —
the v2 entry model. The garage no longer stores v2 entries, but the v3 migration and RESTORE of
a v2 or legacy `suspos-data.json` read through them (`migrateGarageV2`), and `migrateEntry` is
the chassis conversion `normalizeRecord` runs. They are not dead.

**`ch.motionRatioF` / `motionRatioR`** — read by nothing in the physics layer, only
by `springOut`/`dampOut` at the display boundary. That is intentional, not an
oversight: Hz, roll stiffness and the balance model are wheel-rate quantities and
must not move when a motion ratio is entered. A grep for these keys inside
`computeTune` will correctly find nothing.

**`ch.arbMotionRatioF` / `arbMotionRatioR`** — the same arrangement for the ARB
drop link, and equally absent from `computeTune`. Read at exactly three places,
which must stay in agreement or a value will not round-trip: `arbOut` (the N/m the
ARB rows and the VISUALS ARB track print), the MAN-mode entry field that inverts it, and the
TUNE CHECK import that converts a pasted N/m back to roll stiffness (`checkArbRs`). Separate from
`motionRatioF`/`motionRatioR` on purpose — spring mount and drop link are
independent geometry.

**`ch.damperMotionRatioF` / `damperMotionRatioR` default to 0, not 1.0** — 0 is
SAME (`dampMr` falls back to `motionRatioF/R`), so a tune that never set it prints the
damping it always did. It looks like a bug and is not: a default of 1.0 would
silently change the damping of every tune with a spring Motion Ratio other than 1.
`sanitizeTune` holds it to 0.2 or more and then restores 0, so the clamp stays readable
by `tests-docs.js`.

**JBEAM ADJUST (`jbScale…` / `jbOffset…`)** — display-only, like the motion ratios.
Applied in `springOut`/`dampOut`/`arbOut` through `jbMenu`, and inverted in exactly two
places that take menu values: `checkToWheel`/`checkArbRs` (Tune Check) and the ARB MAN
entry. `DEF_CH` spells the 16 keys out instead of building them from `JB_KEYS` because
the test suites evaluate `DEF_CH` before the block that defines `JB_KEYS`;
`tests-beamng.js` checks the two lists agree.

**`ARB_UTIL_REF`** — looks like a fourth game limit but is not a ceiling and
nothing clamps to it. It is only CO-SOLVE's utilisation denominator when the game
mode has none, and it cancels between the two sides of that comparison except at
the saturation clamp. Deleting it or replacing it with `1` changes CO-SOLVE's
answer at extreme balance targets.

**`_basicBudget`'s `?? ARB_UTIL_REF` guards** (two sites) — BASIC mode's button is
hidden in physical modes, so these look unreachable. They cover a persisted
`arbMode:'basic'` surviving a game-mode switch before the migration effect runs.

**`TutorialPanel`'s `right` positioning fallback** — still unreachable (every
`setPos` sets `left`). The GARAGE drawer is the first right-side, full-height
tutorial target, and it does *not* reach that branch: a full-height element leaves
no room above or below, so `measure()` falls through to `setPos(null)` and centres
the card, which then draws over the drawer (card z700, drawer z200). Verified, not
assumed. Every garage step now spots a part of the drawer (`garage.save` and the like),
so the card points at that part instead; a garage step without spots would still
centre. The fallback stays as a cheap defensive branch.

**The phone's INPUTS and GARAGE panes stay mounted when not shown** — below 768px they keep
`display:flex` and hide by `visibility:hidden`. A `display:none` toggle looks like a tidy
simplification, but it would drop each view's scroll position on every tab switch, which the
tab bar exists to keep. `TutorialPanel.measure()`'s drop of rects with `right<=0` and its
second measure at 260ms date from the old sliding drawer; they are harmless without it and
still cover the desktop sidebar's width transition.

---

## Intentionally absent — do not add back

The mirror of the section above: things whose *absence* is a decision, where
the git history makes the removal look accidental.

**Brake pressure, and a typed brake bias.** Brake bias was computed only for a while: `7932982`
added an AUTO/MANUAL BRAKES section with brake pressure, `1c66ba2` removed the UI (its message is
about tutorial positioning, so the log reads like an accident) and `082d51e` pruned the state.
That was deliberate, on the reasoning that users finalise brakes by feel in-game. BRAKES came
back at INT as a **shift** from the recommendation (`dr.brakeBiasShift`, ±10 points since widened from ±5), not a typed
value, so the bias still follows the chassis and build; see [HISTORY.md](HISTORY.md). A typed
bias and brake pressure remain absent. Retired codec ids are never reused — see
[CODEC.md](CODEC.md).

---

## Testing reality

The suites live in `tests/` and resolve `index.html` and `docs/` from the repo
root, so they run from any working directory.

**CI runs every suite** (`.github/workflows/tests.yml`) on each push to `main` and each
pull request: it runs every `tests/*.js` file, so a new suite is picked up without editing
the workflow, and it runs them all before failing, so one red run names every broken
suite. The suites need only Node's own `fs` and `path`, so there is no install step. The
suites never load the page, so a JSX error their string slices skip, or a component that
throws on render, passes them.

**The browser smoke test is the exception** (`tests/browser/smoke.mjs`, run by
`.github/workflows/smoke.yml`). It serves the repo from a local HTTP server on 127.0.0.1 (not
`file://`, whose localStorage lost a reload's data under CI load) and loads `index.html` in
headless Chromium for every tier ×
game on desktop and every tier on a phone, opens every sidebar section (`.stog`), and fails on a
page error, a console error (Babel's over-500KB styling note and a font that fails to download
excepted), a section that won't open, or `zone-output` vanishing. On desktop it also checks the
tier's `zone-*` ids and that `zone-output` has content, and in INT and PRO opens VISUALS and every
collapsed question group in it (a header showing ▼). A page that never renders shows its own
load-failure screen, which the test quotes. It proves the page *renders*, not that it
renders *correctly*. It lives under `tests/browser/` because it needs Playwright, and the
suite loop runs every `tests/*.js` with plain Node; it needs network, since React, ReactDOM
and Babel load from their CDNs. Run it locally with `npm install --no-save playwright && npx
playwright install chromium`, then `node tests/browser/smoke.mjs`. CI splits the cases across parallel
jobs (`SMOKE_SHARD=k/n`, every n-th case from the k-th); the `smoke` job only passes when every shard did, and is
the check `main` requires.
There is **no linter, no type checker, no build step, and no git hooks.** `tests.js` tests a hand-maintained duplicate of the physics functions,
and its final section — mirror vs app — lifts the real definitions out of
`index.html` and fails if any mirror disagrees with its app counterpart. A tripwire
fails the run if a mirror is added without a comparison, including one hidden inside
a test block (detected by sharing a name with an app definition). What it still
cannot prove is how `computeTune` composes those functions. See the Test coverage
section of [PHYSICS.md](PHYSICS.md).

**Golden fixtures pin refactors.** A change that must not move a printed tune records the
outputs it touches on the commit before it, and a suite re-solves them on every run:
`arb-golden.json` (`tests-wheel.js`, the ARB modes before 1-WHEEL %), `auto-golden.json` and
`travel-golden.json` (old AUTO and travel-model codes), and `build-golden.json` (`tests-build.js`:
every value Build Type reaches — suspension, alignment, diff, REC brakes — and a share code per
case, over 7 builds × 3 layouts × 3 tiers × 3 games), `match-golden.json` (`tests-match.js`, what LOAD CODE picked before MANUAL), and `manual-golden.json` (`tests-manual.js`, random tunes from
before MANUAL springs and dampers). Each has a `make-*.js` beside it that records
it from a git ref; re-recording on a later ref pins a different tune, so it is only done on purpose.

**`tests-docs.js` is the docs equivalent**: it reads `index.html` and `docs/*.md`
and fails when a fact stated in prose no longer matches the code — a drifted codec
id table, an enum value no doc mentions, an encoder index that no longer
round-trips through its decoder array, a storage key that vanished, a slider range
contradicting `sanitizeTune`, a section missing from the `open` state, a broken
doc link. It exists because a docs audit found ten errors and eight of them were
mechanical. It checks names, ids, keys and numbers, and prose only where a doc
quotes the UI word for word — [HINTS.md](HINTS.md) and TUTORIALS.md's Step text —
comparing the quote with the code in both directions. It never judges whether
prose is right.

**`tests-beamng.js` is the exception**: it lifts the real physics layer out of
`index.html` with string slices and drives it directly, so it *does* fail when
the app breaks. It exists because the physical-unit mode is defined by what it
declines to do to the solver's output, which a mirror cannot express — a mirror
of "return the value unchanged" asserts nothing. If its `slice()` markers stop
matching after a reorganisation, fix the markers; don't delete the suite.

**`tests-history.js` reads `index.html` too** and tests the shipped `makeHistory`:
commit/undo/redo round trips, burst coalescing, no-op steps, labels and the cap. It also
runs the shipped `usePersist` against a stand-in for React's hooks: same-tick function
updates compose, localStorage is written before `set` returns, and rehydration merges and
repairs.

**`tests-ride.js` reads `index.html` the same way** and drives the real `feelToPhysics`
and `computeTune` through every Ride Balance mode and Ride Reference: the CO-SOLVE REAR/SHARED
inversion delivering the slider's Hz, `rideRefSwitch` holding both axles (clamped,
BeamNG-snapped and CO-SOLVE cases included), and `bottomGStep`'s resolve / mirror /
dormant decisions, and the stiffness sliders' wheel across the whole band (`wheelStepOf`
from the stored setting moves on every notch; from the snapped Hz it must still stall). The
effect, the buttons and the slider bindings around those are checked only as source text; dragging the Hz slider in BEG and under CHASSIS → MANUAL still needs the
browser.

**`tests-share.js` reads `index.html` the same way** and covers the share parts:
`SHARE_PARTS` coverage and disjointness against `CODEC_FIELDS`, each part merging in
isolation, an empty parts map changing nothing, no mutation of the current tune, and a
decode/encode round trip merging identically. A codec field added without a part fails
here — that is the check the split exists to keep honest.

**`tests-balance.js` reads `index.html` the same way**, and is the only suite that
tests a model rather than a mechanism. It asserts the mech-balance chain's *shape* —
monotonicity, Kf/Kr scale invariance, front/rear mirror symmetry, continuity and
non-saturation, the RANGE band's build order on every chassis, and continuity across the
gap's sign crossover just under 50% front bias — rather than expected values, because
most of that chain has no measured ground truth and pinning today's numbers would make
every legitimate recalibration a failure. The band properties have history: the old
gap-fraction band's DRIFT sign inversion, its V-shape miss and its backwards build
ordering on rear-biased cars; the band that replaced it is held to the ordering as a
property rather than an anecdote. It also covers `balanceEnvelope`. Writing it found
a live bug on its first run — `mechBalanceLLT` reversing direction past inside-wheel
lift, since fixed with a transfer cap; see [HISTORY.md](HISTORY.md). Its monotonicity
test carries **no** exemption for the lifted region, and must not be given one again.

**`tests-garage-folders.js` reads `index.html` the same way** and covers the car-folder
garage's pure rules under `── GARAGE folders ──`: the v2 → v3 migration (every entry survives,
ids unique, idempotent), backup parsing of every file age, each `garageReduce` action
(including that only SAVE CAR and deleting the current car move `currentCarId`), the LOAD BUILD
decision, COPY CODE and TO GARAGE, BACKUP / RESTORE by group (never
an orphaned build), and MERGE (`mergeInto`: each rule, merging twice, a round trip between two devices, clashing ids). The panel itself is
covered by smoke cases (`tests/browser/smoke.mjs`), among them two tabs saving in turn and RESTORE's MERGE and REPLACE.

**`tests-garage.js` reads `index.html` the same way** and covers `autoTagsOf`: which
chip each payload produces, and the BRAKES chips' tier gating (STOCK BRAKES replaces the
rest from INT). That gating is a promise about App's `brakeBias`, which only the browser
exercises end to end.

**`tests-sections.js` reads `index.html` the same way** and covers `SECTION_VIS` and
`HIDE_ITEMS`: every `SECTION_KEYS` section has a row, every RESET goes through
`sectionDefaults`, no field has two owners, `sectionChanged`'s gating, every `<Hide id>` /
`hid=` in the render is listed and every listed id is used, `hiddenChangedIn`'s gates and
`live` modes, and `repairHidden` (old stored lists included). It also checks the tutorial
spots: every step's spot id is a `HIDE_ITEMS` or `SPOT_MARKS` id in a zone the step
focuses and renders in the guide's tier, every mark is drawn and used, and `spotCss`'s
rules. Whether the edit view, the lines and the footer render, the tutorial override, and
whether a spot is actually on screen at its step, still needs the browser.

**`tests-direction.js` reads `index.html` the same way** and pins every slider's direction
against [SLIDERS.md](SLIDERS.md#the-direction-rule)'s rule: each `FeelSlider` and each `Field`
with a slider is classified (balance, stiffness, a written-down exception, or outside the rule),
and its end labels, the value expression it draws (where the negation lives) and its `flip` are
checked against a table. A new slider fails coverage until it is placed. It checks the render's
source text, not a drawn track: whether a flipped slider looks and drags right is still the
browser's.

**`tests-typical.js` reads `index.html` the same way** and covers `BUILD_TYPICAL`: every row
covers every build, every slider in the app draws a band (a new one without one fails), `lo < hi`, every band inside the range of each
slider that draws it, every row drawn and every `typicalBand` call naming a row, the mode gates
(ARB Bias off under NEUTRAL, nothing hidden by game), that a slider drawn negated from its
stored field passes `{neg: true}` unless its row is already in drawn units, that nothing outside
the sliders reads the table, that SLIDERS.md's table matches it, and that KNOWN_ISSUES.md lists
every estimated row. Whether the bracket draws where it should still needs the browser.

**`tests-presets.js` reads `index.html` the same way** and covers the factory presets: one ★
preset per build, storing that build and named after it, each with a `PRESET_DESC` and drawn by the
FACTORY grid; every value a preset sets inside its build's TYPICAL band on FWD, RWD and AWD, read as
the slider draws it; every preset already in the modes Beginner's `loadPreset` forces; no MANUAL
locks, off-mode ARB or Settle numbers, or RWD DRIFT EXIT; the EXIT slider reading the preset's own
EXIT after `loadPreset`'s conversion on every layout; and the `suspos_saves_v9` migration comparing
with a fingerprinted `LEGACY_PRESET_SAVES_V9`. What a loaded preset feels like still needs the game.

**`tests-suggest.js` reads `index.html` the same way** and drives the mode-suggestion finders on
the real solver: each pair finding its match with the solver's own numbers (the spec's SAME +50 →
OPPOSITE 0 on a 60%-front car, SAME −25 → OPPOSITE +5 at 44%), USE's patch keeping
`printedTuneKey` exactly, the thresholds, SAME −50 at an ordinary ratio never offering CANCEL,
Beginner's labels, and the line's placement under every bias slider. It cannot say whether a
suggested mode is the better choice on a real car.

**`tests-match.js` reads `index.html` the same way** and drives LOAD CODE's matching on the
real solver: `switchSeed` unchanged by the `seedSpecOf` split (frozen results), `targetsOf` and
`scoreOption`, each selector's options self-matching on the sender's own car and hitting or
naming their miss on other cars, and `matchCode` / `mergeMatched` (AS SENT equal to today's
merge, the reader keeping their game, MAN bars and MANUAL dampers crossing games, MANUAL as an option and
as AS SENT, the rows a pick hides, HOLD, tier, layout and ride
heights, a pick re-solving only the rows below it, `MATCH_SOLVE_BUDGET`, and a tune typed in DECODE: every pick AS TYPED
is the tune in DECODE's table, and the table follows the picks). It cannot show the
picker; `smoke.mjs` opens it from a link in three tiers and on a phone.

**`tests-beginner.js` reads `index.html` the same way** and covers the Beginner panel's mappings:
Balance's spring ratio (`begBalMult`) the same at a position by any path and restored at centre;
Damping's reach holding every Rebound ζ band and preset, with each ★ landing on its own ζ; Throttle
reading and writing EXIT as the EXIT slider does on every layout; `BEG_LOCK` used by `loadPreset`,
and `begLockFe` by the tier effect and the switch into Beginner; and the panel's zone ids. It reads the JSX as
text for the last three, so it proves the wiring, not what the panel looks like.

**`tests-flags.js` reads `index.html` the same way** and covers the warning list: a tune that raises
each catalogue flag of `flagsOf` and one that doesn't; every flag's fields, over a grid of tunes in
every tier and game; every `control` and `sources` id being a part of the page in that tier and game;
the default car and every preset raising nothing missed; no Check or Missed flag on most ordinary tunes, and
no landing flag for a step's rounding; the ARB Share % and 1-WHEEL % a flag suggests clearing it once set, over a grid of cars; fingerprints that ignore unrelated settings and the display units; dismissal; which axle clamped; what may be amber; Beginner getting only flags its controls can fix; the panel's groups and
order, the button's state, and every link target having a place to open. It builds `flagsOf`'s input itself (`ctxOf`), so a change to
`App`'s call needs making there too, and it cannot see the page: `smoke.mjs` opens the panel in every tier and game and follows links both ways.

**`tests-decode.js` reads `index.html` the same way** and covers Tune Check's DECODE import
(`decodeImport`, `decodeRows` and the rest of `── DECODE import ──`): typed numbers put through the real
solver come back as typed, each of Beginner's limits is named, and every reason's words are in HINTS.md. A
seeded run over every game and tier types each mix of groups over random tunes: at INT and PRO every typed
row must be ✓, in Beginner every other one must have a reason, and an untyped group must keep its settings.
`DECODE_N`, `DECODE_SEED` and `DECODE_ONLY="horizon pro"` run a longer or another one and print the counts.
It drives the pure functions only; `smoke.mjs` types groups into `CheckerModal`, applies them through LOAD CODE or saves and loads
them as a build, and checks the output against YOU GET.

**`tests-manual.js` reads `index.html` the same way** and covers MANUAL springs and dampers in the solver:
tunes with MANUAL off print as they did before it (`manual-golden.json`), typed values print back in every game
beside every other mode, a group missing a value runs its default mode, bump follows typed rebound as PHYSICS.md
says, and extreme values stay finite. Share codes, game changes, switches into and out of MANUAL
(`switchSeed`), the Bump Mode and Bump Balance buttons beside MANUAL rebound (`bumpModeSeed`, `sameBumpBias`) and Beginner's conversion (`begLockFe`) are swept the same way, and the boxes' `manSpringAt` / `manDampAt` against the output they invert. Seeded sweeps, so a failure names a tune that can be re-run.

**`tests-damp-pill.js` reads `index.html` the same way** and covers the damper pill's arithmetic: the dots against the
printed clicks in every mode, Ride Ref. and game, and seeded random drags solved again to see the dot land where it was dropped.
How the pill looks and drags is `smoke.mjs`'s.

**`tests-bias.js` reads `index.html` the same way** and holds the bias sliders to one rule: Damping Bias sets the same
front/rear ratio in every balance mode and flags an axle it pushes past critical damping; an ARB Bias step moves Mech Balance
by `ARB_BIAS_GAIN` in every game or raises its flag, never backwards, including from a bar already on a stop; bias 0 and the
factory presets print what they did.

**`tests-terrain.js` reads `index.html` the same way** and covers the TERRAIN alignment: `computeAlignment`'s TERRAIN branch,
CORNER unchanged beside it, ids 129/130 in storage and share codes, and `alignModePatch` between CORNER, TERRAIN and MANUAL.

**`tests-align-base.js` reads `index.html` the same way** and covers the alignment baseline (`dr.alignBase`, id 137): the
baseline's figures and each build's, every way a record from before the field arrives keeping its own build's alignment, a build
pick and a factory preset leaving the alignment alone, and what a tap on the build's suggestion writes. Neither alignment suite
can say whether the figures are right on a real car.

**`tests-dna.js` reads `index.html` the same way**, for the same reason: the DNA
compiler drives the real solver, so only the real solver can test it. Where it can, it
checks DNA against the app's own flags (`shareClamped`, `mechBalClamped`,
`dampingClamped`) rather than against itself.

So the only real verification is the browser. A reasonable routine after a
non-trivial edit:

1. Compile-check `#app-source` with `await compileAppSource()` in the console (catches the
   page-blanking case).
2. Load the app; confirm `#pre-load` is empty and the console is clean.
3. Exercise the tiers the change touches — BEG, INT and PRO gate different
   code, and VISUALS, the expanded balance panel, and the modals are not
   reachable from a cold load.
4. Round-trip a share code (SHARE → LOAD CODE) if anything near the codec,
   defaults, or `sanitizeTune` moved. Read the code, tick one part, APPLY SELECTED,
   and confirm the unticked parts did not move; then COPY LINK and open the `#t=`
   URL, which must stage rather than apply.
5. `node tests/tests.js` if any mirrored physics function changed. Its mirror-vs-app
   section now reports drift by name and input; update the mirror to match the
   app — the app is the truth, the mirror is the copy.
6. `node tests/tests-beamng.js` if anything in `computeTune`, `GAME_LIMITS`, or the
   unit constants moved. This one reads `index.html`, so it needs no mirroring.
7. `node tests/tests-docs.js` after any docs edit, and after touching the codec,
   `sanitizeTune`, storage keys, the `open` state, or a slider range. Also reads
   `index.html`, so it needs no mirroring either.
8. `node tests/tests-dna.js` after touching `feelToPhysics`, `computeTune`,
   `resolveFeEffective`, `sanitizeTune`, `DEF_FE`/`DEF_DR`, the Damping Bias / EXIT /
   ENTRY slider expressions, `settleZetas`/`dampRate`, or
   anything under the `── DNA converter (retired DNA) ──` banner. Reads `index.html` too.
9. `node tests/tests-share.js` after touching `CODEC_FIELDS`, `SHARE_PARTS`, `mergeTune`,
   or `sanitizeTune`. Reads `index.html`; the picker UI itself still needs the browser.
10. `node tests/tests-garage.js` after touching `autoTagsOf`, or how `brakeBias` treats
   `brakeCentre` / `brakeBiasShift` by tier. Keep the two in step.
11. `node tests/tests-history.js` after touching `makeHistory` or `usePersist`. It covers the stacks only;
   the wiring (which setters record, when bursts end, the restore guards) needs
   the browser: drag a slider, load a preset, LOAD CODE, then undo and redo
   through all three, and cross a game mode with MAN ARBs.
12. `node tests/tests-sections.js` after adding a `Sec` or a control, changing what a RESET
   resets, or touching `SECTION_VIS`, `HIDE_ITEMS`, `sectionChanged`, `hiddenChangedIn` or
   `repairHidden`.
13. `node tests/tests-ride.js` after touching `feelToPhysics`'s Ride Reference or CO-SOLVE
   paths, `coSolveRearOf` / `resolveCoSolveSpringShare`, the RIDE REF. buttons
   (`rideRefSwitch`), the BOTTOM G's effect (`bottomGStep`), the stiffness sliders' bindings,
   or FeelSlider's wheel (`wheelStepOf`). Reads `index.html`.
14. `node tests/tests-direction.js` after adding a slider or changing one's ends, its drawn
   value or its `flip`. Reads `index.html`.
15. `node tests/tests-typical.js` after touching `BUILD_TYPICAL`, a slider that draws a band (its
   range, its `value` expression, its mode), `typicalBand`, or `SliderTrack`'s `typical`.
16. `node tests/tests-presets.js` after touching `PRESET_SAVES`, `loadPreset`, `BUILD_TYPICAL`, or
   `BUILD_PRESET_MAP`. Never change `LEGACY_PRESET_SAVES_V9`.
17. `node tests/tests-beginner.js` after touching the Beginner panel, its mappings (`begBalMult`,
   `begDampV`/`begDampZ`), `BEG_LOCK`, `begLockFe`, `switchTier`, or the EXIT slider.
18. `node tests/tests-suggest.js` after touching the mode-suggestion finders, `SUGGEST_LIM`, a bias
   slider or its balance mode's solve, `printedTuneKey`, or `ModeSuggest`.
19. `node tests/tests-match.js` after touching anything under `── Share mode matching`,
   `switchSeed` / `seedSpecOf`, a mode's solve, `buildModeOffered`, `HIDE_OPTS`, `heldFields`,
   `mergeTune` or `crossArbUnits`. Then open a code in LOAD CODE at INT and PRO, and on a phone.
20. `node tests/tests-flags.js` after touching `flagsOf`, the panel's helpers (`flagGroupsOf`, `flagSpotWhere`…), a clamp flag the solver returns
   (`rollClamped`, `dampClamp`…), `HIDE_ITEMS`, the Beginner panel's `guide` marks, or `PRESET_SAVES`.
21. `node tests/tests-decode.js` after touching anything under `── DECODE import ──`, `computeCheck`, `begLockFe`,
   `manSpringAt` / `manDampAt`, or how `feelToPhysics` and `computeTune` read the fields the import writes.
22. `node tests/tests-manual.js` after touching `manualOf`, the damper or spring half of `feelToPhysics` or
   `computeTune`, `hasBalTargetSolve`, `hasArbBiasSolve`, `manualExact`, `crossDampUnits`, `heldFeValues` or `repairManual`.
23. `node tests/tests-damp-pill.js` after touching anything under `── Damper pill (experimental) ──`, `splitDampZetas`,
   `catchZetas`, or either copy of the damper split (`feelToPhysics`, `computeTune`), which `pillAskOf` follows.
24. `node tests/tests-bias.js` after touching a bias slider, `ARB_BIAS_GAIN`, `splitDampZetas`, or the ARB split in `computeTune`.
25. `node tests/tests-terrain.js` and `node tests/tests-align-base.js` after touching `computeAlignment`, `alignModePatch`,
   `alignBasePatch`, an alignment field or its codec id, or how a build pick, preset or garage load treats the alignment.
