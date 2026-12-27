# DECODE import: design

Date: 2026-12-27. Status: **parts 1 to 3 of the order of work are built; part 4, the LOAD CODE step, is not.** Checked against `main` at 6866b95.

## Summary

Tune Check's DECODE tab turns spring, damper, bar and alignment numbers from the game's menu into a
SUSP.OS tune for the car you have loaded. Today it imports blind, and some imports are wrong. After
this change:

1. The tune it writes gives back the numbers you typed.
2. A **typed vs result** table shows that before anything changes.
3. One button, **LOAD DECODED TUNE AS SHARE CODE**, opens the tune in LOAD CODE's chooser, so you can keep it exactly as typed or
   pick the modes that come closest to it.

## Owner decisions

1. The numbers come from the loaded car. No second car is entered.
2. The design centres on a quick import and the typed vs result table.
3. Fields start from the current tune, not stock values.
4. Groups you don't touch are left out of the import.
5. A ✗ warns but never blocks.
6. The table sits directly above the button and updates as you type.
7. Loading opens a LOAD CODE step for choosing what fits closest.
8. DECODE has one button, LOAD DECODED TUNE AS SHARE CODE. IMPORT TUNE and SAVE TO GARAGE go, since
   LOAD CODE has APPLY SELECTED and TO GARAGE.

## Flow

```
DECODE
  type numbers; the table updates as you type
  [ LOAD DECODED TUNE AS SHARE CODE ]
        │
        ▼
LOAD CODE (staged from DECODE)
  From DECODE: typed for this car.
  ☑ SPRINGS    modes, AS TYPED first, ✓ ~ ✗
  ☑ DAMPERS    …
  ☑ ARB        …
  the same table, for the modes picked
  [ APPLY SELECTED ]
  [ BACK ]  [ TO GARAGE ]
```

AS TYPED is picked by default on every row, so the quick path is the button, then APPLY SELECTED.
Nothing live changes before APPLY SELECTED, and it is one undo step.

Every tier takes this path. Beginner has no mode matching, so it sees the parts and the table with no
modes to pick, as it does for any code.

The tune is staged directly, not turned into code text and read back, so rounding in the code format
cannot move the numbers.

### The table

```
                TYPED        YOU GET
Springs F/R     400 / 300    400 / 300     ✓
Rebound F/R     24.0 / 16.0  20.0 / 16.0   ✗
  outside this game's range (1–20)
Bump F/R        3.0 / 3.0    3.0 / 3.0     ✓
Bars F/R        not typed    20 / 28       keeps your settings
```

- YOU GET is the real solver run on the tune the import would leave on the loaded car: layout holds
  and Beginner's locked modes included. It never reuses DECODE's own arithmetic.
- ✓: springs within 2%, dampers within 0.5 clicks, bars within 0.5 clicks, alignment within 0.05°.
  ~: within twice that. ✗: beyond. BeamNG's dampers and bars are physical rates: ✓ within 2%.
- The row takes the worse of its two axles. A ~ or ✗ prints its reason on a line underneath.
- **An untyped group keeps its settings, not its clicks.** Unless they are MANUAL, dampers are stored as
  a percentage of critical, so new springs move their clicks (on the default car, 40% more ride frequency took front
  rebound from 5.8 to 8.1). The row shows the result, and "was 5.8 / …" when it moved.

## The import

One pure, top-level function builds the tune from the typed numbers, the parts being taken and the
current tune. The table and the chooser both call it.

It changes once. Part 1 ships before MANUAL springs and dampers exist
([their spec](2026-12-27-manual-springs-dampers-design.md)); the new window comes after.

| Part | Import fixes (first), and Beginner always | New window, INT and PRO |
|---|---|---|
| Springs | `rideStiffMode: 'hz'`, `rideRef: 'front'`, front Hz, `rearHzMode: 'independent'` with the rear Hz (Beginner: MULTIPLIER) | MANUAL, the rates typed |
| Dampers | CHARACTER with STANDARD balance, INDEPENDENT bump with STANDARD bump balance, both ζ anchors, both biases | MANUAL rebound and bump, the clicks typed |
| Bars | MAN, as now | the same |
| Alignment | MANUAL with the angles typed, as now | the same |

For the first column:

- **Bias** is `50 × log2(front ζ / rear ζ)`, the inverse of the solver's current rule. DECODE still
  used the rule from before 15637f3.
- **Values are not rounded** before they are stored. A share code made later may still round them; the
  build checks how far that moves the printed numbers.
- **INDEPENDENT rear Hz and bump** (INT and PRO) replace MULTIPLIER and BUMP RATIO. This removes two silent limits
  (rear Hz outside 0.5–3× the front, bump above rebound).
- **Dampers without springs** are decoded against the current tune's springs and anchored on its own
  Ride Reference: rear uses the rear ζ, shared the geometric mean of the two. Always anchoring on the
  front turned a typed 6/4 rebound into 10/6.6 on a rear-reference tune.
- **Beginner** locks MULTIPLIER and zero biases, and keeps BUMP RATIO, since its Damping slider moves
  bump with rebound. The import writes those modes itself. Until now it wrote a front/rear split that the
  lock then removed on the next reload.

MANUAL needs none of this: dampers no longer depend on the springs, so unticking SPRINGS in the chooser
cannot move them.

### Limits, each with a reason in the table

| Limit | Reason shown | With MANUAL |
|---|---|---|
| Ride frequency outside 0.5–6 Hz | springs are softer / stiffer than the app can set | gone |
| Rebound above 200% ζ | rebound tops out at 200% ζ on these springs | gone |
| Bump above 115% ζ front, 200% rear | bump tops out on these springs | gone |
| Front/rear damper split beyond 2:1 | the split is wider than the Bias slider reaches | gone |
| Dampers or bars outside the game's range | outside this game's range | stays |
| A value held by the layout | held in your layout | stays |
| Beginner's locked modes | Beginner uses the same damping front and rear | stays |

Beginner keeps every limit. Until the new window ships, part 1 shows a plain warning line for each.

## The LOAD CODE step

The matching engine (`matchCode`) is used as it is. The staged tune is marked as coming from DECODE:

- Only the parts typed are listed. CHASSIS and DRIVETRAIN are never shown.
- Its ticks start on and belong to this import. The standing LOAD CODE ticks are neither read nor
  changed, so an ARB tick left off for codes cannot drop typed bars.
- AS SENT reads **AS TYPED**; the "sender:" line reads **"typed:"**.
- A MANUAL or MAN pick hides the balance row below it (the MANUAL modes spec covers this).
- Alignment has a tick but no modes. It lands in MANUAL as typed, not as LOAD CODE's offsets from
  AUTO, because AUTO can move with the rest of the import.
- The paste box and the sender's tier line are hidden.
- BACK returns to DECODE with the typed numbers intact.
- TO GARAGE saves the picked modes as "Decoded {date}", filed in the current car (BUILDS with none).
  It can be renamed or moved in the garage.

## DECODE window changes

- IMPORT TUNE, SAVE TO GARAGE, the build name box and the destination menu are replaced by the one
  button. It is off until something is typed. Starting a new car from a decode is no longer one step:
  save the car in the garage first.
- Each group tracks whether it was typed. Untyped fields follow the current tune, including after a
  weight edit; typed ones stay. START OVER returns to the current tune.
- The step 1 chip counts alignment, so it no longer says NOT SET beside a READY step 2.
- CHECK always opens on DECODE; MEASURE NAT BAL still opens on MEASURE.
- The window gets a dialog role and name, focus moved in and returned, Escape to close, and a
  close button of at least 24 px.
- Escape closes LOAD CODE too.
- At 375 px the table keeps two number columns and the mark; reasons wrap underneath.

## Approaches considered

- **A. Fix DECODE in place.** Smallest, but choosing modes would need a second picker.
- **B. Hand the decoded tune to LOAD CODE. Chosen.** The engine already accepts it, and there is one
  chooser to maintain. It costs one more click than today.
- **C. Move DECODE into SHARE.** One place for every incoming tune, but MEASURE would need a new home.

## Order of work

1. **Import fixes**, behind today's two buttons: the shared function, the new modes, the bias rule, a
   warning line per limit and round-trip tests. Ships alone, because imports are wrong today.
2. **MANUAL springs and dampers**: [its own spec](2026-12-27-manual-springs-dampers-design.md).
3. **DECODE window**: per-group entry, the table, chip, tab and accessibility.
4. **LOAD CODE step**, which swaps the two buttons for the one. "Escape closes LOAD CODE too", listed under the
   window changes, is still to do here; `useDialog` is ready for it.

## Tests

- Round trip: typed numbers through the import and the real solver come back within the ✓ limits, on
  each Ride Reference, from a BOTTOM G's tune, with each group typed alone, in every game mode.
- Every remaining limit produces its reason.
- The chooser with every pick AS TYPED applies, and saves to the garage, exactly the tune in DECODE's table.
- Matching accepts a decoded tune at INT and PRO; each balance row appears once its group leaves MANUAL
  or MAN.
- An unticked standing LOAD CODE part does not drop a typed one, and is still unticked afterwards.
- Browser: type, load, apply, undo; TO GARAGE; the same path in Beginner; 375 px width.

Docs in the same commits: HISTORY, HINTS (it quotes the copy), CODE_MAP, and the KNOWN_ISSUES entry
"TUNE CHECK cannot reproduce every front/rear damper split", which still gives the old formula.
No share-code id changes. `./parity.sh` before each merge.

## Not included

Tunes from other cars, a separate COPY CODE button, a side-by-side comparison with the current tune,
and brake or differential entry.

## Evidence so far

Throwaway scripts against the real solver, Forza Horizon mode, default car: all 960 random tunes inside
the limits came back exact, bump above rebound (5/8) and a rear at 1200 lb/in on a 200 lb/in front
kept their springs and bump, and `matchCode` matched the decoded tune at INT and PRO. Motorsport and
BeamNG were not run, nor was the chooser in a browser; the tests above cover both.
