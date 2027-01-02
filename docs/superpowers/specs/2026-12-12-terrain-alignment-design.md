# TERRAIN: a second AUTO alignment for high-speed rough ground

Status: built, merged in SoloCandy/susp-os#90. Agreed with the owner 2026-12-12. Builds on SoloCandy/susp-os#89 (AUTO alignment
unbanded; RALLY/OFFROAD camber at a loose surface's roll), which merged first.

## Intent

Today's AUTO alignment optimises for one thing: the outside tyre flat **mid-corner**. Static
camber = camber target − body roll × camber gain (`computeAlignment`, docs/ALIGNMENT.md). On a
heavy offroad truck with soft, compliant springs and soft bars the body rolls 9–18° at 1 g, so
AUTO's camber runs to −3 to −5° (Forza's −5.0 limit) even with #89's loose-surface factor. That is
far too much for what such a truck does: put power down in a straight line and keep its tyres in
contact over rough ground at speed.

TERRAIN is a second AUTO the tuner chooses. It aims the tyres to sit **flat at rest** and sets toe
and caster for high-speed stability, giving up some mid-corner grip to do it. The model is the
high-speed desert truck (trophy truck, prerunner); it suits gravel rally too.

What the research showed (sources in the conversation of 2026-12-12; no published trophy truck
sheet exists, so these are directions, not specs):

- **Camber:** close to zero. Desert builders start around 0° at ride height (some argue −1 to −2°
  corners better); gravel rally keeps camber "fairly close to zero". Trophy trucks run a solid rear
  axle (trailing arms or 4-link), so rear camber is about 0 and does not change with body roll;
  the front's long A-arms are designed for mild camber change through 36–40 in of travel. A flat
  tread is the most straight-line traction; an over-cambered loose-surface tyre rides up on its edge.
- **Toe:** a little toe-in for straight-line stability: about ¼ in total front (≈0.2° per side on a
  35 in tyre) and ⅛ in rear. Short course runs toe-out for turn-in; desert does not. Never rear toe-out.
- **Caster:** high, around 7°, for tracking straight through rough ground at speed. Low caster only
  buys easier slow-speed steering (which TERRAIN is not for).

## Goals

- A third alignment choice, **AUTO · TERRAIN · MANUAL**, in the ALIGNMENT section (INT and PRO).
- TERRAIN prints camber from a **Rest Camber** target: the static camber the game shows, at ride
  height. Softer springs or bars do not drag it negative.
- TERRAIN's toe and caster follow the research: slight toe-in both axles, high caster.
- The Rest Camber target has a TYPICAL band per build, drawn on its slider like the existing Camber
  Target's.
- The intent sliders (Camber F/R, Turn-in, Rear stability, Steering feel) nudge TERRAIN's values
  exactly as they nudge AUTO's.
- Works in Horizon, Motorsport and BeamNG (alignment is printed in all three).
- A share code says which AUTO it used, and carries the Rest Camber target.

## Non-goals

- Changing today's AUTO (call it CORNER in code). It stays as it is after #89.
- Changing the OFFROAD or RALLY build types. TERRAIN is a mode on any build, not a build.
- Slow rough terrain (crawling, trails). That would want *low* caster; TERRAIN is for speed.
- Modelling solid axles, suspension travel or camber curves. TERRAIN states a static setup.
- TERRAIN in BEG. BEG has no ALIGNMENT section and reads CORNER AUTO, as it ignores the Camber Target.

## Anti-goals (a failure even if it works)

- **An abstract mode whose numbers barely move.** The retired Nudge MECH/GRIP mode died of that
  (docs/IDEAS.md). On a soft truck TERRAIN must visibly change camber (several degrees) and caster.
- **One stored number meaning two things.** The Rest Camber target is its own field, never the
  Camber Target re-read.
- **Silently re-reading old data.** Every save, backup and share code without the new fields
  prints exactly as before (CORNER AUTO).

## Constraints

- `index.html` is the single source; physics changes need `../parity.sh --sync` and the helper's
  `solver.js` re-cut (manager CLAUDE.md rule 1). `computeAlignment` sits in an extracted region; the
  helper does not export or call it, so a signature change only needs the re-cut.
- Share-code ids are permanent: the two new ids are the next free (129, 130 at the time of
  writing; CODEC.md is authoritative). No codec version bump: an absent id means CORNER and the
  build's default rest target.
- An older app ignores ids it doesn't know: a TERRAIN code opened in an older cached page lands on
  that page's CORNER AUTO plus the code's offsets. Documented in CODEC.md, not prevented.
- `alignManual` stays as it is. It is read in about twenty places, including migrations for saves
  that predate it (`LEGACY_PRESET_SAVES_V9`, the `alignToeV2` / `alignManual` migrations, HIDE_ITEMS
  `live` rules, the switch's undo, `alignDrOut`). TERRAIN is a second setting beside it.
- Docs per the AGENTS.md table: ALIGNMENT, SLIDERS, CODEC, PERSISTENCE, HINTS, VISUALS, CODE_MAP,
  HISTORY, KNOWN_ISSUES (estimates), TUTORIALS (what each tier adds), README tier summary if it
  names the alignment modes.

## Approaches

- **A. A new "which AUTO" setting beside `alignManual`, plus its own Rest Camber field (chosen).**
  `dr.alignAuto: 'corner' | 'terrain'` and `dr.alignRestTarget`. The UI shows one three-way control
  mapping onto the two. Every existing MANUAL path stays untouched; the cost is that the mode is
  two stored settings shown as one control.
- **B. Widen `alignManual` into a three-way `alignMode`.** Cleaner storage, but every reader of
  `alignManual` and its migrations change, and old saves/backups need converting. More risk for
  the same result. Rejected.
- **C. Reuse `alignCamberTarget` as the rest target in TERRAIN.** One number would mean two things;
  switching modes would turn a −1.5° corner target into −1.5° rest camber and old codes would read
  wrong. Rejected.

The owner picked A, named the mode TERRAIN (LOOSE, FLAT, STABLE and PLANTED already mean other
things in the app), and chose a rest target over a capped corner target.

## Design

### Storage (`dr`)

| Field | Values | Default | Notes |
|---|---|---|---|
| `alignAuto` | `'corner'`, `'terrain'` | `'corner'` | Which AUTO. Meaningful only while `alignManual` is false; kept while MANUAL is on, so switching back returns to the same AUTO. |
| `alignRestTarget` | number (°, 0.1 step) or `null` | `null` | TERRAIN's front Rest Camber. `null` = the build's default. No limit (as the Camber Target since #88): rounded to 0.1° only. |

`sanitizeTune` validates `alignAuto` against the two values (anything else → `'corner'`) and rounds
`alignRestTarget` like `camberTargetClamp`. A build pick carries a set rest target's nudge the way
`camberTargetCarry` carries the Camber Target's; an unset one stays unset and follows the build.

### The control

ALIGNMENT's Alignment Mode `OptionSeg` becomes three buttons: **AUTO · TERRAIN · MANUAL**.
`AUTO` sets `alignManual:false, alignAuto:'corner'`; `TERRAIN` sets `alignManual:false,
alignAuto:'terrain'`; `MANUAL` sets `alignManual:true` and leaves `alignAuto`. Its hint and the
glossary (`align-mode`, a new `align-terrain` entry) say what TERRAIN is for in one or two lines.

Switching between the two AUTOs keeps the intent offsets as they are (they are nudges off whichever
AUTO is active). MANUAL → either AUTO translates the MANUAL values to offsets against **that** AUTO
(`alignOfsFrom(autoAlign, …)`, unchanged code, since `autoAlign` will be the active AUTO);
AUTO → MANUAL starts from what the active AUTO + intent shows, as today.

In TERRAIN the **Camber Target** slider is replaced by a **Rest Camber** slider (same component,
same LESS ↔ MORE orientation, box unbounded, step 0.1): ref mark at the build's default, TYPICAL
band from a new `BUILD_TYPICAL.restCamber` row. The Camber Target value stays stored and returns
when AUTO is picked. New HIDE_ITEMS row `align.restTarget` (live while TERRAIN is active). The
section's reset (`sectionDefaults('alignment')`) returns `alignAuto` to `'corner'` and
`alignRestTarget` to `null`, and the ALIGNMENT section's `fields` list gains both, so undo, the
section reset and the share part all see them.

### The maths (`computeAlignment`)

`computeAlignment` takes the mode (an added parameter or an options object: builder's call) and
returns the same shape in both. In TERRAIN:

```
restF   = alignRestTarget ?? TERRAIN_REST_BY_BUILD[build]          // the target, front
camberF = round(restF + fwdReduction)                               // FWD front +0.3, as CORNER
camberR = round(restF × TERRAIN_REAR_SHARE[build])                  // rear follows the front, flatter
toeF    = round(TERRAIN_TOE_F + (fHz − 1.8) × 0.010)                // slight toe-in
toeR    = round(TERRAIN_TOE_R + (rearShare − 0.5) × 0.10)           // slight toe-in, stays ≥ 0 across 1–99 % bias
caster  = round(TERRAIN_CASTER + (fHz − 1.8) × 0.2 + (frontBias − 50) × 0.02 − (FWD ? 0.5 : 0))
```

Starting values (estimates, to be recorded in KNOWN_ISSUES; the builder may tune them so the
outputs land in the research's ranges):

| | OFFROAD | RALLY | other builds |
|---|---|---|---|
| `TERRAIN_REST_BY_BUILD` (front rest camber) | −0.3 | −0.8 | STREET −0.5, TRACK −0.8, RACE −1.0, DRIFT −1.5, DRAG 0.0 |
| `TERRAIN_REAR_SHARE` | 0 (solid-axle rear: 0°) | 0.5 | 0.5 |
| `BUILD_TYPICAL.restCamber` | −0.8 … 0 | −1.2 … −0.3 | ±0.3 around the default |
| `TERRAIN_TOE_F` / `TERRAIN_TOE_R` | 0.1 / 0.1 | 0.1 / 0.1 | 0.1 / 0.1 |
| `TERRAIN_CASTER` | 6.5 | 6.5 | 6.5 |

There is no roll term in TERRAIN's camber: that is the point. `alignOut` holds TERRAIN's values to
the game's span exactly as it holds CORNER's (Forza's caster stops at 7.0 with LIMIT; BeamNG has no
span). `why` lists TERRAIN's terms (`REST` or `TARGET`, `FWD`, the toe and caster terms) so the
card hint explains it like CORNER's.

### What grades the camber in TERRAIN

`computeAlignment` still returns `target` (the **corner** dynamic target: the Camber Target or the
build's default) and `roll` (#89's `alignRollOf`). In TERRAIN:

- The card's `dyn` tag, the balance bar's camber term (`alignBalanceOf`) and VISUALS' camber chart
  keep grading the camber at the roll against the corner target, so they show honestly how much
  mid-corner camber TERRAIN gives up. The chart adds a marker at 0° roll for the Rest Camber target.
- VISUALS' "IS THE TYRE FLAT ON THE ROAD?" answer reads `TERRAIN · F x° at roll` (information, not
  ON TARGET / OFF), since TERRAIN does not aim at the corner target. Exact wording: builder's call,
  quoted in HINTS.md.
- The ALIGNMENT card header reads `TERRAIN · {BUILD}` (plus `· ADJUSTED` as today).

### Share codes, saves, presets

- New codec ids (next free; 129 and 130 at writing): `alignAuto` as an enum (`corner` 0,
  `terrain` 1; default omitted) and `alignRestTarget` as a raw number (absent = the build's
  default). Both join the SHARE panel's `align` part (`keys`), so applying a received alignment sets
  both. `alignManual` still never travels.
- Persisted with the rest of `dr`; old saves, backups and garage entries lack both fields and read
  `'corner'` / `null`. docs/PERSISTENCE.md lists them.
- No factory preset uses TERRAIN (a preset change moves every preset's golden print; out of scope).
- `tests/fixtures/build-golden.json` is not re-recorded: every row is CORNER, and TERRAIN's absence
  must leave every print bit-identical (the existing golden test proves it).

### Tests

- TERRAIN's formulas: camber equals the rest target (plus FWD's 0.3) whatever the roll; rear is 0 on
  OFFROAD; toe-in both axles at every bias 1–99 %; caster lands 6–7° on default chassis; a soft
  7,000 lb truck at 0.8 Hz prints near −0.3 / 0 camber instead of −5.
- Mode switching: offsets kept between the AUTOs; MANUAL → TERRAIN lands on the MANUAL values
  (within the game's span); BEG prints CORNER whatever is stored.
- Codec: both ids round-trip; a code without them decodes to CORNER and the build's default; an
  unknown enum index decodes to CORNER; `sanitizeTune` rules above.
- Docs: `tests-docs.js` covers the new ids, the SLIDERS `@range` marker for `dr.alignRestTarget`,
  HIDE_ITEMS and HINTS quotes.
- Browser: smoke covers the new control in INT and PRO; a manual look at the three-way control and
  the Rest Camber slider in Horizon and BeamNG.

## Left to the builder

- Whether `computeAlignment` takes the mode as a parameter or an options object.
- Fine-tuning the starting constants inside the research's ranges, and recording them as estimates.
- Exact hint, glossary and VISUALS answer wording (all quoted in HINTS.md).
- Where the TERRAIN branch's tables live (beside `CAMBER_TARGET_BY_BUILD` is the obvious place).
