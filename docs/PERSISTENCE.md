# SUSP.OS — localStorage Persistence Keys

All persisted state uses the `usePersist(key, initial, repair?)` hook, which merges
stored JSON over the default object
(`{...initial, ...parsed}`) — so adding a new field to a default object is
automatically picked up for existing users without a migration step. Only
bump the version suffix when a field's **meaning** changes in a way that
old stored values would misrepresent (see [CODEC.md](CODEC.md) for recent
examples of that).

The merge fills keys the stored object is **missing**; it does not check the ones
that are present, so a persisted value that is invalid rather than absent beats its
default on every reload. The optional third argument, `repair`, runs once on the
rehydrated value **before the first render** for callers that need a key validated.
A repair that changes the value is written straight back, so the next load starts from the
repaired record rather than judging the stored one again.
Several keys pass one. `suspos_ch_v8`, `suspos_fe_v8` and `suspos_dr_v8` pass `repairCh`, `repairFe`
and `repairDr`, which run their migrations and then check each saved mode against the values its
control accepts (`PERSISTED_MODES`, `repairModes`): a bad one falls back to its default and the rest
of the record is kept. After, not before, because the migrations read some modes as stored, and legacy
values they or a solver still read stay valid (`arbBalMode` `'man'` and `'manual'`, `arbBalTargetMode`
`'manual'`). `gameMode` is also fixed before `fe`'s migration, which solves the tune in it.
`repairFe` last runs `repairManual`: a MANUAL mode (`rideStiffMode`, `dampCharMode` or `dampingMode`
`'man'`) without both its values goes back to its default, and a value that is not a number becomes
`null`. A value outside the game's range is kept as typed; `manualOf` holds it when the tune is solved.
`suspos_uimode_v1` passes `repairUiMode`. What still isn't checked is in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md). `suspos_garage_v3` maps `normalizeRecord` over its
records, which runs `migrateEntry` on a car's chassis and on a build's `madeOn`, `fe` and `dr`:
that and `repairCh` run the ride-height migration below. `repair` gets the stored value as a
second argument, because `repairCh` must judge the record as stored: merged with `DEF_CH`
it would carry `DEF_CH`'s `schemaV` and look current.
`suspos_layouts_v1` passes `repairLayouts`, which drops unknown ids, renews duplicate or
malformed layout ids, caps the count and fills every tier × game assignment, because its lists
are arrays and `mergeDefaults` replaces arrays whole. The legacy `suspos_hidden_v1` it is first
built from goes through `repairHidden` (retired VISUALS ids migrated through `migrateVisHidden` first, then
only ids valid for each tier) on that one read.

A repair must live here rather than in a mount effect: an effect runs too late to
protect the first render. See [HISTORY.md](HISTORY.md).

The setter applies a function update to the last value **set**, not to the
render-time one, so two effects updating the same key in one tick compose. It
still writes localStorage before it returns, which the garage migration relies on:
it reads the key back in the same mount pass. A *value* set replaces whatever came
before it, as with plain `useState`. `tests-history.js` runs the shipped hook.

**The checked write.** `usePersist` returns a third value, `trySet`, for a change that adds what can't be
typed again. It writes storage *first*; if the browser refuses the write for space it changes
nothing, on screen or stored (a refused `setItem` leaves the old value intact), and returns `false`.
So no size estimate is needed. SAVE BUILD, SAVE CAR, and LOAD CODE's TO GARAGE
(`garageAdd`) and RESTORE use it, and say `NOT_SAVED_FULL` beside the button. It never raises the
banner below, since nothing on screen is unsaved. Everything else, garage edits (rename, notes, ↺,
UPDATE CAR) included, uses the plain setter.

**Two tabs on one key.** Each tab holds its own copy of a key and a write stores it whole, so the last tab to
write wins. That dropped garage saves ([HISTORY.md](HISTORY.md)), so `suspos_garage_v3` passes `usePersist`'s
fourth argument, `shared`. A function update then applies to what is stored now, repaired as at load, whenever
that isn't the string this tab last read or wrote, and a `storage` event redraws the other tabs, which write
nothing back. A tab keeps its own copy while its last write failed (the screen holds edits storage doesn't) and
when the stored value is missing or unreadable. A value set still replaces the list: only the migrations use one, and
a new garage change must be a function. Every other key is still last-write-wins
([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

**A write refused for quota is reported, not swallowed.** The whole origin shares one
allowance (about 5 MB in most browsers; a full garage build is about
2,000 characters), and every `set` rewrites its key whole — the garage list included.
A write refused in `set` leaves state updated and storage stale, so the change looks
saved and is gone after a reload. `set` passes a quota error (`isQuotaError`) to
`noteStorageWrite`, which adds the key to `storageFull.keys`; the next write to that key
that fits removes it. While the set is non-empty the App shows the storage-full banner
(`useStorageFull`). Other errors — storage disabled, private browsing — stay silent.
Writes outside `usePersist` (the migration sentinels) are not tracked.

| Key | Holds | Default |
|---|---|---|
| `suspos_ch_v8` | Chassis state (`ch`) — weight, frontBias, tyres, wheelbase, track widths, CG height + CG source (`useRideHeightCG`, `cgHeightSet`), ride heights (`rideHeightF`/`rideHeightR`, `null` = not set) and their record version `schemaV`, layout, measured nat-bal (`useMeasuredNatBal`, `measuredNatBal`, `measuredNatBalHz`, and `measuredNatBalRef` — the prediction it was taken against, for `natBalStale`), measured ARB click scale (`useMeasuredArbClick`, `measuredArbClick` — the front scale, or both axles' — and `measuredArbClickR`, the rear's own, `null` unless step 2 split them; plus `measuredArbNat`/`measuredArbNatHz`/`measuredArbTyreHz`, for `arbScaleStale`), MEASURE NAT BAL's SPRING SPLITS (`measuredTyreHzF1`/`measuredTyreHzR1`/`measuredTyreBal1` and the same for row 2 — each row's front Hz, rear Hz and reading, all three or none; `tyreFitOf` derives the car's tyre from them), BeamNG motion ratios (`motionRatioF`/`motionRatioR`, `arbMotionRatioF`/`arbMotionRatioR`, `damperMotionRatioF`/`damperMotionRatioR` — 0 = SAME), JBEAM ADJUST (`jbScale{Spring,Arb,Bump,Reb}{F,R}` / `jbOffset…`, identity 1 / 0). New keys are default-filled on read, so no key bump | `DEF_CH` |
| `suspos_fe_v8` | Feel/tune state (`fe`) — ride stiffness + its input mode (`rideStiffMode` HZ/BOTTOM G's, `rideBottomG` target), the MANUAL spring and damper values (`rideMan{F,R}`, `rebMan{F,R}`, `bumpMan{F,R}`; null until typed; the dampers in clicks, or N/m/s at the wheel in BeamNG, converted when the game changes: `crossDampUnits`), Ride Balance mode + ride reference, ARB modes, damping, balance targets (`arbBalTargetMode`; a stored legacy `'manual'` is read as NATURAL by `balTargetModeOf`, never as MANUAL `'abs'`, whose value is `arbBalAbs`; PHASE adds `phaseExitG`) | `DEF_FE` |
| `suspos_dr_v8` | Drivetrain state (`dr`) — build type, diff type, diff lock/bias fields, POWER SPLIT's `diffCenterOfs` (AUTO's AWD split as points rear of the recommended split; `diffCenter` is MANUAL's typed split) and `diffSplitMode` / `diffExitTarget` (a `diffComplement` left by the retired MATCH CHASSIS is ignored), and BRAKES' `brakeStock`, `brakeBiasShift`, `brakeCentre`, `brakeDecel`, `brakeEntryTarget`, and ALIGNMENT's `alignManual`, MANUAL values `alignMan*` and intent offsets `alignOfs*`, all in the model's toe sign (+ = toe-in; see [ALIGNMENT.md](ALIGNMENT.md)), `alignCamberTarget`, the Camber Target (`null` = the base's default, so a stored `dr` from before the field needs no repair), `alignAuto` (`'corner'` or `'terrain'`, which AUTO; absent reads `'corner'`) and `alignRestTarget`, TERRAIN's Rest Camber (`null` = the base's default), `alignBase`, whose alignment is applied (`'baseline'` or a build; absent or `null` = a record from before it, whose own build it is), and `alignToeV2`, the toe-sign migration's marker. The key's repair (`repairDr`) runs `migrateLegacyAl`, `migrateToeSign`, `migrateCenterOfs`, then `migrateAlignBase`, which gives a stored `dr` without `alignBase` its own `buildType`, so an update moves no saved alignment (only a new visitor starts on the baseline). `migrateCenterOfs`: a stored `dr` without `diffCenterOfs` (AUTO then applied its clamped `diffCenter`) has that split turned into a nudge on the stored chassis once, so the first load after the update applies the same split; `null` means the same legacy state anywhere it survives (a build-only garage entry until LOAD BUILD converts it on the live chassis; `migrateEntry` converts an entry with its own chassis on read). Before that, a stored `dr` without `alignToeV2`, in MANUAL, in a Forza mode, has its MANUAL toe negated once, because it was typed as Forza's number and read the other way | `DEF_DR` |
| `suspos_al_v2` | Legacy alignment state (`al`: `mode` build/mech/grip/manual, `nudgeStrength`, MANUAL `camberF`…`caster`, `alignManual`) — **read-only**. `migrateLegacyAl`, `suspos_dr_v8`'s repair, reads it while the stored `dr` has no `alignManual` key, taking MANUAL and its angles (MECH/GRIP → AUTO); the first `dr` write ends that. Never written or deleted | — |
| `suspos_units_v2` | Per-category display units from the UNITS modal: `{mass:'lb'\|'kg', spring:'lbin'\|'nmm'\|'kgfmm', length:'in'\|'cm', speed:'mph'\|'kmh'}` | all-imperial, or all-metric if `suspos_units_v1` was `true` |
| `suspos_layouts_v1` | Saved layouts and which one each tier and game uses: `{layouts:[{id, name, hidden, held, order, startOpen, noChip, pins, outOrder, figs, modeNotes, marks}], assign:{intermediate:{horizon, motorsport, beamng}, pro:{…}}}`. `hidden` is a list of `SECTION_VIS` keys (whole sections), `HIDE_ITEMS` ids (single controls, ⋯ items, output cards and rows, balance-bar parts, VISUALS groups and their parts) and choice ids (`control:value`, from `HIDE_OPTS`); ids of every tier may sit in one layout, and a tier ignores the ones it doesn't render. The per-mechanism VISUALS ids (`visuals.ride`, `visuals.dynamics`, …) are retired; a stored or imported layout holding them comes back with them mapped to the question groups' charts (`migrateVisHidden`, before unknown ids are dropped). `held` lists the input sections and setting controls (`holdable`) whose values every `commit` keeps — loads, DNA, LOAD CODE, CHECK's import, ⟲ RESET — shown or hidden (`heldFields`); BEG has no layout and holds nothing. A layout stored before HOLD with `persist: true` (the old per-layout PERSIST switch) gets its holdable hidden ids, less its pins, and the flag is dropped (`repairHeld`). `order` is every sidebar section key (`LAYOUT_SECS`, all `SECTION_VIS` rows but `visuals`) once, the sidebar's order; a stored order missing a key gets it back after its nearest default predecessor. `startOpen` lists the sections a load opens; `noChip` the sections the jump bar leaves out (stored as the exceptions, so a section added later gets a chip). `pins` lists the `HIDE_ITEMS` ids of sidebar controls pinned to MY CONTROLS (`mine`, itself one of the ordered sections), in their order there; ids of other parts are dropped. `outOrder` is `{forza:[…], beamng:[…]}`: the Forza output cards' ids (`out.card.*`), and BeamNG's three grid rows (`bng.drive`, `bng.susp`, `bng.align`), each repaired like `order`. `figs` sets output figures (`OUT_FIGS` keys) to `'always'` or `'never'`; a key left out follows AUTO, and unknown keys or modes are dropped (`repairFigs`). `modeNotes` is the MODE NOTES switch, the intent line under each mode selector (`MODE_INTENT`): on unless stored `false`, so a layout or file from before it starts on. `marks` is CHANGE MARKS, `{end, idle, away, hold, was}`: `end` one of `both` / `timer` / `window` / `edit` / `off`, the three times whole seconds 5–3600 (`hold` may be `null`, until the next edit), `was` one of `auto` / `inline` / `tip`; anything missing or invalid takes `MARKS_DEF` (`both`, 60, 120, 60, `auto`), so a layout or file from before it gets the defaults (`repairMarks`). At most `LAYOUT_MAX` layouts, names up to `LAYOUT_NAME_MAX` characters. Not written until something changes, so until then each load rebuilds it from the two legacy keys below. The panel's EXPORT ALL file is `{kind:'suspos-layouts', version:1, layouts:[{name, hidden, held, order, startOpen, noChip, pins, outOrder, figs, modeNotes, marks}]}` (a file without the last eight gets the defaults); import adds under new ids. Display only: hiding never changes the tune, and nothing here travels in share codes or the garage backup | built from `suspos_hidden_v1` / `suspos_persist_v1` (`legacyLayouts`): layouts INT and PRO, each tier on its own for every game |
| `suspos_hidden_v1` | **Legacy, read only.** The per-tier hidden lists from before layouts: `{intermediate:[…], pro:[…]}`, repaired by `repairHidden`. Read once to build `suspos_layouts_v1`'s INT and PRO layouts; never written, kept so an older copy of the app still finds its lists | `{intermediate:[], pro:[]}` |
| `suspos_persist_v1` | **Legacy, read only.** The single PERSIST switch from before layouts; while `true`, both migrated layouts hold what they hide. Never written | `false` |
| `suspos_units_v1` | Legacy IMP/MET boolean — **read-only**, seeds the `_v2` default once | `false` (imperial) |
| `suspos_saves_v9` | Legacy preset save slots — **read-only**, first link in the migration chain below. The migration compares each slot with `LEGACY_PRESET_SAVES_V9`, the six presets as they were then, not today's `PRESET_SAVES` ([PRESETS.md](PRESETS.md)) | `LEGACY_PRESET_SAVES_V9` |
| `suspos_uimode_v1` | Current complexity tier (`beginner`/`intermediate`/`pro`); anything else reads as Beginner (`repairUiMode`) | `'beginner'` |
| `suspos_zoom_v1` | Desktop UI zoom level — **read-only** since the header zoom buttons were removed in favour of browser zoom. A previously-set value is still honoured; nothing writes it any more | `1.1` |
| `suspos_tutorial_seen_v1` | Which tier guides have been dismissed | `{beginner:false, intermediate:false, pro:false}` |
| `suspos_tutorial_step_v2` | Last step reached in each tier guide, so `?` can offer RESUME: `{title, step}` per tier, or `null` = nothing to resume. RESUME opens the step with that title wherever it now is, else `step` clamped to the guide (`tutResumeStep`). Cleared when that guide hits DONE and by RESET (Tutorials); `repairTutProgress` drops malformed entries | `{beginner:null, intermediate:null, pro:null}`, or converted from `suspos_tutorial_step_v1` |
| `suspos_tutorial_step_v1` | Legacy bare step indices (0-based) — **read-only**, seeds the `_v2` default once (`tutProgressFromV1`). Its indices count each guide as it stood then, named by title in the frozen `TUT_V1_TITLES`; a step since removed resumes at the next one still there | `{beginner:0, intermediate:0, pro:0}` |
| `suspos_baltut_seen_v1` | Whether the Handling Balance bar's own guide has been opened (from its ? GUIDE button). Written, but nothing reads it to open the guide any more: it opened itself on the bar's first expand while this was `false` | `false` |
| `suspos_onboard_v1` | Whether the first-run onboarding has been seen | `true` |
| `suspos_garage_v3` | **The garage** (`GARAGE_V3_KEY`): cars and builds as records with a stored `kind` — see the record shapes below | `[]` |
| `suspos_car_v1` | The current car: a car record's `id`, or `null`. Set by LOAD CAR and SAVE CAR; cleared when that car is deleted or a RESTORE drops it. SAVE BUILD files into it | `null` |
| `suspos_garage_v2` | The garage before cars held builds (one list of entries, kind derived) — **read-only**, migration source for `suspos_garage_v3`; removed on a later load once v3 holds the garage (`dropGarageV2`) | `[]` |
| `suspos_dna_retired_v1` | The saved DNAs the garage held when Vehicle DNA was retired, **as they were** (records of kind `'dna'`), written before they were converted into builds (`dnaRetireStep`); `[]` when there were none. Its presence means the conversion has run; a DNA met later (a tab still on an older version, a refused garage write) is converted then and its original added. Never read back by the app: it is the kept copy | *(absent)* |
| `suspos_dna_v1` | **Retired, no longer read or written.** Vehicle DNA's editor `draft` and the last APPLY as `applied` (`{name, axes, achieved}`). Left where it is on devices that used DNA, never deleted — see [DNA.md](DNA.md) | *(was `{draft: DNA_ARCHETYPES[0], applied: null}`)* |
| `suspos_garage_ui_v1` | Garage panel filter + sort preference (`{filter, sort}`): filter `all` / `car` / `build`, sort `recent` / `oldest` / `name`. Repaired on read, so the retired CHASSIS filter and KIND sort read as `all` / `recent`. Search text is deliberately not persisted, and which car folders are open is session-only, as is whether the FLAGS panel is open | `{filter:'all', sort:'recent'}` |
| `suspos_visuals_ui_v1` | VISUALS layout preference: `{v, dock, pins}` — whether the wide-screen column is open, and the pinned group keys (`VIS_KEYS` members; `repairVisUI` drops anything else). `v: 2` marks pins of the question groups. A value without it holds the per-mechanism groups' keys and is migrated once through `VIS_PIN_MIGRATE` (`visRide` → lean and ride, `visDynamics` → ride and bottom, `visSag` → bottom, `visAlign` → tyre, `visLoad`/`visGrip` → grip); the mark is needed because `visRide` and `visGrip` are both old and new keys. The default (`VIS_UI_DEF`) carries no `v`: `usePersist` merges the stored value over its default before `repairVisUI` runs, so a `v: 2` default would mark every stored value as already migrated. The narrow-screen VISUALS view and which groups are open are session-only. Display only: not in share codes or the backup | `{dock:false, pins:[]}`, repaired to `v: 2` |
| `suspos_damp_pill_v1` | DAMPERS' experimental pill: `{on, rock, lockReb, lockBump}`, the toggle, the rock layer's switch, and whether R's and B's balance is locked. A lock holds whatever bias the tune has; one whose stroke has no balance to hold is switched off when the pill next draws. An old `drop` key is dropped. `repairPillUI` gives a key that isn't a boolean its default. A preference of this browser: not in share codes, backups, layouts or undo, and DAMPERS' RESET leaves it | `{on:false, rock:true, lockReb:false, lockBump:false}` |
| `suspos_garage_v1` | Legacy chassis-only Garage (`{id, name, ch, savedAt}`) — **read-only**, migration source | `[]` |
| `suspos_builds_v1` | Legacy tune-only My Builds (`{id, name, fe, dr, savedAt}`) — **read-only**, migration source | `[]` |
| `suspos_builds_migrated_v1` | Sentinel, not data — `suspos_saves_v9` → `suspos_builds_v1` migration has run | *(absent)* |
| `suspos_garage_unified_v2` | Sentinel, not data — the two `_v1` lists have been folded into the garage (now by the v3 migration effect, which sets it) | *(absent)* |

## Session-only (sessionStorage)

| Key | What | Default |
|---|---|---|
| `suspos_ck_arb_reads_v1` | Tune Check MEASURE step 2's four typed readings, `{key, reads}`: `reads` is four numbers or `null` in `arbProbesOf` order; `key` is the step-1 reading they were taken on (`gameMode`, bar ceiling, `measuredNatBal`, its Hz and `measuredNatBalRef`, joined with `\|`). Restored on open only when `key` matches, so a retaken or cleared step 1 starts fresh; values outside 0.05–0.95 come back unset. Written when the readings change, removed when all are unset. Lives until the browser tab closes — a half-finished set isn't worth keeping longer — and is not in the backup or share codes | *(absent)* |
| `suspos_ck_probe_hz_v1` | MEASURE's Measure Hz, `{key, hz}`, while step 1 has no saved reading (once it does, the reading's own `measuredNatBalHz` wins). `key` is the game mode, weight, front bias and `natBalRefOf` to four places, so the Hz a car accepts doesn't follow you to another chassis. Removed when set back to `NAT_BAL_PROBE_HZ`; a value outside 1.0–3.5 is ignored | *(absent)* |
| `suspos_ck_decode_v2` | What was typed in DECODE: `{gameMode, typed, vals}`. `typed` marks the groups typed (`spr`, `dmp`, `arb`, `al`) and `vals` holds only those, in the units DECODE works in (`spr` in lb/in, `al` with the game's toe sign). Ignored whole when `gameMode` is not the current game, or a typed group lacks a finite number (`decodeEntryOf`). Untyped groups are not stored: they show the live tune. Removed by START OVER. The v1 key, which held stock figures for whatever was not typed, is not read | *(absent)* |

All three go through `ckSessGet`/`ckSessSet`, which swallow storage errors: a blocked
sessionStorage only loses the convenience.

## The compiled-code cache (IndexedDB, not localStorage)

The bootstrap at the end of `index.html` keeps one record outside localStorage: IndexedDB
database `susp-os-boot`, object store `compiled`, key `app`, value
`{id, src, code}` — `id` the Babel script URL plus the JSON of its options, `src` the exact
`#app-source` text that was compiled, `code` Babel's output. It is reused only when `id` and
`src` both match the page, so it can't run stale code; any mismatch recompiles and overwrites
it. It is about 2 MB, since it holds the source as well as the output — comparing the whole
source rather than a hash makes a false match impossible.

It is a cache, not data: deleting it costs one compile on the next load, nothing else. It is
not in the backup, has no version suffix to bump (change `OPTS` or the Babel URL and every
record misses), and lives outside `#app-source`, so the `suspos_` key checks in
`tests-docs.js` don't see it. How the bootstrap uses it: [CODE_MAP.md](CODE_MAP.md#the-file-is-one-big-textplain-script).

## When to bump a version suffix

Bump (e.g. `_v8` → `_v9`) when:
- A field's stored value changes meaning (absolute → delta, different unit,
  different enum set) such that old stored values would now be
  misinterpreted, **and** you want a clean break rather than relying on
  `mergeDefaults` to paper over it.
- You're restructuring the shape of the object enough that a partial merge
  with old data would leave it in an inconsistent state.

Don't bump for:
- Adding a new field with a sensible default — `mergeDefaults` already
  handles this (existing users get the new default automatically).
- Removing a field — the extra key just sits unused in storage, harmless.

## The garage record — what travels with what

One list holds every saved thing, as records whose `kind` is **stored**. (In `suspos_garage_v2`
it was derived from the payloads present; a build now carries a chassis too, `madeOn`, so the
payloads can no longer tell a car from a build.)

```js
car   { id, kind:'car',   name, ch, tier?, tags:[], notes:'', createdAt, updatedAt }
build { id, kind:'build', name, carId, madeOn?, fe, dr, tier?, tags:[], notes:'', createdAt, updatedAt }
empty { id, kind:'empty', name, tags:[], notes:'', createdAt, updatedAt }
```

| Kind | What it is |
|---|---|
| `car` | A folder: a name and a chassis. Its builds are the build records whose `carId` is its `id` |
| `build` | A tune (`fe` + `dr`). `carId` is the car it is filed in, or `null` for BUILDS. `madeOn` is the chassis it was made on, the way a share code carries its car |
| `empty` | A corrupt record, kept so it can be deleted rather than dropped unseen |

A saved Vehicle DNA was a third kind, `'dna'` (`{ id, kind:'dna', name, dna, … }`). DNA is retired:
`normalizeRecord` reads one as a build made on the default car (`dnaRecordAsBuild`), and App's
mount effect writes the conversion back once, keeping the originals in `suspos_dna_retired_v1`. A v2
garage's DNAs convert the same way in the v2→v3 migration, on the same first load.

`madeOn` is stamped from the live chassis on SAVE BUILD, SAVE CAR and ↺, and from the code's
chassis on TO GARAGE. A build migrated from a v2 build-only entry has none, and loads as it
always did. Deleting a car keeps its builds: they move to BUILDS (`carId` null) with their
`madeOn`. Every change is one `garageReduce` step (see [CODE_MAP.md](CODE_MAP.md)); a new
record's id is the first free id from the save's timestamp (`freshId`), so a car and its
first build never share one.

`tier` is the complexity tier (`beginner`/`intermediate`/`pro`) the record was saved
in, shown as a `… TIER` chip on the card. It is stamped on save and re-stamped on
rewrite (the payload is being replaced, so the old tier would describe contents that
are gone). A record imported from a share code carries the *sender's* tier, not the
importer's. It is omitted, not defaulted, when unknown — records saved before the
field existed show no chip rather than claiming a tier nobody chose. Unlike `notes`
and `tags` it **is** a codec field (id 77), since it describes the tune's authoring
rather than this device's filing of it. Nothing ever applies it; see
[CODEC.md](CODEC.md).

Absent payloads are **omitted**, not stored as `null` (`carId` excepted: `null` is BUILDS).
Save and load are full generic spreads (`{...ch}` / `{...DEF_CH,...car.ch}`, and the same for
`fe`/`dr`), so **any new `ch`/`fe`/`dr` field automatically travels with the garage with no
save/load code change**. A field still only needs to live in the right one of `ch` / `fe` / `dr`.

A build's old `dna` field (the Vehicle DNA it was stamped from) is dropped by `normalizeRecord`:
DNA is retired, so it means nothing now; the build's tune is untouched. A saved DNA met in a backup
file arrives as a build (`dnaRecordAsBuild`): solved on the default car and made on it, so it loads
through LOAD CODE's matching on any other car; its name, notes, tags and dates are kept.

### Auto-tags

`autoTagsOf` derives a card's automatic chips at render time and never stores them,
so retuning a threshold relabels every old entry. Each chip reads only a payload the
entry carries:

| Reads | Chips |
|---|---|
| `ch` | layout; BALANCED (within 2 points of 50% front), NOSE HEAVY or TAIL HEAVY |
| `fe` | Hz band (`hzCtx`, after `rsToHz`) |
| `dr` | build type; `… DIFF` for the diff type; MANUAL DIFF |
| `dr` + `tier` | STOCK BRAKES (`brakeStock`, in place of the rest), BRAKES LOOSE / BRAKES STABLE (non-zero `brakeBiasShift`; LOOSE was ROTATE until the slider's right end was renamed — worked out on display, so old saves relabel), GRIP BRAKES / ENTRY BRAKES (`brakeCentre`) |
| `tier` | `… TIER`, always last |

The brake chips follow App's `brakeBias`, applied for the tier the entry was **saved**
in. A BEG entry shows none, STOCK shows only STOCK BRAKES, an INT entry shows the shift but never a Centre, and a
PRO ENTRY Centre replaces the shift, because ENTRY ignores it. An entry with no
`tier` has nothing to gate by, so it shows what it stores. MANUAL DIFF is not gated:
a MANUAL diff loaded below PRO still applies its locks. The diff chip carries the
`DIFF` suffix so a RALLY build with a RALLY diff doesn't show two identical chips, and names
the type the entry's game applies (`diffTypeOf`): a Motorsport or BeamNG car reads RACE DIFF
whatever Horizon type it stores. A build-only entry has no game, so it shows the stored type.
Chips that need the full solve, such as a handling verdict, were left out on
purpose: they depend on values App computes inline (brake bias, grip balance), and
a second copy of those would drift. `tests-garage.js` covers the gating.

`notes` and `tags` are per-device metadata and deliberately **not** codec fields —
see [CODEC.md](CODEC.md)'s excluded-fields section.

**Alignment travels with the build.** It lives in `dr`, so a build carries the
mode, the MANUAL values and the intent offsets, and LOAD BUILD restores them exactly. SAVE and
OVERWRITE write the offsets translated from MANUAL beside it (`alignDrOut`), so the entry's COPY
CODE carries the alignment as intent; see [CODEC.md](CODEC.md) ids 91–95. Entries saved before
the move have no alignment fields, so LOAD BUILD keeps the live alignment for them (`buildDrOnLoad`), as a factory preset does. Entries
with alignment fields but no `alignBase` stay as stored and take their own build's wherever they are read: LOAD BUILD
(`buildDrOnLoad`, `drAlignBaseOn`), COPY CODE (`recordCode`) and matching (`buildAsCode`). (It used to sit in a separate
`al` that no entry carried; see [HISTORY.md](HISTORY.md).)

### Migration chain

`suspos_saves_v9` → `suspos_builds_v1` → `suspos_garage_v2` → `suspos_garage_v3`

Each link is a mount-once effect guarded by its own sentinel, wrapped in
`try/catch`, and **never deletes the source key** — except the last. The last two links run as one
effect, guarded by the v3 key itself: it migrates only while `suspos_garage_v3` is absent, and
writes it even when the garage is empty, so a reload or a second tab changes nothing.
`suspos_garage_v2` is read and never written again, and on a **later** load, once v3 is there and
reads back as a list holding the garage, it is removed (`dropGarageV2`): kept, it would store the
whole garage twice, and nothing could ever free it. It stays while v3 is empty and v2 still holds
entries — more likely a lost write (two tabs racing the first conversion) than a garage you
emptied — or while v3 doesn't read back as a list.

`migrateGarageV2` turns each v2 entry into records, in order:

| v2 entry | Becomes |
|---|---|
| car (`ch` + `fe` + `dr`) | a car (the entry's `id`) and one build filed in it, `madeOn` its chassis, with a new id past every id in the list; name, tier, tags, notes and dates copied to both |
| chassis only | a car with no builds |
| build only | a build in BUILDS with no `madeOn` |
| dna | a `dna` record, which `normalizeRecord` then reads as a build (DNA is retired) |
| empty | an `empty` record |

Then `uniqueIds` gives any repeated id the next free one, the first holder keeping it. The two `_v1` keys now have no
UI and no React binding — the unified migration's two `getItem` calls are their
*only* remaining readers. They look like dead keys to a search-based audit;
removing them (or that effect) silently loses every saved chassis and build for
anyone who hasn't opened the app since the unification. See
[CODE_MAP.md](CODE_MAP.md)'s intentionally-retained-legacy section.

That migration reads localStorage directly rather than the React state, because
both migration effects run on the same mount pass — the state variables still hold
their pre-migration values while localStorage is already current.

### Ride heights: a per-record version (`schemaV`)

Ride height can be not set (`null`, `DEF_CH`'s default). A chassis record (`ch`) carries
`schemaV`, written with the migration's result, so each record migrates exactly once
wherever it comes from: persisted state (`repairCh`, which reads the stored `suspos_fe_v8`
for the modes), each garage record on read and on import (`normalizeRecord` → `migrateEntry`,
so a backup from before the change migrates as it lands), and share codes (codec v1, see
[CODEC.md](CODEC.md)). A record without `schemaV` predates the change (`migrateStoredCh`,
then `migrateRideHeights`):

- CG Height Source RIDE HEIGHT (`useRideHeightCG` true or absent): ride heights kept; they
  were shown and accepted. A record from before ride heights existed reads 130/120 mm.
- CG Height Source MANUAL: kept if the record's modes read ride height (RIDE BALANCE
  SHARED, BUMP MODE → LANDING, BUMP BALANCE → EQUAL CATCH: `travelModesOf`), since they
  shaped the printed tune; otherwise `null`, since nobody saw them. BOTTOM G's does not
  count here: under MANUAL it lay dormant, so keeping the heights for it alone would wake a
  stale target and move the springs on the first load.
- In a share code (no `useRideHeightCG`), BOTTOM G's does count: the reader's default
  source ran it.
- `cgHeightSet` (local, no codec id) is set for MANUAL: that CG was chosen, so CG Height
  Source → ESTIMATE never overwrites it.

A garage record migrates against its own `fe`: a build's chassis is its `madeOn`, a car's (which has no `fe`) migrates against `DEF_FE`.

### Travel targets: fe's own version (`fe.schemaV`)

The travel model reads ride height as the travel left at rest
([PHYSICS.md](PHYSICS.md#natural-sag-and-bottoming-risk-sag-vs-load)), so a BOTTOM G's target
(`rideBottomG`) and a LANDING drop (`landingPct`) stored before that change mean something else
now. An `fe` record carries `schemaV` (`FE_SCHEMA`, 3; local, no codec id, kept by
`sanitizeTune`), and one without it converts once (`migrateFeTargets`): `rideBottomG + 1`
exactly, and the LANDING drop to the one that gives the same bump ζ on that record's chassis
(`legacyLandingPct`). Schema 3 adds ARB AUTO on the natural roll: a record below 3 on AUTO gets
the `arbAutoOffset` that prints its old bars (`legacyAutoOffset`, on the converted targets).
Each step runs only for the versions below it, so a record at 2 keeps its targets as they are:
`repairFe` and `buildFeOnLoad` hand `migrateFeTargets` the version the record was stored with,
never `DEF_FE`'s. Where it happens:

- **Persisted state** (`suspos_fe_v8`): `repairFe(fe, raw)` checks the stored record (`raw`),
  not the one merged with `DEF_FE`, whose `schemaV` would mark it current, and converts against
  the stored chassis (`storedCh`, migrated as `repairCh` leaves it) and drivetrain. It cannot key
  on `ch.schemaV`: `usePersist` writes the migrated chassis back before `fe` is read.
- **A build with `madeOn`** (and a car): `migrateEntry`, on read and on import (`normalizeRecord`),
  against the record's own migrated chassis. Only the converted keys and `schemaV` are written:
  the entry keeps the keys it was saved with. LOAD BUILD of such an entry onto a different car
  keeps that converted bump ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).
- **A build without `madeOn`** (a v2 build-only entry) has no ride heights to convert on, so it stays
  unversioned in the garage and converts as it loads (`garageLoadBuild` → `buildFeOnLoad`),
  against the live chassis it lands on. That prints what it printed there before. Its COPY CODE
and card summary convert the same way, on the live chassis (`entryCodeFe`), so a v3 code never
carries an old-model target.
- **Share codes**: codec v3 for the targets, v4 for AUTO ([CODEC.md](CODEC.md#version)).

An entry or record that stored no `arbMode` was on AUTO (`DEF_FE`'s), so it converts and gains
an `arbAutoOffset` key, the way a converted target is written.

Outside LANDING, or without ride heights, there is no solve to keep: `landingPct` is left as it
was and the record is still marked current (entering LANDING seeds a new drop anyway).

## Array-valued keys need read-time normalization

**`mergeDefaults` returns arrays verbatim.** It only spreads when *both* the
default and the parsed value are non-array objects, so an array-valued key gets
**no per-entry default filling at all**.

This makes the "don't bump, adding a field is free" rule above **object-only**. For
an array-valued key it is simply false: a new entry field is `undefined` on every
previously stored element. The fix is a normalizer applied to everything entering
the list (`normalizeRecord` for the garage today, as `normalizeEntry` was for v2: the
single choke point for storage, migration and every backup file) — not a version bump,
and not `??` defaulting scattered across every render site.

`suspos_garage_v2` was still given a new version rather than reusing
`suspos_garage_v1`, because that change was a *merge of two keys into one* — a case
the rules above have no vocabulary for, and one where a partial merge would leave
entries in an inconsistent state. The contrast with `suspos_garage_ui_v1`, which is
object-valued and therefore does get free field defaulting, is the cleanest
illustration of the distinction. `suspos_garage_v3` was a new version for the same kind of
reason: a v2 car entry becomes two records (a car and its build) and the kind became stored, a
change of shape no normalizer on read can make in place without writing v2's own key.

## Backup file format

BACKUP writes `suspos-data.json` (`backupOf`):

```json
{ "version": 3, "records": [ … ] }
```

RESTORE reads it through `parseBackup`: a file with a `records` array goes through
`normalizeRecord`, checked before `version` so a damaged version field still imports. Anything older goes through the v2 path first (`parseBackupV2`),
then the migration (`migrateGarageV2`), exactly as a stored v2 garage does: a v2
`{version, entries}` file (checked for `entries` before `version`, so a damaged
version field still imports), or the pre-unification `{garage:[…], builds:[…]}`
shape, which had no version field at all. Ids are then made unique (`uniqueIds`).

Both work in two groups (`garageGroupOf`, `GARAGE_GROUPS`): **CARS** (every car
and the builds filed in it) and **BUILDS** (builds in no car). A corrupt `empty`
record is in none, so it never goes into a file and a RESTORE never replaces it. A
saved DNA in a file arrives as a build under BUILDS (`parseBackup` converts it), so
it restores with BUILDS. (A third group, DNA, went with Vehicle DNA.)

RESTORE then offers two ways to bring the file in: **MERGE**, which it opens on, and **REPLACE**.

### MERGE

`mergeInto` adds what the ticked groups hold that yours doesn't, and removes nothing. It is pure, and the panel's
counts are read off the same call the button makes.

1. **Match** by kind and `createdAt`, never by `id`: ids move when they clash, and two devices that each migrated an
   old garage can hold different builds under one id. A car with no such match also matches one of yours with the same name and
   an identical chassis, unless the file holds that car of yours by date or another car of the file already took it: two folders
   of one name stay two.
2. **Compare the tune or chassis** (`samePayload`): every stored field, numbers within 1e-9. `partDiffers` won't do,
   because it compares what share codes carry, which leaves out MANUAL alignment. A missing field is its default, except where a
   load reads its absence as something else: `schemaV` (not converted yet), `diffCenterOfs` and `alignBase` (from before the
   field), and `alignManual` (no alignment saved, so LOAD BUILD keeps the live one). A missing `fe`, `dr` or `madeOn`
   differs from one at its defaults for the same reason. `id`, `updatedAt`, tier and folder don't count.
3. **The same:** one entry, yours, with the name of whichever has the later `updatedAt` (any edit moves it, not only a rename), both sets of tags, and the notes of whichever side has some.
4. **Different, or both have notes and they differ:** yours isn't touched, and the file's is added with the ordinary tag
   `from backup` (`MERGE_TAG`). Case 3 never copies that tag onto an entry of yours.
5. **Folders:** a build goes wherever its car ended up, yours if it matched. An incoming `carId` is only ever read through that map, since an
   unrelated car of yours can hold the same id. A build you already have keeps its folder, or takes the file's if it is in none.
6. Clashing ids move on the incoming side only, so the current car (`suspos_car_v1`) still points at its car.

Merging one file twice adds nothing the second time: each kept copy is then a match itself. A file can't say what was
deleted, so deleted entries come back. It is a function update through `trySet`, so another tab's saves are merged into, and a full
storage changes nothing.

### REPLACE

REPLACE replaces the **ticked groups** and keeps the rest (`restoreInto`). Replacing
everything would silently delete the groups the user didn't tick. A group the file
carries none of is not replaced even if its greyed-out box is still ticked — see
[HISTORY.md](HISTORY.md). A car's builds are in the CARS group, so replacing CARS
replaces every car **and every build filed in one**, builds saved since the backup
included; only BUILDS (builds in no car) survives an unticked BUILDS. Nothing is left
pointing at nothing: a build whose car is missing anyway is refiled to BUILDS, and the
current car (`suspos_car_v1`) is cleared if it went.

Because it replaces and the garage is **outside undo history** (see
[KNOWN_ISSUES.md](KNOWN_ISSUES.md)), the panel states the trade before it runs
rather than after: each row carries the file's count for that group and how many of
yours it replaces, amber on the rows that actually drop something; a summary line
gives the net garage size, what came from the file, and what was kept; and RESTORE
itself is a two-tap `ConfirmBtn`. The counts and `restoreInto` read the same rule
(a ticked group the file has any of), so the summary cannot describe a different
restore than the one that runs.

Incoming ids are bumped on collision against the records being kept, and a build
that arrives with its car follows the car's new id (`arrivingIn`, which TO GARAGE
uses too). Writing to `suspos_garage_v3` directly bypasses
`normalizeRecord` until the next reload, which is worth knowing before hand-editing
the key.

The backup holds the garage only. UI and tutorial state (`suspos_uimode_v1`,
`suspos_tutorial_seen_v1`, `suspos_tutorial_step_v2`, `suspos_layouts_v1`, …) is per-device and
deliberately not included. Layouts have their own file, the layout panel's EXPORT ALL.

## Share links (`#t=`) persist nothing

COPY LINK's `#t=CODE` hash touches no storage key. The link is read once on mount,
the code is staged into component state (`pending`), and `history.replaceState`
strips the hash immediately — so a reload restores the ordinary persisted tune, not
the link, and cannot restage an old code over edits made since. The part ticks
(`importSel`) are component state too: they stay put for the session, including
across a load, but a fresh page starts with every part ticked. See
[CODEC.md](CODEC.md#parts--how-a-decoded-code-is-applied).

LOAD CODE's matching stores nothing either. The picks (`matchPicks`) and the phone's
SHOW ALL rows (`matchShowAll`) are component state that resets whenever a code is
staged, and `matchCode`'s cache lives in a ref for as long as the staged code and the
tune stand still. No key, garage entry or code field records a match.

Nothing changes on disk until APPLY SELECTED (which writes the live tune through
the usual persisted keys) or TO GARAGE (which writes one new garage entry).
