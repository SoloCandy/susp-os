# Share codes carry the chassis; LOAD CODE matches modes to your car — design

Date: 2026-12-13, revised 2026-12-15. Status: **approved by the owner on 2026-12-15.** Steps 1 and 2
of the share / garage revamp (order below). No plan or code yet: the next step is an implementation
plan (superpowers:writing-plans) from this document.

## Why

A pasted code today can only be taken as sent: the sender's modes and values, landing on the
reader's chassis, where the same settings drive differently. The owner wants to paste a code and
take the tune in **any** mode that can carry it to their car — ARB balance, spring balance and
damping modes — even ones the sender didn't use, with each option tailored to what the tune did
on the sender's car.

## The revamp, in order (agreed)

1. **Codes always carry the chassis.** This doc.
2. **Mode matching in LOAD CODE.** This doc.
3. Car-folder garage, generic builds, DECODE into the garage. Separate design; open questions
   (car identity after a chassis edit, DECODE's destination) are parked there.
4. Retire Vehicle DNA. Separate design, after 1–3 replace what it does. Open question parked
   there: whether anything replaces the DNA editor (describe a car from scratch).

## Decisions (owner)

- **The chassis is always sent.** It is the reference: the code's tune is solved on it to learn
  what the tune *did*. Those are the targets.
- **The reader picks a mode per selector**, and that mode is set so the reader's chassis hits the
  sender's targets. Modes the sender didn't use are offered.
- **CHASSIS stays loadable.** Ticking it makes the sender's chassis the reader's, and matching runs
  on it.
- **Apply once.** After APPLY the tune is an ordinary tune on the reader's car, with no link to the
  sender's targets. Later chassis edits are handled by each mode's own rules.
- **Old codes without a chassis load as today**, with a line saying it is an old code with no
  chassis attached, so modes can't be matched.
- **Approach A** (below), with DNA's tune reading copied in under a new name so DNA can later be
  removed entirely.
- **The reader keeps their own game.** Matching runs in the reader's game mode and units; taking
  SPRINGS no longer switches the reader to the sender's game. Only ticking CHASSIS together with
  SPRINGS takes the sender's game too (the sender's car, as sent). The sender's game is still used
  to solve the sender's tune for the targets.
- **A held section is not matched.** HOLD keeps its values on every load (today's rule), so the
  picker shows it as "held — not loaded" with no mode list.
- **AS SENT can be unavailable.** When the code uses a mode the reader's tier lacks (a PRO mode for
  an INT reader), AS SENT is shown greyed with the reason, and the closest option the reader's
  tier has is pointed to. The BEG/INT fallback no longer rewrites a loaded mode silently.
- **Hidden mode choices are still offered.** A layout hiding a mode button is display only; the
  picker lists that option, marked "hidden in your layout".

## Goals, non-goals, anti-goals

- **Goal:** every selector in SPRINGS, ARB and DAMPERS lists AS SENT plus each option the reader's
  tier, game and chassis allow, with the values it would set and how well it hits the targets.
- **Non-goals:** drivetrain, brakes and alignment matching (they load as today); the garage
  rework; removing DNA; any change to the physics or calibration.
- **Anti-goals:**
  - A ranking that hides a miss. A mode that can't reach a target says what it missed.
  - Moving anything the reader didn't choose. Nothing applies until APPLY SELECTED; the default
    pick is AS SENT, so ticking parts and applying behaves exactly as today.
  - The sender's MEASURE readings overwriting the reader's. They are used to solve the sender's
    tune and are only taken if CHASSIS is ticked.
  - A picker that lags on a phone.

## How it works now

- SHARE → COPY CODE has three INCLUDE ticks (CHASSIS, FEEL, DRIVETRAIN). An unticked group is
  recorded in id 85 (`carries`, `CARRY_BIT`), so a reader never mistakes defaults for a tune.
- LOAD CODE stages a code (`stageCode`), shows six parts (CHASSIS, SPRINGS, DAMPERS, ARB,
  DRIVETRAIN, ALIGNMENT) and applies the ticked ones through `mergeTune`. `decodeTune` already runs
  its legacy conversions on the code's own chassis.
- `switchSeed` already holds closed-form inverses for ARB AUTO / ROLL ° / SHARE % / 1-WHEEL % /
  BASIC, SETTLE / ζ, and Hz INDEPENDENT / MULTIPLIER — on one car, from the live solve.
- `measureDNA` already reads a tune's outcomes in any mode: front Hz, rear ÷ front Hz, bar share of
  roll stiffness, balance offset from grip-neutral, rebound ζ, bump ratio.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | A solver per selector, fed the sender's targets. Most are `switchSeed`'s closed forms taking targets instead of the live solve; the rest search with `bisectFor` | Exact for every option and matches what a mode switch would give after loading. New code mostly in ARB balance. About 8–15 KB, so DNA (~70 KB) can go entirely later |
| B | Solve once with DNA's engine (lands in MECH + MULTIPLIER), then convert to each mode with `switchSeed` | Least new code, but keeps the DNA engine (~19 KB), and every option inherits that one solve's misses |
| C | Generic search per mode against the targets | Smallest code; many full solves per option, risky on a phone |

## Design

### 1. Sending

- SHARE → COPY CODE loses the CHASSIS tick: the live chassis is always written. FEEL and
  DRIVETRAIN ticks stay. No codec version bump: id 85 already describes a code without a chassis.
- A garage entry without a chassis (build-only) can't send one; its COPY CODE stays as today, and
  a reader sees the old-code line. *(My call; the garage rework will give builds their chassis.)*
- The sender's game mode stays in the code (id 10, in SPRINGS): the reader needs it to solve the
  sender's tune and to read MAN bars in the sender's units.

### 2. Loading

On READ CODE:

- **No chassis in the code** (`partCarried(carries,'ch')` false): today's picker, plus the line
  "Old code — no chassis attached, so modes can't be matched to your car."
- **Chassis but no FEEL:** today's picker; nothing to match.
- **A shared link** (`#t=…`) stages through the same `stageCode`, so everything here applies to it.
- **Chassis and FEEL:** solve the code's tune on the code's chassis, in the code's game mode and
  with the code's MEASURE readings, and read the **targets**:

| Target | Read from the sender's solve |
|---|---|
| Front Hz | `tune.fHz` (mass-normalised, so it means the same on any car) |
| Rear ÷ front Hz | `tune.rHz / tune.fHz` |
| Bar share of roll stiffness | `tune.arbShare` |
| Balance offset | `tune.mechBalance − gripNeutralOf(senderCh, …)` |
| Rebound ζ, and rear ÷ front rebound | `tune.zetaF`, `tune.zetaR / tune.zetaF` |
| Bump ζ, and rear ÷ front bump | `tune.bumpZetaF`, rear ÷ front bump ζ |

The SPRINGS, ARB and DAMPERS parts each open into their selectors:

```
ARB  ☑                      sender: 38% of roll from bars · +0.6 past grip-neutral
  STIFFNESS   ● AS SENT  MAN 14.2 / 9.8     ~ share 31% (bars at ceiling)
              ○ AUTO     offset +12         ✓
              ○ ROLL °   1.9°               ✓
              ○ SHARE %  38%                ✓
  BALANCE     ● AS SENT  WEIGHT · bias +8   ~ +0.3 past neutral
              ○ MECH     GRIP +0.6          ✓
              ○ NEUTRAL                     ✗ +0.1 (no setting reaches +0.6)
```

- Each option shows the value it would set and a fit mark: ✓ within half a quantisation step
  (the allowances `dnaTolerances` uses today), ~ near, ✗ with the miss and its cause.
- Options listed: AS SENT, plus every option the reader's tier offers and their chassis supports
  (no ride heights → no BOTTOM G's, LANDING, EQUAL CATCH; physical games → no BASIC).
- **Default pick is AS SENT.** *(My call; it keeps today's behaviour for a reader who just ticks
  and applies.)*
- **Selectors are scored in dependency order**: SPRINGS, then ARB (bars split against the
  springs), then DAMPERS (ζ against Hz). Each is scored with the reader's current picks above it;
  changing a pick re-scores what depends on it. Ride Balance MECH and ARB Balance CO-SOLVE couple
  springs and bars: they are scored together with the ARB pick in force.
- Ticking CHASSIS re-runs the matching on the sender's chassis; AS SENT then fits exactly.
- **Game mode:** every option is solved and printed in the reader's game. AS SENT with MAN bars
  from a game with other ARB units converts them through `crossArbUnits`, as taking SPRINGS
  without ARB does today, so the old "ARB without SPRINGS" units warning (`arbUnitClash`) no
  longer applies to the picker. CHASSIS + SPRINGS ticked together takes the sender's game.
- **HOLD:** a held section (`heldFields`) shows "held — not loaded" and no options.
- **Tier:** options outside the reader's tier are not listed; an AS SENT the reader's tier can't
  run is greyed with "needs PRO" (or INT) and "closest you have: …".
- **Beginner:** BEG keeps today's picker with no matching: it has few modes and no layout.
  *(My call.)*
- **Layout:** options a layout hides (`HIDE_OPTS`) are listed, tagged "hidden in your layout".
- **Width:** LOAD CODE is a 340 px window today. It widens on desktop; on a phone, each selector
  shows AS SENT, the closest option and the reader's current mode, with SHOW ALL for the rest.
  *(My call.)*
- APPLY SELECTED and TO GARAGE take the merged result, as today: one undo step, DNA link removed
  as today, nothing stored about the match.

### 3. The solvers

| Selector | Options | Solves | Method |
|---|---|---|---|
| Ride Stiffness | HZ, BOTTOM G's | front Hz | copy; BOTTOM G's by search via `hzOfBottomG` |
| Ride Balance | MULTIPLIER, INDEPENDENT, MECH, SHARED, FLAT RIDE | rear ÷ front Hz | closed form (`switchSeed`); MECH / SHARED by search; FLAT RIDE scored only (set by speed) |
| ARB Stiffness | AUTO, ROLL °, SHARE %, 1-WHEEL %, BASIC, MAN | bar share → bar budget on the reader's springs | `switchSeed`'s closed forms, given the target budget |
| ARB Balance | WEIGHT, NEUTRAL, MECH, CO-SOLVE, CHASSIS; MECH / CO-SOLVE targets NATURAL, RANGE, GRIP, PHASE, ABS | balance offset | target types direct (the target *is* the setting, re-expressed); WEIGHT / CHASSIS / NEUTRAL bias by search; CO-SOLVE with the springs |
| Rebound | ζ, SETTLE | rebound ζ | closed form (`switchSeed`) |
| Damping Balance | STANDARD, TIME SYNC, EQUAL FORCE, HYBRID | rear ÷ front rebound | STANDARD closed form (as `dnaReadBack`'s inversion); others' bias by search |
| Bump Mode | BUMP RATIO, INDEPENDENT, LANDING | bump ζ | closed form; LANDING by search |
| Bump Balance | SAME, STANDARD, TIME SYNC, EQUAL FORCE, HYBRID, EQUAL CATCH | rear ÷ front bump | as Damping Balance; EQUAL CATCH by search |

Shared pieces: `targetsOf(ch, tune, fe)` (measureDNA's outcome reading, copied under its own name
so DNA can later go); `switchSeed`'s closed forms refactored to take a target instead of the live
solve, so mode switching and matching share one copy; `bisectFor` for the searches; one scorer
that solves the candidate on the reader's chassis and compares it with the targets.

**ARB Balance is built and tested first**: it holds most of the new solving and the coupling.

### 4. Budget

Re-scoring after a pick change should feel immediate on a phone. Measure a full scoring pass on a
mid-range phone early (target well under 200 ms; `applyDNA` met a 50 ms budget). If it misses,
score lazily per selector as it opens.

## Testing

- **Self-match:** a code matched onto its own chassis — AS SENT fits ✓ on every selector, and each
  other option equals what `switchSeed` gives switching to it after loading.
- **Cross-chassis:** fixtures pairing light/heavy, nose/tail-heavy and Forza/BeamNG chassis; every
  ✓ option hits its targets within tolerance; every ✗ names the cause.
- **The owner's code** (below) as a fixture: it covers BOTTOM G's, LANDING and EQUAL CATCH (all
  dropped for a reader without ride heights), FLAT RIDE (scored, not solved), MEASURE readings in
  a code (never landing on the reader unless CHASSIS is ticked) and an AWD AUTO split.
- **Game:** a BeamNG code read in Horizon and the reverse — the reader's game is unchanged, every
  option prints in its units, AS SENT MAN bars are converted.
- **HOLD, tier, layout:** a held section lists nothing and loads nothing; an INT reader sees AS
  SENT greyed for a PRO-only mode; a hidden mode is listed and tagged.
- **Old codes:** a code without id 85's chassis bit shows the line and today's picker; v1–v4
  fixtures still decode as today.
- **Reader's MEASURE readings** are untouched unless CHASSIS is ticked.
- `tests-share.js` for the picker and merge, a new `tests-match.js` for the solvers;
  `tests-docs.js` for CODEC.md / HINTS.md / glossary text.

### Fixture: the owner's code (PRO, Horizon)

```
NHx+MXRjZXNkZXwxOjMyNzR8Mjo0M3wzOjIuNjV8NDowLjQ2MzgwNXw3OjIuMjI2fDg6MTB8OTo2MHwxMToyfDE0OjF8Mjg6NzR8MzA6MHwzMzotNXwzNDoyMzV8MzU6MzM1fDM2OjQ1fDM4OjMwfDQxOjR8NDQ6MXw1MDowLjN8NTE6MXw4OToxfDEyNDoxMDB8NjA6MXw2MTowLjU2fDYyOjF8NjM6MXwxMjM6My42MzMwMjYzMDg1MjAxMDk1fDY1OjAuMTMyMDc5OTk5OTk5OTk5OTh8NjY6MC4xMzIwNzk5OTk5OTk5OTk5OHw2NzoxfDcyOjIuMDd8NzM6MXw3NDo2MDd8NzU6MC41Nnw3NjoyLjA3fDc4OjAuNTg4NzU3Nzc5NjM0NjcwN3w3NzoyfDg2OjV8ODc6LTV8MTI4OjA=
```

AWD street, 3,274 lb, 43% front, 235/45 F · 335/30 R, ride height 132 mm both; MEASURE nat bal
0.56 @ 2.07 Hz, ARB click 607. BOTTOM G's 3.63 g, FLAT RIDE 60 mph, RIDE REF REAR; ARB AUTO,
NEUTRAL · EQUAL, bias +10; SETTLE 0.30 s, TIME SYNC −5; LANDING 100%, EQUAL CATCH −5; stock
brakes, AUTO split (74% rear).

## Docs to update

`tests-docs.js` fails when these drift:
- **CODEC.md:** SHARE always writes the chassis; a code without the chassis bit is "old code, no
  matching"; the reader keeps their game.
- **Glossary `share-code`** and the SHARE / LOAD CODE tab hints: both describe INCLUDE CHASSIS and
  SPRINGS carrying the game mode.
- **HINTS.md:** the fit marks, the old-code line, "held — not loaded", the tier and layout tags.
- **KNOWN_ISSUES.md:** the `arbUnitClash` entry, now only for parts taken outside the picker (if
  any remain).
- **PERSISTENCE.md:** nothing new is stored; say so where LOAD CODE's ticks are described.

## Left to the builder

- Exact wording of the fit marks and the old-code line (HINTS.md style).
- Where `targetsOf` and the solvers sit in `index.html` (outside the sliced regions if possible,
  as the build-mode marks did).
- The ~ "near" band per target.
