# SUSP.OS — Resolved Incident History

Bugs found and fixed, and deliberate behaviour changes. Split out of
[KNOWN_ISSUES.md](KNOWN_ISSUES.md), which now carries only what is still true.

This is not a changelog of features. Every entry is here because the *reason* it
broke is worth remembering — several are traps the codebase could fall into again,
and a few inline comments in `index.html` point here specifically to say “do not
reintroduce this”. Newest first, matching the order they were written in.

> Nothing in this file describes current behaviour. If an entry here seems to
> contradict the app, the app is right and the entry is history.

## Changed — RESTORE merges by default, and REPLACE is the second choice (January 2027)

RESTORE only ever replaced. Save on a PC and on a phone, carry a backup across, and whatever was only on the receiving device went. It
said so and took two taps, but offered no way to keep both. It now opens on MERGE, which removes nothing ([PERSISTENCE.md](PERSISTENCE.md)); the
old RESTORE is REPLACE, unchanged. When one build differs on the two devices both are kept, because "newer wins" drops the older edit when
both were changed. The traps: matching by `id` pairs unrelated entries once two devices have migrated or bumped ids on their own, and
comparing with `partDiffers` drops builds that differ only in MANUAL alignment.

## Changed — the balance bar reads without telling colours apart (January 2027)

The Handling Balance bar told its segments apart by colour only. In simulated green-blindness SPR and DAMP were the same blue,
ARB sat between them, and DIFF and DRIVE were the same yellow. Each contributor now has a pattern, or an arrow shape where PRO
draws only a direction, repeated in the legend. ARB and DRIVE went darker and DAMP stronger (`LANE`, [VISUALS.md](VISUALS.md)).
The trap: segments used to be drawn at 73% opacity over the dark track, which pulls every pair closer, so they are solid now.

## Fixed — a second open tab dropped the first one's garage saves (January 2027)

Save a build in one tab, then one in another, and after a reload only the second was left, with no warning.
`usePersist` applied each change to the tab's own copy of the list and stored that copy whole. Changes are functions of
the list, so the garage now applies them to what is stored (`shared`, [PERSISTENCE.md](PERSISTENCE.md)). The trap: a garage change
passed as a *value* worked out from `records` skips that and brings the bug back. RESTORE did exactly this and is a function now.

## Changed — AUTO's alignment starts from one baseline (December 2026)

AUTO's camber, toe and caster came from the Build Type's tables, most of them estimates, and the card printed them as the answer. TYPICAL's
bracket on Camber Target was centred on the same table, so it always agreed with itself, and nothing showed which part was the car and
which the build's opinion. Every car now starts from one baseline (dyn −1.0°, toe 0.0, caster 5.2°), and the build's figures are a
suggestion taken with one tap (`dr.alignBase`). A build pick no longer moves the alignment, so `camberTargetCarry` and `restTargetCarry`, which
shifted a set target to the new build, are gone.

A tune saved before this reads its own build as applied, so nothing saved moved. The trap is a spread over `DEF_DR`: it fills
the missing field with `'baseline'` and quietly turns an old DRIFT tune into a baseline one. Every such spread of a stored record sets
`alignBase: null` first, as `diffCenterOfs` already needed.

Two loads broke their own rule and are fixed with it. A factory preset was meant to keep the live alignment, but `PRESET_SAVES` spreads
`DEF_DR`, and its default alignment fields landed last, so a preset reset TERRAIN, MANUAL and the offsets. An old garage build with offsets
but no `alignAuto` took the live tune's TERRAIN.

## Added — LEAST ROCK, and why it isn't the least (December 2026)

A fifth Damping Balance Mode that holds the front/rear split a car rocks back least on. The first version took the bare minimum. On near-equal
springs two splits rock almost equally little, so a 0.05 Hz change of rear spring moved the rear damper by almost half. It is held near
even with a small pull instead ([PHYSICS.md](PHYSICS.md#least-rock-the-split-that-rocks-least)). Don't widen `LEAST_ROCK` without
the leap test in `tests-damp-pill.js`.

## Changed — every landing picture plays one test landing (December 2026)

A landing was worked out in four places and they disagreed. The pill's DROP card and its amber line used LANDING's stored drop even
where no damper read it. The LANDING chart used that drop only inside BUMP MODE → LANDING, and outside it the drop bump just caught, so one tune
printed two DROPs. The line could be dragged outside LANDING with nothing on the car moving.

The cause was one word for two things: the landing you ask for, and the landing your bump catches. Playing the drop bump catches also hid what
bump does, since a firmer bump came with a bigger landing and peaked on the line every time. Now everything plays a drop of 100% of ride height,
worked out once (`landingViewOf`), and says what each end catches of it. An end under 100% always reaches its stops. LANDING's own drop is judged in words.
The amber line and its chip are gone, and the pill's B carries the figure.

A review of ride height, bump and landing had raised most of it, and these went with it:

- The pill's car cut soft cars' clips short: the clip lasted a fixed 0.9 s, and a soft car rocks back seconds after a bump. A clip now runs until its furthest
  lean or squash has shown. ROCK's graph had the same fixed window.
- Only a drag played a clip. Arrow keys, typed figures and balance picks do too.
- With reduced motion a still kept showing the tune before. The car's hint claimed your ride heights when none were entered, and its spoken rock-back read 0.0% where
  the card printed `<0.1%`.
- DROP's margin counted the half-step rounding allowance as length to spare, and the chip jumped as a drag began. Both went with the line.
- LANDING had no time axis, and its caption said the reference axle "peaks on the line by design". The guide's card described one BUMP MODE only.
- DYNAMICS drew the front in a second blue, its readouts and SAG vs LOAD's had no F or R, and SAG printed inches to two decimals.

## Changed — COMPARE starts with its table (December 2026)

An open COMPARE ran well past a phone screen: two paragraphs, a table, then every mode's four or five paragraphs. The table now comes
first and each mode's text opens from its own row. "See why" opens the ◆ mode's row, which is rendered an update after the press, so the
scroll waits for it. Column heads that needed the cell to finish them ("Stiffer springs and") read as cut off, and are whole now.

## Added — an experimental damper pill (December 2026)

DAMPERS asks for four numbers through up to seven controls, and its four balance modes read as unrelated choices when each is one point on the
same scale, rear ζ ÷ front ζ. The pill draws that scale, with a dot for rebound and one for bump. It is off by default and the standard
controls are unchanged. It shades rock-back, which is otherwise deliberately ungraded ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

Its car was redrawn from the mockup's: there the wheels were drawn over the body and rose through the bonnet, jumped up the step in one
frame, and a soft car snapped level when a drop ended. `tests-damp-pill.js` holds all three.

It first left out what the standard controls explain, and a guide swapped it for them. It now has their COMPARE, EACH END and ◆, in its own names,
follows the layout's MODE NOTES, and stays on in a guide, whose damper steps have a wording for it.

A look at it on a phone showed that a tap's effect was out of sight: taking a line slides the pill under the dot, so the dot looks as if it hasn't moved, and the
ROCK card is a screen further down. The status line now says what each change did. The lines' names took a tap over 24 px, and are a strip of
44 px buttons under the pad instead. Its guides open one at a time: with two open, the second's table was three screens below its button.

Any sideways drift in a drag slid a dot off its line, so each dot's balance can be locked. The lock
first pulled the dot onto its line and let go of any other bias; it now holds the offset the dot has, so a wanted offset can be kept too.
Picking another balance keeps the offset as well, locked or not (it used to go to 0); pressing the balance a dot is on takes it off. On SHARED,
TIME with an offset can't put the dot near the top, and asking for it there sent rebound to 200% and the dot down to 27%: it now takes the nearest height. Typing a figure on a locked dot searches outward from its
own height (`pillNearest`), not over the whole range as `bisectFor` would: past critical damping TIME and HYBRID bend back, and both ends of the range can miss.

HYBRID and ROCK were in the strip only while held, so picking another line took the button away. HYBRID is now always there, and ROCK always
one of R's. Their lines on the pad still show, and catch a dot let go near them, only while held.

## Added — a BUMP view on the DYNAMICS chart (December 2026)

RIDE starts both axles at the same moment, so it can't show what FLAT RIDE is for: the rear wheel reaches a bump
later, and a stiffer rear catches the front up. BUMP starts the rear late and draws the car's lean, against the same
car with equal Hz. The model and figures are in [PHYSICS.md](PHYSICS.md#rock-back-what-dynamics-bump-view-measures).

The three views share one time window, so RIDE's and ROLL's now allow for the rear's delay too. That widens some stiff
tunes: 3.2 / 3.52 Hz at 70/39 goes from 0.5 s to 0.75 s.

## Fixed — DYNAMICS settle read about half just under 59% rebound (December 2026)

DYNAMICS drew its trace with a 300-step Euler over a window of at least 1.5 s. The stiffer the axle, the
fewer steps each stroke got, and the smaller its overshoot was drawn: 12% small at 1.75 Hz and 21% at 3.2 Hz
(70/39). Settle was then measured off those points. Just under 59.1% rebound the first overshoot really does
leave the ±10% band, but the shrunken one stayed inside, so 3.2 Hz at 58% read 0.11 s for a true 0.21 s.
The DAMPERS row's MEAS and the ride answer line shared the number. A PHYSICS note had measured the step off
the same trace and so put it between 58% and 59%; it is between 59% and 60%.

ζ switches only at a peak, where the axle is at rest, so every half-cycle has a closed form. The trace now uses
it (`strokeOf`), and settle and the ride-height crossing are solved from it (`traceSettle`, `traceCross`) instead
of read off points. `measureSettle` and `curveSettle`, with the two-pass window fit they needed, are gone. More
substeps would have left up to 2% of the error at several times the cost. No tune output changed: SETTLE TIME
solves against the analytic Settle row, which this leaves alone.

The old CYCLE 2 test checked its closed form against a fine-step run of the same integrator. That would now
compare a formula with itself, so the tests carry their own RK4.

The card was laid out again with it. The 1.5 s minimum squashed a stiff tune into the left fifth, with no axis to
say so, and the ±10% label sat on the curves. The window is now one of five, with ticks, and the same in RIDE
and ROLL. The chart is taller, and the buttons moved to the bottom, under readouts of a fixed height, so
switching views moves nothing. That costs a phone about 120 px.

## Changed — a decoded tune goes through LOAD CODE (December 2026)

IMPORT TUNE wrote the typed numbers straight onto the car, as MANUAL, and SAVE TO GARAGE had a name box and a folder
menu of its own. Keeping the exact numbers is right for a copy, but a MANUAL tune doesn't follow the car, and choosing
other modes meant switching each by hand afterwards. DECODE now has one button, LOAD DECODED TUNE AS SHARE CODE. It
opens the tune in LOAD CODE, every row on AS TYPED, where any mode can be picked instead, then applied or saved.
`matchCode` runs as it does for codes. Four things differ, each because the code path would have been wrong:

- **It is not merged by share part.** Typed springs move a CO-SOLVE tune's ARB Balance to MECH, and that field belongs to
  the ARB part: merging SPRINGS alone dropped it, and the bars ran as WEIGHT, not as the table said. `decodePatch`
  writes the import, with the picked modes over it, and an unticked part is one that was not typed.
- **Its ticks are its own.** An ARB tick left off for codes would have dropped typed bars without a word.
- **The matched MANUAL and MAN are not offered beside AS TYPED.** MAN hits the bars' share of roll with the split you
  already have, so it read ✓ for bars that were not the ones typed.
- **Dampers typed on a CO-SOLVE tune are read on the springs already solved.** `matchCode` solves the sender without the
  app's brake bias, which moved a PHASE target, the rear spring with it, and AS TYPED read ~ on its own car.

Starting a new car from a decode is no longer one step: SAVE CAR first. SHARE became a dialog on the way, so Escape closes
it and Tab stays inside. LOAD CODE also printed a BeamNG tune's MAN bars as the roll stiffness stored (28830 for a menu
value of 24000); it now prints the menu's N/m.

## Changed — Tune Check is a real dialog, and CHECK always opens on DECODE (December 2026)

CHECK reopened whichever tab MEASURE NAT BAL had last asked for. The window had no dialog role or name, left focus on
the page behind, let Tab walk out into it, and closed only by a 16 px ✕. `useDialog` now does the keyboard part, for
LOAD CODE to share later. Escape closes the window; a click outside still doesn't. Three choices:

- **Only Escape is kept from the page behind.** Ctrl+Z and redo still work with the window open: they take back an
  IMPORT TUNE or a cleared MEASURE reading without closing it.
- **Escape in a DECODE box puts the whole group back.** ↑/↓ and the wheel commit as they go, so the number went back
  but the group stayed TYPED, even when stepped back to the number it started from.
- **Focus sent to the page behind goes to the window, not to the last box.** A MEASURE step 2 box fills itself in
  when it takes focus, so returning there would enter a reading.

The trap is where the listeners sit. React hears keys at `#root`, so a listener on the window's own element runs before
the boxes in it, and one on `document` runs after the layout panel's, which would close too. `useDialog` listens on
`<html>`, between the two, and an open tooltip on `<body>`, just before it. A MEASURE step 2 box cleared its
prediction on Escape without using up the key, which would have closed the window as well.

## Fixed — a DECODE import moved the tune for numbers the layout refused (December 2026)

Springs typed on CO-SOLVE take ARB Balance to MECH, and typed bars take it off CO-SOLVE or MECH. The import wrote that
change even when the layout held Stiffness Mode, ARB Stiffness Mode or the whole RIDE section. The typed numbers were
refused, the balance changed anyway, and springs and bars moved for nothing, under a line blaming springs that never
landed. `decodePatch` now takes the holds and leaves ARB Balance out with the group it belongs to. SAVE TO GARAGE
passes none, since a build has no holds. Its line said it saved what IMPORT TUNE would write, which a hold makes untrue.

Escape had a gap of the same kind. Typing the number a DECODE box already shows enters the group on blur, but Escape
saw no difference in the text and closed the window. It now follows the blur's rule.

## Changed — springs and dampers can be typed: MANUAL (December 2026)

Only the bars could be typed (MAN). A known tune's springs and dampers had to be reached through Hz and ζ, which then
moved with the car. STIFFNESS, REBOUND MODE and BUMP MODE each gained MANUAL. With it off, nothing printed
changed. Four behaviours were chosen, not stumbled into:

- **From CO-SOLVE, MANUAL springs switch ARB Balance to MECH.** CO-SOLVE needs springs it can move. A CO-SOLVE already
  stored beside MANUAL springs is still read as WEIGHT, but switching to WEIGHT moved a bar by more than a step in
  1,250 of 3,000 trial switches; MECH, which keeps the Balance Target, in 291.
- **Rebound into MANUAL can move bump by a step.** BUMP RATIO becomes a % of the printed rebound, not of the
  unrounded ζ. The switch nudges the ratio to hold bump, and cannot always.
- **Leaving MANUAL rebound or bump can change its Balance Mode to STANDARD**, when the stored mode has no bias that
  holds the typed split.
- **Share codes carry stand-ins for older versions.** Under MANUAL springs a code sends Ride Balance MULTIPLIER in
  place of FLAT RIDE, MECH or SHARED (and of INDEPENDENT on Ride Ref. SHARED), and ARB Balance WEIGHT in place of
  CO-SOLVE; TIME SYNC and HYBRID on SHARED go out as STANDARD, as does EQUAL CATCH beside MANUAL bump. An older version would otherwise solve the springs or the split
  again from a mode this one ignores.

LOAD CODE offers MANUAL on STIFFNESS, REBOUND and BUMP, set to do on your car what the tune did on the sender's, but
never picks it for you. The row under a picked MANUAL goes, and so does ARB BALANCE under MAN bars, which used to
stay with an option greyed as unavailable. A row the sender's own MANUAL or MAN left unused has no AS SENT: the mode stored
there did nothing on their car. Under MAN bars it is still the sender's own mode, just not in force; only a MANUAL code's
is a stand-in for older versions.

The mode is read through `manualOf`, never by comparing a field with `'man'`: the two-way tests
(`==='settle' ? … : …`) were where a third mode was easiest to miss.

## Changed — DECODE takes only what you type, and shows what you get first (December 2026)

DECODE opened on stock figures and imported springs, dampers and bars together, so a tune known only in part went in
with invented numbers, and nothing said what would land until it had. The boxes now show the live tune, only the
groups typed are imported, and a table sets TYPED against YOU GET, solved on the real tune, before anything changes.
INT and PRO import into MANUAL springs and dampers, so the numbers land as typed; Beginner, which has no MANUAL, still
converts them, and each reason it misses is under its row. Five decisions:

- **BeamNG's ✓ is 2% or half a menu step, whichever is wider.** Bars print in 1,000 N/m steps, so a typed 10,500
  prints 10,000 on a correct import and would have read ✗.
- **Damper and bar boxes take numbers past the game's range.** Clamped in the box, 24 became 20 with nothing said. It
  stays on screen with its reason, and the import still writes 20.
- **Typing one box takes its whole group.** The other boxes keep the values they showed.
- **Springs typed on a CO-SOLVE tune switch ARB Balance to MECH,** as the MANUAL button does. Bars typed on one end
  CO-SOLVE, so untyped springs go back to what Ride Stiffness and Ride Balance set. The untyped row says which.
- **DECODE THE EXAMPLE NUMBERS went.** The boxes hold your own tune, not examples.

Two traps. Clicks past the range are held before Beginner reads their ζ: stored unheld, the extra sat unseen until
softer springs let it show. And both buttons apply a patch of the typed groups' fields, never a whole `fe` or `dr`
built when the window drew, which would undo an edit made since.

## Fixed — a DECODE import didn't give back the numbers typed (December 2026)

- **A damper split moved.** The import still computed Damping Bias with the old linear rule that 15637f3
  replaced with `rear ζ = front ζ × 2^(−bias/50)`, so a typed rebound of 6/4 gave 6/3.8. It also rounded
  the Hz and ζ it stored.
- **A tune left on BOTTOM G's re-solved the import.** IMPORT TUNE wrote a Hz without switching Ride
  Stiffness to HZ, so a moment later the springs went back to the g target (400/300 lb/in became 440/329).
- **The limits were silent** apart from a split past the bias range: springs outside 0.5–6 Hz, ζ past the
  floor or ceiling, and held settings changed the result with nothing said. Each now has a line.
- **An import made in Beginner changed its rear dampers on reload.** It wrote a Damping Bias that
  Beginner's locked modes zero on the next load. It now writes those modes as they will stay, and says the
  split moves.
- **An INT or PRO import moved its rear spring on a switch to Beginner.** It left the old Hz multiplier
  stored, which Beginner's lock then used (400/300 lb/in became 400/532). It now stores the typed ratio too.
- **A value past its range moved its neighbour.** The splits were taken from the typed ζ before it was held
  to its range, so 16/10 rebound on 150 lb/in springs gave 12.6/7.9, not 12.6/10. A damper on a spring held to
  6 Hz kept its ζ rather than its clicks. The import and its warnings now read one set of held values
  (`decodeAim`).

## Fixed — a landing verdict nothing else agreed with, and a stagger figure read as a share (December 2026)

- **WILL IT BOTTOM OUT?** could answer LANDING INTO STOPS on a peak past 100% by a damper step's rounding alone,
  after the flags and the LANDING chart had stopped counting that. All three now ask `landingStopsOf`.
- **The Balance Guide's stagger line** said "Tyre stagger makes −5.8% of this" under a GRIP BIAS of −7.4%.
  That reads as a small share, but it was most of the figure, and it meant nothing when the two had opposite
  signs. It now says how many percentage points stagger shifts GRIP BIAS by.

## Changed — five flags that were up on ordinary tunes (December 2026)

Measured on random cars with every slider inside its TYPICAL band. A flag that is nearly always up
teaches people to skip the list.

- **Short of the landing drop, EQUAL CATCH**: up on about 18% of Horizon tunes and 28% of BeamNG's, and much
  of it was rounding. The solve aims at the softest bump that just catches the drop, so the nearest click or
  step could land just under it, past the flag's 1%. The solver now takes one step more there, which can move an EQUAL CATCH
  bump by a step, and the flag allows half a step. It also blamed Bump Bias with Bump Bias centred, on an
  axle really at the 115% ceiling that a coarse step had rounded to 113%.
- **Short of the landing drop, the other splits**: 44–96%. The drop is solved for the ride reference, so the
  other axle is often short by design. It is a Risk now; Missed is for a drop out of reach.
- **Outside the fitted range** (`model.fit`): 94% of PRO's Forza tunes, all of STREET's, because the fit covers 2.5–3.5 Hz.
  HZ, MASS and TYRE are the FIT? badge's alone, with its own ⓘ; CG's hard bound still raises the flag.
- **Tyre stagger** (`model.stagger`): every car with 10 mm or more. It is a line under GRIP BIAS again, with
  nothing in FLAGS.
- **Dampers scaled to fit the clicks**: 86% of OFFROAD tunes, for bump lifted off Forza's 1-click floor. Nothing in the game
  is softer, so on its own that is a Risk. A ceiling, or rebound, is still Missed.

## Fixed — two flags suggested settings that could still miss (December 2026)

"ARB Share not reached" said to move ARB Share % toward the share the bars had just reached. Under a
Balance Mode that re-splits with the budget, that share could be out of reach once it became the
request: at 45% front and 2.1 Hz, 80% suggested 47%, and 47% gave 44.7%. "Mech balance target not
reached" named a 1-WHEEL % from a formula (`reachR`) that let a bar go to zero, so in Forza the 1-click
floor and the click ceiling often left the target missed at the figure given. Both now come from
`arbAdviceOf`, which solves the tune at each setting and names one that clears the flag, or none.
`reachR` is gone. The old test skipped every case with a bar on its stop, which is where the bug was:
a test of advice has to apply the advice and look again. The share flag also prints a half-step request as
typed: rounded, 6.5% read as "7% couldn't be held" beside advice to set 7%.

## Fixed — a held One-Wheel Coupling gave no mode warning (December 2026)

`arb.wheel` was left out of `HOLD_DEPS` when 1-WHEEL % was added, so a load that changed the ARB
Stiffness Mode under a held value said nothing. The test now works out the list of sizing controls from
`HIDE_ITEMS` and fails on one with no entry.

## Fixed — Settle Target's TYPICAL bracket disagreed with Rebound ζ's (December 2026)

Settle Target had its own row, built on the old presets' targets (0.55 / 0.40 / 0.25 / 1.00 s). Those
back-solve to 30–46% ζ. When the Rebound ζ bands and presets went up to 40% and over, the seconds
stayed: STREET's 0.50–0.90 s asked for 19–33% ζ, which the app itself flags UNDERDAMPED, and five of the
seven presets settled outside their own build's bracket. The row is gone. The slider now draws the
Rebound ζ band as seconds at the car's own Hz (`settleBandOf`), because fixed seconds would drift from
the ζ again on any car not at its preset's Hz.

The same check found OFFROAD's usual bump out of Forza's reach since `DAMPING_CALIBRATION` went to 0.001:
1 click rose from about 19% to 25% ζ there. The band stays; a line under the bump sliders says so.

## Changed — the Bottom-Out slider runs 1.1–10 g on every car (December 2026)

Its ends were 0.5 and 6.0 Hz as g at the ride height: 1.13–19.8 g at 13 cm, 1.30–44.5 g at 30 cm. The
mode holds a g while the ride height changes, yet the thumb moved because the ends did. And g goes as
Hz², so STREET's bracket took 8% of the track near the left end. The ends are now fixed
(`BOTTOM_G_MIN`/`BOTTOM_G_MAX`). They don't clamp, unlike the ARB modes' seeds: switching from HZ on a
car past an end keeps the exact g and the springs. Spacing the old range by Hz was the other option,
dropped because the thumb would still have moved with ride height.

## Fixed — Bottom-Out's TYPICAL bracket ignored ride height (December 2026)

It was a fixed g per build, worked out from the preset Hz at assumed ride heights, on a slider whose
zones move with the real one. With 13 cm of ride height RACE's 3.2–4.5 g meant 2.1–2.6 Hz,
wholly under its own 2.8–3.8 Hz band, and its own preset sat outside. The row is gone: the slider draws
the build's Hz band as g at the car's ride height. The bracket now says the usual stiffness for the
build, not how much bottoming margin it needs, which nothing here has measured.

## Changed — every slider has a TYPICAL band, for every build and game (December 2026)

The bands first left gaps on purpose: DRAG had them only on Stiffness, the spring ratio, the dampers and
EXIT; POWER SPLIT, Centre Split, the ALIGNMENT offsets, Target Speed, Independent Hz, Spring Share and
EXIT Load had none; BeamNG hid the ones on spring frequency. In use, a missing bracket read as an
oversight, not a decision. The owner asked for all of them. The offsets and the centre split avoid the old
objection (AUTO and REC already carry the build, so a band would count it twice) by being measured from
AUTO and REC. Only guidance changed: no tune, preset or share code moves. `tests-typical.js` now fails on a
slider with no band.

## Fixed — Forza dampers were about 35% too firm for the ζ shown (December 2026)

`DAMPING_CALIBRATION` goes back from 0.00135 to 0.001, its value before May 2026. The reason given for
0.00135 was that Forza works in lbf/ft/s, a ×1.35 conversion. That conversion doesn't exist: 1.356
turns lb·ft into N·m, which is torque, not damping. The in-game check behind it was one car settling in
fewer bounces, which shows only that the dampers got firmer. Nine telemetry runs on two cars put a click
near 1,000 N·s/m, not 741 ([PHYSICS.md](PHYSICS.md#damper-click-scale)).

Every Forza tune now prints about 26% fewer damper clicks for the same ζ, saved tunes and share codes
included, except where a damper is on the 1-click floor or the game's ceiling. Springs, bars, alignment
and BeamNG don't move. A tune already typed into the game keeps its clicks until it is typed in again.
The recorded tunes in `tests/fixtures/` were re-recorded with only the constant changed, and only their
damper values moved.

## Fixed — a bad saved mode survived every reload (December 2026)

`mergeDefaults` fills missing keys and lets a present one win, so a nonsense mode in storage was read
back on every load. `gameMode` had its own fix, because that one crashed; the others left a setting no
button showed as selected. Every mode in `ch`, `fe` and `dr`, and the tier, is now checked on load
(`PERSISTED_MODES`), after the migrations: checked before them, `arbBalMode: 'man'` would have been
thrown away before the step that moves it to `arbMode`.

## Fixed — with browser storage full, new garage entries were lost on reload (December 2026)

The banner said a write had been refused, but SAVE, TO GARAGE, DECODE's save and RESTORE had already
changed the list on screen and cleared the typed name, so the entry looked saved until the reload that
dropped it. RESTORE could swap the whole garage for one that existed only until then. They now write
first (`trySet`) and, refused, change nothing and say so beside the button. KNOWN_ISSUES also said notes
had no length cap; they stop at `NOTES_MAX`.

## Fixed — RESET with Tutorials ticked locked the tier you were on (December 2026)

RESET marks every guide unseen and leaves the tier alone, and the level menu asked only whether the
guide *before* a tier had been seen. So a reset on INT or PRO put 🔒 on the tier in use. After a reload
the current guide reopened and was marked seen, which on INT unlocked PRO while INT itself stayed
locked. `tierOpen` now lets you into the tier you are on and any below it, whatever has been seen.

## Changed — amber on a tune figure means Missed, and nothing else (December 2026)

Rows, charts and cards each chose their own amber: a click value past 88% of the ceiling, a lifted
wheel, bump above rebound, a car that bottoms at 1.4 g. Amber was on so many healthy tunes that it said
nothing. A figure now goes amber only when a Missed flag names it (`flagMissedAt`). Risks and Checks
carry a grey badge, near-limit values and readings are plain, and a chart's own scale bands keep their
colour. `raised for Balance Target` is muted for the same reason: nothing was missed.

Beginner lists only flags that one of its own controls can fix. A landing one axle misses because of the
front/rear split is dropped there: BUMP BALANCE fixes it, and Beginner has none. So is a bump flag while BUMP
MODE is LANDING or INDEPENDENT: Beginner's Damping moves only rebound then.

## Fixed — two damper flags gave opposite advice (December 2026)

A heavy, stiff car has its rebound scaled down to the click ceiling, which leaves it underdamped. FLAGS
listed both, one saying to lower Rebound ζ and the other to raise it. One cause, one flag: `damp.clicks`
now says what the scaling did to ζ, and `damp.under` / `damp.over` leave those rows out.

## Fixed — four marks that pointed at the wrong thing (December 2026)

- **Which axle clamped.** `physics.rearHzClamped` means the *derived* axle hit the Hz band, whichever
  that is. VISUALS always marked the rear, the SPRINGS card marked any axle at the band's edge (at 6.0 Hz
  under a REAR reference, both), and the RIDE section marked both under SHARED. All three read
  `hzClampedOf` now.
- **DAMPERS rows a mode never aimed at.** Any front/rear difference was amber, so a default car on
  STANDARD showed amber Settle times by design. `damperTargets` alone would not have fixed it: HYBRID
  aims between two figures and a bias moves off them on purpose. Only a Missed flag's `rows` count.
- **A Balance Target nothing solves toward.** The green ticks and rings in VISUALS showed a target left
  over from PRO. They are drawn only while `hasBalTargetSolve(fe)`.
- **LANDING INTO STOPS outside LANDING.** There the drop is the one the reference axle can just catch, so
  the softer axle always passed 100%.

## Changed — warnings live in one FLAGS panel, not in boxes around the page (December 2026)

Each warning used to be a box or an amber line beside whatever raised it: at the foot of a Forza
card, above BeamNG's cards, in a sidebar section that might be closed or hidden. Several were easy to
miss, and the same fact was written twice in different words. The FLAGS panel now lists everything
`flagsOf` finds, and the figure itself carries only a badge that opens its entry. Removed with the
boxes: `outWarnsOf`, `OutWarn`, `outWarnSummary`, `Keep`, `mechReachBanner`, `mechReachNote`, and FIT?'s
own hint. Don't add a warning box back: add a flag.

The panel's buttons first stayed on screen for a moment after it closed: `.tbtn` animates every
property, `visibility` included. They set `transition:none`.

## Fixed — an out-of-reach ENTRY brake target showed only in the sidebar (December 2026)

Under BRAKES Centre ENTRY, `entryBrakeBiasFor` stops the bias at 40% or 68% when the target is beyond
them. The BRAKES section said so, but the output card printed the stopped bias with no sign. It is the
`brake.entry` flag now, with a badge on both figures.

## Changed — every warning about a tune comes from one list, `flagsOf` (December 2026)

The output panel's warnings were written inside `App`, as JSX, so no suite could read them, and each
needed a separate title that nothing checked for. A Balance Target met only with a bar pinned
(`mechedge`) never got one: the Forza summary called it just "Warning". `flagsOf` now builds every
warning as plain data outside `App`, `tests-flags.js` fails on one without a title, and that warning
reads "Bars at their limit". The rest of the page's wording is unchanged. The list also holds
problems the page does not show yet (an ARB Share or a Settle Target that can't be met, RIDE BALANCE
MECH stopping short of its target); `outWarnsOf` holds those back until the FLAGS panel exists.

## Fixed — the browser smoke test's DNA garage case failed about one CI run in 60 (December 2026)

"saved DNAs become builds" reloads the page and checks the converted garage survives. On CI the
reload sometimes found an empty localStorage: the garage and the kept originals both came back
`[]`, the values the app writes when it finds nothing stored. The app never clears storage. The
cause was Chromium's localStorage for `file://` pages under load, where one page could read data
that the next page opened in the same tab could not. Waiting for the store to settle, or keeping a
second tab open, did not help; the miss rate rose with the extra pages. `smoke.mjs` now serves the
repo over `http://127.0.0.1`, and the case ran 170 times on CI without a miss. Don't go back to
`file://` for a case that reloads. Real `file://` copies may have the same weakness, but only
under that kind of load; nothing has shown it outside the test.

## Changed — the Balance Guide flags GRIP BIAS on a staggered car as a model estimate (December 2026)

How far tyre stagger moves GRIP BIAS rests on `WIDTH_GRIP_EXP`, which nothing has calibrated, and
on a staggered car it is most of the figure: about −5.8% of the default chassis's −7.4% at
255/295. The guide gave it with the same confidence as a square car's. Its CHASSIS block now reads
"model estimate: the tyre-width term is uncalibrated" when the width term alone (`staggerTermOf`)
passes 1.0%, from roughly 7 mm of stagger on the default chassis; the KNOWN_ISSUES entry on the
exponent points to it.

## Changed — the Balance Guide's MOVE line replaces GRIP GAP (December 2026)

GRIP GAP gave the Balance Offset that put GRIP mode's target in RANGE, in GRIP mode only; every
other mode left the player to work out the move from the readouts. The guide now ends with a MOVE
line in every mode (`balanceMoveOf`), aimed at RANGE's middle: `nothing: in range`, the distance and
which bars when nothing solves toward a target, or the value to set (NATURAL's offset, MANUAL,
Balance Offset) when something does. The amount is the setting's change from what the player set,
since the solve, not the setting, is what moves the car; when the setting already aims there and the
car is still outside, the solve has hit a limit and MOVE says so, naming a bar only when one is at
an end of its travel (RIDE BALANCE MECH solves with the springs). It is advisory and changes nothing,
because GRIP and PHASE players may sit outside RANGE on purpose. The GRIP GAP panel went; GEOMETRY
GAP now shows in GRIP mode too.

## Changed — the Balance Guide is laid out as E3: two named zeros, CURRENT as achieved (December 2026)

The guide plotted five markers on one strip and measured US and OS from three unlabelled zeros
(0.50, NATURAL and the RANGE band). Its top marker was TARGET, the request, while what the car
reached was only a text line; ↑ and ↓ meant "past the range". It now opens with **CHASSIS**
(NATURAL to 3 places, tagged predicted or measured; GRIP BIAS; FOOTPRINT), then **YOUR TUNE**, one
mech-balance strip with `◀ US` / `OS ▶` at its ends. NATURAL is named platform neutral and GRIP
TARGET grip neutral, each a full-height line. The triangle is CURRENT, what the springs and bars
achieve; a faded amber REQUEST joins it only when a solve misses by more than 0.01, with a line
naming the bars at their limits. Under it: from platform, from grip neutral (the Handling Balance
bar's MID figure) and RANGE, each saying what it is measured from. PHASE TARGET left the strip and
its row for an anchors line (GRIP, PHASE, RANGE mid, the active mode's in white), and the GRIP TARGET
row went with it.

## Changed — the Balance Guide's GRIP BIAS reads as grip margin (December 2026)

The Balance Guide gave GRIP BIAS on the grip model's 0–1 scale (`balanceFromRsBal`), read against
0.50. Beside NATURAL, a grip reading of 0.47 next to a mech balance of 0.47 looked like the same
kind of number, and it is not: one is the rear share of roll stiffness, the other the model's
at-limit lean with an uncalibrated gain (`MECH_BAL_GAIN`) scaling it onto 0–1. The row now shows
`gripBiasOf(ch)` = `gripMargin(ch, natRsOf(ch))`, the unit PRO's Handling Balance bar uses: a signed
percent (− = the front lets go first), blue or orange by sign, with no 0–1 figure. It is read at the
natural split, so it differs slightly from the bar's CAR STARTS, read at the weight split. The 0–1
value stays where it was used before: BRAKES' REC centre (`(GRIP − 0.5) × 15`) and the expanded
Handling Balance panel's footer.

## Changed — Vehicle DNA is retired (December 2026)

Vehicle DNA described a car's handling as targets (platform, pitch, bar share, balance, damping,
diff) and solved a tune for the loaded chassis. Now that a share code and a garage build carry the
car they were made on and LOAD CODE matches each mode to yours, a build does that job with numbers
you can read, so DNA went. Its four archetypes are **FACTORY BUILDS** in the garage, made on the
default car, so on any other they load through matching. Saved DNAs became builds under BUILDS,
keeping name, notes, tags and dates (the originals are kept, as they were, in
`suspos_dna_retired_v1`); a backup's DNAs restore as builds; a pasted `DNA-` code converts in LOAD
CODE. The editor, MY DNA, the applied link (the sidebar line, the dots on the sliders, VISUALS' DNA
MATCH), Tune Check's IMPORT AS DNA, the leave-PRO confirmation, the DNA tutorial steps and glossary
entries went; BACKUP and RESTORE have two groups, CARS and BUILDS. `suspos_dna_v1` is no longer
read; nothing stored is deleted. The DNA codec's ids are retired, never reused. See
[DNA.md](DNA.md).

With it, LOAD BUILD keeps your game: a build made in another game, even on this chassis, now goes
through LOAD CODE's matching (the line says "made in HORIZON") instead of loading straight on and
switching the game to the build's. Without it, a factory build on the default car would have moved a
BeamNG or Motorsport player to Horizon.

## Changed — the garage holds cars, and a build remembers its car (December 2026)

The garage was one list of entries, each a chassis, a build, or both (a "car"), and LOAD CHASSIS /
LOAD BUILD paired one entry's chassis with another's tune. A build carried no chassis, so loading it
onto a different car took its settings raw, as LOAD CODE once did. Now the garage holds **cars**
(folders: a name and a chassis) and **builds**, each filed in a car or under BUILDS, and a build
carries the chassis it was made on (`madeOn`), as a share code carries its car. LOAD BUILD of a build
made on this chassis lands as before; one made on another is staged in LOAD CODE with CHASSIS
unticked and goes through mode matching. The app remembers the car you're on (`suspos_car_v1`): SAVE
BUILD files into it, and its card reads EDITED with UPDATE CAR when the live chassis changes. SAVE
CHASSIS, the CHASSIS filter and the KIND sort went. Tune Check's DECODE gained SAVE TO GARAGE: the
tune IMPORT TUNE would write, kept as a build (this car, a new car, or BUILDS) without touching the
live tune. ↩ after LOAD CAR puts back the car you were on as well as its chassis, also between two
cars with one chassis. A car's COPY CODE sends its newest build made on its chassis (or the chassis
alone), and a build's layout and balance tags come from the chassis it was made on.

The garage moved to `suspos_garage_v3`, migrated once from `suspos_garage_v2`, which is left as it
was until a later load finds the new garage saved, then removed so the garage isn't stored twice: a
car entry became a car holding one build, a chassis-only entry an empty car, a build-only entry a
build under BUILDS with no `madeOn`. The kind is stored now — a build carries a chassis too, so the
payloads can no longer tell a car from a build. See PERSISTENCE.md, "The garage record".

## Changed — LOAD CODE matches modes to your car, and you keep your game (December 2026)

LOAD CODE took a code's SPRINGS, ARB and DAMPERS as their raw settings: the sender's modes with
the sender's numbers, which on another car do something else (a +10 NEUTRAL bias on a 56%-front car
is not +10 on a 47% one). Now each mode selector in those parts is a row in the picker: AS SENT,
then every option the reader can run, each solved to do on the reader's car what the tune did on
the sender's, with a ✓ / ~ / ✗ fit. Picking a mode the reader can't run (a PRO mode at INT, a
ride-height mode without ride heights) falls back to the closest that fits.

**The reader keeps their game.** SPRINGS used to bring the sender's `gameMode`, so a BeamNG code
read in Horizon switched the reader to BeamNG. It now does so only when CHASSIS is ticked too, and
the code's hand-set bars arrive converted into the reader's units. That retires the `arbUnitClash`
warning ("Taking ARB without SPRINGS …"), which caught the one combination where the bars arrived in
the wrong units and asked the reader to tick SPRINGS as well; that is now the merge's job
(`matchIncoming`). The measured case it guarded: a BeamNG MAN code at 25947 / 24952 taken as ARB
alone into Horizon printed 65 / 65, the ceiling. `mergeTune` itself is unchanged (see
KNOWN_ISSUES.md, "the ARB share part is not self-describing").

## Changed — SHARE always writes the chassis (December 2026)

COPY CODE had three INCLUDE ticks: CHASSIS, FEEL and DRIVETRAIN. The CHASSIS tick is gone and every
SHARE code carries the sender's chassis (id 85's `ch` bit always set). The chassis is the reference
LOAD CODE needs to read what the sender's tune *did* — its Hz, bar share, balance offset and damping
ratios — so it can match modes to the reader's car. With the chassis always in, a SHARE code can no
longer be empty, and the "Tick at least one part." line went with it. The garage's COPY CODE is
unchanged: a build-only entry still has no chassis to send, and its code loads as an old one. Nothing
in the codec changed; id 85 already described a code without the chassis.

## Changed — ARB Bias is a Mech Balance step, the same in every mode, and CANCEL no longer jumps off 0 (December 2026)

ARB Bias moved the bar split 0.4 points a step. What that did to the balance depended on the mode and
the bar budget: from ±0.03 to ±0.20 at the ends, ~30% weaker per step near the centre, and next to
nothing on a car whose AUTO bars were small. Under NEUTRAL CANCEL with AUTO stiffness it also broke:
CANCEL grew the budget only at bias 0, so one step either way dropped it back. With the Rear
Multiplier at 1.6, the centre read 0.480 and one step toward UNDERSTEER read 0.594, with no flag. Now
each step moves the Mech Balance 0.002 from the mode's own centre (`ARB_BIAS_GAIN`), ±0.10 at the
ends, in every mode and game.

- **The bars are solved for the step** (`arbSplitOf` kind `'bias'`). AUTO grows its budget when a step
  needs it, with the centre held at AUTO's own budget, and CANCEL keeps its growth at any bias. In
  Forza, `solveTune` corrects the step (`arbBiasCorr`, MECH's secant) so the *displayed* balance,
  which counts the tyres, moves the full step.
- **A step the bars can't make now says so**: `tune.arbBiasClamped`, 'ARB Bias step not reached' on
  the ARB card. The CANCEL chip no longer has to cover it.
- **Old tunes are reinterpreted.** Stored `arbBias` (codec id 8) keeps its number and takes the new
  reading, with no migration; most move further than they did.
- **The factory presets were refit** to print the same Mech Balance: STREET −10 → −1, RALLY −15 → −6.5,
  DRIFT +20 → +5, OFFROAD −20 → −18. The TYPICAL bands were converted on each build's preset.
- **The AUTO offset line** read 'held by Balance Target' for any growth, CANCEL's included. It now
  names the cause: 'raised for Balance Target', 'raised for NEUTRAL CANCEL' or 'raised for ARB Bias'.
- **Mode suggestions** (SAME ↔ OPPOSITE, CANCEL) match on the Mech Balance now, not the split.
- The "Into 1-WHEEL % under NEUTRAL CANCEL with ARB Bias off centre" known issue is gone with the jump.
- **Brake Bias says when it is held.** A shift past 40–68% stopped on the stop silently; the readout now
  adds `· HELD` (`brakeBiasHeld`), as the diff's held locks do.

## Changed — Damping Bias moves STANDARD by a ratio, and says when SYNC/HYBRID stop it (December 2026)

STANDARD was the one Damping Balance Mode whose bias was linear: the non-reference axle swung
`× (1 ± bias/100)`, ×0.5–1.5 on the FRONT reference, while TIME SYNC, HYBRID and EQUAL FORCE moved
their split by 2^(bias/50), ×0.5–2. The same slider position meant a different change depending
on the mode, and on STANDARD each step was a smaller share the softer the other axle got. Now
every mode moves the front/rear ζ ratio by 2^(displayed/50) from its own centre (`splitDampZetas`).

- **Old tunes are reinterpreted.** Stored `dampingBias` (codec id 33) and `bumpDampingBias` (87) keep
  their numbers and take the new reading; there is no migration. A tune at stored 18 on STANDARD
  had the rear at ×0.82 and now has it at ×0.78.
- **The factory presets were refitted** so they print what they did: stored `-50·log2(1 − old/100)`.
  DRIFT went from 18 to 14.32, and its rear rebound is still 82% of the front's.
- **TIME SYNC and HYBRID were silent at critical damping.** `rateToZeta` holds an axle at 100%, so
  past it the bias moved nothing and nothing said so. `dampBiasShort` now compares the ratio the
  split gave with the one the bias asked for, against the same mode's bias-0 ratio; `dampClamp`
  reads `'crit'` and DAMPERS warns, only when the bias pushes the held axle firmer. An axle at 100%
  from the Hz mismatch alone (at bias 0, or with a bias easing it off) is the springs' doing, not the
  bias's, and is not flagged.
- Two tests pinned the linear numbers: `tests-suggest.js` (EQUAL FORCE's match on the 60%-front car
  is stored −19 now, not −30) and `tests-dna.js` (its rebound ζ dropped to 55 so STANDARD at −40
  stays under SYNC's 100%).

## Changed — the beginner guide's first run: game and car before the preset, a drive step, no warnings on ★ STREET (December 2026)

A first-run walkthrough with storage cleared turned up six problems, all in the first minutes:

- **QUICK START tuned the default car.** Its steps were Units, Load a Preset, Balance and Reading the
  Results, so it never asked for layout, build or weight, which the guide itself calls the numbers
  almost everything starts from. A quick start ended on a tune for a 3200 lb, 52% RWD car. Layout &
  Build Type and Weight & Front Bias are now `quick:true`.
- **No step asked for the game.** The app opens in Horizon and the Units step spoke of BeamNG's N/m
  without offering it, so a BeamNG player read Forza clicks until they found the chip. The step is now
  Game & Units, with a game row (`game:true`) above the units.
- **The preset came before the car.** Load a Preset was step 3, layout and weight steps 5 and 6, so
  "★ marks the one for yours" was read before there was a build. The car steps now come first, the
  sidebar's own order (your car, what it's for, feel).
- **★ STREET loaded with two ⚠ UNDERDAMPED flags.** Its 30.3% rebound ζ, kept from an old Settle Target,
  sat under the DAMPERS card's 40% line, and the Damping slider called it BOUNCY. OFFROAD's 40.7% landed
  just under 40 on its rear. Both run 45% now (still SOFT); no Rebound ζ TYPICAL band starts below 40,
  so the bracket can't point into the flag; `tests.js` loads every preset on every layout and game and
  fails on a rebound flag.
- **The Balance step said to watch a bar it dimmed.** Its focus was the slider alone, so the Handling
  Balance bar sat at 12% opacity while the task said to watch it move. It focuses both now.
- **The tour ended on the next tier, not on driving.** A last step, Drive & Adjust, says to type the
  tune in, drive, and change one slider at a time by symptom; the INT line on the last card follows it.

Smaller, same pass: the Handling Balance Bar step names the RESPONSE bar under it; the ⋯ menu leaves out
the PRO-only DNA item while the beginner guide runs (Getting Around holds it open); Beginner's Throttle
note says what the entry lock does instead of naming a field Beginner can't see; Compare & Each End
names KEEP MY CAR / COUNTER MY CAR, which Beginner shows, instead of "Balance Mode", which it doesn't.
Choose Your Units was renamed, so a saved resume point on it falls back to its step index.

## Fixed — EQUAL CATCH lands level at the game's own damper floor (December 2026)

Under BUMP MODE → LANDING with BUMP BALANCE → EQUAL CATCH, stiffer springs need less bump to catch the
drop, so the stiffer axle eventually wants less than the game can print. Three things then went wrong.

- `dampScale` lifted the whole bump pair off Forza's 1-click floor by one factor to keep its click
  ratio, the rule the other modes keep their split by. EQUAL CATCH has no split: its ratio grows without
  bound as the stiffer axle's need falls. On an 1838 lb car on 79 mm at LANDING 100%, raising BOTTOM
  G's past 2.25 g took the front bump from 1.7 to 2.1, 6.4 and 11.7 clicks (ζ 146%), catching up to six
  times the rear.
- `catchZetas` kept the two catches equal ("the floor keeps the balance in drops") at 1% ζ, a floor
  neither game prints. Forza's floored axle really sat on 1 click, about 8–11% ζ there, so the catches
  came apart anyway (rear 126 mm, front 103 at 3.0 g) while the rule still firmed the front. BeamNG's
  sat on one 100 N·s/m step, 1.7% on a 1400 lb car, which caught 73 mm to the front's 70.
- At Forza's click ceiling `dampScale` scaled both bumps down by one factor, so both fell short of a drop
  one of them could catch (4500 lb, 80 mm, 600%: 376 and 388 mm of 480), and the clamp warning said the
  pair kept its front/rear ratio, which is not EQUAL CATCH's balance.

`catchZetas` now balances at the softest bump the game can print (`catchFloorOf`: 1 click in Forza, one
`PHYS_SNAP.damp` step in BeamNG, each as a ζ on that axle's Hz and corner mass), and EQUAL CATCH's bump
pair is never scaled: each axle is held to the click range on its own. Both axles catch the same drop
within a click's or a step's rounding, and the car lands level. Past the floor the other axle firms a
little as the springs stiffen (that car's front: 1.7 → 2.6 clicks from 2.25 to 3.6 g): it is matching
an axle that cannot go softer. At the ceiling only the capped axle is short; the LANDING warning names
it and the ceiling. Moves EQUAL CATCH builds whose bump reached a floor or the ceiling, in both games;
no golden row moved. `tests.js` pins it ("catch level", "catch game floor", "catch floor of",
"catch beamng floor", "catch ceiling").

## Changed — a second AUTO alignment, TERRAIN (December 2026)

A soft, heavy OFFROAD truck rolls 9–18° at 1 g, so AUTO's camber, aimed flat mid-corner, ran to
−3…−5° and sat at Forza's −5.0 limit, where desert builders run about 0°. Rather than bend
OFFROAD's AUTO (which still has to serve rock crawlers and loose-surface cornering), the ALIGNMENT
mode control gained TERRAIN beside AUTO and MANUAL: camber from a Rest Camber with no roll term,
0.1° toe-in both ends, caster from 6.5° (docs/ALIGNMENT.md "TERRAIN"). It travels in share codes
(ids 129/130); an app from before it ignores both and prints its CORNER AUTO. Nothing changed for
a tune that stays on AUTO: no golden row moved.

## Changed — RALLY and OFFROAD camber compensate a loose surface's roll (December 2026)

AUTO's static camber is the target minus roll × camber gain, the roll being `tune.rollDeg`, solved
at 1 g. RALLY and OFFROAD are the builds run softest, so the roll term swamped their small targets
(−0.8°, −0.3°): two to eight times as much at 1.2 Hz, and a soft OFFROAD truck got the −2.7° front a
default TRACK car does. Gravel and dirt corner at roughly 0.6–0.8 g, so the car never reached the roll
being compensated. `ALIGN_SURFACE_G` (RALLY 0.7, OFFROAD 0.6) now scales the roll the camber aims
at (`alignRollOf`), and `computeAlignment` returns it as `roll` so the `dyn` tag, the balance's camber
term and VISUALS' camber chart grade at the same roll.

Moves every RALLY and OFFROAD camber print (648 rows of tests/fixtures/build-golden.json re-pinned,
share codes kept): 0.1–0.6° less negative on RALLY and 0.1–0.7° on OFFROAD, most where the springs are softest. Nothing else
moves. An old RALLY or OFFROAD code lands on the new AUTO plus its offsets.

## Changed — AUTO alignment answers only to the game (December 2026)

AUTO's alignment was held to `ALIGN_REC`, a band of our own inside the game's: camber F −4.0..0,
R −3.5..0, toe F ±0.2, toe R 0..+0.3, caster 4.0..7.0. Where a formula landed past it the value
stopped at the edge and the card said LIMIT. It was a design choice, not a limit, and the input-limits
change above had already let every offset and MANUAL value pass it, so it bounded only what AUTO
suggested. Retired: `computeAlignment` rounds each formula to 0.1° and nothing more (`alignRec`,
`alignAtLimit` and its `limit` are gone), and `alignOut` holds AUTO to the game's span
(`alignSpan`: Forza's menu, nothing in BeamNG) exactly as it holds AUTO + an offset. LIMIT now means
only the game held a value. The RANGES strips lost their shaded band.

What moves (tests/fixtures/build-golden.json: the moved rows' prints re-pinned, every share code
kept as the old ref made it): only DRIFT and DRAG. A
tall or soft DRIFT car's camber goes past −4.0 / −3.5 (−4.1 to −4.9 front in the fixture grid), and
DRAG's caster drops under 4.0 on FWD or soft springs (3.5–4.4). No other build's print moved; RALLY
and OFFROAD never reached the band. A share code carries only the offsets, so an old DRIFT or DRAG
code lands on the new AUTO. In Forza an extreme car's AUTO can now sit at the menu's own ±5.0° or
1.0/7.0° with LIMIT; in BeamNG it goes wherever the formula says.

The fixture's `printOf` also now hands `alignOut` the game, as App does. Without it, it had held
BeamNG to Forza's span since the input-limits change, so 12 BeamNG rows (TRACK, RACE and RALLY
with a +0.7 caster offset on a 6.5° AUTO) now pin the 7.2° the app has printed all along.

## Changed — input limits are the game's or the maths', not ours (December 2026)

Many boxes stopped at a number nothing needed: Weight at 100–18,000 lb, Wheelbase 400–4,000 mm,
Track Width 1,000–2,600 mm, CG Height 200–1,500 mm, Ride Height 0.5–48 in, Front Weight Bias 30–70%,
the motion ratios 0.2–1.5, JBEAM ADJUST's scale 20 and offsets ±500,000 / ±50,000, BeamNG's MAN ARB
200,000 N/m (when our own `GAME_LIMITS` already said BeamNG has no ceiling), alignment held to Forza's
menu in BeamNG too, the alignment offsets to their sliders' span, and the Camber Target to −3.5…0°.
Run through the real solver, a 60,000 lb truck, a 6.5 m bus wheelbase and 0.2 m or 3.5 m tracks all
compute finite, sensible numbers; only zero or negative values break it (a 0 lb car gives NaN dampers).

So a limit now comes from one of two places:

- **The maths.** A floor above 0 where a zero divides or empties an axle (`CH_MIN`: 1 lb, 1%, 10 mm,
  1 mm ride height, 0.2 motion ratio; front bias stops at 99%, `CH_FRONT_BIAS_MAX`; JBEAM ADJUST's
  scale keeps 0.05). No ceilings. Outside the old limits (`CAR_USUAL`) a box notes "Unusual for a
  car" and keeps the value.
- **The game.** Forza's click ceilings and alignment menu stay. BeamNG has neither, so `alignSpan`
  gives it no alignment limit, and its MAN ARB, Tune Check readings and JBEAM ADJUST have no ceiling.

Sliders keep their ends (a slider needs two); where a box sits beside one it may pass them: Front
Weight Bias (`Field`'s new `boxRange`), the alignment intent boxes and the Camber Target box. An
offset past its slider's span now travels in a share code instead of being clamped, so
`alignOfsFrom` is exact and `alignBeyondReach` lists only a value past the game's own span.
`ARB_MAN_STORED_MAX` is gone. CG Height's lost ceiling took the CG envelope flag's only trigger with
it: the ride-height estimate is a tyre radius plus a ride height, which can't fall below 10 mm.

The Hz band widened with it, 0.8–5.5 Hz to 0.5–6.0 Hz (`HZ_MIN`/`HZ_MAX`). Not further: a stored
`rideStiffness` above 6 still reads as the old 0–100 scale (see KNOWN_ISSUES.md). Every Hz slider
spans the wider band, a tune that was held at 0.8 or 5.5 can now land past it, and RESPONSE's Hz
terms, normalised over the band, moved a little for every build.

## Changed — the damper ζ floor is 1%, not 10%

Every damping ratio stopped at 10%: the Rebound ζ and Bump ζ sliders, the SETTLE TIME back-solve,
BUMP RATIO's bump, LANDING's solve (10..115%) and `floorDampPair`, which lifts a front/rear pair off the
floor together. That floor did nothing a game needed. In Horizon and Motorsport `computeTune`'s
`dampScale` already lifts a pair under 1 click, both axles by one factor, so the split survives at the
game's real minimum; BeamNG's N·s/m dampers have no minimum. So a car that could run softer damping was
held at 10% by the model rather than by its game: a small LANDING drop on a stiff car pinned at FLOOR,
catching more than asked, and a long Settle Target on a stiff car could not be met.

There is now one floor, `DAMP_ZETA_FLOOR` = 1 (`LANDING_ZETA_MIN` is the same constant), for all of them,
`sanitizeTune` included. 1%, not 0, so `dampScale` always has a ratio to keep. The Bump Ratio slider
went to 1–100% with it, and RESPONSE's damping terms now run from the floor, `(ζ − 1)/114` rather than
`(ζ − 10)/105`. That moved every build's RESPONSE score a little, once: a 70% rebound's term went from
0.57 to 0.61. It is a feel score with nothing downstream, and the old 10% start would have scored every
rebound under 10% the same.

Four things followed from a review of the change. Vehicle DNA's `reboundZeta` and `bumpRatio` axes
(`DNA_AXES`) also start at 1. A BeamNG damper never snaps to 0 N·s/m: 1% on a light or soft corner is
under half of BeamNG's 100 N·s/m step, so a nonzero damper keeps at least one step, BeamNG's minimum
as 1 click is Forza's. Settle Target's ceiling went from 1.50 s to 4.00 s (`SETTLE_TARGET_MAX`, the
DYNAMICS chart's longest window): 1.50 s stopped a 2 Hz car at 12% ζ. And under LANDING a bump lifted
off Forza's 1-click floor no longer raises the "Dampers scaled" warning, since it only catches more
than the Drop asked, which the Catch row already shows.

A share code or save is unchanged unless it relied on the floor. One on LANDING whose solve sat at 10%,
or on SETTLE TIME whose target asked for less than 10%, now prints softer damping for the same target.
In Horizon and Motorsport that is often no change at all, since such damping usually sat at or near
1 click anyway. A code with a ζ under 10% read by an app from before this change clamps it to 10%.

## Changed — AUTO's AWD split follows the car

The recommended centre split (REC) follows the chassis: weight bias, CG height and wheelbase move
it, as Build Type does. The split AUTO applied did not: it was an absolute `dr.diffCenter`, so a
chassis edit left POWER SPLIT where it was while REC moved, with nothing to say the two had parted,
and a factory preset wrote `DEF_DR`'s 65 on every build. With the output's RECOMMENDED box gone,
finding the right split meant reading the REC tick and dragging to it.

AUTO now stores its split as a nudge from REC, `dr.diffCenterOfs` (whole points, −45..+45, default
0), and applies REC plus the nudge, clamped to 45–90 (`autoCenterOf`). A fresh tune, a factory
preset and both RESETs land on REC; a chassis edit or a Build Type pick moves the split with REC and
keeps the nudge. POWER SPLIT's readout says `ON REC`, `REC +3` / `REC −4`, or `→ 90%` when the
clamp holds it (the nudge is kept, so the split returns when REC does); the output's Centre Split
and BeamNG's Base Torque Split carry the same tag. `dr.diffCenter` is MANUAL's typed split only;
back from MANUAL it carries over as a nudge.

Nothing moves on update. `diffCenterOfs` null or absent marks a record from before it, and AUTO then
applies its clamped `diffCenter` exactly as before. Each way in converts such a record against the
chassis it lands on, applying the same split (`drCenterOfsOn`): the stored tune
(`migrateCenterOfs`), a garage entry with a chassis (`migrateEntry`), a build-only entry at LOAD
BUILD, a share code in `mergeTune`, and builds from the V9 save migration (which once filled
`DEF_DR` over them and would have put them on REC). Codes gain id 128 (`diffCenterOfs`), always
written, absent = an old code; id 28 now carries the split the sender's car runs, so an app from
before id 128 loads what the sender saw. `CODEC_VERSION` stays 4. Garage COPY CODE of a build-only
entry from before the field sends its own split in 28 and no 128, so the reader converts it.

One trade-off: an entry saved with both a chassis and a build converts against *its own* chassis
(on read, and on restore from a backup). Its build LOADed alone onto a different car therefore
keeps its distance from REC rather than its rear %, where the old app applied the rear %. Converting
on the live car instead would make LOAD CHASSIS then LOAD BUILD land somewhere other than LOAD BUILD
then LOAD CHASSIS; the entry's own pairing is the one kept exact.

## Fixed — DRIVETRAIN review: FWD typical ranges, RESET, Front Exit's end, SOLVE EXIT's seed, the split floor

A review of the DRIVETRAIN inputs found:

- **FWD MANUAL locks read below TYPICAL.** `DIFF_TYPE_RANGES` was keyed by diff type alone, with a
  driven rear's numbers, while AUTO's FWD table tops out at 35 effective accel and 15 decel. So
  switching AUTO → MANUAL on any FWD build and type copied in locks below the band (TRACK on Race:
  Accel 20% under 25–60, Decel 4% under 8–25). FWD now has its own ranges, and `diffRangesOf`
  picks them by layout. The Drift type's near-full-lock band moved to the DRIFT build
  (`DRIFT_BUILD_RANGES`), where AUTO's `DRIFT_LOCK` puts it on every type; a Drift diff on another
  build is banded like Race, scaled.
- **DRIVETRAIN's RESET changed the diff type.** It wrote `DEF_DR`'s SPORT and 65% whatever the
  build, so a TRACK build reset to a SPORT diff the ◆ immediately disowned (losing ENTRY and the
  centre split), and an AWD split off REC. RESET now lays `drBuildDefaultsOf` over
  `sectionDefaults`: the build's diff type and REC split.
- **AWD Front Exit's right end read NEUTRAL** though right of AUTO takes the front below the
  build's starting lock. It reads LOOSE, as Exit vs MID's does; the correction tip followed.
- **AWD's rear EXIT moves the front lock too** (−0.10 effective per step), which its hint did not
  say. It does now.
- **SOLVE EXIT's seed read EXIT at PHASE's load.** Switching to SOLVE EXIT while PHASE was solving
  seeded the target from `phase.exit`, read at PHASE's own EXIT Load, while `exitSplitOf` solves
  at `EXIT_G`; the split moved when PHASE was turned off. The seed is read at `EXIT_G` now.
- **POWER SPLIT ran to 20% rear** while `computeDiff` applies 45–90, so its 20–44 stretch did
  nothing but show → 45%. The slider and box start at `AWD_CENTER_MIN`; the → readout stays for a
  split typed lower in MANUAL.

## Removed — the DIFFERENTIAL card's RECOMMENDED boxes

INT and PRO's DIFFERENTIAL output carried a RECOMMENDED diff-type box (Horizon) and a CENTRE SPLIT
box (AWD), each with → USE; BeamNG's CENTRE SPLIT card carried both. They were the one place the
output offered to change an input, and with the ◆ on DIFF TYPE they said the same thing twice.
Both are gone. DIFF TYPE's ◆ names the type, with `DIFF_REC_REASON` in its COMPARE WHY; POWER
SPLIT's REC mark is the split, a click on REC sets it, and its hint (`powerSplitHint`) carries the
build's reason, plus in PRO the breakdown the box listed. Their hide ids, `out.diff.rec` and
`out.diff.recCenter`, are retired (`HIDE_RETIRED`): a layout that hid one drops it on repair.
Nothing printed moves.

## Changed — mode selectors mark the option that suits the build (◆)

MODE_GUIDE's `use:` text already said which builds each mode suits, but only inside COMPARE. INT
and PRO now mark that option with a ◆ (`BUILD_MODE`), add one nudge line per section where the reason
is strong, and head the option's COMPARE block with WHY FOR <BUILD>. ★ was not reused: it already
means the build's factory preset value, and the presets deliberately stay on Beginner's modes, so a
◆ can name a mode the preset doesn't load (WHY says so). A Build pick still switches no mode.

## Changed — a TYPICAL bracket moves the value inside it

The TYPICAL bracket said where a build usually sits but did nothing when clicked, beside a ★ that
did. While the value is outside, the bracket is now a button: a click moves the value to the nearer
edge, rounded inward to the slider's step, through the slider's own `onChange`, so it is one ↩ step
with a drag's side effects. Inside the band it does nothing. The PRO balance targets' brackets stay
unclickable (`snap:false`): there the band is the RANGE, and moving into it would pick a target.

## Changed — the camber target is a control, and a build pick carries its nudge

The balance bar's alignment term and VISUALS' "IS THE TYRE FLAT ON THE ROAD?" graded camber against
the build's dynamic target, a number no control could set: a tuner who wanted more camber could only
move the static camber off it with the Camber F / R offsets, and then read "off target" for it.
INT and PRO now have a **Camber Target** slider at the top of ALIGNMENT (`dr.alignCamberTarget`,
codec id 127, ALIGNMENT.md "Camber Target"). The build's default stays in one table,
`CAMBER_TARGET_BY_BUILD`, which replaced `computeAlignment`'s ternary and the two copies in the
BeamNG alignment text. `null` means the build's default, so every save and code from before prints
as it did, an untouched tune writes no 127, and the version stays 4 (`tests-build.js` §2–§4).

A Build Type pick, and a factory preset load, carry a set target's nudge as POWER SPLIT's centre
already was: the same distance from the new build's default. The pick writes nothing else the build
steers, stays one ↩ step, and a note under Build Type names what moved. Beginner keeps the build's
default, as it keeps the other alignment intent unapplied.

## Changed — Build Type is named wherever it acts, and Beginner's note says what a pick moves

Build Type is an input to AUTO, like layout: it keys the alignment bases, the diff's AUTO lock
centres and the DRIFT ceiling, the REC brake offset, and the RANGE band (KNOWN_ISSUES.md "RACE is
TRACK with more camber"). A design discussion proposed promoting those tables to stored controls
and found it would duplicate the offsets on top of them (toe and caster intent, EXIT and ENTRY,
Brake Bias) for no new override (docs/superpowers/plans/2026-12-11-build-type-auto-input.md). They
stay keyed by build, held to layout's standard: named where they act. ALIGNMENT already was (`AUTO
· RACE`, "Built from: RACE -2.00, …"). DIFFERENTIAL now reads `AUTO · TRACK` and its hint lists
each lock's terms (`computeDiff`'s `why`: the build's base, EXIT, ENTRY, the weight split, and a
DRIFT build's lifted ceiling). BRAKES' REC reads `REC · TRACK` and its hint sums the
recommendation (`brakeRecOf`, moved out of App so `tests-build.js` can pin it). Nothing printed
moved: `tests/fixtures/build-golden.json` pins every build across layout, tier, game, chassis,
alignment mode and ride (`build-golden-cases.js` holds the grid).

Beginner's WHAT IT'S FOR note said "Picking a build moves nothing by itself.", true only of the FEEL
sliders it sits above: a pick moved the printed alignment, diff locks, brake balance and AWD
centre split. It now says so. MODE_GUIDE's Build Type said the build "does not touch springs,
dampers or bars"; under Balance Target RANGE with a mode that solves to it, the build's band is the
target, so it now says that.

## Changed — the BEG and INT guides point out COMPARE ▸ and EACH END ▸

No guide step mentioned either toggle, so a reader could finish both tours without knowing the
explanations were there; the owner missed EACH END at first even after it became a button. Each
guide now has a Compare & Each End step: BEG's after Balance, on the zone holding Balance Mode's
COMPARE and the Balance slider's EACH END; INT's after ARB Bias, spotting Balance Mode and ARB Bias,
with an absent note under Stiffness Mode MAN, which hides both. It is not on BEG's QUICK START path.
RESUME finds a saved step by its title, so a tour in progress resumes where it was.

## Changed — EACH END ▸ and COMPARE ▸ look like buttons

Both toggles were bare 10 px text in the hint colour, and on a phone the owner didn't notice EACH
END at first: under a slider's end labels it read as one more label. They are now bordered chips
(`.guide-tog`, 11 px, filled while open, 34 px tall on a phone for the thumb), and the sections they
open went from 11 px to 12 px, the COMPARE table and option headings from 10 px to 11 px, so the
text you opened to read is a size up from the hints around it.

## Changed — EACH END ▸ under the balance sliders

The last part of step 1 of the guidance design: the sliders get the shape the selectors have. Under
each balance slider (ARB Bias, the Rear / Front Multiplier, Damping Bias, Bump Bias, Brake Bias,
Entry vs MID, the diff's Exit, Entry and Front Exit, POWER SPLIT, Exit vs MID) and Beginner's four,
an `EACH END ▸` toggle opens what each end does to the car, where the slider is used, and when to
stop and change a mode or another control instead. The ⓘ keeps its one-line hint. In INT and PRO,
sliders that are not balance controls (stiffness, damping levels, alignment, the PRO targets) have
no section yet.

The ARB Share glossary entry no longer calls 20–30% typical for a sport setup (the spec's copy fix;
the hint had already lost it); it points at the TYPICAL bracket.

## Changed — the mode guide reaches every selector; phase tags; ARB Bias reads UNDERSTEER / OVERSTEER

The rest of step 1 of the guidance design. Every mode selector now carries the mode guide's line
and `COMPARE ▸` section, not just Build Type and the ANTI-ROLL BARS: CG Height Source, Ride Ref.,
Stiffness, Ride Balance, Rebound Mode, Damping Balance Mode, Bump Mode, Bump Balance, Alignment
Mode, Brakes, Centre, Diff Type, Differential Mode, Split Mode and Balance Target, plus CO-SOLVE's
Spring Share AUTO button and Beginner's Balance Mode (KEEP MY CAR / COUNTER MY CAR), whose own
line under the buttons became the guide's. Ride Ref. and Diff Type had no line before. With that,
`MODE_INTENT`, `DAMP_BAL_INTENT` and `SPRING_SHARE_INTENT` are gone; the lines they held carried
over, a few of them lengthened to say a little more (Ride Balance's MULTIPLIER, Rebound Mode's
CHARACTER, BOTTOM G's, HYBRID). `GuideLine` draws line and toggle, from `OptionSeg` or, for Spring
Share, by hand. Chassis Layout is the one selector without a guide.

A small phase tag (ENTRY, MID, EXIT, BUMPS) now sits beside each balance slider's label, so ARB
Bias, Damping Bias, Bump Bias, Brake Bias and the diff read as tools for different parts of the
corner; the glossary's new "Which Phase Each Slider Acts In" is the long form. ARB Bias's ends read
UNDERSTEER / OVERSTEER, like every other balance slider, where they read FRONT HEAVY / REAR HEAVY
(direction unchanged); its hints, tips, tutorial step and glossary entry follow. The Rebound ζ
glossary's "55–70% typical" now points at the TYPICAL bracket.

## Changed — mode suggestions under the bias sliders

A bias pushed far one way is often doing by hand what another mode does by itself: SAME +50 on a
60%-front car gives the bar split OPPOSITE gives at 0, and OPPOSITE carries it to the next car. A
faint line under the bias slider now names the mode, with USE, which switches at the bias that
keeps the printed tune, in one undo step. ARB Bias (and Beginner's Balance), Damping Bias, Bump
Bias, Brake Bias and the Balance Target's offset have one. It shows only when the numbers match
closely (the new mode within ±10 and at most half the bias, which is at least ±20), the pair is
one with a reason to switch, and the tier has the mode.

A generic "far from centre" nudge was considered first and dropped: it would fire on every bias
past a threshold, whether or not any mode did that job better.

The trap: SAME −50 lands near NEUTRAL · CANCEL's centre on most cars at an ordinary spring ratio.
The numbers match, but there is no reason behind it, so CANCEL is offered only when the springs are
well off ×1 (×1.25 or more, or ×0.8 or less) and the bias works against them.

Two fixes found in review before it landed. TIME SYNC and EQUAL FORCE were matched on the
pre-solve rear Hz, but CO-SOLVE moves the rear Hz after that and both modes re-split on the solved
one, so under CO-SOLVE USE moved the rear/front ζ ratio by about 15%; the finder now uses the solved
rear Hz (`tune.rHzTarget`). In Beginner, COUNTER MY CAR → KEEP MY CAR read "undoing what OPPOSITE
adds", a name Beginner never shows; it says COUNTER MY CAR.

## Changed — Beginner's panel: three groups, four FEEL sliders, ★ marks and USE ALL

Beginner is now three numbered groups: 1 · YOUR CAR (Layout, Weight, Front Weight Bias), 2 · WHAT
IT'S FOR (Build, with USE ALL) and 3 · FEEL. Ride Stiffness is renamed Stiffness. Character is
replaced by **Damping** (SOFT ↔ FIRM, rebound ζ 25–95%, centred on 60%). **Throttle** is new: the
EXIT slider under a Beginner name. Each FEEL slider has a ★ at the build's preset and that build's
TYPICAL band. USE ALL loads the preset. Picking a build still moves nothing by itself.

Why each piece changed:

- **Character couldn't show two presets.** It mapped to ζ 45–95% only, so STREET (30.3%) and
  OFFROAD (40.7%) loaded pinned at +50 AGILE, and the first nudge jumped STREET's rebound damping
  about 1.5×. It also ran against the direction rule, its stiffer end on the left. Damping's
  `60 + 0.7·v` holds every band and preset, and leaves Bump Ratio alone; Character's `56 + v·0.22`
  rewrote it as well.
- **Balance's spring half drifted.** It multiplied the stored ratio by the step's change and rounded
  to 0.0001 each time, so arrow keys from 0 to +50 gave ×1.1188 against ×1.1200 for one jump, and
  never came back exactly. `begBalMult` recovers the centre ratio from the current one, so a
  position always gives the same ratio. Its reach went from ±4% to ±12%, since ±4% of the spring
  ratio barely moved the car once the bars ran out. Balance's centre is now YOUR CAR, with a relative
  readout and a choice of KEEP MY CAR / COUNTER MY CAR (Split Direction under Beginner names).
- **The lock is one table.** The tier effect, `loadPreset`'s Beginner branch and the new switch
  into Beginner all spread `BEG_LOCK`. They had been three lists that could drift apart.
- **↩ after a tier switch.** Switching into Beginner rewrote the modes through `setFeRaw`, which
  records no history, so a Damping Bias of +5 set in INT was lost for good on a trip through
  Beginner. The switch now writes the lock inside its own undo step, and Beginner says what it
  changed. A first attempt made the step and left the writing to the tier effect: `close` saw the
  state unchanged when the pointer was released, dropped the step as a no-op, and ↩ then said
  "Nothing to undo".
- **The INT tutorial's Build Type step** listed six builds after RACE was added. It lists seven.
- **The balance bar's diff tip.** In Beginner a dominant DIFF EXIT, DIFF F or DIFF R row said "the diff
  lock is set by Build and Layout, not tuned directly", which stopped being true with Throttle. Those
  rows now point at Throttle (GRIP to calm rotation on power, LOOSE to add it). DIFF ENTRY keeps the
  old answer, narrowed to the off-throttle lock, which Beginner still has no slider for.

## Changed — one factory preset per build, built from the TYPICAL bands

The six presets had drifted from the builds: DRAG had none (its ★ pointed at TRACK), TRACK had two
(TRACK and MOTORSPT, which stored a TRACK build but was the race-car preset), and two names matched
no build (MOTORSPT, X COUNTRY). Some values sat outside the new TYPICAL bands: TRACK's Rebound ζ
36.6% (band 40–60%), MOTORSPT's 45.8% (RACE's band 55–75%). There are now seven, one per build
and named after it (RACE in slot 5, OFFROAD in 6, a new DRAG in 7). Every value sits inside its
build's band, and `tests-presets.js` holds them to it. Values already inside were kept; the table
in PRESETS.md lists what moved.

Four fixes came with it:

- **A preset loads the same tune in every tier.** Beginner's `loadPreset` forces ARB AUTO and
  STANDARD damping, so TRACK and MOTORSPT lost their ROLL ° targets there, and RALLY and X COUNTRY
  their SHARE %. Every preset now uses AUTO with an AUTO Offset (TRACK −10%, RACE −30%, RALLY +15%,
  OFFROAD +35%), so Beginner changes nothing but Damping Bias.
- **TRACK's bars came back.** Its ROLL 1.5° was out of reach at its own 2.50 Hz: the springs alone
  held the default car to 1.32°, so both bars sat on their 1-click floor the moment it loaded. Its
  AUTO −10% gives them a share again. That KNOWN_ISSUES entry is gone.
- **Presets store EXIT as intent.** They stored `diffBiasExit` raw, but the EXIT slider negates it
  on FWD, so ★ STREET's −10 GRIP loaded as LOOSE on a FWD car. `loadPreset` now converts the
  preset's EXIT for the layout (`presetExitOf`), as DNA's apply does.
- **No inert values.** DRIFT's EXIT +22 did nothing on RWD, where the rear accel lock already sits at
  `DRIFT_LOCK_MAX`; it is 0 there and +20 on FWD and AWD, where it moves a lock. Its MANUAL locks
  (65 / 15), unused under AUTO, are gone.

The trap: the one-time `suspos_saves_v9` → MY BUILDS migration decides whether an old browser's
preset slot was customised by comparing it with the presets. Comparing with the rebuilt ones would
have imported every untouched old slot as a build. It compares with `LEGACY_PRESET_SAVES_V9`, a
frozen copy of the six, which is also that key's default. Saved tunes and share codes are copies,
so none of them moves.

## Changed — a RACE build type, and TRACK now means a road car on a circuit

TRACK covered both a road car on a circuit and a race car on slicks and aero, which is why its
presets spread from 2.5 to 3.2 Hz and its TYPICAL bands were too wide to guide anything. RACE is a
seventh build: share-code id 19 gains `race:6`, appended, so every saved and shared TRACK tune reads
as before, and an app that predates it reads a RACE code as STREET (`sanitizeTune`'s fallback). RACE
copies TRACK in every table keyed by build except camber (−2.0° against −1.5°), so no existing tune
moves; only TRACK's drawn bands get narrower, with RACE's own column beside them. It is on the BEG
and INT build buttons, in the glossary, and in Build Type's COMPARE (its entry, written with the
mode guide, now shows). It had no factory preset until the one-per-build rebuild above.

## Changed — a TYPICAL bracket per build on the input sliders

The input sliders gave a typical range in a few places only, and each one the same for every
build: Bump Ratio's TYPICAL 40–65% zone, "55–70% is typical" in Rebound ζ's hint, "20–30% is
typical sport" in ARB Share's, and "1.0–1.8 Hz street, 1.8–2.6 Hz track" in the stiffness hints.
Those didn't agree with the factory presets (STREET runs 30% rebound), and said nothing for RALLY,
OFFROAD or DRIFT. One table, `BUILD_TYPICAL`, now holds a band per slider per build, and each
slider draws its build's as a thin `TYPICAL · TRACK` bracket under its labels, quieter than the
zones and separate from them. Bump Ratio's zone (`BUMP_RATIO_ZONES`) is gone, the four hints point
at the bracket, and Mech Balance Target's RANGE zone became its bracket too (the same band, from
`balanceBandOf`), which Balance Offset now also draws in RANGE, GRIP and PHASE. Target Roll Angle,
a box with no slider, states its band in its hint.

A band shows only in the mode it was made for (ARB Bias's is WEIGHT's, so NEUTRAL has none), and
BeamNG hides the Hz-based ones. It is guidance only: nothing is stored, clamped or shared, so
saved tunes and share codes load unchanged. Most of the numbers are estimates, listed in
KNOWN_ISSUES.md to check in game; `tests-typical.js` keeps the table, the sliders and the docs in
step.

## Changed — the mode guide: Pick this if…, and COMPARE, for Build Type and the ANTI-ROLL BARS

Nothing helped a user pick between modes before reaching for the bias slider under them: the intent
line said what a mode was for, one option at a time. `MODE_GUIDE` replaces it, a section at a time,
starting with Build Type (which had no line at all, in BEG or INT) and the four ANTI-ROLL BARS
selectors (Stiffness Mode, Balance Mode, Split Direction, Neutral Method). Under each, the picked
option's line now reads as "Pick this if…", and `COMPARE ▸` opens, inline, what the setting
decides, why the mode comes before the slider, a side-by-side table, and per option Pick this if /
Feels like / Typical use / Don't use when. Balance Mode's line follows the Split Direction or
Neutral Method under it (WEIGHT · SAME, NEUTRAL · EQUAL ROLL…). COMPARE lists only the options the
selector offers in that tier and game, so INT's Balance Mode describes WEIGHT and NEUTRAL and names
what PRO adds in one line, and BeamNG's Stiffness Mode leaves out BASIC. The four ARB entries left
`MODE_INTENT`; the other selectors keep their intent lines until their guide is written. Design:
`docs/superpowers/specs/2026-12-09-tune-input-guidance-design.md`, step 1.

## Changed — one direction rule for every slider, and four sliders turned round

[SLIDERS.md](SLIDERS.md#the-direction-rule) now states one rule: on a balance slider left is
understeer and right oversteer; on a stiffness slider left is softer and right stiffer. Four
sliders ran the other way and now follow it, display only (stored values, share codes and the
physics are unchanged, as with the earlier Damping Bias, ENTRY and Target Speed flips):

- **Settle Target** is drawn mirrored, 1.50 s on the left and 0.10 s on the right, because a
  shorter settle is more damping. Its zones now read SOFT → PLANTED left to right. The box keeps
  seconds.
- **AUTO Offset** is shown negated, as Damping Bias is: −50 on the left, +75 on the right, + = less
  roll and more bar. The box, the hint, the glossary and the ARB card's header (`AUTO +30%`) use
  the slider's sign; the stored field keeps its own (−75…+50, − = more bar).
- **Decel** (BRAKES, PRO, Centre GRIP) is drawn mirrored, 1.50 g on the left: more decel moves GRIP
  forward, a steadier entry, so it is the understeer end. The box keeps g.
- **Camber F** (ALIGNMENT, AUTO) is drawn mirrored, LESS on the left and MORE on the right: more
  front camber is more front grip. Camber R stays MORE ↔ LESS, since more rear camber is more rear
  grip.

Mirroring is a new `flip` prop on `SliderTrack`, `Field` and `FeelSlider`: only the drawing turns
round, and the region a value sits in is still found on the stored value, so a zone edge reads as
before. The wheel steps the way the thumb moves. Beginner's Character also runs backwards (STABLE,
the more damped end, on the left); it is written down as an exception until it is replaced by a
Damping slider. `tests/tests-direction.js` pins every slider's direction, so a flip can't drift
back.

## Changed — SPRING SPLITS take spring rates, not Hz

MEASURE NAT BAL's SPRING SPLITS rows asked for each axle's springs as Hz and printed the rate under
the box, so every row meant converting in your head or reading the small print before typing a
number into the game's menu. The boxes now take the rate itself, in the UNITS spring unit (lb/in,
or Forza's N/mm or kgf/mm), with the Hz under it. Readings are still stored, fitted and shared as Hz
(share-code ids 116–121 are unchanged), so saved cars and codes read the same. The boxes print the
rate to the same decimals as the NAT BAL row's rates (0.1 lb/in), and the default rows start at
that printed rate rather than at exactly 2.5/4.5 Hz, so a reading typed on the defaults is stored at
the springs the game was really set to. The NAT BAL row keeps its Measure Hz box: one Hz across both
axles is two different rates.

Holding Hz behind a rate box needed three more things. RETAKE compares the printed rates, not
raw Hz: a row stored from the old Hz boxes, or in another unit, doesn't round-trip through a printed
rate to the same Hz, so stepping a box away and back to the rate it opened on read RETAKE. The card
holds the rate, not the Hz, so a weight edit in DECODE leaves a typed rate as typed (a read row
follows its stored Hz instead). A wheel or arrow step is clamped again after its rounding, which
could otherwise land half a step past `HZ_MIN`/`HZ_MAX`.

## Changed — ARB Stiffness Mode 1-WHEEL %, and one copy of the bar split

A fifth sizing mode, **1-WHEEL %**, prices the bars in single-wheel bump rather than roll: a cap r on
each axle's bar against its springs (`rsAb ≤ 2r·rsSp`), with the budget the largest whose Balance Mode
split stays under it. Rally users had been buying wheel independence with negative AUTO offsets, in roll
units and with no readout of the exchange rate; the new line under the slider shows the roll share the
cap leaves beside each axle's one-wheel Hz ([PHYSICS.md](PHYSICS.md#arb-1-wheel-one-wheel-coupling)).
Codec: enum index 6 in id 15 and new id 126 `arbWheelMan`, the BASIC precedent, so `CODEC_VERSION`
stays 4.

To judge a budget the cap needs the split at any budget, so `computeTune`'s inline split moved into
`arbSplitOf`. Nothing else moved: `tests/fixtures/arb-golden.json` pins 2100 solves of the other
modes from the commit before, by printed tune and whole-tune hash. A hard sizing that forced the bars
into the springs' split was considered and rejected: it would fight every Balance Mode but EQUAL ROLL,
which gets exactly that split when chosen.

## Changed — ARB Stiffness AUTO aims at the chassis's natural roll, with an offset

AUTO used to give the bars 7% of the roll stiffness per degree the springs alone would roll at 1 g,
kept between 5% and 50%: a vague rule with nothing to turn. On the default car that was 7–20% from
3 Hz down to 1.75 Hz. It now aims at a roll target anchored to the chassis: its natural roll (equal
2.5 Hz springs, no bars, 1.39°/g on the default car) met halfway by the springs' own, moved by the
new **AUTO Offset** (−75…+50%, default 0). Stiffer springs get softer bars and softer springs
stiffer ones, the bars capped at half the roll stiffness. At 0% the default car gets 30/20/12/0/0%
at 1.75/2.0/2.2/2.5/3.0 Hz, so tunes near or above 2.5 Hz carry much less bar than before; STREET's
bars halve ([PRESETS.md](PRESETS.md)). Neither the reference nor the default is calibrated in game
yet ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

Old work keeps its bars: codec v4 adds id 125 `arbAutoOffset`, and a v1–v3 AUTO code, a stored
record below fe schema 3 or an old garage entry converts on load to the offset that prints what it
printed (`legacyAutoOffset`); the 7 %/° curve survives only for that (`legacyAutoShare`). Where the
springs depend on the share (Rear Hz MECH, CO-SOLVE) a converted tune can move one display step,
and NEUTRAL CANCEL on Rear Hz MECH further ([KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

One fix came with it: a physical-mode zero bar budget (AUTO at a low share in BeamNG) skipped
the Mech Balance Target growth the Forza modes got, so a target that needed bar left the bars at
zero. AUTO now grows from a zero budget too, which matters more now that AUTO reaches zero.

## Changed — sidebar keys: Enter moves on, ↑/↓ step like the wheel, Escape puts back

- **Enter** in a sidebar box committed and left focus nowhere. It now moves to the next box in
  the open sections (Shift+Enter back), skipping sliders, ⓘ and buttons, which Tab still visits;
  a phone keyboard's Enter key reads Next, then Done on the last box. MEASURE's readings already
  did this inside TUNE CHECK and are unchanged.
- **↑/↓** in a box used the browser's stepping: it changed only the text, by the input's `step`
  (0.01 on a two-decimal box), and nothing moved until blur. They now step by the slider's wheel
  step and commit each press, ×10 with Shift.
- **Escape** cancelled a typed draft and left. It now puts back the value the box had when it took
  focus, typed or stepped, and stays; a second Escape leaves. One that puts a value back doesn't
  also close the layout panel, as every Escape in a box did.
- **Focus** on a box was a 20%-white border, and on a slider nothing. Both are indigo now.

## Fixed — sidebar review: RESET by keyboard, cut-off choices, phone touch sizes

A review of the sidebar at desktop and phone widths found:

- **Enter on a section's RESET collapsed the section.** The header was a `role="button"` div whose
  Enter / Space handler called `preventDefault` and toggled, and RESET's keydown bubbled into it, so
  the click never fired. The header is now a row holding a real title button (`.stog-btn`,
  `aria-expanded`) and RESET beside it, and the row's click alone toggles.
- **Option buttons cut off on a 375 px phone** (`SHARE %` read `SHARE …`, `OFFROAD` too, by 1 px).
  `OptionSeg`'s `SEG_CH` assumed 7.6 px a character; where glyphs snap to whole pixels the 11 px
  mono renders at 8. It is 8 now.
- **Phone CSS that never applied.** `.tog`'s and `.tbtn`'s phone padding and a 62 px `.num` width sat
  before the base rules they overrode and lost on source order. They are gone (nothing changed on
  screen: only the min-heights ever applied), and phone overrides live in one block at the end of
  the sheet.
- **Touch and accessibility.** A 22 px slider thumb, 32 px jump chips and larger hit areas for the
  ⓘ, `= F` and slider reference labels on a phone; 16 px tyre-size boxes, which zoomed iOS at
  12 px; `aria-pressed` on every option button; a focusable DNA chip name; a 24 px hit area on the
  HOLD note's and DNA chip's ✕; a phone's first paint no longer the desktop layout; a name for
  the boxes and sliders whose label carries a DNA dot (Rebound ζ, Damping Bias, Exit, Entry and
  others had none, since only a plain-string label was passed on).
- **Wording.** The Weight glossary entry said changing Weight rescales CG Height, which it stopped
  doing; the SAG vs LOAD pointer named a VIS button that no longer exists; BEG's weight warning
  named Forza and its stat screen in BeamNG too.

## Changed — travel is measured from rest: static sag no longer counted twice

Ride height is the car at rest, with static sag already spent, but the model took sag off it again.
An axle bottomed when total sag from the unloaded spring reached the ride height (`rh/sag`), and
LANDING's travel was `0.88·rh − sag`: the default Horizon car's front bottomed at 1.6 g instead of
2.6 g and caught drops with 1.3 in of travel instead of 4.5 in, and a soft car could be graded
BOTTOMED sitting still. Bottom-out is now `1 + rh/sag` (`bottomGOf`, inverted by `hzOfBottomG`)
and travel is `0.88·rh` (`landingTravel`). SAG vs LOAD's lines start from rest at 1 g, its grades
are by bottom-out g (HIGH below 1.5, MED below 2.0), and the `⚠ SAG IN BUMP STOPS` readout went.
Stored BOTTOM G's and LANDING targets convert so the tune they printed stays put: codec v3 moved
them to ids 123/124 (64/84 retired, still read from v1/v2 codes), and stored `fe` carries
`schemaV: 2` (`migrateFeTargets`). EQUAL CATCH builds with a FRONT ride reference at the 10% floor
are one exception: one drop cannot hold both axles' bump, and the rear moves. A tall-ride drop
that converts past LANDING's 600% ceiling is the other: it clamps, and its bump softens.

## Changed — ride height is its own input, with a "not set" state

Ride Height F and R showed only under CHASSIS → CG Height Source RIDE HEIGHT, yet BOTTOM G's,
LANDING, EQUAL CATCH and RIDE BALANCE SHARED read them under either source, so a MANUAL CG left
those modes measuring travel from 130/120 mm defaults nobody had entered. The heights are now
always shown and start blank (`null`); every mode that needs them is greyed until both are entered
(`hasRideHeights`), and a stored one lies dormant, running as its plain fallback. The CG estimate
writes CG height only with both heights entered and no CG typed by hand (`cgEstWrites`). Stored
tunes migrate once per record (`schemaV`); share codes went to version 2, where an absent id 65/66
means not set, while version 1 codes still read 130/120 mm. No physics change.

## Changed — LANDING's height is compression in distance, not % of travel

LANDING plotted each axle as a share of its own travel to the bump stops, one line at 100% for
both. That scale was the model's derived figure, ride height less the bump-stop zone less static
sag, and sag goes as 1/Hz²: at 130 mm of ride height 100% was 75 mm at 2.5 Hz and 4 mm at 1.5 Hz, so
a spring change re-scaled the chart under the trace, and front and rear sat on different rulers on
one plot. The height is now compression from rest in the CHASSIS length unit, one scale for both,
with labelled ticks (`landingTicksOf`) and a bump-stop line per axle at its own travel. The readout
gives the peak and travel as lengths before the %, and a line shows each axle's static sag, the term
that sets the travel. Display only: the peaks, the verdict and every solve are unchanged.

## Changed — VISUALS explained in a guide of its own

The tier guides explained VISUALS in passing: INT's VISUALS and ARB Bias & Visuals steps and PRO's
Load Transfer step, a sentence or two per group, too little to read a chart by and too much for a
tour of the whole app. VISUALS now has its own guide, opened from its header's ? GUIDE: a card per
question and per chart, each lighting that part on the reader's own tune, skipping what isn't on
screen (`need`). The tier guides point to it: INT's VISUALS step lights the ? GUIDE, ARB Bias &
Visuals became ARB Bias, and Load Transfer became Where the Grip Goes. The steps were retitled, not
removed, so stored progress (by title, falling back to the unchanged index) still resumes on them,
and `TUT_V1_TITLES` carries the new titles, so a `_v1` migration lands there too.
The design is `docs/superpowers/specs/2026-12-04-visuals-guide-design.md`.

## Changed — VISUALS grouped by tuning question, with answer lines

VISUALS was seven groups, one per mechanism (RIDE · ROLL · DAMPING, DYNAMICS, SAG vs LOAD,
ALIGNMENT, LOAD TRANSFER, GRIP USE, plus DNA MATCH), opened by the sidebar section being edited.
You saw the part you were changing (a dot moving on the ARB track), not what the change did: the
balance and the grip it moved sat in other groups or in the balance bar, and nothing stated a
conclusion. It is now six questions: WHICH WAY WILL IT LEAN?, WHERE IS THE GRIP GOING?, HOW DOES IT
RIDE AND SETTLE?, WILL IT BOTTOM OUT?, IS THE TYRE FLAT ON THE ROAD?, and DNA MATCH. Each header
states its answer (`NEUTRAL`, `ENTRY · REAR FIRST · F 12% SPARE`, `SETTLES 0.71 S`, …), read through
a helper from the figure the chart or bar beside it already shows, so the two cannot disagree.
Sections open the questions their controls change: ANTI-ROLL BARS opens lean and grip.

Every chart moved unchanged except LANDING, which left DYNAMICS' view toggle for WILL IT BOTTOM
OUT?, and WILL IT BOTTOM OUT? stays visible without ride heights, saying where to turn them on,
where SAG vs LOAD used to vanish. The old groups' folded summaries went with their headers; every
figure in them is still printed in its chart.

The group and part hide ids moved to `visuals.q.*` and the old ones are retired, not reused: a
reused `visuals.ride` would have silently changed what a saved layout hides. Layouts (stored or
imported) map them through `migrateVisHidden` before `repairLayout` drops unknown ids, a hidden old
group becoming its charts' new ids rather than a new group, since no new group holds the same set.
Pins carry over once through `repairVisUI`, which marks the stored value `v: 2`: `visRide` and
`visGrip` are both old and new keys, and without the mark a new ride pin would be mapped to lean and
ride again on every load. The design is `docs/superpowers/specs/2026-12-04-visuals-rebuild-design.md`.

Two presentation fixes rode along. The tracks' zone bands were drawn at opacity 0.28, so SOFT, ROAD,
FIRM and RACE blurred together on the dark card; they are now solid, each colour mixed toward the
card by `VIS_BAND_MIX` (`mixHex`). And ROLL SPLIT's footer printed NAT and the target as bare rear
fractions (`nat 0.52`) under a header that prints the divide as `F 48 · R 52`; both now use the
header's form (`splitFR`), so a tick and the divide read in the same units.

LANDING's drop outside BUMP MODE → LANDING is now measured on the printed bump ζ and Hz the peaks
are drawn from, not the requested anchor on the pre-snap Hz. The old figure put the ride-reference
axle a click's rounding past the line (101% on BeamNG's default car); as LANDING's own toggle view
that was a ⚠ few saw, but as WILL IT BOTTOM OUT?'s answer it turned a fresh car amber. Hidden lists
read from the pre-layouts `suspos_hidden_v1` migrate their retired VISUALS ids too: `repairHidden`
filtered them out before `repairLayout`'s migration could see them.

## Fixed — LOAD TRANSFER printed every imperial load about 4.9× low

LOAD TRANSFER's figures are kg from `loadTransferOf`. In lb they went through `dispMass`, which
divided by `KG_TO_LB` where it should multiply, so a 3200 lb car at 52% front read 171 lb a front
corner instead of 832. Wheel loads, XFER, SPR+ARB, GEOMETRY, OUT / IN and the FORE-AFT axle loads
were all off by the same 2.2046² ≈ 4.86. Metric was right, and so were the shares (FRONT TAKES, % F)
and the bar lengths, which are ratios of the same wrong numbers. It went unnoticed because nothing
on the card is checked against the car's weight, which sits in another section.

The conversion is now `massText`, at module scope beside the other unit helpers so `tests.js` can
reach it. MEASURE's step 2, which had its own correct copy, uses it too, so there is one place a kg
figure becomes lb text. `tests.js` checks a front corner prints `weight × bias / 200` lb on every test
chassis, and fails on any line of `index.html` that divides by `KG_TO_LB` and then prints `lb`.

## Fixed — the other mode switches moved the tune they seeded from

After the BUMP MODE seeds, a sweep of every button that seeds a control. Each rounded its seed to
the slider's step, and the printed output sits on 0.1-click and whole-lb/in steps, so on a grid of
144 tunes the switch moved a printed value in:

| Switch | Rounded to | Moved |
|---|---|---|
| ARB AUTO → SHARE % | whole % | 132 |
| ARB AUTO → BASIC | whole % | 129 |
| ARB AUTO → ROLL ° | 0.01° | 120 |
| Ride Balance MECH → MULTIPLIER, by a tier drop below PRO or CANCEL / NEUTRAL | 0.01 | 120 |
| Rebound Mode CHARACTER → SETTLE TIME | 0.01 s | 112 |
| Rebound Mode SETTLE TIME → CHARACTER | 0.1% | 12 |
| Ride Balance → INDEPENDENT | 0.001 Hz | 6 |

The MULTIPLIER button itself already used `holdHzMult`'s 0.0001 grid, which the tier drop and
CANCEL paths had not picked up. Even that grid moved a bar under NEUTRAL (8.6 → 8.5), and it
un-clamped a rear MECH had put on `HZ_MAX`: ×1.83333 → ×1.8333, 5.5 → 5.4999 Hz, a pound off the
spring.

Every one of these buttons now goes through `switchSeed`. A seed keeps the fewest decimals, from
the slider's own step up to six, for which the tune solved with it prints the same springs, bars
and dampers (`holdSeed`). Most read at the step or one past it; a few need five or six. The
derived axle on a band stop rounds outward (`hzStopDir`). The ARB modes also changed source: they
read the roll or share the bars gave, after click rounding, and BASIC's comment called its seed
"approximate on purpose". Re-solving from that re-rounded a pair on a 0.05-click tie the other way
(rear 9.9 → 9.8) even with the value unrounded. They now read the budget the split was solved
against, `computeTune`'s new `arbBudget`, so the new mode re-solves the same pair. Clicking the
mode already selected seeds nothing, as with BUMP MODE: re-clicking ROLL ° used to overwrite the
target with the roll the bars reached.

`tests.js` runs each switch across games, balance modes, ride references and Stiffness Modes and
requires every printed value back. The cases that still move are structural, and recorded in
KNOWN_ISSUES.md: a seed past its slider's range, ζ above 100% into SETTLE TIME, the ARB modes from
MAN or under Ride Balance MECH / CO-SOLVE, MECH with a bar pinned, and INDEPENDENT under MECH on
both.

## Fixed — a VISUALS audit: ζ tracks, the LANDING view's drop, SAG's outside line

An audit of every VISUALS group against the output cards, after a report that the LANDING view
measured the same quantised bump differently in each BUMP MODE.

**REBOUND ζ / BUMP ζ read the request, not the tune.** `VisSuspTracks` took `physics.zetaF` and
friends, feelToPhysics' figures before CO-SOLVE's re-solve, BeamNG's spring snap and the scale into
the click range, while DYNAMICS and the DAMPERS table read `tune.*`, worked back from the clicks. At
200% rebound the tracks read 200 / 200 beside a card whose scaled clicks give 161 / 162. They read
`tune.*` now, and CROSSED takes the table's 0.5-point margin.

**The LANDING view measured against a stale drop.** Outside BUMP MODE → LANDING it used the stored
`landingPct`: 75% on a fresh tune, whatever the bump. Entering LANDING re-seeded it (to 14% on the
default car), so the same clicks read F 230% / R 129% in RATIO and 100% / 56% after one visit to
LANDING. Outside LANDING the view now uses the drop the bump catches, `landingSeedPct`, the figure
entering LANDING seeds, so it depends only on the dampers.

**Switching into LANDING moved the tune a click.** `clampLandingPct` rounded to whole percent, and
at 14% of ride height one percent is 7% of the drop: bump went 4.4 / 4.9 → 4.3 / 4.8, and back in
RATIO Bump Ratio re-seeded 56 → 55. The seed also read the pre-CO-SOLVE rear Hz the solve doesn't
use. `landingSeedPct` reads the solve's Hz and keeps five decimals; `clampLandingPct` clamps without
rounding (the slider still steps whole). `tests.js` round-trips RATIO → LANDING across balance
modes, ride references, CO-SOLVE and both games and requires identical clicks; a seed at the 10%
floor is the one case it can't hold, recorded in KNOWN_ISSUES.md.

**SAG vs LOAD's outside-wheel line was ~60% too steep.** It divided the axle's whole lateral load
transfer by the spring-only wheel rate, but the bar's share and the roll-centre share never pass
through the spring. It is the body roll's `rollDeg × track / 2` now: on the default car 26 mm per g
at the front instead of 43, outside ≈1.85 g instead of ≈1.1 g. The docs' "the outside line usually
bottoms first" went with it; on the default car the vertical one does.

**SAG vs LOAD, smaller.** It required both tyre sizes to parse though it reads neither, a gate
inherited from the ride-height CG estimate it arrived with; it needs RIDE HEIGHT → CG only now, as
the LANDING view does. Its risk tags showed only while open, against VISUALS.md, and in the axle's
colour, dropping the risk colours `riskOf` worked out: `F {risk} · R {risk}` shows open or
collapsed, each risk in its own colour, and MED's yellow is `C_CAUTION` instead of a stray hex.

The LANDING view's F / R legend sat on its BUMP STOPS label whenever the peaks were near 100%: inside
LANDING always, and now outside it too. It moves beside the label in that case.

**Switching RATIO → INDEPENDENT moved a click too, in about a quarter of switches.** The INDEPENDENT
button read one axle's bump back (the ride-reference axle, SHARED's midpoint) and rounded it to
whole percent: 114 of 432 switches tested moved a bump click, the default car's rear 4.9 → 4.8.
RATIO's seed rounded Bump Ratio the same way, and from LANDING both read feelToPhysics' pre-CO-SOLVE
anchor rather than the one computeTune re-solved. Both buttons now seed from `bumpAnchorOf`, the
anchor the solve split, kept to 0.001 (`seedKeep`), and clicking the mode already on seeds nothing.
`tests.js` runs RATIO → INDEPENDENT → LANDING → RATIO → … chains, 840 of them, and requires every
click back. What still moves is recorded in KNOWN_ISSUES.md: seeds past a slider's range, and
SYNC / HYBRID with a rebound at the settle split's 100% cap.

## Added — CYCLE 2 on the DYNAMICS chart, instead of a rebound + bump sum

A rebound + bump sum ("cycle ζ", Σ) was proposed as a readout of how hard an axle damps
over a whole cycle, with a ONE CYCLE tick at Σ 100. It was dropped, because the decay
doesn't follow the sum. Each half-cycle of the DYNAMICS trace is one stroke from rest and
keeps `exp(−πζ/√(1−ζ²))` of its height, so a cycle keeps the two strokes' shares
multiplied, and at a fixed sum the split moves it:

| Rebound / bump | Σ | Left after one cycle |
|---|---|---|
| 50 / 50 | 100 | 2.7% |
| 70 / 30 | 100 | 1.7% |
| 80 / 20 | 100 | 0.8% |
| 70 / 39 (default) | 109 | 1.2% |

A tick at Σ 100 would claim one behaviour for three different decays. The chart shows
the result instead: `CYCLE 2 · F x% · R y%` under the RIDE trace, from `cycleResidual`
(`NO RETURN` when a stroke is at or past critical). It is the closed form, not read off
the trace, whose 300-step Euler reads that peak low. `bump-zeta`'s glossary line that the
body sees "roughly their mean" now says the strokes multiply; the damper table's mean
tooltip stays, labelled as a rough figure. Display only: no value, solve or save changed.

## Changed — SPRING SPLITS fit the tyre as a range, and say where an untaken split should land

The tyre fit was least squares over `T`, with the natural anchor clamped to ±0.005 of the typed
NAT BAL. It treated NAT BAL's rounding as an interval but the splits' as points. With one split, a
band of tyres fits both readings exactly, and the fit returned whichever end of the band kept the
anchor on the typed value: 5.12 Hz for the motivating 0.58, whose band runs 4.22–6.01. The fit is
now a posterior: every reading an interval, softened by `TYRE_FIT_SLACK`, times a weak log-normal
prior around `TYRE_HZ` (`TYRE_HZ_PRIOR_SD`). It reports a 1σ and a range, and the one-split case
lands at 4.98. Mirrored pairs move by hundredths of a Hz. The anchor stays least squares: the
middle of the windows, tried first, tipped the Ultima's step-2 fit from 370/395 to a single 361
with residuals eight times larger. The Ultima now refits to 369/394.

The seed beside an untaken split was one tyre's answer (3.94 Hz) presented as the expected
reading, so a first split 0.03 off it looked like a typo when it was the information being
measured. The row now shows the range any plausible tyre gives, a read row outside it is CHECK,
and a line under the rows says how tightly their Hz would pin the tyre, live as the boxes move.
IN USE prints the fitted tyre's 1σ, except when the readings disagree: the posterior then
collapses onto the least-bad tyre and showed "± 0.00 Hz", which read as precision.

## Changed — change marks are a layout setting, and say "was" on a phone

The round rules for the output's changed-value marks were fixed in code, and the old value lived
only in a hover tooltip, which a touch screen never shows. A layout's CHANGE MARKS (TUNE tab) now
pick what ends a round (TIMER + WINDOW, the old behaviour and the default; TIMER; WINDOW; LAST
EDIT, the behaviour before rounds; OFF), its times, and the "WAS" READOUT. Its AUTO draws `was …`
in the row on a touch screen and keeps the tooltip with a mouse.

## Changed — output marks show the whole round of edits, not the last one

The blue left edge on output rows marked only what the latest edit moved, and "was" named the
value one edit back. A slider drag is dozens of edits, so after a drag the marks showed the last
tick's rows, and after moving two sliders only the second one's. Rows now compare against the
value they showed when the round began, so a value dragged away and back is no longer marked.
A round closes a minute after its last edit or window switch, or two minutes if you are in
another window: typing a full tune into the game can take over a minute, and a set of test laps
usually takes longer than two, so each lap cycle is one round. Its marks clear a minute later; the
clearing waits while the window is unfocused. A timer alone cleared the marks
while you were in the game copying them, and closing the round the moment the window lost focus
split a round on any quick look at another window, and never cleared on a phone beside the
screen, which never loses focus.

## Changed — the Balance Guide shows PHASE TARGET in every mode

PHASE TARGET's row and violet marker appeared only with Balance Target set to PHASE, so there was
no way to see where PHASE would aim before switching to it. They now show in every mode, read at
the current brake bias, drive split and EXIT Load. Only the solve stays PHASE-gated: the phase
inputs still reach `solveTune` only through `phaseInLive`, so brake and diff edits in other modes
re-run nothing but the guide's own `phaseNeutralOf`. Being a marker, PHASE TARGET also counts
toward the strip's zoom window in every mode now.

## Changed — MEASURE step 2's boxes enter their prediction on focus

Step 2's reading boxes used to fill in the predicted value on focus without saving it, under the
rule that a seeded box commits only once edited. Once a reading or two are in, the rest usually
match the prediction, so every row still needed a retype of the number it already showed.
Focusing a step-2 box now enters its prediction, whether by click or by Enter's hand-off from the
row above. Typing over it commits as before, and Escape in the box unsets it again (NumBox's
`seedOnFocus`). NAT BAL and the splits keep the edited-only rule.

## Fixed — switching to the game mid-entry committed a half-typed number

NumBox commits on blur, and switching to another window blurs the focused box. A reading half-typed
when you switched to the game to look again went in as typed so far: `0.` read as 0 and was clamped
to the box's minimum. In MEASURE that refitted (and, with MEASURED in use, stored) a scale from it.
Coming back, the browser refocuses the box, which reset it to the stored value, so the typed part
was gone too. A blur with `document.hasFocus()` false and the box still the page's active element
is a window switch. The draft is now kept, and it commits on the next real blur.

## Fixed — two number boxes could steal focus from each other forever

Every NumBox selects its text one frame after it gets focus, so a click's own caret placement
doesn't undo it. In Chromium `select()` on an input that is not focused *focuses* it, which fires
NumBox's onFocus and queues another select. Two boxes that took focus within one frame each
queued one. Usually that was focus coming back to a box when you returned to the browser from the
game, and a click on another box arriving with it. From then on the two pulled focus back and
forth every frame. The box looked selected, but typing kept only the first key, the wheel did
nothing, and only the spinner arrows still worked. It survived blur and lasted until a reload.
A user's event trace caught it in MEASURE (Split 1 front Hz against NAT BAL's reading), but any
pair of boxes could do it. The deferred select now runs only if its box still has focus.

**Do not reintroduce:** any deferred `select()` or `focus()` that runs without checking it still
owns focus.

## Changed — MEASURE NAT BAL is one table, and MEASURED follows its readings

Step 1 had grown three layouts for three readings taken the same way: a transposed springs
table with a separate Measure Hz field for NAT BAL, a second grid for SPRING SPLITS, and inside
the card phases numbered 1–3 under a card numbered 1. Every reading is now a row: NAT BAL's
one Hz box across both axles is Measure Hz, the splits sit under it with a Hz box per axle,
rates under each Hz and a status under each reading, then one IN USE block with the natural and
the tyre. Step 2 says it is optional, the intro names only what the game has (BeamNG has one
reading), and Enter walks every reading box down the tab — NAT BAL, the splits, step 2 — where it
used to skip the splits. Enter's focus hand-off also needed NumBox to pass `onEnter` its input,
since the box has blurred by then.

A moved Hz no longer clears or warns twice. Moving a split's Hz used to clear its reading (one
mouse-wheel notch on a focused box threw it away), and moving Measure Hz after NAT BAL printed a
paragraph in each step. Now the row reads RETAKE and its reading, stored with the Hz it was taken
at, stays in use until a new one is typed.

Once MEASURED is in use, editing a step-2 reading or a split now refits and stores the scale at
once. Before, the fewest-spring-changes order in the game (NAT BAL, step 2 on the same springs,
then the splits) always ended on an amber RE-MEASURE and a "tap MEASURED again" line. It still
waits for the tap when the window opens on readings that now fit differently. Refitting on each
edit exposed that `fitArbScalesStable` depended on the scale the car was already on: the Ultima's
readings gave 375 typed in one order and 374 in another. Its first pass now starts from the
default scale.

## Fixed — MEASURE's anchor ignored the bars every reading is taken with

Every MEASURE reading is taken with the bars at 1, Forza's floor. `displayNatOffsetOf` anchored
the display on step 1's springs with the bars at 0, so the model could not reproduce a reading on
the setup it was taken on. The step-2 probe model shared the anchor, and SPRING SPLITS' first fit
left the bars out of its split readings too. On heavier cars the click is a small part of the
roll stiffness and it hid in the rounding. On a 1747 lb Ultima (MEAS. NAT BAL 0.63 at 2.26 Hz) it
did not. The anchor was 0.0014 low, the front-stiff split moved by 0.005, and no tyre and natural
fitted every reading. The game showed 0.71 at bars 1/27.6 on its tune, where the model said 0.703
and showed TGT 0.7028 as "0.70". `natAnchorRsOf` now puts `MEASURE_BAR_CLICKS` (1) on each axle
at the car's click scale, for the offset, the probes (at the candidate scales), the split fit and
the unmeasured `natDisplayModelOf`. Step 2 fits the scale and the tyre together
(`fitArbScalesStable`). Refitted, the Ultima reads 0.699 at 1/20.4 and 0.705 at 1/27.6, matching
the game. Its PHASE target, a grip-model split, now displays as 0.7056, so the solve stays at
about 1/29. What changed is that the target's readout now says what the game will show; a MANUAL
0.70 target solves 1/21.7. Every measured car's display moves by about 0.001–0.002 toward its own
readings, and a scale measured before this is best refitted. `TYRE_HZ` refits to the same 3.94.
The NAT BAL reproduction test was ±0.004, loose enough to pass the bias; it is now exact.

## Changed — a car can measure its own tyre stiffness (SPRING SPLITS)

A shared build on 315/360 tyres (MEAS. NAT BAL 0.51 at 3.5 Hz, ARB scale 747) solved to 41.3/4.5
bars for a 0.51 target, and the game needed 54.7/4.5. On the tune's own springs (3.19/3.94 Hz) at
bars 1/1 the game read 0.58 where the model said 0.567, so the springs part of the display was
off, not the click scale. The tyre-in-series term's `TYRE_HZ` (3.94) is one value for every car.
This car's two readings fit only a 4.2–5.5 Hz tyre. A global change was rejected because the
three-car calibration still prefers 3.94 and the Scirocco gets worse as the tyre stiffens. Instead
MEASURE NAT BAL's step 1 gained optional **SPRING SPLITS**: two readings at bars 1/1 with the
springs split front/rear, at a front and rear Hz set per car, defaulting to a mirrored 2.5/4.5
pair. `tyreFitOf` fits the car's tyre Hz and a natural refined within the reading's own rounding,
jointly, and `displayRsBalance` and `measuredNatBalOf` use both. The readings travel in share
codes (ids 116–121), not the fit. A measured ARB scale records the tyre it was fitted on (id 122)
and reads RE-MEASURE when the tyre moves. About 5 of the 13 missing clicks came from the natural's
2-decimal rounding alone, which is why the fit refines the natural rather than taking the typed
reading as exact. See [PHYSICS.md](PHYSICS.md#per-car-tyre-stiffness-spring-splits).

## Changed — a pinned VISUALS group opens and closes only from its header

PIN kept a group from being closed by a section collapsing, but opening a section still reopened
a pinned group collapsed by hand, and VISUALS reappearing forced every pin open again. A pin now
takes the group out of the section tracking altogether: only its own header opens or closes it.
`open` is session-only, so pins open the first time VISUALS appears in a session
(`visPinsSeeded`) and are not touched again.

## Changed — each tier's output figures are pitched to the tier

BEG's output carried nearly every figure INT and PRO show (roll shares, settle times, dynamic
camber, caster's steer camber, `acts like`), while leaving out the front's Hz and rebound ζ
whenever they repeated a slider, which at BEG they always do. So BEG read as busy and still hid
the two numbers worth learning first. AUTO is now per tier: an `OUT_FIGS` entry's `auto` is that
tier's default ahead of the kind rule. BEG always shows Hz on both springs, the rear's `R/F ×`
ratio, rebound ζ and bump `% of reb` (with bump ζ, which it already showed), and drops the
rest of the detail. INT drops the per-row roll shares, bump settle time and caster's steer camber,
which PRO keeps, so INT is a step under PRO. The layout panel tags such a figure
`off in AUTO · PRO shows it`, which both explains the gap and points at the next tier.

It was done in the figure table rather than by seeding a default INT layout, because a seeded
layout would reach only new installs: everyone with a stored layout would keep the old output.
A layout's ON / OFF still overrides it. The BEG guide's Reading the Results step now names Hz and
ζ as its example figures instead of settle time, which BEG no longer shows. Display only: no
value, code or save changed.

## Added — a LANDING view on the DYNAMICS chart, with its first stroke drawn exactly

VISUALS graded bump ζ but never showed bump's job: the DYNAMICS trace starts displaced, so its
first stroke is rebound and bump only touched the overshoot. DYNAMICS now has RIDE / ROLL /
LANDING. LANDING drops the car the stored LANDING height, so each axle's first stroke is bump,
drawn against the bump-stop line with its peak as a % of travel (`landingPeakOf`, defined from
`landingCatchDrop`, so it can't drift from the LANDING solve or the Catch row).

The first stroke is not integrated. Drawn with `computeOscillation`'s fixed-step Euler, a short,
stiff, well-damped stroke peaked several percent low (worst at high Hz and high bump ζ), enough to
put a ring on the wrong side of the line the view exists to judge. So the stroke up to the peak
is the closed form behind `peakCompressionFactor`, and from the peak on the trace is
`computeOscillation`'s own (it starts displaced at rest, exactly the state at the peak), scaled.
`computeOscillation` itself is unchanged, since settle MEAS reads it.

The view uses the stored drop, as agreed: outside BUMP MODE → LANDING it says the drop is
LANDING's as last set there, since entering LANDING re-seeds it. It needs RIDE HEIGHT → CG, and
shows an absent note without it.

## Changed — intent lines reach the sub-modes, the AUTO / MANUAL switches and Spring Share

After #44, lines were asked for on ARB NEUTRAL's methods and on CO-SOLVE's Spring Share. The same
reasoning covers the selectors beside them: Split Direction (WEIGHT / CHASSIS) is Neutral Method's
twin, and Alignment Mode, BRAKES' RACE / STOCK, PRO's Differential Mode and CG Height Source are
AUTO-or-your-own-numbers choices whose names don't say when you'd leave the default. Each is a
`MODE_INTENT` entry and nothing more, since `OptionSeg` already draws the line. STOCK's line is
game-neutral because the toggle shows in BeamNG too, and CG MANUAL's says what it costs: the ride
heights go, and BOTTOM G's and LANDING with them. Spring Share is an AUTO button over a slider, not
an `OptionSeg`, so it has its own two-line table (`SPRING_SHARE_INTENT`) drawn under the slider and
not dimmed with it; its ⓘ dropped "AUTO is right for most builds", which the line now says.

## Changed — every mode selector says what its mode is for, and right = looser on every balance slider

Two pieces of tester feedback. First, BUMP MODE's intent line (#43) worked, and a tester asked for
the same on the brake modes. Every mode selector whose names don't say when you'd pick them now
shows one muted line for the choice picked: BRAKES Centre, ARB Stiffness and Balance Mode, RIDE
Stiffness and Ride Balance, Rebound Mode, Damping Balance Mode, Bump Mode, Bump Balance, and PRO's
Balance Target and Split Mode. `OptionSeg` draws them from one `MODE_INTENT` table keyed like
`HIDE_OPTS` (it already knew its control from the `Hide` around it), so no selector site carries its
own caption; BUMP MODE's hand-written one and `BUMP_MODE_INTENT` are gone. The ⓘ keeps the
mechanism. A layout's MODE NOTES switch (SIDEBAR tab, default on, stored as `modeNotes`) turns them
off; guides always show them.

Second, the same tester noticed the balance sliders' end words didn't match: STABLE / ROTATE on
Brake Bias, GRIP / ROTATE on diff EXIT, STABLE / LOOSE on ENTRY. The direction already agreed —
right is looser on every brake and drive slider — so only the right end's word changed, to LOOSE,
the Handling Balance headline's own word. EXIT keeps GRIP on the left, its hints saying left is
more stable with less wheelspin. The two ALIGNMENT toe sliders were the real outlier: Turn-in
(SHARP ↔ STABLE) and Rear stability (FREE ↔ PLANTED) had the looser end on the **left**. They are
now drawn mirrored, STABLE ↔ SHARP and PLANTED ↔ FREE; the stored offsets, the box's game value
and share codes are untouched. The garage chip BRAKES ROTATE reads BRAKES LOOSE (chips are worked
out on display, so old saves relabel), and the correction tips, glossary, guide steps and DNA
window say LOOSE too.

## Changed — the DAMPING ζ track is now REBOUND ζ and BUMP ζ

After the Bump ζ slider got bump's own bands, VISUALS still drew bump as a hollow dot on the one
DAMPING ζ track, over rebound's zones. So the default 39% bump read SPORT on the slider and BOUNCY
in VISUALS. The track is now two, one hideable part (`visuals.ride.damp`, unchanged, so layouts
carry over) on one 10–200% axis. REBOUND ζ keeps rebound's bands. BUMP ζ uses `BUMP_ZETA_ZONES`,
names each value's band in its row text (`39 SPORT`), and rings each axle's rebound, so bump
below rebound still reads across. The amber "bump above rebound" flag moved onto the bump row,
where it is a statement about bump. `BUMP_ZETA_ZONES`' FIRM now runs to 200 to span the track; the
Bump ζ slider clips it at 115, so the slider looks as it did. `VisTrack`'s `v2` second marker,
used only by the old track, is gone. Display only: no value, code or save changed.

## Changed — Bump ζ has its own bands, BUMP MODE says what each mode is for, and INT audits with LANDING

The Bump ζ slider used rebound's zones (`ZETA_ZONES`), which call 10–40% BOUNCY. That is the
range bump normally lives in, and the default bump (56% of 70% rebound ≈ 39%) sat in it. It
also marked a BUTTERWORTH point at 70%, which read as a bump target. It now draws
`BUMP_ZETA_ZONES`, bump's own rules of thumb: 10–20 COMFORT, 20–30 ROAD, 30–40 SPORT, 40–115
FIRM. It has no point. The text beside Bump ζ and Bump Ratio names that band instead of
rebound's FIRM / BUTTERWORTH, and keeps ⚠ OVERDAMPED above 100% and ⚠ CROSSED. Only words and
shading changed: every value, the solve, codes and saves are as before. A new `bump-zeta`
glossary entry explains the bands, and the Bump ζ ⓘ links to it. The DAMPING ζ track still
grades bump on rebound's bands (KNOWN_ISSUES.md).

BUMP MODE now shows one muted line under the selector, for the mode picked, saying what that
mode is for (`BUMP_MODE_INTENT`). The ⓘ keeps saying how it works.

The INT guide gains **Audit with LANDING** after Dampers (16 → 17 steps). It points at the
Catch row, which already reads the drop the current bump absorbs, and at LANDING, which opens on
that drop and works back from a target drop to the ζ it needs. It is in INT, not PRO, because
LANDING is an INT control and each guide covers only what its tier adds. A draft that read
"LANDING at 100%" as a fixed audit was not used. At a fixed %, the solved ζ depends only on
BOTTOM G's: about 95% for a 2 Hz road car and FLOOR for most track cars. That would have told
nearly every car its springs or its bump were wrong. RESUME is keyed by title, so saved
progress lands on the same step as before.

## Changed — Hz MODE is now Ride Balance

The RIDE control that derives the second axle's Hz (MULTIPLIER, FLAT RIDE, INDEPENDENT, SHARED,
MECH) is labelled **Ride Balance**, and every hint, glossary entry, guide step and warning that
named it says RIDE BALANCE. Only words changed. `rearHzMode`, the Layouts id `ride.hzMode`, and the
glossary ids `hz-mode` and `hz-multiplier` stay, so saves, share codes, layouts and `term=` links
read as before. The glossary entry says "formerly Hz MODE", so a search for the old name still
finds it. The PRO guide step Hz MODE MECH is now RIDE BALANCE MECH. A RESUME saved on the old
title falls back to its saved index, which is the same step, and `TUT_V1_TITLES` carries the new
title, so a v1 migration still lands there too.

The rename first missed three glossary entries (Mech Balance, CHASSIS and Output Warnings), the
README's PRO feature list and a few docs, which still said Hz MECH. They now say RIDE BALANCE
MECH. Only the two "formerly Hz MODE" notes keep the old name, on purpose.

## Changed — the phone INPUTS view shows springs and bars in the balance bar

While you edited on a phone, the balance bar's headline stayed in view and updated live, but the
spring and bar values a ride or ARB slider moves were only on TUNE. The bar now adds one row under
the headline there: SPR F / R and ARB F / R, in the game's own units (Forza springs in the UNITS
spring unit, Forza bars in clicks of the game's limit, amber past 88% as on the card, BeamNG in
N/m). It updates during a drag. It is drawn only where the stack is folded, so TUNE doesn't show
it twice, and it is part of the tap target that opens TUNE. It fits one line at 360 px in every
unit. All the places that print a spring or bar now share `springOutAx` / `arbOutAx`.

## Fixed — secondary text under 4.5:1

A contrast audit of every rendered text node against its real background found text below WCAG
AA's 4.5:1 that the earlier colour pass (below, "Text greys darker than `#64748b` are gone")
had not reached, and showed that pass's figures were off. `#64748b`, the old `T_FAINT`, is
4.2:1 on the base `#020617` and 3.75:1 on `#0f172a`. It had come back as about twenty literals,
in the glossary, the DNA window, sidebar notes and the warning summary. `T_MUTED` is not "5:1 on
every panel" either: it is 4.2:1 on a `#1e293b` fill. The worst offenders were outside the
tokens. `.tbtn`'s base colour `#6b7280` (4.2:1) set every header and toolbar button. The PRO
MECH BALANCE strip's F / R labels were `#1e293b` on `#0a0f1a` (1.3:1, effectively invisible).
The LOAD TRANSFER table's reference rows were dimmed with `opacity:0.55` (2.5:1).

`T_FAINT` is now `#72829a` (5.2:1 on `#020617`, 4.6:1 on `#0f172a`), and the literals,
`SLI_LBL_OFF`, `CAT_RAMP`'s first step, `.tbtn`, the Layout panel's `.lp-*` rules, the input
placeholder and the loading and error screens use that value. The FACTORY LOAD button's text on
its `#1e293b` fill is `#94a3b8`. The MECH BALANCE labels are `T_FAINT`, and the dimmed table rows
are `T_FAINT` by colour instead of opacity. `T_MUTED` and every meaning colour are unchanged. The
audit covered BEG, INT and PRO in Horizon and BeamNG, desktop and every phone view, every section
open, and every header button and menu item opened in turn. Only disabled controls and the
guide's 12% dimming of zones outside the step are left below the floor.

## Fixed — a strip of tune cards above the balance bar on the phone INPUTS view

Switching to INPUTS could leave a band of TUNE cards showing between the end of the inputs and
the balance bar. The inputs pane sits over the tune and stops `barH` above the bottom, and the
bar folds its stack in the same render that switches the tab; `barH` came only from a
ResizeObserver, whose update landed a frame later, so that frame drew the pane too short. A phone
did not always repaint the band away afterwards, and with every section collapsed nothing else in
the pane redrew it. The bar is now re-read in a layout effect before paint, and the tune and
VISUALS hide by `visibility` while INPUTS or GARAGE covers them, so there is nothing under a gap
to show and the hidden cards are out of the tab order.

## Changed — a jump-bar chip closes its section; no TUNE button in the desktop header

A chip only ever opened its section and went to it, so closing one meant finding its header. A
lit chip now closes its section, as the header does, and still brings the header under the bar so
a section closed from further down isn't left out of sight. MY CONTROLS' GO still only opens. The
desktop header's TUNE button did nothing at or above the VISUALS column width (it was disabled
there) and below it repeated VISUALS' own toggle, so it is gone: VISUALS, or **TUNE ›** in the
VISUALS view, goes back to the tune. The phone tab bar keeps TUNE, where it is one of four views.

## Changed — the guides: only what's new, BeamNG wording, and a Layouts guide

A pass after the header, phone, layouts, figures and HOLD changes found the guides naming things
that had gone: a section header's ↺ (now RESET, clicked twice), an "Output Toolbar" whose buttons
had moved under ⋯, a VISUALS "card" that is now a view with PIN. INT, which says it covers only
what's new, repeated four BEG steps, and nothing explained layouts, HOLD or the output figures.
BeamNG ran Forza's text word for word ("which Forza never shows", "the Mech Balance the game
shows"). BEG is now 12 steps (Getting Around maps the header; Reading the Results covers every
card), INT 16 (merged Chassis & Build, Differential, Garage & Sharing; new Reading the Figures and
Make It Yours) and PRO 14 (one calibration step, skipped in BeamNG; Tune Check alone). A step's
`bng` replaces its body in BeamNG. Layouts get a guide of their own from the LAYOUT panel's
? GUIDE, which runs over the open panel instead of hiding the reader's layout as the others do.
The RESUME prompt counted skipped steps, so a non-AWD car finished INT on "20 / 20" and was then
offered step 21; it now counts the steps the car runs. RESUME points saved on a removed step fall
back to its index, clamped.

## Changed — HOLD replaces PERSIST: each setting held on its own, shown or hidden

PERSIST was one switch per layout that held everything the layout hid, so keeping a value meant
hiding it and hiding meant keeping. HOLD is a toggle of its own beside hide, on any input section or
control that stores a setting (`held`, per layout): a setting can be shown, hidden, held or both.
The panel's rows, the on-page edit view and the section headers carry it; a held section's header
says HELD, a control held on its own wears a bar. The line after a load now warns when the load
changed the mode a held value is read under (`HOLD_DEPS`), and LOAD ALL applies the load's values
this once, one ↩ away from the held result. A layout with PERSIST on migrates to holding what it hid,
less its pins (which PERSIST left alone); HOLD ALL HIDDEN does the same in one step. See
[CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — the output's small figures show what the solver worked out

Each output row's smaller figures were fixed per mode, and the brighter one was the figure the
active mode set: Hz under MULTIPLIER, settle time under TIME SYNC. That read the sidebar back. Each
figure now has a kind for the modes in use (set, solved or info, `OUT_FIGS`), and AUTO shows the
solved and info ones and leaves out the set ones, so a card shows the consequences of the settings:
front Hz under BOTTOM G's, the rear ÷ front ratio under FLAT RIDE, bump as a share of rebound under
BUMP ζ. New figures: that ratio, bump ÷ rebound, bump settle time in every mode, static sag and
LANDING catch (off in AUTO), PRO's GRIP bias beside REC; and, under each Forza card in INT and PRO,
its balance effect by phase and the front share of all roll stiffness. A layout can set any figure
ON or OFF (TUNE → FIGURES). BRAKES' ENTRY BRK moved from the row to that line. See
[CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — layouts order the output panel

The output cards were in one fixed order. A layout now orders them per family of games: Forza's six
cards one by one, BeamNG's grid by whole rows (brakes and diffs, suspension, alignment) so each
front card stays beside its rear one. Set from the layout panel's TUNE tab; guides see the default
order. See [CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — layouts hide single choices in a selector, and pieces of VISUALS groups

Hiding went down to a whole control, so a mode never used (MECH or CO-SOLVE in Balance Mode, LANDING
in Bump Mode) stayed on every screen. A layout can now hide single choices (`HIDE_OPTS`, ids
`control:value`): the selector closes up around the rest, and the one selected always stays,
dashed, so a selector never shows nothing picked. VISUALS went down to a group; the roll split and
each RIDE · ROLL · DAMPING track, ALIGNMENT's two charts, LOAD TRANSFER's diagram and tables and
GRIP USE's notes now hide on their own, and ALIGNMENT can be hidden as a group. See
[CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — MY CONTROLS: pin any sidebar control into a section of your own

Reaching three controls in three sections meant opening all three. ☆ on any sidebar control (in
the layout panel, or on the page while editing) now pins it to MY CONTROLS, a section the layout
orders like any other. The control is still built by its home section and drawn in MY CONTROLS,
so it behaves exactly as at home; its home section stays mounted out of sight, which also lets a
layout hide a whole section and keep one control of it. The home section says "★ n in MY
CONTROLS" with GO. PERSIST doesn't hold a pinned control, and a hidden section whose only
changes are pinned leaves no stub. See [CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — layouts set the sidebar's section order, start-open sections and jump chips

The sidebar's sections were always in one order, all started collapsed, and every one had a jump
chip. A layout now holds all three: the panel's SIDEBAR tab reorders sections by dragging ⠿ or
with ↑ ↓ (RESET ORDER puts them back), and ticks START OPEN and JUMP CHIP per section. The
sidebar is drawn from the layout's order, so the keyboard follows it too; guides still see the
default order. See [CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — layouts: named, per game, edited from a panel

The edit view kept one hidden list per tier and one PERSIST switch, and could hide only what was
on screen, so a control of another mode (Target Roll Angle under ROLL °, the MANUAL diff locks)
meant selecting that mode first. Hidden lists are now **layouts**: named, saved on the device,
each with its own PERSIST, and each tier picks one per game, so BeamNG can hide its own things.
A layout panel (LAYOUT… under ⋯, or ✎ on the jump bar) lists every part of this tier and game,
other modes' included, as ticks, and manages the layouts: rename, duplicate, delete, new, export
to a file and import. EDIT ON PAGE keeps the click-to-hide view. The first load turns the old
INT and PRO lists into layouts named INT and PRO, with PERSIST as it was; the old keys stay,
read only. See [CODE_MAP.md](CODE_MAP.md#layouts-the-layout-panel-and-the-on-page-edit-view).

## Changed — sidebar: section jump bar; SECTIONS row moved into ⋯

INT and PRO had a SECTIONS row at the top of the sidebar (EDIT, −, + and a hidden / PERSIST
count) and no way to reach a section but scrolling to it. A sticky row of section chips now
takes that place: a chip opens its section and scrolls it to the top, and open sections are lit.
EDIT LAYOUT…, COLLAPSE and EXPAND moved under SECTIONS in the header's ⋯, and the hidden count and
PERSIST status moved into EDIT LAYOUT's note there. EDIT LAYOUT opens the sidebar first (the
INPUTS view on a phone), and reads ✓ DONE EDITING while the edit view is on. See
[CODE_MAP.md](CODE_MAP.md#section-jump-bar).

## Changed — phone layout: bottom tab bar, inputs as a full view

Phones had a two-row header (☰, VIS, ? / TERMS / GitHub / GARAGE, then BEG / INT / PRO), a
sidebar that opened as an 88%-wide drawer over the tune with UNITS, the game and the
⟲ ↩ ↪ DNA CHECK SHARE toolbar at its top, and a garage overlay — about 240 px of chrome
before the first section, and the game was out of sight whenever the drawer was shut. Now a
48 px header holds SUSP.OS, the game · level chip, ↩ ↪ and ⋯ (SHARE, DNA, CHECK, RESET and
help, with the update dot), and a bottom tab bar picks one full-screen view: INPUTS, VISUALS,
TUNE or GARAGE. The views are read off the existing sidebar / garage / VISUALS flags, so the
guides needed no new step data; each view keeps its scroll position. The balance summary stays
in sight under INPUTS, and a tap on it opens TUNE. The tab bar steps aside while a text field
has focus. See [CODE_MAP.md](CODE_MAP.md#phone-views).

## Changed — desktop header: one row grouped by job

The desktop header mixed setup, navigation, tune actions and help across two rows below 1040 px
(`headerCompact` moved units, game and tiers between header row 1, header row 2 and the top of
the sidebar), and the tune's actions sat in a sidebar toolbar that vanished with the sidebar.
From 768 px it is now one row: SUSP.OS, an INPUTS · VISUALS · TUNE switch, a game · level chip
whose menu holds the game, the tier and UNITS, the tune's actions (↩ ↪ SHARE, and ⋯ with DNA,
CHECK and RESET, so RESET no longer sits beside undo), a ? menu (guide, glossary, source or the
update notice, with a dot), and GARAGE. The action group keeps the `zone-toolbar` id and `tb.*`
spot ids, so guides need no new ids; one that spotlights DNA, CHECK or RESET opens ⋯. Phones keep
their header until their own redesign. `headerCompact` and its three gate sites are gone. See
[CODE_MAP.md](CODE_MAP.md#header-layout).

## Changed — VISUALS polish: GRIP USE per axle, LOAD TRANSFER bars, SAG labels, phase repeats

- **GRIP USE** drew four wheels, but the model gives one share per axle, so left and right always
  printed the same figure. It is two axle meters now, filling toward an amber limit band, with the
  braking or drive share hatched and the inner-wheel lift as a tag. Its MID / ENTRY / EXIT tabs, and
  DYNAMICS' RIDE / ROLL, moved from the header into the group body: in the header they clipped.
- **LOAD TRANSFER** shaded its wheels the way GRIP USE did, so the two read alike while meaning
  pounds and percent. Its wheels now carry bars whose length is the load, with the unit captioned.
- **ENTRY / EXIT.** The bar's PRO phase line ends in `excl. pitch` with the reason as a tooltip, and
  GRIP USE's note says which figure is for what. No physics changed.
- **Phase totals shown twice.** With CONTRIBUTIONS open, the bar's ENTRY / MID / EXIT line repeated
  the panel's headings right under them; it hides while the panel is open, and on a phone the bar
  stack folds so the panel gets the height (not during a guide, whose bar steps need it).
- **SAG vs LOAD**'s four margin values collided (front beside rear, and the top ride height under
  the axis label). They print under the chart now; the margin keeps `0` and the unit.
- **Rounding.** A report of a 6-decimal Bottom-Out box did not reproduce: the box rounds to 0.001
  and every VISUALS readout to two places or fewer, in Forza and BeamNG. The box keeps 0.001 for the
  reason in [KNOWN_ISSUES.md](KNOWN_ISSUES.md) (an input that rounds can show two targets alike that
  export different springs).

## Changed — VISUALS moved out of the sidebar into its own column / view

VISUALS was a collapsible footer pinned under the input sections, capped at 38vh (30vh on a
phone) with one group open at a time. The sidebar was too narrow for it (GRIP USE's phase
tabs clipped), opening it shrank the inputs' scroll area and moved what was on screen, and on
a phone it took a third of the drawer, so it hid itself while a field had focus (`sbTyping`).

Now the header's VIS, beside the sidebar's ☰, opens it as a docked column between the inputs and the output at 1200 px
and up, or as a view that swaps with the tune cards below that, with the balance bar kept
under it (on a phone the inputs drawer slides over it). The groups open and close with the
sidebar sections they belong to (`VIS_FOR_SEC`: ANTI-ROLL BARS, RIDE and DAMPERS open theirs and
collapsing them closes them), and PIN keeps one open; the column state and pins are stored in
`suspos_visuals_ui_v1`. `visuals` left `SECTION_KEYS`, so SECTIONS `+`/`−` no longer toggle it,
and is no longer a `Sec`; its `SECTION_VIS` row and every `visuals.*` hide id are unchanged, so
stored hidden lists still apply. `sbTyping` went with the footer. Below 400 px the SUSP.OS wordmark hides: with VIS in
row 1 the header measured ~390 px and pushed GARAGE off a 375 px phone. The charts themselves did not
change. See [VISUALS.md](VISUALS.md#the-container).

## Changed — BeamNG output: mode strip split up, stiffness in one box, shared centre-split box

- **Mode strip.** One box at the top read ARB, SPRINGS, DAMPERS, ALIGN and DIFF headers run
  together, with every warning under them. DIFF repeated the diff cards' own headers. Now the
  warnings have that box to themselves (every tier, as before); ALIGN moved to the alignment
  cards' headers; DIFF went, since the diff cards already showed it; ARB, SPRINGS and DAMPERS,
  which a per-axle card would repeat front and rear, became a plain line right above the two
  suspension cards. It keeps the `out.summary` id and its INT+ tiers. `Hide` renders its children
  straight into its parent outside the edit view, so that line's flex and gaps sit on its own
  div, not only on `bodyStyle`; without them the items ran together.
- **Anti-Roll and Spring** were two bordered boxes of one row each. They share one box now,
  dampers the next; each row keeps its own `Pair`, so the Spring rows stay level when one side's
  Anti-Roll meta wraps.
- **CENTRE SPLIT recommendation** was written out twice, on Horizon's DIFFERENTIAL card and on
  BeamNG's CENTRE SPLIT card, with the reasons table and the build-name map copied into each (that
  map was in four places). Both now use `CenterSplitRec`, `CENTER_REASON` and `buildLabelOf`. The
  Horizon box's title and reason text went from `#94a3b8` to `T_MUTED`, matching `DiffTypeRec`.
- **BeamNG row builders** moved out of the output panel into `beamngSuspRows`.

## Changed — BeamNG output: Brakes and rear alignment card height, soft-ARB note

- **BRAKES drew an empty box.** The grid-holes fix put Brakes beside the single diff (or CENTRE
  SPLIT on AWD), and grid stretch made the one-row Brakes card as tall as its partner. `Card`
  gained `fit` (`align-self: start`); the no-placeholder grid order stays.
- **The soft-ARB note read as a warning.** At the default ARB Motion Ratio of 1.0 it shows on
  nearly every BeamNG tune, as a two-line amber paragraph between the suspension and alignment
  cards. It is now one muted line with a TERMS link to ARB Motion Ratio; the `≈` figure on each
  row still carries the number.
- **REAR ALIGNMENT ended with a blank space** where the front card has Caster. It now takes `fit`
  too and ends after Toe. A dashed "Caster · front only" placeholder was tried and dropped: it
  filled the space with a row that has nothing to set.

## Fixed — Tune Check in BeamNG ignored Motion Ratio on springs and dampers

- **The bug.** DECODE read BeamNG springs and dampers as if they acted at the wheel. The output
  card divides them by Motion Ratio², and the ARB import already undid ARB Motion Ratio, but
  `computeCheck` received the typed menu values unchanged. So at a Motion Ratio other than 1 a
  tune typed back from its own card decoded to a different Hz and ζ, and IMPORT TUNE / IMPORT AS
  DNA wrote a different tune than the one printed: a front at 0.7 read about 1.4× the Hz.
- **The fix.** `checkToWheel` converts the typed menu values back to the wheel before
  `computeCheck` (undo JBEAM ADJUST, then × Motion Ratio² for springs, × Damper MR² for
  dampers), and `checkArbRs` does the anti-roll's. `tests-beamng.js` now prints a card and reads
  it back through Tune Check. `computeCheck` had no direct test before; it has one now.
- **What moves.** Only BeamNG decodes with a Motion Ratio other than 1.0. At 1.0, the default,
  nothing changes.

## Added — Damper Motion Ratio and JBEAM ADJUST (BeamNG)

- **Why.** A request (GitHub Discussion #24): some BeamNG cars mount the damper at a different
  point than the spring, and some jbeams change the menu value before the physics gets it, e.g.
  the Bolide's rear `"beamDamp":"$=$damp_bump_R - 1000"`. The app printed numbers that landed
  off on both.
- **What.** Damper MR F / R (SAME / OWN) and JBEAM ADJUST, a scale and offset per BeamNG output,
  both PRO, chassis-scoped and display-only. Codec ids 98–115; see CODEC.md for why 98/99 default
  to 0 (SAME) rather than 1.0. The stored ARB MAN ceiling widened to `ARB_MAN_STORED_MAX` so a code
  carries anything the entry field accepts with an adjust set.

## Changed — an untouched Balance Target aims at natural, not 0.60

- **The old default.** A fresh build sits in NATURAL Balance Target mode but stores no offset
  (`fe.arbBalTarget: null`), and `resolveArbBalTarget` sent `null` to `MECH_BALANCE_TARGET`, a fixed
  0.60 from the Forza community's road/circuit window, on every car. Switching ARB Balance Mode to
  MECH or CO-SOLVE moved the car there, and the NATURAL box showed it as an offset (+0.125 on the
  default car) with "fixed at 0.60 until you set an offset".
- **Why it moved.** The in-game skidpad test (KNOWN_ISSUES, "GRIP TARGET misses the game's
  grip-neutral") measured four cars. 0.60 was neutral on none: loose on the 240SX (neutral 0.534)
  and very loose on the Mustang Cobra R (0.456), short on the 930 (0.638), and out of reach on the
  Scirocco. Natural understeered on all four, by 0.044–0.067 on the three RWD cars. GRIP TARGET and
  RANGE come from the grip model, which missed by up to 0.14, so they were not candidates.
- **The change.** `null` now resolves as a 0 offset: natural itself, measured or predicted. The
  NATURAL box shows 0 and the "fixed at 0.60" line is gone. `MECH_BALANCE_TARGET` stays as MANUAL's
  raw default and the solvers' fallback for an unresolved `fe`. Natural + 0.05 would sit nearer
  neutral on the RWD cars, but that rule was found after the runs and the Scirocco breaks it.
- **What moves.** A saved tune or share code that never set a target, and that solves toward it
  (MECH, CO-SOLVE or Hz MODE MECH), now aims at its natural instead of 0.60: on most cars a lower
  target, toward understeer. A side effect: VISUALS no longer shows INT a green 0.60 mark on a
  fresh build.

## Changed — Balance Guide: GRIP BIAS off the strip, FOOTPRINT recentred, achieved balance, gap fallback

- **GRIP BIAS was drawn on a scale it is not on.** It is a grip-model reading where 0.50 is
  neutral grip, but it was a blue triangle on the mech-balance strip, so on a 38%-front car it
  sat at 0.650 beside NATURAL and read like a target. It is now off the strip (and out of the
  zoom's marker list); its row gives the value against 0.50 and names the end that lets go first.
- **The stability tag was off-centre and on the wrong row.** Its index is 1.00 for the
  1.6 m / 265 mm reference car, which read STABLE because BALANCED (0.85–0.97) lay wholly below
  it, and it sat on the GRIP BIAS row although it has nothing to do with grip balance. It is now
  its own FOOTPRINT row with the index shown, and the tags are symmetric about 1.00
  (`STAB_BANDS`): AGILE, NIMBLE (new), BALANCED 0.94–1.06, STABLE, PLANTED.
- **TARGET showed the request, not the result.** ✓ could show while the springs and bars missed
  the target. When they miss by more than 0.01 (the `mechBalClamped` test) an orange line under
  TARGET now gives the achieved balance with its own ✓, ↑ or ↓.
- **GEOMETRY GAP measured to 0.50 when nothing solves.** 0.50 is an even roll-stiffness split,
  neutral for nothing in the model. It now measures to the middle of the RANGE band, what RANGE
  mode would aim at.
- **`buildType` fallbacks said TRACK.** `dr.buildType ?? 'track'` (and the matching label, brake
  and camber fallbacks) disagreed with `DEF_DR.buildType = 'street'`. Unreachable after
  `sanitizeTune`, but misleading; all now fall back to STREET. Fallbacks for an *unknown* build
  string inside the per-build tables (`[build] ?? …`) are unchanged.
- **The RANGE hint** now says the band moves slightly with spring stiffness, as GRIP TARGET does;
  "for your layout and build" read like a chassis property.

## Changed — Balance Guide RANGE in grip margin; build order no longer inverts on rear-biased cars

- **The defect.** The RANGE band was a fraction of the gap from NATURAL to GRIP TARGET
  (`BALANCE_BAND_FRACS`, `balanceBandDelta`, `balanceBandRange`). A fraction at or below 1 meant
  "cancel this share of the chassis's lean". On a rear-biased chassis the lean is oversteer, so a
  larger fraction meant *less* rotation and the build table ran backwards. At 38% front RWD the
  RANGE-mode targets were OFFROAD 0.545, RALLY 0.509, STREET 0.494, DRIFT 0.448, TRACK 0.443, DRAG
  0.433. That covered every car under about 49.5% front, not the narrow strip near the crossover
  that KNOWN_ISSUES described; its claim that RWD DRIFT's band "clears TRACK's outright" below that
  strip was also wrong, since at 45%, 40% and 38% DRIFT's band contained TRACK's.
- **The change.** The band is now a grip-margin band per layout and build (`BALANCE_BAND_MARGINS`,
  PRO's Handling Balance unit), carried to mech balance through `gripMarginSplitOf` and
  `splitDisplayOf` at the tune's roll stiffness, as GRIP TARGET is. Every band is measured from
  grip-neutral, so the order holds on every chassis; `tests-balance.js` now asserts it across
  front bias, layout and chassis shape. Grip margin rather than a fixed mech-balance step, because
  the same step is about twice the understeer on a tall-CG car as on a staggered one.
- **Calibration.** The figures are the old fractions converted on `DEF_CH` at 55% front, so cars
  near there keep their band. Others move: at 62% front STREET went from 0.459–0.521 to
  0.537–0.567, at 38% from 0.463–0.524 to 0.331–0.362. The latter needs CO-SOLVE to reach
  (KNOWN_ISSUES).
- **Minimum width.** A band under 0.03 wide used to be widened by raising its top edge only, which
  moved narrow bands and RANGE mode's target toward oversteer (the default car's STREET band
  reached past GRIP TARGET). It is now widened about its middle.
- **GRIP GAP** suggested tyre widths that would carry GRIP TARGET into the band. With the band
  measured from GRIP TARGET no tyre change can do that, so it now compares GRIP mode's actual target
  (GRIP TARGET + Balance Offset) with the band and gives the Balance Offset that reaches its middle.
- **The RANGE row's caption** shows the band's grip margins instead of its edges as deltas from NAT.

## Changed — AWD split on the grip model; MATCH CHASSIS retired for SOLVE EXIT

- **The recommended centre split** was a fixed base per build trimmed by three hand-set factors:
  +3% per 10% of extra rear weight, a tyre-diameter term, and −2% per 0.1 of natural balance
  above 0.50. The weight term was about a third of what load transfer says, and CG height did not
  enter at all. It is now the traction-neutral split PRO's EXIT already measured DRIVE from
  (`idealDriveFOf`: weight bias, CG height and wheelbase at 0.2 g) plus a per-build rotation bias
  (`AWD_SPLIT_BIAS`), set so the default chassis lands where the old bases did. Other chassis move:
  a nose-heavy or tall car now gets a split that follows its weight and CG.
- **MATCH CHASSIS is retired** (codec id 45). It added `(target − natural) × 150`, capped at ±25
  intent points, to the AUTO diff's EXIT and half to ENTRY, but only while the springs and bars were
  already solving to that target, so it pushed the car past the target the user set; under PHASE
  the target already included the drive split, so it counted twice. The ×150 had no calibration,
  and the locks it moved have no size in PRO. A saved tune or code that had it on loads with the
  intents as set, which can move its locks.
- **SOLVE EXIT** takes its job where the model can size it: PRO's Split Mode (AWD AUTO, not
  Sport) solves the centre split from the tune so EXIT sits a chosen grip % off MID (`exitSplitOf`,
  codec ids 96/97). Solved each render, not stored, like BRAKES' ENTRY Centre; idle under PHASE,
  which balances EXIT with the springs and bars, so two solvers never fight over one margin.

## Changed — diff recommendations: no RACE → SPORT switch, DRIFT locks, a fixed SPORT AWD split

Three diff behaviours that worked against the app's own model or against practice.

- **RACE → SPORT above +8 is gone.** `recommendedDiffType` turned a Race suggestion into Sport
  when `bTotFull` passed +8, "to calm a strongly oversteery car". Sport has no decel lock, and in
  `computeDiff` rear decel lock is the term that resists oversteer, so taking the suggestion
  dropped the stabilising term: a TRACK RWD's `bDiffDecel` went from −0.81 to 0 and the car read
  looser. The recommendation now comes from Build Type alone, and the `diff-type` glossary points
  oversteer at ENTRY toward STABLE. `bTotFull` had no other live reader (PRO's TOTAL always has
  phase margins) and was removed.
- **DRIFT ran grip-style locks.** A DRIFT build's AUTO gave RWD 48 effective accel and 3 decel
  (about 44% and 2% on a Drift diff), and the Drift type's MANUAL typical decel was 0–8%,
  "kept low on purpose for rotation". Published Horizon drift tunes run both near 100% so the
  rear wheels stay locked together through transitions. `DRIFT_LOCK` (100 / 90 effective, RWD and
  the AWD rear, ceilings raised to 100) and the Drift typical ranges (accel 80–100, decel 60–100)
  now follow that. Every DRIFT-build tune in AUTO gets much higher locks.
- **A Sport AWD diff kept using a hidden split.** With CENTRE POWER SPLIT hidden, a split typed
  before switching to SPORT still weighted the DIFF balance and PHASE's drive split. `awdCenterOf`
  now uses `SPORT_AWD_CENTER` (65%) on Sport, MANUAL's Centre Split hides there too, and
  switching to MANUAL on Sport keeps the stored split rather than writing the stand-in over it.

## Changed — drivetrain: AWD AUTO by build, the centre split follows Build Type, one diff outside Horizon

Three gaps in the drivetrain, changed together.

- **AWD AUTO ignored Build Type.** FWD and RWD started their AUTO locks from per-build tables,
  but AWD used 28 / 48 / 8 (front accel, rear accel, rear decel) for every build, so DRIFT,
  RALLY and DRAG all locked like TRACK. `AWD_LOCK_BASE` now gives each build its own row. TRACK
  keeps 28 / 48 / 8; the others scale it by the existing FWD and RWD tables' ratios to TRACK.
  Every non-TRACK AWD tune in AUTO gets new locks; STREET, the default build, goes to 21 / 38 / 10.
- **The recommended centre split was only reachable through → USE**, and BEG, which has no
  POWER SPLIT and no recommendation box, never saw it. Changing Build Type now moves an AUTO
  split with the recommendation, keeping its offset from REC (`setBuildType`). Nothing new is
  stored: a saved tune keeps its split until its build changes, and MANUAL is left alone.
  Following the recommendation continuously, through chassis edits too, was weighed and left
  out: it needed a new share-code field, and every load path would have had to keep old tunes'
  splits from moving.
- **The five Horizon diff types applied in every game.** Forza Motorsport has one adjustable
  race diff and BeamNG's diffs are a different set, yet a stored SPORT or OFFROAD scaled their
  locks and dropped their decel. `diffTypeOf` now applies RACE outside Horizon; the picker, the
  RECOMMENDED box and the type in the card headers go there, and the stored pick returns in
  Horizon.

## Fixed — reads before declaration; `transform-block-scoping` dropped

The bootstrap compiled with `transform-block-scoping` so that a `const`/`let` read above its
declaration became a `var` read of `undefined` instead of a throw. A scan with Babel's own scope
analysis (every referenced `const`/`let` whose reference sits before its declarator, split into
reads that run at that point, reads inside a callback that runs synchronously there, and reads
deferred to a callback or handler) found one read that actually ran early: `rearHzMode` in the
dependency array of the effect that turns Hz MECH into MULTIPLIER under CANCEL. The array was
always `[cancelOn, undefined]`, so the effect re-ran only when CANCEL toggled, never when the Hz
mode changed. Loading only the SPRINGS part of a share code that carried Hz MECH onto a tune with
CANCEL already on left Hz MECH live under CANCEL, the state the effect exists to prevent;
reproduced in the browser before and after. `rearHzMode` is now declared above the effect, and
the plugin is gone, so a read before declaration now throws rather than hides. The change to
`OPTS` changes the compile cache key, so every visitor recompiles once.

## Fixed — SHARE → LOAD CODE crashed the app

The alignment revamp (Phase 2) added an `align` part to `SHARE_PARTS`, but the LOAD CODE panel
builds each part's row from a `summary` table keyed by part id, and that table never got an
`align` entry. Opening LOAD CODE called `summary.align`, which was `undefined`, and the
`ErrorBoundary` replaced the whole app with "Failed to load". No suite renders the panel, so it
shipped. The row now lists the code's alignment offsets from AUTO, toe in the reader's game sign
(`alignInGame`), or "AUTO · no offsets". Found by a browser click-through sweep while verifying
that the app runs without `transform-block-scoping`.

## Changed — CI runs the test suites

The ten suites existed but nothing ran them: a break was found only when someone thought to run
`node tests/…` by hand, and several entries below were found by a docs review rather than a test
run for that reason. `.github/workflows/tests.yml` now runs every `tests/*.js` file on each push
to `main` and each pull request, all of them before failing, so one run names every broken suite.
It globs the folder, so a new suite needs no workflow edit. It does not load the page: a render
error or anything only the browser shows still needs the browser.

## Changed — slider markers say what they mark

A follow-up audit of the labels themselves:

- **ζ zones.** Rebound ζ, Bump ζ and the DAMPING ζ track read UNDER / →BW / BWORTH+ / OVER. In an
  app where US and UNDERSTEER are everywhere, UNDER read as understeer; the arrows were cryptic;
  and the text beside the Rebound box used other words for the same slider. They are now BOUNCY
  / SOFT / FIRM / OVERDAMPED, and Butterworth, a point rather than a region, is a BUTTERWORTH
  reference point at 70%, which the default Rebound ζ sits on.
- **Bump Ratio** read UNDER below 30% and FIRM from 65%. The 30% edge matched no stated range;
  its hint and glossary say 40–65% is typical, so that is now a TYPICAL 40–65% zone.
- **Centre points named for what they are.** ARB Bias's NEUTRAL was the Balance Mode's anchor —
  and in WEIGHT mode, where NEUTRAL is also another mode's name, actively misleading. It now
  reads WEIGHT, CANCEL, EQUAL ROLL or NAT. Damping Bias and Bump Bias's EQUAL now say what is
  equal: ζ, TIME, FORCE, the HYBRID midpoint, or DROP.
- **Unlabelled ticks got names**, which also makes them clickable: AUTO on the ALIGNMENT intents
  and the diff EXIT / ENTRY sliders, and Brake Bias's REC, GRIP or ENTRY.
- **FASTEST SETTLE.** Rebound ζ marks 60%, the first step past ζ≈59.1%, where the measured
  ±10% settle is quickest (critical damping is about 1.65× slower) and below which it nearly
  doubles. It disagrees with the Settle row's envelope estimate, which keeps falling to 100%;
  the marker follows the measured figure, and the glossary says so.
- **Priority.** A point the value sits on now outranks its region's label and turns bright, and
  NAT on Mech Balance Target gives way to the RANGE band it sits beside, which on most cars is
  about 0.03 wide and lost its label to NAT every time.

## Changed — more sliders carry markers; the diff's typical ranges moved onto the sliders

Nine sliders had guidance elsewhere in the app but nothing on the track. Independent Hz now
shows the SOFT / ROAD / FIRM / RACE zones its axle is graded by on the SPRINGS card. Front
Weight Bias shows the layout's usual range, from the table the BEG warning reads. Mech
Balance Target shows the Balance Guide's RANGE band and a NAT point, Balance Offset its mode's
anchor, Centre Split and Power Split the recommended split as REC, and Entry vs MID and Decel
the points their hints describe. The MANUAL diff locks' typical ranges were a separate green
strip and a `typical: n–n%` line under each slider (`RangeHint`); they are now a TYPICAL zone on
the slider itself, so the range sits on the scale the value is set on.

## Fixed — slider markers lit backwards; one marker model for every slider

`FeelSlider`'s `markers` lit a tick once the value reached it (`value >= m.value`, or below it
with `lessThan`). That holds only for a label naming the region that *starts* at its tick, as
Ride Stiffness's did. Settle Target's labels named the region *ending* at theirs, matching the
DAMPERS table's grade (PLANTED below 0.35 s, …), so at 0.80 s the table said SPORT while the
slider lit PLANTED and RACE and left SPORT dim; at 0.30 s it lit nothing. The thresholds were
also a hand-typed second copy of the grade's. Three display faults had the same root:

- An unlit tick was `#1e293b`, the track's own colour, so a tick ahead of the thumb vanished.
- Labels whose colour was `#94a3b8` (ROAD, UNDER, NEUTRAL, MATCH, EQUAL, 50/50) were the same
  lit or unlit.
- A centre tick at 0 went dark whenever the value went below zero.

Markers are now `bands` (zone rows, the active region underlined with its label bright) and
`refs` (fixed points, never switched on or off, a labelled one clickable to set the slider). The
graded sliders read the module-level Zone tables their readouts and VISUALS tracks use, which
`tests-docs.js` enforces by name. Rebound ζ and Bump ζ now show `ZETA_ZONES`'s labels, the
DAMPING ζ track's, rather than their own UNDER / BWORTH / OVER, and Ride Stiffness names SOFT.
Labels that collide on a narrow track are hidden by priority; before, they overlapped.

In the same change `Field` and `FeelSlider` share one `SliderTrack`, and `Field`'s box became a
`NumBox`. That changed `Field`'s typing on purpose: leaving an unedited box no longer commits
(it re-committed the shown value, clamping a stored out-of-range one), Escape now cancels,
and a typed value is trimmed to 6 dp. Boxes now show the step's decimals (`1.60`, not `1.6`), as
`FeelSlider`'s always did. No stored field, share code or codec id changed.

## Changed — Forza's output uses a wide panel again

The 680 px cap on Forza's output column (see "Pinned UI" below) fixed one problem and made
another: on a 1920 px monitor the six cards sat in a 680 px strip down the middle of a 1300 px
panel, most of it empty, and the cards below the fold needed a scroll. From 960 px of panel width
the cards now flow into two balanced columns, each about half the panel, so the space is used
and a value is still within reading distance of its label. Below 960 px the capped, centred
column is unchanged; two columns there would squeeze the meta figures. The cap moved from the
`OUT_MAX_W` constant into the `.forza-out` CSS rule, beside the container query that lifts it.

## Changed — Tune Check's MEASURE tab reads as the trip into the game

Nothing it stores or solves changed; the layout and wording did. Step 1 listed its four settings as
separate stat rows *under* the Measure Hz field that produces them, so the first thing on the card
was a knob most people never need. It now opens with a FRONT/REAR table of what to set, with
Measure Hz below it as the fix for a game that won't take those rates, and a line explaining what
natural balance is and what the reading replaces. Step 1's slider is gone: a reading off the
game's screen is typed, and a stray drag committed a reading. Step 2's four readings, each with
its own header and row, are one table: bars, box and a status column (NOT SET / SET / FITS /
OFF / CHECK, CHECK winning over OFF). RESULT counts the readings typed so far.

Step 1's table puts front and rear down the side and springs and bars across the top, the
way the game's tuning screen reads.

**Then five workflow fixes.** (1) Step 1 now warns when Measure Hz has moved since its reading:
its table follows the live Hz, so it was printing springs the reading in use wasn't taken on,
with only the small TAKEN AT line to say so. (2) Step 2's note prints the springs it needs —
step 1's, at step 1's Hz — rather than pointing back up at a table that may show others.
(3) Step 2's seeds re-fit from the readings typed so far (`arbPartialScaleOf`, one scale), since
the scale in use is 540 on a car never measured and can be far off. (4) Enter in a reading box
moves to the next. (5) Step 2's readings survive closing the window for the browser session
(`suspos_ck_arb_reads_v1`), keyed to the step-1 reading; ✕ used to discard however many of the
four trips into the game were done. Step 1 also says outright that its springs are only for the
reading — the tune can run any Hz — which nothing on the card said before.

**A retake at a new Measure Hz with the same number didn't save.** Step 1's box committed only
when its text changed, so retaking 0.47 at 2.50 Hz over a 0.47 taken at 2.20 left the old Hz in
place, mismatch and all. That box now commits on any edit (`commitOnEdit`). NumBox's "edited"
flag reads `onInput`, because React swallows an `onChange` whose value equals the last one it saw.

**Then the rest of Tune Check's work in progress.** DECODE's typed tune and a Measure Hz moved
before step 1 is saved were component state too, lost to ✕ — a whole tune retyped, or the Hz
the game finally accepted hunted for again. Both are now kept for the session
(`suspos_ck_decode_v1`, `suspos_ck_probe_hz_v1`), the Hz keyed to the chassis so it doesn't
follow you to another car. Since closing the window had been DECODE's only reset, step 1 got a
START OVER button with it — otherwise an alignment typed for one tune stayed entered and was
imported with the next.

The four readings were also **reordered** to `1/H`, `H/H`, `H/1`, `h/h` from `1/H`, `H/1`, `H/H`,
`h/h`, so each trip into the game moves one bar rather than both. The fit doesn't depend on order,
and the readings are never stored, so nothing saved is affected.

**Reading boxes start at the expected value.** Every unset box used to open on a flat 0.50, and
`NumBox` only commits a draft that differs from what it opened with, so **a real reading of
0.50, typed as shown, was silently dropped** — the box kept saying NOT SET. Each box now opens on
what the app expects (step 1: its natural-balance estimate at Measure Hz; step 2: each row's
balance with the scale in use), greyed as a placeholder, filled in on focus so a reading is
usually a nudge. A seeded box commits only once edited, so tabbing past still leaves it unset
and typing the expected value itself counts.

## Fixed — DNA codes had no checksum, and a deleted saved DNA lost its priority order

**Checksum.** A DNA code cut short in transit used to decode: the missing axes came back at their
defaults, or a number cut mid-digit was clamped by `sanitizeDNA`. DNA codes now carry the tune
codec's `~` checksum as their second pair (`codecSum`, moved up beside the DNA codec so both share
it). Codes written before it still load, unchecked. A broken base64 body or a name that no longer
URI-decodes used to surface the browser's own error text in the DNA editor (atob's "not correctly
encoded", a `URIError`). Every error `decodeDNA` raises is now a `codecError` with the app's
wording. See [CODEC.md](CODEC.md#the-dna-codec--a-second-separate-code).

**Priority order of a deleted saved DNA.** The editor's draft keeps a `ref` snapshot of what it
was loaded from, which stands in once the saved entry is deleted. SAVE DNA and LOAD DNA wrote
that snapshot without `keep`. So after the entry was deleted, a draft with a custom PRIORITY
order compared against the default order: it read "(edited)" and REVERT restored the wrong
order. The snapshot now carries `keep`, archetype loads included.

## Changed — the Handling Balance reads three phases, and counts alignment

From INT the headline is ENTRY · MID · EXIT in words (`PhaseHeadline`, `balWord`: NEUTRAL, PUSH,
LOOSE, STRONG …), the phase furthest from neutral in bold. It used to be one figure: NET in INT, MID
in PRO. A balanced MID could hide a loose EXIT: on one test car PRO's headline read MID +0.72% NEUTRAL
while EXIT sat at +9.9%.

Alignment now counts, following damping: INT sizes it in points at a deliberately small,
uncalibrated scale (`alignBalanceOf`: toe in the ENTRY / EXIT lanes, camber off target in MID), and PRO
shows its direction only. INT's MID is `bNet` plus camber; `bNet` itself (BEG's headline) and
`bTotFull` (`recommendedDiffType`) leave it out.

INT keeps its own point model rather than PRO's grip-margin %. PRO's model rests on track widths and
the measured natural balance, which are PRO-only inputs. INT drops "pts" from the headline instead and
gives the figures in the expanded panel.

## Fixed — every Forza toe value was reversed in the game

The app has always treated toe as + = toe-in, and printed and taken that number in every game. Checked
on the car, Forza is the opposite: +1.0° front toe turns the fronts of the wheels outward. So every toe
value the app gave a Forza tuner meant the opposite in-game. The recommended rear toe-in (+0.1) went in
as rear toe-out, the unstable direction. TRACK's front toe-out went in as toe-in. BeamNG, checked the same
way, is + = front in, so it was always right.

The model keeps + = toe-in, so no formula, stored offset or share code changes. `alignInGame` applies
the game's sign wherever a toe number is read or typed: the output card, the intent slider's box and
readout, MANUAL, Tune Check DECODE, VISUALS' RANGES and the beyond-reach note. `migrateToeSign` negates
a Forza MANUAL toe saved before the fix, once, since it was typed as Forza's number. Garage builds saved
in MANUAL between the alignment revamp's merge and this fix are not migrated; re-enter their toe.

The forum report that the game's IN/OUT slider labels are reversed (ALIGNMENT.md said so) turned out to
be about the labels, not the numbers. The DECODE note and the toe glossary now just say what Forza's sign
means.

## Fixed — review of the alignment revamp

Found reviewing the branch before it merged:

- **RESPONSE tips** for TOE F and CASTER still told INT "Alignment has no control at this tier",
  gated on PRO. INT gets the real tips now; BEG keeps the line.
- **SHARE's DRIVETRAIN box** carries the alignment but said only "Build type · diff · brakes". It now
  says alignment too.
- **A MANUAL value past its slider's reach** was shared, and switched to AUTO, inexactly with no
  notice. `alignBeyondReach` now names each one, in the ALIGNMENT section and in SHARE.
- **Loading a factory preset reset the alignment** to AUTO, as did loading a garage build saved
  before alignment moved into `dr`: both wrote `{...DEF_DR, ...payload}`. They now keep the live
  alignment (`alignFieldsOf`), which is how presets behaved while alignment lived in `al`.
- **Garage COPY CODE** encoded an entry without its defaults, so a field the entry predates went out
  as `id:undefined` (five such pairs for ids 91–95 on every older build, and the same for older
  late-added ids). It now fills defaults first, as LOAD does.
- Cleanups: `setAlignManual` computed the alignment five times; three copies of the signed one-decimal
  formatter became `alignFmt`. `migrateLegacyAl` gained tests.

## Changed — VISUALS gets an ALIGNMENT group

The alignment revamp's Phase 4 ([ALIGNMENT.md](ALIGNMENT.md#design-decisions)), in the Forza modes. CAMBER vs ROLL plots
each axle's outside-tyre camber against body roll, with the build's dynamic target dashed and a dot
at the tune's roll. RANGES puts each value on its range beside AUTO's recommended band and AUTO's own
value. `computeAlignment` now also returns `target`, the dynamic camber target the chart draws.

## Changed — Tune Check DECODE imports an alignment

The alignment revamp's Phase 3 ([ALIGNMENT.md](ALIGNMENT.md#design-decisions)). DECODE's step 1 takes an optional
alignment (INT+, Forza modes), and IMPORT TUNE writes it into ALIGNMENT's MANUAL. It has its own
gate, like step 1's suspension: each half imports only if it was typed, so decoding an alignment
alone no longer means importing the stock spring seeds with it. The CheckerModal's `setFe` prop
became `onImportTune(feFn, drFn)`, and App applies both halves in one commit, so one undo takes
back the whole import. IMPORT AS DNA still needs the suspension and leaves alignment out.

## Changed — ALIGNMENT intent sliders replace the MECH/GRIP nudge; alignment travels

The alignment revamp's Phase 2 ([ALIGNMENT.md](ALIGNMENT.md#design-decisions)). Four things changed together:

- **The nudge is retired.** PRO's Nudge OFF / MECH / GRIP and Nudge Strength tilted camber and toe
  toward the Mech Balance Target's gap, or against the chassis's grip tendency. It was abstract,
  rounded back to the AUTO value at most strengths, and the balance model never saw it. Five
  intent sliders replace it: Camber F / R, Turn-in, Rear stability and Steering feel. Each is an
  offset from AUTO that may reach the game's limit. A saved MECH or GRIP comes back as AUTO.
- **The section moved to INT**, MANUAL with it, so Tune Check DECODE can later import an in-game
  alignment there. BEG reads pure AUTO and keeps what is stored, as it does the BRAKES shift. The
  old "leaving PRO returns it to AUTO" fallback is gone.
- **State moved from `al` (`suspos_al_v2`) into `dr`.** `al` travelled in neither share codes nor
  garage entries, so a MANUAL alignment silently became AUTO on whoever received the tune. That
  was an open known issue, now closed. In `dr` it rides undo, PERSIST, RESET and garage builds like
  the rest of the build. `migrateLegacyAl` carries a saved MANUAL across once.
- **Share codes carry intent.** Ids 91–95 hold the offsets in their own ALIGNMENT part. MANUAL is
  never sent: it is translated to the offsets that land the sender's AUTO closest (`alignDrOut`),
  the same translation as switching MANUAL → AUTO, and applying the part puts the reader in AUTO.

`DEF_AL` was the end marker of the test suites' `DEF_CH` slice. They now end at
`const BRAKE_BIAS_SCALE=`.

## Changed — `_v1` tutorial progress converts through a frozen title list

`tutProgressFromV1` counted each guide minus a frozen list of steps added since `_v1`
(`TUT_ADDED_SINCE_V1`). That can't express a step leaving a guide, and PRO's Alignment Mode moved
to INT (now "Alignment"), so every later PRO index would have shifted by one. `TUT_V1_TITLES` now
freezes each guide's `_v1` titles directly. An index names a title, found wherever it now sits; a
title since removed resumes at the next one that remains.

## Fixed — an alignment value held at its range said nothing

`computeAlignment` and the MECH/GRIP nudge clamp each value to its `ALIGN_REC` band with no flag, so a clamped
value printed like any other. It couldn't be inferred from the value, since some recommendations sit
on an edge on their own (DRAG's rear toe is 0.0 at equal Hz). `computeAlignment` now sums each value
from its terms and returns `limit` (`alignAtLimit`: the rounded unclamped value differs from the
clamped one), and the ALIGNMENT card tags those rows LIMIT. Under a nudge, AUTO's LIMIT stands while
the nudge leaves the value where AUTO had it.

## Fixed — alignment rounding lost toe-out, and AUTO caster passed the game's limit

Three problems in `computeAlignment` and the MECH/GRIP nudge, found when checking the alignment against the
in-game ranges (camber and toe −5..+5°, caster 1–7°, 0.1° steps):

- **Toe-out rounded away.** The 0.1° rounding used `Math.round`, which rounds .5 toward +∞:
  −0.05 became 0 while +0.05 became 0.1. TRACK RWD/AWD's front toe-out (−0.05) printed 0.0 on a
  default chassis, so the hint's "front leans toe-out on TRACK/DRIFT" was false for TRACK.
  `alignRec` now rounds half away from zero.
- **Values past their own clamp.** Toe was clamped *then* rounded, and the clamps (front +0.15, rear
  +0.25) weren't on the 0.1° grid, so the output could read +0.2 / +0.3. Those values were
  above what MANUAL then accepted. The bands (`ALIGN_REC`) now end on the grid at those same values,
  and nothing the app printed before changes.
- **Caster past the game.** The caster band went to 7.5°, and Forza stops at 7.0°. Stiff,
  front-heavy TRACK and RALLY cars got a caster that couldn't be entered. The band now ends at 7.0°.

MANUAL's fields were capped at the recommendation bands, so a tuner couldn't type an
alignment already in the game outside them (any rear toe-out, positive camber, caster below 4°).
They now take the game's full span, `ALIGN_GAME`.

## Fixed — seven test suites died on load after the colour constants moved

The colour-meanings commit put `C_OS`, `C_US`, `C_WARN`, `C_GOOD`, `CAT_RAMP` and the rest
first in `#app-source`, and module-scope code such as `HZ_BAND_COLS=CAT_RAMP` reads them at load.
The suites that lift code out of `index.html` with string slices start at `const DEF_CH=` or later,
so seven of them (`tests.js`, balance, beamng, dna, garage, ride, share) threw
`CAT_RAMP is not defined` before running a check. `tests-docs.js` passed, so the docs-only routine
didn't show it. Each harness now loads the `── colour meanings ──` block first.

## Fixed — a full browser storage lost garage saves silently

`usePersist`'s `set` caught every `localStorage.setItem` error and discarded it. Once the origin's
quota was reached, a garage save updated state (the entry showed, could be renamed and tagged)
while storage kept the last list that fit, so a reload removed everything since. Same-size
rewrites such as a slider move still fit, so the app looked fine. Quota errors now reach
`storageFull` and the App shows a storage-full banner until a write fits again.

## Changed — PERSIST holds compose across setters in one commit

`holdWrite` built each held write from `snapRef`, the render-time snapshot, so a second
recording setter on the same store inside one `commit` started from the pre-commit value and
dropped the first one's changes. It now returns an updater, which `usePersist` applies to the
latest value; held keys are still compared with, and put back to, the pre-commit snapshot.

## Changed — CDN scripts carry SRI hashes; loader errors are escaped

React, ReactDOM and Babel were pinned to exact versions but had no `integrity` attribute, so a
compromised CDN could serve any script, and the compiled-output cache would have kept running a
bad compile after the CDN was clean. All three now carry SHA-384 hashes, and the Babel hash is
in the cache key. Separately, both loader error screens wrote the error message into
`#pre-load` with `innerHTML`; some engines quote the offending input in a parse error, so a
malformed share code or backup could inject markup. Messages are now escaped (`escHtml`).

## Fixed — a working tree turned CRLF without a content change

Fifteen docs and top-level files arrived in the working tree with CRLF endings and no other
change, a diff touching every line. There was no `.gitattributes`, so nothing stopped it (see
"tests-docs.js failed TUTORIALS step text on a CRLF checkout" below for the last time). The repo
now has one: `* text=auto eol=lf`, PNGs binary.

## Fixed — BeamNG recommended a centre split on a Sport diff; faint recommendation text; wrapped card titles

On an AWD car with a Sport diff, BeamNG's CENTRE SPLIT card read "Base Torque Split: N/A" and
then recommended 65% rear with a → USE button for that same N/A value. The Forza card already
dropped the box on Sport (`showSplit`); the BeamNG card had no such check and now has one.

`DiffTypeRec`'s reason line was `#334155` once the diff matched (1.7:1 on its box) and `#475569`
otherwise (2.4:1), close to unreadable in both layouts. The line and its RECOMMENDED label now use
`T_MUTED`, like BeamNG's centre-split box, whose own matched-state text was also dimmed
(to `T_FAINT`, and its PRO breakdown line to `#1e293b`, 1.1:1). The green or amber value
already shows whether the setting matches, so the text no longer needs to fade.

On a phone the worded output headers squeezed `Card`'s title, so ANTI-ROLL BARS wrapped
onto two lines. The title no longer shrinks or wraps; the header wraps under itself instead.

## Fixed — CG height depended on the tier the page loaded in

With RIDE HEIGHT → CG on (the default), a page loaded in BEG or INT kept CG height at
`DEF_CH`'s 450 mm. The ride-height estimate for the default chassis is 447 mm. One load in PRO
synced it, and from then on the stored 447 mm carried into every tier. The same build read
1.96° roll and ARB 9.9 / 9.5 on a fresh visit but 1.95° and 9.8 / 9.4 after a PRO visit, and the
two would share as different codes.

The cause was `usePersist`'s setter, which applied a function update to the render-time value.
On mount, two effects update `ch` in the same pass: the RIDE HEIGHT → CG sync and the BEG/INT
weight auto-scale of wheelbase and track. The auto-scale's update started from the pre-sync `ch`
and wrote the old CG back. The sync didn't run again, because the `cgHeight` in its dependencies
ended up where it started. PRO skips the auto-scale, which is why loading there worked.

The setter now keeps the last value set in a ref and applies function updates to that, so
same-tick updates on one key compose. It still writes localStorage before returning, which the
garage migration's same-pass read depends on. Every earlier workaround for the old behaviour
(one write per store in the tier fallback, `repair` instead of a mount effect, per-write
`holdWrite`) still works and is still there. Existing saves that were only ever loaded in
BEG/INT move from 450 mm to the estimate on their next load. That is the sync doing what it
always claimed to do. `tests-history.js` now runs the shipped hook.

## Changed — one colour per meaning, 10 px text floor, brighter secondary text

A visual review found colours meaning different things in different places. Balance used red for
oversteer, so a large `SPRINGS +6.8` looked like a fault while the tip called the car well
balanced. RESPONSE used green for its negative (PLANTED) side. Spring tags reused red and amber
(RACE red, FIRM amber), diff lock HIGH was amber, and DIFF EXIT's "toward OS ▶" and the VISUALS
damping and ARB bands were dark red. About a hundred labels were 9 px or smaller: VISUALS band
labels were 6.5 px and the ENTRY/EXIT lanes about 7 px. Hints, units and VISUALS headers sat at
2–2.7:1 contrast, and the white slider fill was the loudest thing on the page.

The meanings are now named constants under `── colour meanings ──` (listed in
[VISUALS.md](VISUALS.md)). `C_OS` is orange `#f97316` and `C_US` is blue `#60a5fa`, matching
the MECH Δ colours. Balance keeps its sign convention; only the colours changed. Red is now only
`C_ERR`, for errors. Ordered categories with no good or bad end (spring Hz bands, damping and
settle zones, diff lock amount) use the grey `CAT_RAMP`, and so do RESPONSE and the Balance
Guide's stability label: those are character axes, and RESPONSE's own hint says it is separate
from understeer and oversteer. The diff's lane colour moved from warning amber to yellow
(`LANE_DIFF`).

Every 8 and 9 px size is now 10 px. The TOTAL and ENTRY/EXIT lanes grew to 12 px to hold their
labels. SVG text is sized to reach 10 px at phone scale, so the roll-split footer became two lines
and SAG vs LOAD's left pad grew so its two axis values no longer collide. Text greys darker than
`#64748b` are gone; secondary text uses `T_MUTED` `#7c8aa0`, at least 5:1 on every panel
background. The slider fill is slate `#64748b`, so the white thumb carries the eye.

Two smaller fixes: a contribution that rounds to zero prints `0.0`, not `-0.0` (`fmtSigned`,
also used by PRO's percentages), and the UI spells *centre* throughout, as it already spelled
*tyre*. Before, CENTER SPLIT and Center Split sat beside the brakes' centre.

## Changed — DNA window, output wording and toolbar dialogs after a visual review

A visual review found the output and toolbar readable only to someone who already knew the
app's shorthand, and the DNA window a dead end below PRO.

- **DNA.** INT showed an indigo DNA button that opened a window saying only "switch to PRO",
  with no way to do so there. The button is now slate with a PRO tag below PRO, and the window
  explains what a DNA is and offers SWITCH TO PRO through the normal tier gate. In PRO, SAVE
  moved below the sliders it saves, APPLY is pinned under the scrolling body (it sat after nine
  sliders, PRIORITY and ON THIS CHASSIS), sliders show their range and unit at each end,
  ACCEPT ± is explained once and the setting axes say they always land instead of showing no
  box, BALANCE reads in points (−0.75 pt, not −0.0075; storage unchanged) and the mode switches
  are one per line instead of one amber sentence.
- **Output headers and rows (Forza).** `AUTO · MECH 0.60 · 1.90°` and `MULTIPLIER ×1.20 · FRONT REF`
  needed the glossary to read; each view now also returns a worded `head`. ARB rows printed
  `19% roll · 52% ARB`, two percentages of different things side by side, now "of axle roll"
  and "of both bars"; `eff 28%` became "acts like 28% RACE", MED became MEDIUM, and the BRAKES
  header says "centred on the recommended bias" instead of REC. BeamNG keeps the short forms,
  which its narrower per-axle cards and summary strip need.
- **RECOMMENDED** was a near-invisible box repeating the current value when it matched. It is a
  readable box only while it disagrees, and a single ✓ line once it matches (kept, so the INT
  guide's spotlight still lands).
- **Changed values and warnings.** Nothing showed which numbers an edit moved, so every value had
  to be re-read against the game. Rows the last change moved now carry a blue edge until the
  next change. Warnings lived only at the foot of their card, often off screen; a summary above
  the cards lists them with a link to each.
- **ⓘ in the output panel** centred on the icon and clamped only to the viewport, so near the
  panel's left edge it covered the sidebar and the row labels. It is now held inside the panel
  and starts at the icon.
- **PRO's expanded balance panel** labelled every direction-only row NO SIZE, and drew ±15–20%
  PITCH bars at the scale of single-figure settings, full width. The label is gone and PITCH is
  drawn at a quarter of the scale.
- **CHECK.** Step 2 said WAITING while step 1 visibly held numbers, which read as a bug; it now
  says the numbers are stock examples and offers to decode them anyway. Corner masses were in kg
  beside a Weight in lb. The unselected tab was the same grey as disabled text, so MEASURE looked
  switched off.
- **SHARE.** The mode `<select>` truncated its own options in a 280px card and its three buttons
  wrapped with no sign which mattered. It is four tabs in a 340px card, with the primary action
  (COPY CODE, APPLY SELECTED) full width on its own row.

## Changed — sidebar controls: selectors, slider labels, edit view, RESET

A visual review found the sidebar's controls fighting their own layout. Slider tick labels
(NEUTRAL, MATCH, BWORTH, FIRM, EQUAL, PLANTED) were drawn on the track, so at the default value
the thumb sat on top of the label naming it; they now sit in a row below the track
(`FeelSlider`, `SliderEnds`). Slider ends were words on some, numbers on others and absent on
`Field` sliders (Front Weight Bias, ARB Share); every slider now labels both ends, words for a
direction and the range with its unit for a quantity. Bottom-Out g gained the ROAD / FIRM /
RACE ticks Ride Stiffness has, and Power Split's centre tick reads 50/50.

Option selectors were twenty hand-built flex rows: five or six buttons wrapped 5 + 1 or crammed
("CO-SOLVE", "ROLL °", MAN at 26 px on a phone), some sat beside their label and some under it,
and the unselected state was the disabled grey. They are all `OptionSeg` now, label above,
balanced rows, with a brighter unselected state and a filled selected one. A scrollbar appearing
used to shift the whole sidebar about 13 px and rewrap Diff Type; the gutter is now reserved.

The layout edit view looked like the regular one until hovered, which touch never does: it now
frames both panels, outlines every hideable part, and pins its title bar. RESET grew from
42 × 18 px to at least 64 × 26, and its SURE? fills amber and waits 5 s instead of 2. Number
boxes share one right edge (the unit slot keeps two characters), the tyre inputs line up, and the
derived tyre radius is no longer bolder than the input. Control labels are Title Case (Exit,
Power Split, Alignment Mode, Bump Balance; group headings stay capitals), MANUAL alignment labels
no longer cut to "Camber …", and a sidebar ⓘ opens its tip beside the sidebar instead of over
the next control.

## Changed — BeamNG output: grid holes, floor-ARB text, soft-ARB figure, units dialog

A visual review of BEAMNG mode found:

- **Grid holes.** RWD and FWD have one diff, but the 2-column grid kept a `<div/>` placeholder for
  the missing card, so Brakes sat alone on one row and the diff dropped into the next with blank
  space beside both. The grid now puts the single diff beside Brakes (FWD's left, RWD's right) and
  has no placeholders. Front/rear rows also drifted apart whenever one side's meta wrapped;
  `BeamngGrid` now holds each `Pair` section level with its partner.
- **ARB at the floor.** ROLL ° at BeamNG's floor printed 0 N/m on both axles while the warning said
  the bars were "split to hold the balance" and the ARB Bias readout showed F 52% / R 48%. With
  both bars at 0 the warning now says so, and the readout says NO BARS.
- **Soft ARB.** The note told BEG/INT users to "treat it as a direction", which they could not fix,
  since ARB Motion Ratio is PRO only. It was also shown on both cards, shown at 0 N/m, and dropped
  from both cards as soon as either axle's ratio moved off 1.0, although the other still read at
  1.0. Each soft axle's row now adds a `≈` rate at `ARB_MR_TYPICAL` (0.45), and one note under
  both cards names the soft axle(s). The default was deliberately not changed to 0.45:
  `encodeTune` omits ids 68/69 at the default, so every share code written at 1.0 would have
  decoded at 0.45, while saved tunes (which store 1.0) would not have moved.
- **Mode strip.** It wrapped mid-phrase and showed in BEG. Each item is now one unbreakable unit
  with its subsystem named (DAMPERS gained a label), and BEG shows only the warnings.
- **Diff cards** gained the Forza card's ⓘ, the `diffView` header (mode and type) and the
  RECOMMENDED type box, now the shared `DiffTypeRec`, since the type scales BeamNG's locks too.
- **Front Suspension ⓘ** covered the Anti-Roll row it explains; it now opens upward (`Hint`'s
  `above`) when there is room.
- **No sign of the mode** in the sidebar: a BEAMNG line now heads it.
- **UNITS dialog**: the spring-rate buttons stay selectable in BeamNG, where they do nothing, and
  Esc did not close the dialog. The buttons are now disabled there, Esc closes it, and ALL METRIC is
  pointed out while inputs are still imperial.

## Changed — guides no longer chain, and their cards stay on screen

Closing the BEG or INT guide opened the COMPLEXITY LEVEL popup at once. Its tier preview always
highlighted BEG, so in INT it disagreed with the header, and PRO opened no popup at all. Then
expanding the Handling Balance bar for the first time opened a third, six-step guide. Every tier
guide now ends the same way: its last card carries a `TUT_END_NOTE` line (the tier it unlocked,
or for PRO how to reopen it), and DONE or ✕ just closes it. The balance guide opens only from the
expanded panel's ? GUIDE. The popup shows only for a stored `suspos_onboard_v1` of `false`, with
the current tier highlighted.

Steps now say when their controls are elsewhere. INT's AWD Center Diff showed on a RWD car with
nothing lit; a step's `skip` now drops it there, and NEXT, PREV and the count step over it. PRO's
Mech Balance Target, Balance Target Mode, Alignment Mode, ARB Balance Modes and Manual
Differential steps described controls that only render in another mode. An `absent` note on the
card now says how to reach them. PRO's copy is shorter (about half), its Hz MECH step spotlights
only RIDE, and a Vehicle DNA step closes the guide.

Placement: the card read its own height before the off-screen line was added and ran off the
bottom (INT VISUALS, PRO Hz MECH and Load Transfer), so it now re-measures when its height
changes and when a transition ends. The phone drawer's slide could outlast the last timed measure
and leave the card anchored to where the drawer had been, which is probably the reported "BEG
steps 6–8 anchored to the wrong control". Output steps scroll their spots to the top of the
results, so Reading the Results no longer covers the cards it names. With no room on either side
the card docks to an edge instead of centring, which had covered the expanded balance panel's
header. Garage steps put the card left of the overlay, and the ring inside it, where it had
lost its right edge off-screen. The ⟲ reported as left "pink-highlighted" after the PRO guide is
its permanent colour, not a leftover ring.


## Changed — glossary navigation, search, Back and one-line summaries

A review found the TERMS glossary hard to move around: about 58 screens with no index,
section headers that scrolled away, search results in document order with no count and a
box that resized as they changed, SEE jumps with no way back, and scope chips that looked
disabled under ALL. `GlossaryModal` now has a section strip, sticky group headers, a fixed
height, a ranked search view (name hits first) with a hit count and highlighted matches, a
BACK button and stack, scope chips that pick your own tier under ALL, a legend for the
your-tier dot, and touch-sized controls below 768px. Every entry opens with a one-line
summary from `GLOSSARY_SUM`. TIME SYNC, HYBRID, EQUAL FORCE, LANDING, Mech Balance and
Natural Balance titles follow one style, and Mech Balance, Natural Balance and the Balance
Slider now link to each other.

## Changed — PRO balance UX: MECH switch notice, reach warning, unlock, zoomed guide, labelled deltas and units

- Switching ARB Balance Mode to MECH or CO-SOLVE (or BALANCE's new UNLOCK button) now prints
  `balSwitchNote`: the target, mech balance before → after, and the Handling Balance before → after.
  The 0.60 default (`MECH_BALANCE_TARGET`) is unchanged.
- `mechReach` drives an orange `⚠ TARGET NOT REACHED` / `⚠ BARS AT THEIR LIMIT` box in BALANCE and
  ANTI-ROLL BARS, and a `mechedge` output warning. A target met only with a bar pinned on its floor
  or ceiling (a fresh build's 0.60 on the default car) used to show nothing but the row's FLOOR tag.
- Read-only BALANCE shows a TARGET OFF panel with an UNLOCK button (Hz MODE MECH under MAN stiffness).
- The Balance Guide strip zooms to its markers by default (`guideFull` toggles the full 0.05–0.95).
- CURRENT/TARGET Δ reads "from NAT"; GEOMETRY GAP names both its ends (NAT → target, or → 0.50).
- NATURAL shows `target = NAT + offset`, marked `default` while no offset is stored. The glossary
  said a fresh build's NATURAL starts at 0 offset; the code aims at 0.60, so the text was fixed.
- Headline labels its scale: NET … pts below PRO, MID … % in PRO; both hints say they differ.
- Manual diff locks have sliders and a typical-range band; Diff Type and Diff Mode buttons are
  full width and taller.

## Changed — pinned UI gives the results their screen back

The disclaimer was pinned under the results; it is now the last thing in the results scroll.
The expanded Handling Balance panel grew the footer until the results kept about one row (PRO:
none); it is now a drawer over the results, anchored on the footer's top edge, capped at 80%
(phone 85%) of the results area (`outH`, measured live) and scrolling inside, with ✕ CLOSE at
every width. Its RESPONSE rows ran 2 px wider than their scroll box, clipping the % column; the
box gained 4 px side padding. VISUALS groups now open one at a time under a vh cap, replacing
the measured `visCaps` cap that let the open card take about half the sidebar. On a phone the
footer header shows the headline value and verdict (label shortened to BALANCE, PRO's FIT? /
MECH chips wrap to a second line whenever the row is too narrow); before, the chips pushed the
headline off a 375 px screen and clipped its verdict at 800 px with the sidebar open.
Forza's output column is capped at `OUT_MAX_W` and centred, so on a wide monitor a value no
longer sits ~1200 px from its label; BeamNG's two-column grid keeps the full width.

## Fixed — BeamNG spring tag disagreed with the slider; output warnings overprinted figures

From a visual review of BeamNG mode.

- **2.50 Hz read FIRM in the output and RACE on the slider.** `springView` tagged each row from
  `tune.fHz`/`rHz`, which BeamNG re-derives from the spring snapped to 500 N/m. 2.50 Hz
  snapped to 2.497 Hz: printed as `2.50 Hz`, tagged FIRM. Horizon, which does not snap,
  read RACE. The tag now reads the pre-snap Hz (`physics.frontHz`, `tune.rHzTarget`), the
  same pair the RIDE REF. switch uses for the same reason; see [PHYSICS.md](PHYSICS.md).
- **"⚠ UNDERDAMPED" painted over "0.40s settle" on the BeamNG suspension cards.** In
  `OutRowBody` the note sat outside the box the figures wrap in, and could not wrap itself.
  On the narrow two-column cards the figures overflowed under it. The note now sits in the
  same box, pushed right with `marginLeft:auto`, so it drops onto its own line when there
  is no room. Wide cards look as before. The spring tag wraps the same way.

## Fixed — three code-review findings: preset game mode, track width, MECH Δ colours

From a full review of `index.html` on 2026-09-18. A fourth finding, the BeamNG Ride Stiffness
wheel stall, had already been fixed (see "the scroll wheel stalled on Ride Stiffness in
BeamNG" below) but was still listed as open.

- **Loading a factory preset switched the game to HORIZON.** `PRESET_SAVES` spread `DEF_FE`,
  so every preset carried `gameMode:'horizon'`, and `loadPreset` wrote it over the user's
  game. `loadPreset` now keeps the current `fe.gameMode`. Nothing else needs converting:
  no preset uses ARB MAN or BASIC, the only fields whose units depend on the game
  (`crossArbUnits`).
- **Track widths above 2.2 m were cut on reload and in share codes.** The Track Width F/R
  fields accept 1000–2600 mm, but `sanitizeTune` clamped `trackF`/`trackR` to 1.0–2.2 m.
  The clamp is now 1.0–2.6 m, matching the fields. Ids 5/6 are raw numbers, so the codec is
  unchanged; an older app reading a code with a track wider than 2.2 m still cuts it.
- **The PRO footer's MECH Δ used the old colours.** Rear-biased read blue and front-biased
  amber, the reverse of the Balance Guide's orange = oversteer side, blue = understeer side.
  The delta and its hint now use the Balance Guide's colours.

## Changed — ALIGNMENT, BRAKES and DIFFERENTIAL output name their modes

The three cards showed values with no sign of how they were reached: ALIGNMENT had no header,
BRAKES tagged its bias FRONT above 55%, REAR below 50% and NEUTRAL between (so 54% front read
neutral), and DIFFERENTIAL's header named only the diff type. Their headers now name the modes
(`AUTO · TRACK · NUDGE MECH 50%`, `GRIP 1.00 g`, `AUTO · SPORT · MATCH CHASSIS`), and rows carry
what those modes set: the camber at the tune's roll, the brake centre and shift (or ENTRY BRK),
and the effective lock on a non-Race diff. The brake row tags LIMIT when the 40–68% span held a
REC or GRIP bias short of centre + shift, which it did silently before (a GRIP centre of 74% with
any shift printed 68% with nothing to say why). `camberGainOf` lifts the camber gain out of
`computeAlignment` so the output reads the same figure.

## Fixed — DAMPERS values pushed off the card on a phone

The DAMPERS output's three row figures (settle, force, ζ) made a rebound row wider than a
375 px screen. Every part of an output row was `nowrap`, so nothing could give, and the value
and its `/ 20` went off the card's right edge: the one number the row exists to transcribe. The
meta figures now sit in one box that wraps onto a second line under the label; on desktop the
rows are unchanged.

## Changed — ANTI-ROLL BARS and SPRINGS output name their modes

The ARB header read `ROLL x°` and the SPRINGS header `REAR ×y`, which said nothing about how
either was solved, and the ARB rows' LOW/MED/HIGH/MAX tag repeated the amber over-88% warning
in four colours. As DAMPERS already does, the headers now name the settings
(`SHARE 25% · NEUTRAL EQUAL ROLL · 1.20°`, `FLAT RIDE 70 mph · FRONT REF`), and the row
figure the active mode sets is brighter. ARB rows tag only a pinned bar (FLOOR, CEILING);
spring rows keep the Hz band but show CLAMPED or LIFT RISK on the axle it affects. The roll
warning names the bar at its ceiling and points Target Roll Angle at the roll reached; the lift
warning gives the rear/front ratio against its ×1.20 line and names the Balance Target slider in
use. `arbCtx`, the tag's only source, is gone.

## Changed — output warnings are written once, for both layouts

The roll-target, mech-balance, Hz-clamp and wheel-lift warnings were written out twice: inline in
the Forza ARB and SPRINGS cards, and again in the BeamNG layout's `warnBox` list. The only
difference was the `mechReachNote` limit argument (`lim.arb` in one, `physMode?null:lim.arb` in
the other, the same value in each layout). They now come from one `outWarns` view, with the damper warnings, and one `OutWarn` box.
The Forza amber border moves from `#f5a623` to the text's own `#f59e0b`, as BeamNG already drew it.

## Changed — the DAMPERS output names its modes and shows what they equalise

The output header read `F/R BIAS x% F · BUMP y% ζ`. F/R BIAS was the front's share of rebound ζ,
labelled "50% is balanced", which is only true under STANDARD: TIME SYNC, EQUAL FORCE and HYBRID
leave ζ unequal on purpose, and bump's split never showed. `BUMP y% ζ` was the bump anchor before
the front/rear split (under LANDING, solved before CO-SOLVE moved the rear Hz), so it matched
neither row, and under EQUAL CATCH it was not used at all. The header now names the settings
(`HYBRID · LANDING 120% / EQUAL CATCH`), and the rows carry the figures the active modes
equalise, brighter, from the sidebar table's own `damperMetrics`.

Row flags followed different rules from the sidebar: no CROSSED, OVERDAMPED on a LANDING bump
the solver itself put at 115%, and the landing warning checked only the ride-reference axle, so
an EQUAL CATCH axle pinned short of the drop said nothing. Rows now flag SHORT > CROSSED >
OVERDAMPED > UNDERDAMPED, and the warning names every short axle and why.

The click-range warning always said to lower Rebound ζ or Bump Ratio (BEG: Character toward
AGILE). Off the 1-click floor that is backwards, and under SETTLE TIME, INDEPENDENT or LANDING
those controls aren't there. `computeTune` now reports `dampClamp` per stroke and the warning
names the active control and direction.

## Changed — the DAMPERS table shows bump settle and force under an own BUMP BALANCE

BUMP BALANCE TIME SYNC, EQUAL FORCE and HYBRID each equalise a bump metric, but the table's
Settle and Force rows are rebound-only, so the table just highlighted Bump ζ, whose front
and rear figures differ by design under those modes. You couldn't check whether the solve
did its job. Bump Settle and Bump Force rows now appear while BUMP BALANCE is not SAME, and
the highlight goes to the row bump's mode equalises.

## Fixed — the scroll wheel stalled on Ride Stiffness in BeamNG

Ride Stiffness (INT/PRO and BEG) was bound to the Hz the tune delivers (`tune.fHz`, or the
rear or average), and FeelSlider's wheel steps from the value a slider is bound to. In BeamNG
that is the snapped spring's Hz. At the soft end of a light car one 500 N/m step is worth more
than a whole 0.01 slider step, so the snapped Hz could sit more than half a step below the
setting: stored 0.82, shown 0.8124, a notch up gave 0.8224, which rounded back to 0.82. The
wheel stayed stuck there (49 of 50 notches did nothing), and the number box printed `0.812386`.

Both stiffness sliders now show `fe.rideStiffness`, and Bottom-Out shows `fe.rideBottomG`. The
wheel step is the pure `wheelStepOf`. The BOTTOM G's button and the BOTTOM G's mirror now seed
from the stored setting too: the BeamNG snapped Hz they read before moved the stiffness onto
the snap on every seed. `tests-ride.js` drives the wheel across the whole band from both
bindings, and the snapped one must still stall, so the fixture keeps testing something.

## Fixed — CO-SOLVE's REAR / SHARED slider landed up to 0.4 Hz from the value set

Under CO-SOLVE with a REAR or SHARED Ride Reference, `feelToPhysics` has to find the front Hz
that the front → rear solve carries to the slider's value. Auto Spring Share's `S` moves with
that front Hz, so it ran a two-pass fixed point (the fix recorded further down, "CO-SOLVE's
Hz-slider pre-inversion ignored Auto Spring Share"). Two passes did not converge: on a heavy
FWD car REAR 2.75 Hz delivered 3.17 Hz under ROLL and 4.00 delivered 4.25 under SHARE %, and
ROLL never settled however many passes it got, swinging by 0.2–0.4 Hz. The slider shows the
delivered Hz, so it jumped away from where it was dragged.

It now bisects the front Hz on `coSolveRearOf`, the same function `computeTune` takes its rear
from, so the two cannot disagree. The rear rises with the front everywhere except a few
thousandths of a Hz at `S`'s search kinks, so the bisection holds: worst miss across three
chassis, four ARB modes and five targets is 0.0003 Hz. The same MECH lesson is recorded further down,
where its two-pass estimate diverged under ROLL ° and was replaced by a bisection too.
`tests-ride.js` pins it.

## Fixed — a leftover BOTTOM G's froze the Hz slider where BOTTOM G's is hidden

The BOTTOM G's effect resolved `rideBottomG` to Hz whenever `fe.rideStiffMode` was
`bottomG`. It never asked whether that slider could be seen, and two places hide it:
BEG, which has no STIFFNESS toggle, and INT/PRO with CHASSIS → MANUAL, which hides the
STIFFNESS row. Both show the Hz slider instead, and every drag was resolved straight back to
the stored target, so the slider would not move. Reproduced in BEG (dragged to 1.30, read 1.93)
and in PRO under MANUAL.

The decision now lives in the pure `bottomGStep`, which takes a `live` flag. While the target
is out of reach it lies dormant. When it comes back it is mirrored from the springs as they
stand, the way an axle switch mirrors it, rather than resolved from a target the user could
not see. Two smaller drifts in the mirror went with it: it rounded the mirrored g to 0.01, so
the resolve that follows moved the stiffness by up to ~0.002 Hz, and it read BeamNG's snapped
Hz.

## Fixed — RIDE REF. moved the springs when the derived axle was clamped, and in BeamNG

"Switching never changes the actual Hz" held only while the Hz mode could re-derive the other
axle. With the derived axle clamped at the band edge it could not. FRONT 5.00 ×1.60 asks for
an 8.00 rear and runs 5.50; switching to REAR anchored 5.50 and derived 5.50 / 1.60 = 3.44 at
the front. FLAT RIDE and MECH did the same, by up to 1.5 Hz. `rideRefSwitch` now solves each
candidate and, when it misses, rehomes the Hz mode to MULTIPLIER at the ratio the car runs (or
INDEPENDENT, outside 0.50–3.00). That's the rule INDEPENDENT → SHARED already followed.

Three smaller drifts went in the same change:

- **BeamNG read the snapped springs.** REAR and SHARED read `tune.rHz` (the rear the snap
  delivers), so the switch re-snapped and could move a spring one 500 N/m step. The switch now
  reads `tune.rHzTarget`, the pre-snap rear, and nudges the stiffness along its grid to keep
  both snapped springs.
- **The held ratio and INDEPENDENT Hz were rounded to 0.01.** Worth up to ~0.015 Hz on the
  derived axle; now `holdHzMult`'s 0.0001 grid and the 0.001 Hz grid.
- **The MULTIPLIER Hz-mode button seeded a ratio outside the slider's 0.50–3.00.** Every other
  site clamped it.

The states that still have no exact form are in KNOWN_ISSUES.md.

## Changed — MEASURE ARB takes four readings and can give each axle its own click scale

Step 2 averaged two single-scale solves (bars `1 / H` and `H / 1`) into one click scale for
both axles. Balance came out wrong on front-heavy FWD cars and on cars with unequal track
widths, which are the cases where Forza's front and rear clicks can carry different stiffness.
One scale can't express that. The Scirocco R's own readings (FWD, 65% front) fit only
front/rear ratios of 1.02–1.31.

Just splitting the scale over the same two readings would have been worse. Each axle's scale
would rest on one 2-decimal reading, which simulated 3–5× worse than the average on a car whose
axles match. Step 2 now takes four (`arbProbesOf`: adds `H / H` and both at half), and
`fitArbScales` keeps one shared scale whenever one explains every reading within Forza's
rounding, fitting a front/rear pair only when none does. Simulated worst balance error: 0.002 →
0.002 on matched axles, 0.017 → 0.004 at a 1.3 ratio, 0.032 → 0.004–0.005 at 1.6. See
[PHYSICS.md](PHYSICS.md), "ARB click scale".

- **New `ch.measuredArbClickR`, codec id 90**, the rear scale, `null` = same as the front.
  `measuredArbClick` (id 74) keeps its key and is the front scale when split, so existing
  saves and codes are unchanged and a one-scale car never emits id 90.
- **`arbScaleOf` takes an axle**, and every click↔roll-stiffness conversion now goes through
  `arbClickRsOf(ch, axle)`. A call site left on one scale would silently apply the front's to
  the rear.
- **`ARB_SCALE_SPREAD_WARN` is retired.** Its A/B gap was mostly rounding plus exactly the
  asymmetry now fitted. Each reading instead shows its residual against the fit, and
  `ARB_FIT_MISFIT` (0.0075) warns when no pair explains the four.

## Changed — the app compiles once per version, not on every load

Every load ran the whole of `#app-source` through `Babel.transform` with the `env` preset,
which rewrites modern syntax down to ES5. That took about 5.5 s of a 5.4 s DOMContentLoaded,
with every CDN file already cached. Two changes:

- **`env` and its three syntax plugins are gone.** The compile is now preset `react` plus
  `transform-block-scoping`, about 0.7 s. Dropping `env` outright failed on load with
  "Cannot access 'rearHzMode' before initialization": the source reads some bindings above
  their declarations and has relied on `env`'s const→var all along. Block scoping keeps
  exactly that; see [KNOWN_ISSUES.md](KNOWN_ISSUES.md). The native-syntax floor is now
  Chrome 85 / Firefox 79 / Safari 14, set by `??=`.
- **The compiled output is cached in IndexedDB**, keyed by the exact source and compile
  settings, and `babel.min.js` loads only on a miss. A repeat visit rendered in about 60 ms
  against about 800 ms for a miss. See [PERSISTENCE.md](PERSISTENCE.md).

The bootstrap sits outside `#app-source`, so this push did not light the update notice in
open tabs; they pick it up on their next reload.

## Fixed — LANDING bump under BUMP BALANCE STANDARD ignored CO-SOLVE's rear Hz

`computeTune` re-solves each damper stroke on the post-CO-SOLVE rear Hz, but skipped any stroke
on STANDARD because STANDARD's split is Hz-agnostic. LANDING's anchor is not: it is the drop
solve on the ride-reference axle's Hz. So with CO-SOLVE moving the rear Hz and a REAR (or
SHARED) Ride Reference, STANDARD kept feelToPhysics' stale anchor while SAME and every other
BUMP BALANCE re-solved it. In one report STANDARD exported 31% bump against 55% for the other
modes, and its Catch row fell well short of the drop. Bump now re-solves under LANDING whatever
the mode. The Drop slider's ζ readout read `physics.bumpZeta*` too, so it disagreed with the
DAMPERS table under CO-SOLVE (35/31 against 55/54). It now reads the tune's zetas, as the table
does.

## Changed — BRAKES can be set to STOCK, for cars without race brakes

Many meta Forza tunes skip race brakes, and without them the game has no brake balance to set,
yet BRAKES still solved a bias and the balance bar, PRO's ENTRY phase and GRIP USE all counted
it. BRAKES now opens with **Brakes: RACE / STOCK**. STOCK takes the brakes out: no bias, no brakes
row, BRK 0, a BRAKES card that reads STOCK. It is a share-code field (id 89), so a STOCK tune
reads as STOCK on the other end. The bias settings stay underneath for when RACE comes back.

## Changed — PERSIST: hidden settings can hold their values through loads

Fixing a setting for good (meta Forza ARBs at MAN 1 / 65) meant re-entering it after every
preset, LOAD BUILD, LOAD CODE, DNA apply or RESET. The edit view now has a PERSIST switch above
its banner; with it on, whatever is hidden in the current tier holds its value through all of
them, and a sidebar line says how many settings were kept.

- **The first design hid the problem.** A second functional update queued after the load looked
  enough, but `usePersist`'s setter evaluates function updates against the render-time value,
  so it would have restored from before the load and silently undone it. The hold is applied
  in the recording setters instead, per write, while a commit runs.
- **Holding is what the user sees hidden in this tier**, not a separate pin list: a control
  visible in INT is not held there even if PRO hides it, so a load never leaves a visible
  control mysteriously unchanged.
- **A hidden section holds more than its RESET.** ANTI-ROLL BARS' RESET doesn't own `arbManF`
  / `arbManR`, but the MAN values are the point of hiding it, so a section holds its items'
  fields too.

## Changed — RESUME points are saved by title; the card flags spots out of view

- **RESUME stored bare step indices** (`suspos_tutorial_step_v1`), so every added or removed
  step moved every later save: the INT Key Terms cards moved saves on by two, and the spot
  splits would have moved them back by one or two. `suspos_tutorial_step_v2` stores
  `{title, step}`: the title finds the step wherever it moved, the index only stands in for
  a removed step. `_v1` is read once and converted by title, counting each guide without
  the steps added since (`TUT_ADDED_SINCE_V1`, frozen), so nobody's place shifted.
- **Spots off screen were silent.** BeamNG's "Alignment, Brakes & Diff" spots BRAKES and the
  diffs above the suspension cards and ALIGNMENT below them, and a short window showed only
  the top. The card now says how many spotted parts are above or below what their scroller
  shows, and the count follows the scroll. Scrolling to them was the alternative, but any
  scroll that reveals one part hides another.
- **`:has()`'s fallback was considered and left out**; see KNOWN_ISSUES.

## Changed — guide steps point at single controls, cards and bar parts

Tier guide steps spotlit whole zones (whole sidebar sections, the whole results panel), and
the balance guide spotlit nothing. Steps now carry a `spot` list of the edit view's part ids
plus `SPOT_MARKS` for parts it can't hide, ringing those and fading the rest of their zone.
What came out of it:

- **Broad steps split.** BEG and INT "Reading the Results" became the suspension cards, then
  a new "Alignment, Brakes & Diff"; INT gained "Entry & Exit Lanes" after its balance bar
  step; PRO gained "Mech Balance & Response", which "Handling Balance Expanded" had left to
  TERMS chips. Saved RESUME points were step indices, which these splits would have
  shifted; the entry above moved them to titles first.
- **"Sharing & Backup" spotlit the garage** while describing SHARE, a toolbar button. It now
  focuses the toolbar and spots SHARE.
- **The balance guide didn't bring hidden parts back.** Only `tutMode` emptied the hidden
  list, so a user who had hidden the bar's stack got a guide explaining a bar that wasn't
  there. `guideOn` now covers both guides, and the balance guide also leaves the edit view
  and disables EDIT.
- **"Left of centre" was not "in the sidebar".** The card positioner treated any target
  whose midpoint sat left of centre as a sidebar target. With the sidebar closed, the
  full-width bar lanes sit just there, and the card landed on top of them. A sidebar target
  is now one that ends at or before the sidebar's right edge.
- **List order isn't page order.** Output steps name both games' cards; BeamNG's BRAKES
  comes first on the page but not in the list. The scroll goes to the topmost spotted part,
  and when the spotted parts fill the screen (the expanded balance panel), the card tries
  the step's first spot alone before centring.

`tests-sections.js` now checks every spot id against `HIDE_ITEMS`, `SPOT_MARKS`, the step's
focus and the guide's tier.

## Changed — the SECTIONS modal became a layout edit view, down to single controls

The modal could hide whole sections and the DNA / CHECK buttons. EDIT now switches the page
into an edit view where any control, output card or row, or balance-bar part is clicked grey
(a whole section through a small HIDE button in its header, which still collapses as usual),
and DONE leaves it hidden. What carried over, and why:

- **The stored list kept its key and shape** (`suspos_hidden_v1`, per tier). New ids sit in
  the same arrays beside the old section keys, so nothing needed migrating. That is also why
  `tbDna` / `tbCheck` keep their pre-dotted spelling.
- **The trap is the same one, one level down.** A hidden control can still be moving the
  tune. Per-control stubs would have put the clutter back, so each section carries one line
  counting its changed hidden controls. Counting by field alone over-reported: a value left
  behind by another mode (Rebound ζ under SETTLE TIME, CG Height while it is computed from
  ride height) read as "still applies" when it did not. Items carry a `live` mode for that.
- **Hiding a card must not hide its warnings.** Wrapping a whole card took its clamp warnings
  with it, so the warnings moved into a `<Keep>` that outlives the card, and the BeamNG
  summary strip hides only its figures, never its warnings list.
- **A `Hide` inside a `Hide` is inert**, because the outer wrapper's body is `inert` in the
  edit view. A whole card would have locked its own rows, so `Card` and `Sec` carry their own
  header toggles instead of being wrapped.

`tests-sections.js` now also checks the render against `HIDE_ITEMS` both ways.

## Fixed — tests-docs.js failed TUTORIALS step text on a CRLF checkout

With `core.autocrlf=true` (the Windows default) `index.html` and `docs/` check out CRLF. The
TUTORIALS step-text check cuts each `####` heading at `'\n'`, so every heading kept a trailing
`'\r'` and failed against the code's titles even though both printed the same. An LF worktree
of the same commit passed, which is how it surfaced. `tests-docs.js` now reads every file
through one `read` helper that normalises `\r\n` to `\n`, so no check depends on line endings.

## Changed — PHASE Balance Target; EXIT read at its load; mode-switch glossary corrected

PRO's Balance Target gained PHASE (id 53 index 4, EXIT Load id 88): GRIP's anchor moved to
centre ENTRY, MID and EXIT, see FORMULAS.md "PHASE target". Two behaviours changed with it.
While PHASE is solving, the Handling Balance EXIT row is read at PHASE's EXIT Load rather than
always at `EXIT_G`, so the panel shows the figures the target balanced; outside PHASE nothing
moves. And the glossary's Balance Offset and Mech Balance Target entries said a mode switch
keeps the target where it is. Only MANUAL does that: NATURAL, RANGE and GRIP have opened at a 0
offset since the change below, and PHASE does too. Both entries now say so.

To build PHASE's inputs ahead of the solve, App's brake-bias recommendation moved above
`resolveFeEffective` (nothing in it reads the tune), and `computeDiff`'s AWD centre clamp became
`awdCenterOf` so the same split is read before and after the diff exists.

## Changed — the 10% damping floor keeps the front/rear split

`splitDampZetas` used to clamp each axle to 10% on its own. With a soft anchor and a big
bias, the axle the bias pushed under 10% stopped there while the other stayed put, so the
split collapsed toward 1:1 exactly when it mattered — a LANDING anchor on FLOOR made Bump
Bias do nothing at all. `floorDampPair` now lifts both axles by the same factor until the
softer sits on 10%, for rebound and bump alike (RATIO bump on SAME too). EQUAL CATCH does
the same in drops: when an axle's solve floors, both target drops scale up so the Catch row
keeps Bump Bias's ratio. The price, recorded in PHYSICS.md, is that the anchor axle can sit
above its anchor, so SETTLE TIME's reference axle settles slightly faster than asked in
that corner. Tunes that never touched the floor are unchanged.

## Changed — LANDING keeps clear of the bump-stop zone

LANDING counted the whole ride height (less sag) as travel, while the SAG chart shades the
top 12% as the bump-stop zone. The two now agree through `BUMP_STOP_ZONE`: a drop is caught
when it stops short of that zone. Every LANDING tune re-solves to firmer bump, and the
biggest catchable drop at 3 g falls from about 600% to about 410% of ride height. The no-travel
readout is now `⚠ SAG IN BUMP STOPS`.

## Changed — the Catch row shows under every BUMP MODE

The DAMPERS table's Catch row (the drop each axle's final bump ζ absorbs) appeared only under
LANDING. It now shows whenever RIDE HEIGHT → CG is on, as a plain reading under BUMP RATIO and
INDEPENDENT, so a rally build can see what its bump already catches before switching modes.

## Fixed — applyDNA went past its 50 ms budget

`tests-dna.js`'s "applyDNA stays interactive" check started failing at about 60 ms after the
AUTO ARB / CO-SOLVE work. That work made `solveTune` keep stepping across flat segments instead
of giving up, so on the worst DNA case each solve ran `feelToPhysics`/`computeTune` about twice
as often; the number of solves per apply did not change. Profiling showed the real cost was
underneath: `parseTyre`'s regex, reached via `tyreWidths` from `axleGrip` on every grip
evaluation, was about two thirds of an apply's time, parsing the same two tyre strings tens of
thousands of times. `parseTyre` is now memoised by its string and hands each caller its own
copy. Results are unchanged — every resolution in the suite hashes identically before and
after — and across the suite's 240 runs the median apply fell from 5.4 to 1.4 ms and the worst
from 68 to 22 ms. The 50 ms budget stays as it was.

## Changed — bump can run its own damping balance (BUMP BALANCE)

One Damping Balance Mode and one Damping Bias used to split both strokes, so a tune
could not, say, settle rebound in equal time while sharing bump force equally. BUMP
BALANCE adds a second mode row and a Bump Bias for the bump stroke. Its default, SAME,
is the old behaviour, so existing tunes, presets and codes are unchanged (codec ids
86/87 are omitted at default). TUNE CHECK's IMPORT TUNE uses it: a decoded tune whose
bump splits differently from its rebound used to land with the rebound's split on both
strokes, and now imports both splits through BUMP BALANCE STANDARD. The rebound/bump
split code that `feelToPhysics` and `computeTune` each carried a copy of is now one
helper, `splitDampZetas`.

The DAMPERS section now runs rebound first, then bump: REBOUND MODE and its slider, Damping
Balance Mode and Damping Bias, then BUMP MODE and its slider (Bump Ratio, Bump ζ or Drop),
then BUMP BALANCE and Bump Bias. BUMP MODE used to sit between the rebound slider and
Damping Balance Mode.

Under BUMP MODE → LANDING, BUMP BALANCE adds EQUAL CATCH. LANDING solved bump ζ for the drop
on the ride-reference axle only, and the other axle got whatever the balance split gave it,
so the Catch row often showed it falling short. EQUAL CATCH solves each axle for the drop on
its own Hz and ride height.
## Changed — Hz MODE MECH is hidden under NEUTRAL CANCEL

CANCEL splits the bars so they cancel whatever balance the springs set, and on AUTO grows the
budget to do it. Rear Hz Mode MECH moves the springs toward the Balance Target, so with both on the
bars undid every move and the balance sat near the weight split whatever the target said. 11 of 18
swept cases missed by more than 0.01, 7 of them with no warning: `rearHzClamped` was false because
the springs reached their ratio, and `mechBalClamped` covers only ARB Balance MECH/CO-SOLVE.

The MECH button is now hidden while CANCEL is active (`neutralCancelOf`; MAN stiffness bypasses
Balance Mode, so it doesn't count). The CANCEL and NEUTRAL buttons switch a stored MECH to
MULTIPLIER at the ratio the car was sitting at, as the MULTIPLIER button seeds it, so the springs
don't move. An App effect does the same for every other way the pair can arrive (LOAD CODE, LOAD
BUILD, a preset, leaving MAN), at the ratio that render solved. EQUAL ROLL keeps MECH, because its
bars follow the springs and the sweep found no misses there.

## Fixed — AUTO ARB stiffness with CO-SOLVE and Rear Hz Mode MECH

Three changes, found by sweeping 20 chassis variations against Balance Targets 0.40–0.60 in every
pairing of AUTO with MECH and CO-SOLVE.

- **CO-SOLVE on AUTO now grows the bar budget the way MECH on AUTO already did.** CO-SOLVE hands
  Spring Share's part of the correction to the springs and the rest to the bars, but the bars
  only had AUTO's plain roll-feel budget. With Spring Share at 0%, 306 of 900 Horizon cases and
  300 of 900 BeamNG cases missed by more than 0.01, up to 0.19. Now 111 and 0, and every
  remaining Horizon miss has a bar on the 65-click ceiling. The growth was left out of CO-SOLVE
  on purpose, because Auto Spring Share's search simulated the plain budget. That search now
  calls the same `autoReachBudget` helper, so it judges the budget the tune will actually get.
  With Auto Spring Share on, misses went from 6 to 3 of 900, with the same average bar share.
- **Rear Hz Mode MECH models the bars it springs around.** `mechSpringSplit` assumed WEIGHT's
  bars split at the geometric natural balance, rather than at the weight % (OPPOSITE and ARB
  Bias included), treated CHASSIS bars and ROLL °/BASIC budgets as adding nothing, and read a
  SHARE % default of 20 where everything else reads 15. It now reads the split and the budget as
  `computeTune` does, and bisects the Hz ratio on the combined balance. Its earlier two-pass
  estimate diverged when the bars carried most of the roll stiffness: ROLL ° on soft springs
  sent the rear Hz back down as the target rose. `solveTune`'s secant used to close most of the
  gap, so final results barely move. The first pass, in BeamNG with AUTO, went from 0.019 to
  0.002 average error.
- **`solveTune` no longer stops on a flat step.** When two runs gave the same balance (a clamp
  holding both, usually rear Hz on `HZ_MIN`), the secant stopped there, although the target
  could lie past the clamped stretch. It now steps on, doubling, and keeps the best run. This
  surfaced with the model above, whose better first guess on one BASIC case started inside such
  a stretch. One Vehicle DNA test fixture changed as a result: pitch alone now reaches the
  balance there, without moving the ARB share ranked above it, so the joint-move test uses a
  RALLY / B-ROAD fixture instead (docs/DNA.md).

The BeamNG "no bar budget" test compared roll-stiffness space against the displayed-balance
target, and failed once the search found a bar that moved the display toward the target. It
now judges the displayed balance.

## Fixed — MAN ARB stiffness: cross-game loads, MECH rear Hz, a hidden CO-SOLVE, the BeamNG ceiling

Four bugs in Stiffness Mode MAN, fixed together.

**Cross-game loads converted bars that were already in the right units.** An App effect on
`physMode` converted `arbManF`/`arbManR` between clicks and N·m/rad whenever the
click/physical flag flipped. LOAD CODE OVERWRITE, LOAD BUILD and presets flip it too, with
bars already in the new mode's units, so a Horizon MAN code (20 clicks) loaded in BeamNG
became 20 / 26000 ≈ 0 N·m/rad, and a BeamNG build (48000) loaded in Horizon became ≈27.7M
clicks. Only undo was exempt, through `restoringRef`. The effect is gone: the game-mode
selector converts in the same update that changes the mode (`switchGameMode` →
`crossArbUnits`), and a load never converts, with one exception. Ticking SPRINGS (which
carries `gameMode`) without ARB keeps the reader's own bars, so `mergeTune` carries those
across exactly as the selector would. Converted clicks now also land clamped to the new
mode's ceiling.

**Rear Hz Mode MECH ignored MAN's bars.** `feelToPhysics` has a closed-form solve that sets
the springs around fixed bars, but it keyed on `arbBalMode === 'man'`, which `sanitizeTune`
and the mount migration both rewrite to `arbMode: 'man'`. The solve never ran, and the
springs were solved as if the bars weren't there: 0.416 achieved for a 0.47 target on the
default car at 30/10 clicks. CODE_MAP had listed the branches as retained legacy, reachable
only before the migration. Where they did run, they read BeamNG's N·m/rad as clicks and
railed the rear at 5.5 Hz. They now key on `arbMode` and read the bars through `manArbRsOf`,
the same clamp `computeTune`'s MAN branch uses (`manArbIn`). BeamNG lands within about
0.001 of the target. Forza is as close as AUTO bars get with the same target, since Forza's displayed
balance adds the tyres in series to a solve made in suspension space.

**A CO-SOLVE left over from before MAN kept re-solving the springs.** MAN hides Balance
Mode, and `hasBalTargetSolve` already said a leftover CO-SOLVE "must not count". Yet
`feelToPhysics` and `computeTune` still ran CO-SOLVE's rear-Hz solve: on the default car the
rear went from 1.93 to 2.08 Hz, and with RIDE REF. REAR the front from 1.59 to 1.42 Hz. It
also hid Hz MODE, so the only way out was to leave MAN. Under MAN, `feelToPhysics` now reads
a stored CO-SOLVE as WEIGHT (which MAN ignores), and the ARB section's MECH and CO-SOLVE
readouts hide (`coSolveOn`). The stored value is kept and returns with the next non-MAN
stiffness mode. This replaces the "left as a follow-up" note in the MAN-vs-MECH entry
further down: under MAN there is no Balance Mode, so none of its readouts are live.

**BeamNG MAN values above ≈200000 N·m/rad didn't survive a share code.** The field takes
0–200000 N/m, but storage is N·m/rad (`k·track²·amr²/2`), and `sanitizeTune` applied
200000 to the stored value. Any track over 1.41 m could type a bar the code then cut. The
stored ceiling is now the field's at the widest track (2.6 m) and the largest ARB motion
ratio (1.5), named `ARB_MAN_LIN_MAX`. The field's arrows step by BeamNG's 1000 N/m grid
rather than 500.

Tests: **MAN ARB units across a game-mode change** in `tests-share.js`, and **MAN ARB
stiffness** in `tests-beamng.js`. All of them fail against the old code. Checked in the
browser: HORIZON → BEAMNG → HORIZON → MOTORSPORT kept 20/12 clicks ↔ 25947/14971, and undo
stepped back through each without converting twice. The first two bugs came from the
2026-09-18 code review. Its `sanitizeTune` 1–65 finding had already been fixed (the shared
BeamNG MAN entry below) and is removed from KNOWN_ISSUES.

## Fixed — "NaN% ARB" when both bars solve to 0

An ARB row's meta gave each bar's share of both bars together with no zero guard. BeamNG
floors bars at 0, and when the springs alone beat the roll target (the TRACK preset: ROLL
1.5°) both bars are 0, so both suspension cards read "NaN% ARB". `arbRowMeta` now builds
the meta for the Forza ARB card and BeamNG's suspension cards alike, and reads "— ARB"
with no bars. 0% or 50% would invent a split that doesn't exist. Found in the 2026-09-18
code review.

## Fixed — EQUAL ROLL's NET no longer reads as a success

EQUAL ROLL's chip showed NET in the success green CANCEL uses for a cancelled balance bar.
EQUAL ROLL leaves the springs' balance in place on purpose, so its NET is usually non-zero.
In green, that read as a cancel that worked. It now uses the neutral readout colour; CANCEL
keeps the green. Found in the 2026-09-18 code review.

## Fixed — NEUTRAL's chip warned on a cancel that worked, and called the floor "maxed"

CANCEL's chip tested bar position: any bar at 1 click or at the ceiling lit "⚠ ARB
MAXED — CAN'T FULLY CANCEL". The floor pin re-solves the partner bar to hold the split, so
a floored bar often still cancels. SHARE 15% on the default car showed the warning with NET
−0.00, and ROLL 1.0° with NET 0.00 and a bar at 65. At SHARE 0% it said "maxed" about bars
sitting on their 1-click floor.

CANCEL now judges the outcome as EQUAL ROLL does since the no-budget change below. It
counts a miss when the split's balance wasn't held, when the budget can't reach the
cancelling split with ARB Bias centred, or when there is no budget to cancel with. Both
chips name the end: ARB MAXED at the ceiling, ARB AT FLOOR otherwise. EQUAL ROLL's firing
is unchanged (identical across a 1,200-case sweep).

## Changed — with no bar budget, the floored bars hold the springs' balance

In the Forza modes, ROLL ° with a target softer than the springs alone give, or SHARE
at 0%, leaves no bar budget. The floor pin only ran on a positive budget, so both bars
dropped to 1 / 1 in every Balance Mode. That shifted the balance toward the bars' own
1:1 split and broke what EQUAL ROLL promises: a lopsided spring pair showed ARB ROLL %
F 2.0 / R 1.5 with ⚠ ARB AT LIMIT. It was also a jump in the output: a sliver of budget
held the springs' balance (the limit every mode's floor handling converges on), and
none fell back to 1 / 1. `computeTune` now solves against a vanishing budget, so the
lighter bar sits at 1 click and the other carries the springs' proportion.

Two changes went in alongside it:
- The pin now falls back to pinning the partner bar when the first choice can't hold
  the balance and the partner can. A bias against the springs' proportion at a small
  budget needed that. It applies to WEIGHT, CHASSIS and NEUTRAL only; MECH and CO-SOLVE
  keep the first choice, which lands closer to their target (see
  [PHYSICS.md](PHYSICS.md#anti-roll-bars-at-a-click-limit)).
- EQUAL ROLL's ARB AT LIMIT judges whether the balance was held, not whether a bar
  touches a limit.

Swept across 72,000 cases (5 chassis × 3 games × 3 ride stiffnesses × 3 rear
multipliers × every stiffness mode × every Balance Mode, bias and target):
- MECH's distance to its target got better in 564 cases and worse in none.
- CO-SOLVE got better in 4,944. 2,226 moved by at most 0.0005, inside `solveTune`'s own
  convergence tolerance.
- `mechBalClamped` cleared in 30 cases and newly fired in none.
- EQUAL ROLL's ARB AT LIMIT dropped from 2,795 cases to 336, all of them a bar at the
  ceiling under a ±40 bias.
- `shareClamped` newly fires in 248 SHARE 0% cases. The floored bars now supply slightly
  more than the half-step tolerance allows, which is true.

Saved data is untouched. Garage entries, share codes and backups store the settings,
not the bars, so this needed no codec or storage change. Tunes that sat at 1 / 1 now
load with one bar raised to the springs' proportion. TRACK is unaffected: at its ×1.05
rear multiplier that proportion rounds back to 1.0 / 1.0.

## Fixed — share codes: unticked parts, cut-short codes, links in an open tab

Found in a review of the share system. Three bugs, plus three smaller fixes.

- **An unticked INCLUDE part reset the reader's values.** COPY CODE filled an unticked
  group with its defaults, and nothing in the code said so. LOAD CODE opens with every
  part ticked, so APPLY wrote those defaults over the reader's own chassis, FEEL or
  drivetrain, and the picker labelled them "from the code". The garage's COPY CODE did the
  same for a chassis-only or build-only entry. Fixed with codec id 85 (`meta.carries`): a
  part the code does not carry is disabled on LOAD CODE and counts as unticked. A
  whole-tune code omits the id and is byte-for-byte what it was. See CODEC.md id 85.
- **A code cut short loaded without complaint.** No length marker, lenient `atob` and
  skipped pairs meant a truncated link decoded with its tail at defaults, or a number cut
  mid-digit and clamped. Every code now carries a `~` checksum as its second pair; a
  mismatch is refused as damaged. Legacy codes are still accepted. See CODEC.md
  "Integrity".
- **A `#t=` link opened in a tab already showing the app did nothing.** That is a
  same-document navigation, so the mount-only reader never ran, and the hash stayed in the
  URL until the next reload staged it. The reader now also runs on `hashchange`.
- LOAD CODE showed the generic "Invalid code" for every failure except a DNA code, which
  hid "Outdated … ask for a new one". The codec's own errors now carry `codec:true` and
  are shown as written.
- `partDiffers` compared with `!==`, so float noise in live state, which never passes
  through `sanitizeTune`, read as "from the code". It now uses encodeTune's 1e-9 allowance.
- `rideBottomG` had no upper bound in `sanitizeTune`. It is now clamped to BOTTOM G's at
  HZ_MIN on the lowest legal ride height through HZ_MAX on the highest. That range is wide
  enough to keep every real target and narrow enough to stop an absurd one.

## Changed — a downloaded copy is told about updates; docs-only pushes no longer are

`useDeployCheck` returned early off http(s), so a downloaded `index.html` opened as
file:// was never told about a push. Its HEAD also targeted `location.pathname`, which
for a local copy is the user's own file. It now checks the Pages site (`LIVE_URL`) from
file:// and offers a download link (↓) rather than RELOAD, since reloading a local file
rereads the same old copy.

It also compares the live file's `#app-source` against the tab's instead of trusting
`Last-Modified` alone. Every Pages deploy restamps every file, so a docs-only push used
to light RELOAD for an identical app. The KNOWN_ISSUES entry accepting that said
contents couldn't be compared because the DOM is rewritten. `#app-source` is the
exception: Babel compiles a copy of its text, so the element stays as loaded. The date
still gates the full GET, so a tab downloads the file only after a deploy.

## Changed — LANDING's drop is a % of ride height, on id 84

The drop moved from metres to a percentage of the RIDE REF. axle's ride height
(`landingPct`, 10–600%, default 75). Ride height then cancels out of the solve, so bump ζ
depends only on BOTTOM G's and the %. The same % means the same severity on any chassis,
which is what a share code needs. It reuses codec id 84 rather than retiring it, on purpose:
the metres build was live for about half an hour. CODEC.md records why and what a stray old
code does. This also retires the 0.1-step `snapLandingDrop` below, since a % has no unit to
snap to.

## Changed — LANDING's Drop slider steps 0.1 in cm and in alike

It shipped stepping 1 cm or 0.5 in, which is too coarse at the small end where 2 cm vs
3 cm moves bump ζ a lot. The drop is stored in metres, so a 0.1 in step is 2.54 mm and
leaves float noise in the share code. `snapLandingDrop` rounds the stored value to 10 µm,
a grid that both 1 mm and 2.54 mm land on exactly. Seeding on the switch into LANDING
snaps to the same display step.

## Changed — BUMP MODE gains LANDING

A third bump mode solves bump ζ from a drop height instead of a ratio or a typed value
(codec id 84, `DAMPING_MODE_DEC` index 2). Worth remembering for one design call: it
returns the *softest* ζ that catches the drop and **reports** when none does, rather than
pinning silently at 115%. Damping changes peak compression by only about 2.6× across its
whole range, so a solve that hid an unreachable target would push users toward maximum
bump, which is the wrong fix when the real fix is Hz or ride height. A force-at-speed mode
was considered first and rejected; see KNOWN_ISSUES.

## Changed — sections can be hidden, and every RESET reads one table

INT and PRO gained a SECTIONS modal (EDIT in the SECTIONS row) that hides sidebar sections and
the toolbar's DNA and CHECK buttons, per tier, per device (`suspos_hidden_v1`). The trap it had
to avoid was hiding a setting that is still moving the tune, so a hidden section that differs
from its defaults leaves a one-line stub rather than vanishing, and guides show everything.
"Differs from its defaults" needed one definition, and the eight `Sec` RESETs each carried
their own inline field list; they now all write `sectionDefaults` from `SECTION_VIS`, so what
RESET undoes and what the stub watches can't drift apart. The lists were extracted unchanged.
New suite: `tests-sections.js`.

## Changed — NATURAL, RANGE and GRIP open at zero offset

Picking a Balance Target mode used to carry the live target over: NATURAL, RANGE and GRIP were
seeded so the switch moved only what the target was measured from. In practice that meant RANGE or
GRIP opened on whatever offset reproduced the old target, not on the anchor the mode was picked
for. Those three now reset to zero offset on a switch — NATURAL to a delta of 0 (natural itself,
not the untouched `null` that resolves to `MECH_BALANCE_TARGET`), RANGE and GRIP to a Balance
Offset of 0 — so the target moves to the new mode's reference point. MANUAL still seeds from the
live target, since its job is to pin a raw value. Re-picking the active mode still does nothing.
This supersedes "every Balance Target switch keeps the target where it is" below.

## Changed — garage auto-tags cover diff, brakes and DNA

The automatic chips stopped at layout, weight balance, Hz band, build type and tier,
so nothing said whether an entry carried a BRAKES shift, a PRO Centre, a MANUAL diff,
a diff type or a stamped DNA. `autoTagsOf` now adds `… DIFF`, MANUAL DIFF, BRAKES
ROTATE / STABLE, GRIP / ENTRY BRAKES and DNA. The brake chips are gated by the
entry's saved tier the way `brakeBias` applies them, so a BEG entry with a shift
carried in from a code doesn't claim a bias it never ran. A handling-verdict chip
was considered and rejected: it would need App's inline brake-bias and grip-balance
solve duplicated at module scope. The same change gives `entrySummary`'s diff type the
`DEF_DR` fallback a garage load uses, replacing a hard-coded `race`. New suite:
`tests-garage.js`.

## Fixed — guide, tip and share text that predated BRAKES' Centre

An audit of the tutorials and glossary after the Centre work found four gaps. The PRO guide never
mentioned the Centre: it gains a Brake Bias Centre step before Manual Differential, matching the
sidebar order, and the Welcome lists it. PRO's ENTRY tip blamed the BRAKES card for a forward bias
whatever the Centre; it now says ENTRY placed the bias on purpose, or that GRIP above `ENTRY_G`
counts more weight transfer, and keeps the card sentence for REC (`PhaseVerdict` takes
`brakeCentre`). SHARE's DRIVETRAIN row and the Share Code glossary entry now list brakes, which
that part has carried since BRAKES was added.

## Changed — ENTRY is described as trail braking

ENTRY was already the trail-braking phase (corner entry at `ENTRY_G` of braking), but its hints and
glossary never used the term players search for. The Centre, Entry vs MID and ENTRY BRK hints, the
Brake Balance and Phase Breakdown glossary entries and the README now say so. Wording only. A
separate TRAIL Centre was considered and not built: solving for both axles' combined-load limit
is the ENTRY-total target already rejected (see "ENTRY brake target" in FORMULAS.md).

## Changed — Brake Bias reaches ±10 points, and the floor drops to 40%

The shift's 1% step already matches the game's, so a finer step would have shown values the game
cannot take; the slider gained range instead, ±5 → ±10 points (`dr.brakeBiasShift`, stored codes
read unchanged). The span every brake bias stays in moved from 45–68 to 40–68, now one pair of
constants, `BRAKE_BIAS_MIN`/`BRAKE_BIAS_MAX`, used by the recommendation, the shift and the ENTRY
solve alike. The recommendation itself changes only on cars it had clamped at 45: rear-weighted
DRIFT and DRAG builds, which can now land down to 40. ENTRY's rear reach grows to about +7%.

## Added — BRAKES' ENTRY Centre (PRO)

A third Centre, ENTRY, solves the brake bias so ENTRY's BRK lands on an Entry vs MID target
(`entryBrakeBiasFor`, codec id 83, `BRAKE_CENTRE_DEC` index 2). It was first argued against (the
entry below records why), then built in the one form that answers those objections: the target is
BRK, entry relative to mid-corner, not the ENTRY total or the Balance Target, so the springs barely
move the solve and the brakes cannot be used to cover a spring problem; it stops at 45 or 68 with
a note rather than pinning there silently; and it says that the diff and damping are not in it. The
shift slider is hidden in ENTRY, since the target is the intent.

## Changed — PRO ENTRY measures brakes from GRIP, and BRAKES shows ENTRY BRK

`phaseMargins`' `idealBrakeF` was the load-proportional split at `ENTRY_G`; it is now
`gripBrakeBiasOf(ch, ENTRY_G)`, the GRIP Centre's own solve at that load, so GRIP at a 0.3 g Decel
reads BRK 0 and the two PRO brake readings share one reference. The ideal moves by about a point
at most (load sensitivity pulls it toward even; stagger moves it), and so do BRK and PITCH. PRO's
BRAKES section shows the resulting ENTRY BRK under the Centre toggle. It was first proposed instead of
an ENTRY TARGET solve; that solve followed, limited for those reasons (see the entry above).

## Added — BRAKES' GRIP Centre (PRO)

PRO's BRAKES section gained a Centre toggle, REC or GRIP, choosing what Brake Bias shifts from.
GRIP is the bias at which both axles reach their braking limit together in a straight line at a
Decel (0.3–1.5 g, default 1.0), from the grip model's own axle capacities (`gripBrakeBiasOf`, with
`axleGrip` gaining a `latG` argument, 1 everywhere else). It was chosen over an ENTRY-target solve
because it rests only on physics the model already has, can be property-tested (equal use at the
solved bias), and the springs and bars cannot move it, so it cannot be pinned at 45 or 68 to cover
for a balance problem. The shift still applies on top: the proposal's SHIFT and GRIP modes became
one slider with a choice of centre, since a GRIP mode without a nudge would have had to reinvent
it. Codec ids 81 (`brakeCentre`) and 82 (`brakeDecel`); INT reads a `grip` Centre as REC.

## Changed — sidebar order, with the guides and glossary to match

The INT/PRO sidebar now reads CHASSIS, BUILD, BALANCE (PRO), ALIGNMENT (PRO), ANTI-ROLL BARS,
RIDE, DAMPERS, BRAKES, DRIVETRAIN, then the pinned VISUALS: alignment before the bars, brakes after
the dampers, and the drivetrain last. The INT and PRO guides were reordered to walk the sidebar in
that order (INT's diff steps now follow Dampers; PRO's Manual Differential follows Hz MECH and
Alignment Mode precedes the ARB modes), and the GLOSSARY groups follow it too. INT gained a
Brakes step (8 of 18), and the tutorial's section-opening map a `brakes` key so the step opens the
section it spotlights. PRO's Welcome no longer says brakes are always computed. A guide resumed
from before the reorder lands on the same step number, which may now be a different step.

## Added — BRAKES returns at INT, as a shift from the recommendation

Brake bias had been computed only since the old AUTO/MANUAL BRAKES section was removed, on the
reasoning recorded below ("Why there is no manual override"): users finalise brakes by feel
in-game. It is back as a deliberate reversal, in a basic form: an INT+ sidebar section with one
Brake Bias slider, STABLE ↔ ROTATE, shifting `recBrakeBias` by up to 5 points (`dr.brakeBiasShift`,
codec id 80, + = rearward), still inside 45–68. A shift rather than a typed value keeps the bias
following the chassis and build, the way the diff's EXIT and ENTRY intents do. The BRAKES card,
the ENTRY lane, PRO's ENTRY phase and GRIP USE all read the shifted value. BEG ignores the shift,
without resetting it. At INT the BRAKES correction tip now names the slider, still telling the user
to set it by feel rather than to zero the row. Brake pressure stays out.

## Changed — the balance bar's lanes and TOTAL by tier

After the lanes and TOTAL went into every tier, BEG showed three bars, though nothing in the lanes
is a BEG control (brake bias is computed, diff lock comes from Build and Layout, damping moves only
through the Balance slider, which is already in NET) and their point sizes rest on uncalibrated
scales. BEG now draws one bar, CAR → SPR / ARB → NET, and lists the rest in the breakdown. INT
keeps the ENTRY / EXIT lanes, which its diff sliders and Damping Bias move, but not TOTAL: adding
those points to the steady state gave a precision they do not have. PRO keeps lanes and TOTAL.

## Changed — PRO's Handling Balance percentages read to 0.01

`fmtPct` printed one decimal, so a tune change worth a few hundredths of a percent of grip
margin often did not move the readout at all. PRO's headline, ENTRY / MID / EXIT line, phase
totals, TOTAL tooltip and breakdown rows (`Seg`, via `BiasSeg`'s new `digits`) now show two.
The NEUTRAL band (±1%) is unchanged, and BEG/INT's point figures stay at one decimal.

## Added — GRIP USE: a predicted grip budget per axle, by phase

A PRO group under LOAD TRANSFER in VISUALS, with the same top-down sketch, shaded by how much of
each axle's grip is in use when the car reaches its limit: mid-corner, under `ENTRY_G` braking at
the brake bias, or under `EXIT_G` of drive. The first axle to 100% is the LIMIT and sets
understeer or oversteer; the other shows its spare. It comes from the same grip model as the
balance bar, so it is a prediction before any laps. `axleLatG` was split so the raw axle forces
(`axleGrip`) could be read; a test pins the split to the old numbers. GRIP USE includes PITCH
where the bar's ENTRY / EXIT figures leave it out, which the panel says, since on EXIT especially
the two can point different ways.

## Fixed — LOAD TRANSFER ignored the springs and bars

PRO's LOAD TRANSFER section computed its own transfer, `2 × corner mass × CG height ÷ track`
per axle, with no roll-stiffness split. Nothing in the tune moved it, though its glossary entry
said to use it "to judge how hard the bars have to work", and the split it left out is the
mechanism behind the whole balance bar. On the default chassis it read 219 / 206 kg per g at any
tune; the grip model gives 179 / 248 at a 40% front roll share and 246 / 179 at 60%.

It now reads `latLoadTransfer` through `loadTransferOf`, so it agrees with the bar. The section
also gained FRONT TAKES (front share of the transfer against the weight split), XFER split into
SPR+ARB and GEOMETRY, a LIFTS flag where the grip model caps the transfer, FORE-AFT axle loads at
the ENTRY and EXIT phase loads, and a top-down sketch of the four wheel loads. It also moved out of the expanded
Handling Balance panel into the VISUALS card, as a LOAD TRANSFER group (`open.visLoad`), and
PRO's tutorial step for it became "Load Transfer", spotlighting VISUALS. The VISUALS box's height
cap, which fitted only RIDE · ROLL · DAMPING, now fits whichever of that group and LOAD TRANSFER
is taller while open (`visCaps`), so the load card shows whole without scrolling inside it.
`latLoadTransfer` now also returns its elastic and geometric parts; its other consumer, SAG vs
LOAD, is unchanged.

## Changed — the Handling Balance bar starts from the car, not from centre

The CHASSIS contributor went in as a sixth segment: first in the stack, with a CHAS legend chip
and a MECHANICAL row that took its own share of the total. It read as clutter. It is usually the
largest term and usually opposes the springs, both being measured from the weight split, and
because positive segments stacked right from centre and negative ones left, the bar sprawled both
ways around a net it never drew. On the default build it showed CHAS −4.3 left and SPR +6.8 right
for a headline of +2.5. It is also the one term nothing in the tune moves.

CHASSIS is now the origin. A grey tick marks where the car sits, the tuning segments stack out
from it, and a white tick marks the total. The grey is the MECH BALANCE strip's NAT tick; teal,
the chassis term's old colour, was hard to tell from BRK's green on a phone. The CHAS chip became a CAR chip, and a NET chip joined it, each with a tick for a swatch. In the expanded panel (BEG/INT
and PRO's MID) it is a CAR STARTS row drawn as a tick (`BiasSeg`'s `tick`), with no share; the
shares are of the tuning rows alone. It still picks the correction tip when it dominates, since it
is still the cause. No figure changed: `bChassis`, `bTotFull` and `phaseMargins` are untouched.

Then the BEG/INT headline itself changed: it is now NET (`bNet`), the car plus springs and bars.
Brakes, decel lock and damping act on the way into a corner and accel lock on the way out, so
adding them into one steady-state figure mixed phases. The bar draws them as two thin lanes, ENTRY
and EXIT, stacked off the NET tick, and the expanded panel's groups became MID · MAKES NET and
ENTRY / EXIT · NOT IN NET. The Correction Tip judges NET. `bTotFull` is still computed for
`recommendedDiffType`, so no output moved. The typical-target ranges were left alone: across all
six factory builds on three layouts, brakes, diff and damping together moved the old total by at
most about 4 points (−1.6 to +6.5 overall), well inside those ranges' spread.

The full sum came back as a single pink TOTAL line in its own lane above the bar, so where
everything lands is still visible without it being the headline.

PRO first shipped without the lanes or TOTAL, on the reasoning that its ENTRY / MID / EXIT line
already carried them; on PRO the bar then looked unchanged. It now has both: ENTRY stacks BRK
(`phase.entry.brk`) off NET and EXIT stacks DRIVE (`phase.exit.drive`, CENTRE on AWD), ×5 like
the main bar. Diff lock and damping have no size in PRO, so they are arrows at the end of their
lane, and TOTAL is MID + BRK + DRIVE.

## Changed — Tyre Size moved from PRO to INT

INT's default CG Height Source, RIDE HEIGHT, adds tyre radius to the ride heights, and INT's
recommended CENTER SPLIT and displayed Mech Balance also read the tyres, yet the TYRE SIZE
inputs were PRO-only. An INT user was stuck with whatever size was saved (or 265/35R18), and an
invalid one could only be fixed by switching to PRO. The inputs now show from INT up, as an
in-game value beside the other CHASSIS inputs. The hint branches by tier: INT's names the CG
estimate, PRO's keeps GRIP BIAS, which INT cannot see. The `tyre-size` glossary entry is now
INT, with the grip-model paragraph under `[PRO]`.

## Changed — glossary separates tiers instead of interleaving them

The tags were accurate (an entry's `tier` is the lowest tier that can see the thing), but the
modal blurred them. Inside a group BEG, INT and PRO entries alternated in source order; an
entry's own tier and a paragraph's "from this tier up" label used the same outlined badge; and a
tier chip could only show everything at or below it, so there was no way to see what INT or PRO
actually adds. Now each group is split by tier rules (BEGINNER → INTERMEDIATE → PRO), entry tags
are solid while paragraph tags are an outlined `INT+` / `PRO` on a ruled block, and the tier
chips gain a scope: ONLY (default) lists that tier's own entries plus, under "ADDED AT …", just
the paragraphs it adds to lower-tier entries; UP TO is the old cumulative view. The group
"Balance Target (PRO)" lost its suffix — the tags carry tier now, and a name that does too can
disagree with them.

## Changed — PRO's CHASSIS separates in-game data from data looked up online

CHASSIS mixed values the game shows (weight, front bias, ride heights) with ones it never does
(wheelbase, track widths) in one undivided list, and the in-game alternative to track widths,
MEASURE NAT BAL, sat in a different section below the Balance Guide. PRO's CHASSIS now has
three `SrcHead` groups: FROM THE GAME (layout, weight, bias, tyres, CG source and ride heights,
MEASURE NAT BAL), LOOK UP ONLINE (wheelbase, track widths) and ESTIMATES (MANUAL CG Height and
BeamNG's motion ratios, shown only when one is present). MEASURE NAT BAL moved into CHASSIS so
it sits directly above the track widths its reading replaces; with a reading in use the track
widths give way to a one-line note instead of vanishing. The ARB SCALE RE-MEASURE flag stays
in BALANCE beside the bars it calibrates. PRO's Calibrating Natural Balance tutorial step now
spotlights `chassis`.

## Fixed — a malformed `#t=` link stopped the app loading, and RELOAD couldn't recover

The link effect called `decodeURIComponent` on the hash before `stageCode`'s try/catch, so a
broken `%`-escape (a link truncated by a messenger) threw a `URIError` out of the effect and
`ErrorBoundary` showed "Failed to load". The hash was cleared only *after* that call, so the
error screen's RELOAD re-read the same hash and crashed again, until the URL was edited by
hand. The hash is now cleared first, and both the link and the pasted-link path decode
through `safeDecodeURI`, which falls back to the raw text so `stageCode` rejects it as an
ordinary invalid code. The paste path couldn't crash the app (it runs in a click handler),
but READ CODE silently did nothing there.

## Fixed — a MANUAL diff loaded below PRO left the diff section blank

Leaving PRO turns `diffManual` off, but a share code or garage load doesn't change `uiMode`,
so it can bring a MANUAL diff in at BEG or INT. The AUTO sliders render only outside MANUAL
and the lock fields only in PRO, so DRIVETRAIN showed nothing under DIFF TYPE while
`computeDiff` ran on the loaded locks. The load still keeps them, so the tune computes as
shared; DRIVETRAIN now says the locks are MANUAL and lists them, as the EXIT/ENTRY hints
already do for MATCH CHASSIS.

## Changed — AWD center split reaches 90% rear

`AWD_CENTER_MAX` went from 80 to 90, so CENTER POWER SPLIT now runs −30..+40 (20–90% rear),
`computeDiff` applies up to 90, and the CENTER SPLIT recommendation can reach 90 again. The
entry below had capped the recommendation at 80 to match the slider; the other way round keeps
the very rear-biased splits available, useful on track builds. The slider's maximum, its box
and both clamps all read the one constant, so they cannot drift apart again. The floor stays 45
in the solver and 20 on the slider, with the → readout covering the gap as before.

## Fixed — recommended AWD center split could exceed what the diff applies

The CENTER SPLIT box on the output card clamped `recommendedCenter` to 45–90, but
`computeDiff` clamps the split it actually uses to 45–80 and the POWER SPLIT slider
tops out at 80. A drift build (base 80) or a rear-heavy / big-rear-tyre build on
another base could show, say, "86% REAR" with a → USE that stored 86 while the diff
still ran at 80 — and the box never read as matched. Both clamps now use the shared
`AWD_CENTER_MIN` / `AWD_CENTER_MAX` constants beside `DIFF_TYPE_SCALE`, so the
recommendation can no longer leave the range the solver honours. The lower bound
was already 45 on both sides.

## Fixed — leaving PRO leaked PRO-only modes, and the BEG lock never applied

Found by a text audit of the hints and confirmed in the browser.

- **The BEG lock was erased on every switch to BEG.** It was its own effect, writing `fe` in the
  same tick as the BEG/INT fallback effect. `usePersist`'s `set` applies an updater to the
  render-time value, so the fallback's write started from the pre-lock `fe` and replaced it.
  Damping Bias, Spring Share, REBOUND MODE, Damping Balance Mode and a NEUTRAL or CHASSIS ARB
  Balance Mode all survived into BEG. The two are now one effect with one write per store.
- **CHASSIS ARB Balance Mode survived into INT.** Its button is PRO-only, but the fallback reset
  only MECH / CO-SOLVE / MAN, so INT showed no lit Balance Mode button while still drawing
  CHASSIS's Split Direction and ARB Bias. It now falls back to WEIGHT, keeping Split Direction.
- **MATCH CHASSIS survived into INT and BEG**, still biasing the AUTO locks with its toggle hidden.
  Leaving PRO now turns it off, alongside `diffManual`.
- **Alignment Mode, Nudge and MANUAL angles stayed in force at INT and BEG**, where the section is
  hidden and neither share codes nor garage entries carry `al`. Leaving PRO now sets AUTO with
  Nudge OFF; the typed angles and Nudge Strength stay stored for the next MANUAL in PRO. The other
  option, documenting it, was rejected: every other PRO-only mode already falls back.
- **CG Height was overwritten below PRO.** The weight-scaling effect wrote it with wheelbase and
  track widths, but CG Height is an input at INT (MANUAL CG). A typed 620 mm became 455 mm on the
  next weight edit and on every reload. The effect now scales wheelbase and track widths only;
  those remain PRO-only inputs that leaving PRO rescales, as documented.

## Fixed — MATCH CHASSIS and Nudge MECH acted on a hidden Balance Target

Both read `feEffective.arbBalTarget`, which always resolves (an untouched target falls back to
`MECH_BALANCE_TARGET`, 0.60). With WEIGHT, NEUTRAL or CHASSIS ARB balance and no Hz MODE MECH,
the PRO BALANCE section says the target does not apply, yet MATCH CHASSIS moved a Race RWD's
accel lock from 35% to 39% toward it. Both now require `hasBalTargetSolve`, and their buttons dim
while it is false.

## Changed — AUTO diff locks divide by the diff-type scale

`DIFF_TYPE_SCALE` is effective lock per lock %: the DIFF TYPE hint, `DIFF_TYPE_RANGES` (Race's
ranges divided by it), the MANUAL typical ranges and the PRO Manual Differential tutorial all say a
gentler diff needs more %. `computeDiff`'s AUTO multiplied by it instead, so a Rally or Offroad diff
was asked for less % and the softness compounded: a TRACK RWD on Offroad got 18% accel against
Race's 35% (effectively 9%), where the ranges call for about 67%. AUTO now computes the effective
(Race-equivalent) lock, clamps it with the old bounds, and divides by the scale (capped at 100%).
Race output is unchanged; Sport, the default type, now asks for about 14% more, Drift about 9% less.

The balance now reads effective lock, `% × scale`, in AUTO and MANUAL, which it never did: a typed
50% on Offroad counted as 50. So AUTO's DIFF balance is the same on every type, up to % rounding,
and AWD rear decel lock, which AUTO never scaled at all, is converted like the other locks.

## Changed — hints and tutorials trimmed; depth moved to a tier-tagged, linked glossary

Hints, tutorial bodies and inline notes had grown into paragraphs, and many restated the same
explanation at every tier. They are now short (hints and notes aimed at 200 characters, tutorial
bodies at 320) and keep only what their tier needs; the detail moved to the glossary.
`tests-docs.js` enforces a looser ceiling on the hint strings it can parse.

- **Glossary rebuilt.** `GLOSSARY` is now thirteen groups of entries with a stable `id`, a `tier`
  (the lowest tier that sees the thing), an optional `short` label and `see` links. A definition
  runs in paragraphs; a paragraph that only matters higher up starts with `[INT]` or `[PRO]`.
  `GLOSSARY_BY_ID`, `glossaryLabel` and `glossaryBridge` sit beside it.
- **TERMS links.** A `Hint` given a `term` shows a TERMS link that opens the glossary at that
  entry; `TermLink` does the same inline. Fields, sliders, VISUALS tracks, toggles, cards, the
  Handling Balance rows and the RESPONSE rows carry one. Tutorial steps list theirs in a
  `glossary` field, shown as TERMS chips, replacing the old `terms` field.
- **Glossary modal.** Tier badges, an ALL / BEG / INT / PRO filter (session only, not
  persisted), search within the filter, SEE jumps with a flash on the target, and Escape to close.
- **Key Terms steps removed.** The two INT "Key Terms" tutorial steps were glossary copies and are
  gone. A saved INT tutorial position past them now resumes two steps later than before; this was
  accepted rather than migrated.
- **Dead PRO GRIP BIAS block removed.** `HandlingVerdict` carried a `uiMode==='pro'` GRIP BIAS
  note, but PRO renders `PhaseVerdict` instead, so it could never show. The PRO Balance Guide's
  GRIP BIAS row already says the same.

Fact fixes made on the way. Text only unless noted:

- Damping Balance Mode is described as four peer modes (STANDARD, TIME SYNC, HYBRID, EQUAL FORCE).
  There is no "Sync Method" control; the glossary terms dropped that suffix.
- FLAT RIDE was called one of three ways to set the secondary axle's Hz. Hz MODE has up to five
  (MULTIPLIER, MECH at PRO, FLAT RIDE, INDEPENDENT, SHARED with BOTTOM G's), and FLAT RIDE
  addresses pitch bounce over bumps, not brake dive or squat.
- Natural balance was said to be read at 2.5 Hz. An unmeasured natural is probed at 2.2 Hz
  (`NAT_BAL_PROBE_HZ`); 2.5 Hz (`NAT_BAL_REF_HZ`) only reads old measurements.
- Accel Lock's glossary line had the sign backwards: more accel lock adds exit oversteer on RWD
  and the AWD rear, and exit understeer on FWD and the AWD front.
- The RWD Decel Lock hint said lower decel gives less lift-off oversteer. It gives more.
- Settle time and the DYNAMICS strip were described as ±10% of ride height. The band is ±10% of
  the initial disturbance (`SETTLE_ENV`).
- Alignment was described with a BUILD mode. The modes are AUTO (with Nudge OFF / MECH / GRIP)
  and MANUAL; the PRO welcome step no longer says alignment is always computed.
- Stiffness Mode MAN was labelled PRO-only. It is available at INT too.
- Brake tips no longer tell the user to move the brake bias the BRAKES card recommends. The bar and
  PRO ENTRY measure it against different references (50% and the entry-load ideal), which
  [KNOWN_ISSUES.md](KNOWN_ISSUES.md) records.
- Smaller corrections in tutorial and hint wording: the Balance Guide's real row names, which
  modes solve toward the Balance Target, NEUTRAL's EQUAL ROLL option, SHARED and MECH in the ride
  reference step, and the AWD center split being a user setting with a recommendation beside it.

## Fixed — BEG/INT brakes tip picked its wording by the total, not by BRK's own sign

`HandlingVerdict`'s `domTips.brakes` chose "below 50% front" or "above 50% front" by `total>0`.
When BRK dominated against the total (BRK −4, springs and ARB +3.5 each), it stated a bias below
50% for a bias above it. It now branches on `bBrakeEntry`'s sign. The PRO FIT? badge hint also
stops stacking the hard CG detail with every soft flag's full detail, which ran past 200
characters: with more than one flag the soft ones are listed by tag.

## Fixed — Handling Balance rows remounted on every render

`HandlingVerdict` rendered its rows through `<GroupSection/>` and `PhaseVerdict` through `<Seg/>`,
both defined inside the component body, so each `App` render made them a new component type and
React remounted every row and its ⓘ. An open tooltip there closed on any state change, and a
keyboard user who opened the glossary from one of those ⓘ lost focus to the page on Escape: the ⓘ
`closeGlossary` returns focus to had been replaced by the render that opened the glossary.
`GroupSection` is now called as a function and `Seg` is module-level. Do not turn either back into
a component defined inside the body.

## Fixed — Balance Mode hint printed "%%"; dead BeamNG text in the Forza result cards

Found while quoting every hint into [HINTS.md](HINTS.md).

- The PRO sentence of the Balance Mode hint read "raw weight %%". It sits in a
  template literal, where `%` needs no escaping, so the doubled sign showed as-is.
- The ANTI-ROLL BARS, SPRINGS and DAMPERS cards render only inside the Forza-only
  `!physMode` block, yet their hints still carried `physMode` branches with BeamNG
  wording, and ANTI-ROLL BARS a `physMode`-gated "Reads ~4–6× soft" banner — all
  unreachable since BeamNG moved to its own SuspensionCard layout, which carries the
  live copies (`suspHint`, `arbCaveat`). Removed, along with an always-true
  `physMode?null:lim.arb` in the same block. The block's comment used to say it was
  kept byte-identical; it now says it carries no `physMode` branches, which is the
  property worth keeping — BeamNG wording belongs on the SuspensionCard layout.
- Two FWD diff-polarity comments (in `computeDiff` and at the EXIT slider) pointed at
  `~index.html` line numbers that had drifted onto unrelated code. They now name the
  code they mean.

## Fixed — DAMPERS table read pre-CO-SOLVE zetas, so EQUAL FORCE showed off 50/50

The table multiplied `physics.zetaF/zetaR` by `tune.fHz/rHz`. computeTune re-solves the damping
balance on the final (post-CO-SOLVE) rear Hz and re-derives ζ from the snapped damper values, so
`physics.zeta*` is stale whenever CO-SOLVE moves the rear Hz. The Force row then missed 50/50
under EQUAL FORCE even though the exported dampers were balanced. Every table row now reads
`tune.zeta*` / `tune.bumpZeta*`, falling back to `physics` only when those are absent.
The DAMPERS header's F/R BIAS (both layouts) and the Settle Target slider's `→ F…% R…%` readout
had the same stale read and were switched to the tune's zetas too.

## Changed — VISUALS box capped to the RIDE · ROLL · DAMPING group

The VISUALS scroll box was capped at 32vh/50vh. It is now capped at the measured
height of the RIDE · ROLL · DAMPING group, so that group fits whole and the rest
scrolls, keeping the sidebar compact. The vh caps remain as the fallback.

## Changed — DAMPERS revamp: one mode row, a fixed F/R table, RIDE/ROLL on DYNAMICS

Damping Balance Mode was STANDARD/SYNC with a SYNC METHOD sub-row; it is now one
row of four (STANDARD / TIME SYNC / HYBRID / EQUAL FORCE), same `dampBalMode` ids.
The Damping Bias readout is gone. The summary box, which changed layout depending
on whether the axles diverged, is now a fixed label | FRONT | REAR table (Rebound
ζ, Bump ζ, Settle, Force, Roll ζ): mismatches in amber with ◄/►, AVG ζ and MEAS
moved into hover text, and the row the mode equalises highlighted. The chart stays
in VISUALS to keep the sidebar compact on mobile; DYNAMICS gains a RIDE/ROLL toggle.

## Changed — DAMPERS summary gains a ROLL ζ row

The Sync Methods match front and rear from spring Hz, which is ride motion.
The ARB adds roll stiffness but no damping, so an axle with a larger bar
fraction is less damped in roll. Under CANCEL or a biased mode, a car could
read synced while one end loaded up noticeably first on turn-in. The new row
shows `ζ × √(spring share)` per axle and which end leads. It is a readout
only: per-axle dampers cannot sync ride and roll at the same time unless the
bar fractions match (see PHYSICS).

## Fixed — ROLL ° seeded a 0° target; roll now reads to 0.01°

The ROLL ° button seeded Target Roll Angle from `physics.arbTargetRoll`, which
`feelToPhysics` sets to 0 unless ROLL is already active. The 0.3° floor then maxed both
bars (default car 22.2/21.3 → 65/65). It now seeds from `tune.rollDeg`, the roll the car
is actually sitting at, clamped to 0.3–5.0°, so switching in does not move the bars.

Target Roll Angle also steps by 0.01° instead of 0.1°: at the stiff end (0.3–1°) a 0.1° step
is a large share of the angle and moved the bars by several clicks. Every roll readout
followed to two decimals: the VISUALS footer and collapsed summary, the ANTI-ROLL BARS
card header, both ROLL clamp warnings, the camber notes and the damper summary strip. `arbTargetRollMan`
was already stored raw, so existing tunes are unaffected. `rollClamped`'s tolerance tightened
from 0.05° to 0.01° to match: at 0.05° a target and achieved roll could print 0.04° apart with
no warning. Bar rounding can now trip it on a hair-width miss, which is the honest reading.

## Changed — MEASURE NAT BAL's Measure Hz steps in 0.01, not 0.05

The Measure Hz field stepped by 0.05 Hz, so the arrow keys and scroll wheel could not reach
the softest spring the game accepts on a car. It was often a few hundredths away. Softer probe
springs sharpen both readings (PHYSICS "Softer probe springs sharpen the reading"), so the
field now steps by 0.01. That matches the two decimals that SAVED AT and the step-1 mismatch
warning print. The range is still 1.0–3.5 Hz, and `measuredNatBalHz` is still stored raw, so
existing readings are unaffected.

## Changed — VISUALS dials replaced by the RIDE · ROLL · DAMPING tracks

The ARB and RIDE / DAMPERS groups were three 120px arc dials (`ArbDial`, `SpringDial`,
`DampingDial`) and a roll seesaw. The dials showed values only on hover, put front and rear on
separate arcs so their split had to be judged by angle, and showed only front damping.
One group now replaces them, drawn in the same chart frame as DYNAMICS and SAG. It holds a
ROLL SPLIT bar and ride Hz, ARB and damping ζ tracks. The bar's divide sits at
`tune.mechBalance`, so it lands where the MECH BALANCE strip's CUR does, and it shows NAT and
target ticks. In each track, front and rear share one scale and every value is printed.
Rear damping is now shown. The ghost-ring formulas are unchanged. The `open` keys `visArb` and
`visRideDampers` became `visRide`.

## Changed — every Balance Target switch keeps the target where it is

NATURAL and MANUAL were seeded from the live target on a mode switch, but RANGE and GRIP kept
their shared Balance Offset, on the reasoning that picking an anchor was the point of those two.
So NATURAL at 0.48 → GRIP jumped to grip-neutral plus whatever offset was left over, and RANGE ↔
GRIP jumped between two anchors. A switch now changes only what the target is measured from:
RANGE and GRIP seed Balance Offset as the live target minus their anchor (`balTargetAnchorOf`,
split out of `balTargetAnchoredOf` for this) at the tune's own roll stiffness, which is the anchor
`solveTune` aims at. The offset is still capped at ±0.20, so a target further than that from the
anchor lands at the cap. Clicking the mode that is already active no longer reseeds anything, so it
cannot nudge the target by a rounding step.

## Changed — Balance Target steps in 0.005, not 0.01

The NATURAL, MANUAL and Balance Offset controls stepped and rounded to 0.01, coarser than the
solver needs: `solveTune` iterates until the displayed balance is within 0.0005 of its target.
They now step by `BAL_TARGET_STEP` (0.005) and round through `roundBalStep`, which is also what
seeds NATURAL and MANUAL on a mode switch. The Balance Guide's TARGET readout and its Δ from
natural went to three decimals with it; at two, a single 0.005 nudge could read as no change.
The range figures beside it (NAT, GRIP TARGET, RANGE) stay at two, since they are readings,
not settings.

## Changed — Balance Target range and Balance Guide strip widened to 0.05–0.95

The Balance Target was clamped to 0.20–0.90 and the Balance Guide strip was drawn over
0.10–0.90, so the strip showed ground no control could reach, and a car whose natural or
grip-neutral sat past either end had its target pinned at the clamp. Both now span 0.05–0.95.
The range is declared once, as `BAL_TARGET_MIN`/`BAL_TARGET_MAX` beside `clampBalTarget`, and the
strip, its end labels, the NATURAL and MANUAL Fields, `sanitizeTune`'s clamps, the RANGE band
clamp in `balanceBandOf` and Vehicle DNA's "target outside the balance range" miss all read it,
so they cannot drift apart again. The measured-natural-balance entry keeps its own 0.30–0.90
Field and 0.10–0.90 storage clamp; it is a reading, not a target.

## Changed — Balance Target gained RANGE and MANUAL; TARGET became NATURAL

PRO's Balance Target had two modes, TARGET (an offset from natural) and GRIP. It now has four:
NATURAL (the old TARGET, unchanged), RANGE (an offset from the middle of the Balance Guide
RANGE), GRIP (unchanged) and MANUAL (a raw mech balance such as 0.60, not an offset).

TARGET was stored as `'manual'`. That name now reads as the new MANUAL mode on screen, but the
stored value is still NATURAL. Persisted state skips `sanitizeTune`, so a saved `'manual'` has to
keep meaning an offset from natural. MANUAL is therefore stored as `'abs'`, and
`balTargetModeOf` maps `'manual'` and any unknown value to NATURAL. Codec id 53 keeps index 0
for NATURAL and adds 2 and 3. MANUAL's value is the new id 79, `arbBalAbs`.

RANGE is anchored on grip-neutral, like GRIP, so in a Forza mode `solveTune` re-evaluates it
at each run's roll stiffness. The band math that the RANGE row and GRIP GAP each did inline
became `balanceBandOf`, which RANGE mode also uses, so the target and the drawn band cannot
disagree.

## Fixed — MECH + AUTO could not reach targets a stiff spring split leaned away from

With ARB Balance MECH and AUTO stiffness, the bars split AUTO's budget, which is sized for roll
feel. That budget could move the balance only a short way from where the springs alone put it,
so a ×1.2 rear multiplier on the default car stopped at 0.47 against a 0.45 target. ROLL got
there with a larger budget. `computeTune` now grows the AUTO budget, under MECH only, to the
smallest one that reaches the target, capped at the spring roll stiffness (see PHYSICS.md,
"How far the ARB split can reach"). CO-SOLVE is left alone, because its spring-share search
simulates the plain AUTO budget.

The `mechBalClamped` warning used to say "Widen the ARB range" or suggest the budget control
for SHARE and BASIC, even when that was the wrong fix. It now comes from `mechReachNote`. That
names the cause: a bar at its click ceiling, or a bar at its floor with those springs already
past the target. It gives the spring-side fix and, only for a floor, the stiffness mode's budget control.

## Fixed — BEG/INT balance tips named controls the tier could not see, and two pointed the wrong way

`HandlingVerdict`'s SPRINGS and ARB tips said "Reduce the Mech Balance Target or use CO-SOLVE".
Both are PRO controls, and PRO shows `PhaseVerdict`, not this panel. Every tip now names
something the tier shows. BEG gets the Balance slider. INT gets ARB Bias, the RIDE multiplier,
Damping Bias and EXIT/ENTRY by their on-screen end labels. The brakes tip, which used to be
PRO-gated in a panel PRO never renders, now points every tier at the recommended brake balance
in the BRAKES card.

Two tips were backwards. The damping tip said "toward positive" to firm the front, but the
slider's positive side is REAR. The AWD front-diff tip had both directions reversed: it said
less front lock for oversteer and more for understeer. More front drive lock pushes the nose wide,
so the fix for oversteer is toward PUSH and the fix for understeer is toward NEUTRAL.

## Changed — PRO's Handling Balance reads grip margin by corner phase

PRO showed the same point total as BEG/INT (`bTotFull`): five contributors summed on one bar.
The points were not one unit. Springs and ARBs came from the grip model scaled by
`MECH_BAL_GAIN`, and diff, brakes and damping from flat, uncalibrated constants. A sum of them
said little, and brakes and diff were near-invisible next to a spring split.

PRO now reads `phaseMargins`: the grip margin, `100·(gF−gR)/mean` straight from `axleLatG`,
with no gain. MID is the headline, split into CHASSIS, SPRINGS and ARB. ENTRY adds brake bias,
measured against the load-proportional split at `ENTRY_G` braking. EXIT adds the drive split
at `EXIT_G`. Brakes and drive now get their size from the same friction circle as everything
else, not from a scale constant. PITCH is shown but not added: it is the car's, not the tune's,
and at any realistic load it would bury every setting. Diff lock and damping have no defensible
size, so they show a direction only (`DirSeg`). `PhaseVerdict` replaces `HandlingVerdict` in
PRO.

BEG and INT are unchanged. `bTotFull` is still computed, because `recommendedDiffType` reads
it. The reference loads are chosen, not measured; see KNOWN_ISSUES.

## Fixed — GRIP mode did not target a grip-neutral car

GRIP mode's target at a 0 Balance Offset was `1 − natGripBalance`: the natural's grip reading
mirrored about 0.5 and used as a mech balance. The two are different units and the grip model is
not symmetric, so the "neutral" target missed neutral — by up to 0.064 in grip balance, worst on
a measured, staggered car. DNA's `balanceOffset` measured from the same point.

The target is now `gripNeutralOf`: the real roll-stiffness split at which `balanceFromRsBal`
reads exactly 0.5 (`gripNeutralSplitOf`, now Illinois root-finding rather than bisection),
carried into display space the way `computeTune` carries any split. In physical modes that is
all. Forza's display puts each tyre in series with its axle, so one split reads differently at
different total roll stiffness; taking it at the MEASURE NAT BAL probe springs still missed by up
to 0.09 in display (about 0.04 in grip) across the DNA archetypes. So `solveTune` aims GRIP at
the neutral at each run's own stiffness (`rollKOf(tune)`) and returns that as `target`, which
App writes back into `feEffective`. Not circular: total stiffness comes from springs and the bar
budget, and the F/R split does not change it.

Two related fixes in `computeTune`: `gripBalance` and `bChassis` now add MEASURE NAT BAL's
`natOffset` back before asking the grip model, which wants the real car's split, not the
solvers' model space.

Every GRIP-mode build on a staggered or measured car moved its target; wire values did not
change. Three DNA test fixtures that sat on the old target were recalibrated — FrontHeavy's pitch
rescue back to a 0 offset, the joint-move case to GT3 at −0.05 on RearBiased, and the slack
example to GT3's own 4.5% ARB share.

## Fixed — the Handling Balance bar could not see the car it was describing

The headline OS/US figure — the only balance readout in BEG and INT — added springs and ARBs
as the stiffness split measured against the **weight** split. `bSp + bAb` reduces exactly to
`100·(rsBalance − (1 − nf))`. Tyre widths, track widths and CG reached it only through roll
stiffness, so a staggered RWD car (235/305) read **OVERSTEER +6.8 at every ARB setting** while
the grip model behind GRIP BIAS put it at 0.33, clearly understeer-prone. A default build read
OVERSTEER +6.8 on a car the grip model called 0.513.

This was worst outside PRO. Tyre sizes and track widths are PRO inputs, but switching tier
does not reset the chassis and share codes carry tyre sizes whatever the tier, so a BEG user
who loaded a staggered build saw a wrong-signed headline whose cause they could not see.

The fix is a CHASSIS contributor, `bChassis = −100·(gripNeutralSplitOf(ch) − (1 − nf))`: the
stiffness bias this car needs just to reach the grip model's neutral. With it the mechanical
part of the bar is `100·(rsBalance − gripNeutralSplit)` — zero where the grip model is neutral,
the same sign always, and no invented conversion constant, because both halves already measure
stiffness split in one unit. It is also independent of the uncalibrated `MECH_BAL_GAIN`. It is
shown in every tier, first in the stack (teal, the grip model's colour), and grouped under
MECHANICAL, with a tip worded per tier — PRO is pointed at tyre stagger, BEG and INT at the
balance controls they have.

The staggered car now reads −30.9 UNDERSTEER and the default build +2.3 NEUTRAL. Every build's
headline moved; so did `recommendedDiffType`, which switches RACE to SPORT above +8. What the
term cannot vouch for is its size on staggered cars, which rests on the uncalibrated
`WIDTH_GRIP_EXP` — recorded in [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

A browser read-back of the new PRO tip caught it telling an understeering car to "narrow a
front-favouring stagger"; wider rears are what cause that understeer, and both tips had the
direction swapped before shipping.

## Fixed — the FIT? badge showed in tiers that cannot see what it describes

It shipped un-gated, on the reasoning that every tier reads the same balance figures. They
don't: every flag concerns `mechBalance`, the target solves, GRIP BIAS or GRIP mode, all PRO.
BEG saw `FIT? HZ` on a fresh default build, about a number it cannot display. PRO only now.

## Changed — "natural balance" is two named quantities, not one function in either space

`naturalMechBalanceOf(ch)` answered in whichever space its input happened to be in:
the Forza **display** reading when MEASURE NAT BAL was set (tyre-width term and
tyre-series compression included), plain suspension **geometry** when it was not. Its
consumers each wanted one space, and got the other depending on a checkbox:

- **A 0-delta target was not natural.** Targets are compared against the displayed
  balance, but on an unmeasured car the delta was added to geometry — off by
  `tireCorr` (about 0.02 on staggered tyres) plus the tyre-series compression (up to
  0.015 on weight-biased cars). The solvers' own comments claimed a 0-delta target
  "collapses back to the baseline and needs no correction"; that held only when measured.
- **`gripNeutralOf` fed a display reading into a roll-stiffness model.** On a measured
  car with staggered tyres, `balanceFromRsBal` received the reading with the tyre term
  still in it, moving grip-neutral — and every GRIP-mode target and DNA `balanceOffset`
  built on it — by about 0.011.
- **Two more inline copies.** `computeDiff` fell back to its own geometry formula
  whenever the app didn't pass the reading, and the Balance Guide's `chassisAnalysis`
  (and its REACH track-width scan) computed geometry inline and called it "Forza's scale".

It is replaced by one function per space, and the old name is gone so no call site can
go on not choosing:

- `natRsOf(ch)` — roll-stiffness space: geometry plus the measured offset, i.e. the
  reading with `tireCorr` taken out. The grip model, and ARB stiffness splits (CHASSIS).
- `natDisplayOf(ch, gameMode)` — display space: the reading verbatim when measured,
  otherwise `natDisplayModelOf`, the model's prediction of what MEASURE NAT BAL would
  read (tyre-series display at `NAT_BAL_PROBE_HZ` in Forza, geometry plus `tireCorr` in
  physical modes). Targets, the Balance Guide, MATCH CHASSIS, the MECH alignment nudge,
  the dials' NAT marker, and `sanitizeTune`'s delta clamp.

**Saved builds were not migrated — a deliberate choice.** Stored target deltas keep their
value and now mean "this far from the real natural", so absolute targets moved:
**0 for every measured build** in TARGET mode; for unmeasured ones about +0.003 on an
ordinary square-tyred car, up to ±0.015 on strongly weight-biased cars in Forza, and
±0.018–0.024 on staggered tyres. That is inside the unmeasured geometry estimate's own
documented error against Forza (0.017–0.028), and id 40 took the same approach when it
first changed meaning. Migrating would have meant a semantics marker in persisted state
and share codes and keeping the old formula forever to convert them. GRIP-mode targets
moved only on measured, staggered cars (about ±0.011).

**`natBalRefOf` was deliberately left alone**, though it now answers a similar question to
`natDisplayModelOf`: every stored `measuredNatBalRef` was written with its formula, and
changing it would have flagged every existing reading stale at once.

Found along the way: `tests-balance.js` computed the Balance Guide's gap as
`(1 − gripNeutralOf) − natural` — `natGripBalance − natural`, a different quantity from the
app's `gripNeutral − natural` — so its band and crossover properties had been exercising
the wrong gap since they were written. Its continuity test also scanned a hard-coded
48–51% window; it now bisects for the real crossover and scans across that. And the
crossover figure quoted in four places, "49.51% on `DEF_CH`", was already stale before this
change (the lift fix moved it to 49.48%; this moved it to 49.45% in Forza modes), so the
docs now say "about 49.5%" rather than carry a number that moves with every recalibration.

A new end-to-end test in `tests-beamng.js` solves a 0-delta MECH target on square and
staggered tyres in every game mode and checks the car displays its own natural. Against the
old baseline it fails by 0.018 on reverse-staggered tyres.

## Added — tests.js now checks its mirror against the app, and what that found

`tests.js` tested a hand-kept copy of the physics and never read `index.html`, so a
green run said nothing about the app. It had drifted silently at least twice before
(`flatRideRearHz`'s 2·t offset, `mechBalanceLLT` keeping its pre-lift-fix formula
while passing all 122 of its own assertions). Its new last section lifts the real
definitions out of `index.html` and requires every mirror to agree, and a tripwire
fails the run when a mirror exists that is not compared.

The first runs found three more drifts, none of which any existing assertion noticed:

- **`computeDiff` was on an old contract.** The app's only call site passes
  `feEffective`, whose `arbBalTarget` is the *resolved absolute* target; the mirror
  still resolved a raw `fe` itself, treating `arbBalTarget` as a stored delta. They
  agreed only where the two coincided, and GRIP mode — the reason for the contract —
  was never exercised. The app was right. The mirror and its MATCH CHASSIS tests now
  take `feEffective` as the app does, and the comparison covers GRIP mode.
- **Ten mirrors had never been compared at all.** Most of the damping model —
  `dampRate`, `settleZetas`, `balancedZetas`, `solveDampRaw`, `impliedZeta`,
  `migrateDampBalMode` and more — was declared *inside* individual test blocks,
  block-scoped and out of reach. They were hoisted to top level, and the tripwire now
  finds any `const` in the file that shares a name with an app definition, at any
  indentation.
- **`DAMP_BAL_MODE_DEC` was one value short.** The mirror lacked `'hybrid'`, so its
  `migrateDampBalMode` quietly demoted a HYBRID tune to STANDARD. The comparison
  helper had a matching blind spot: it compared objects over the mirror's keys, which
  let a shorter array pass on its shared prefix. Arrays now need an exact length.

**The tripwire itself shipped broken for one run** while this was written: the name
regex lost its backslashes on the way in (`\w` became `w`), the app-name set came back
as fragments, nothing ever matched, and the check reported a pass — indistinguishable
from a real one. It was caught only because every check here was mutation-tested
against a deliberately broken copy before being trusted. The tripwire now asserts that
it could read a plausible set of app names, so that failure is loud.

## Fixed — the grip model reversed direction once an inside wheel lifted

`mechBalanceLLT` predicted **less** oversteer for more rear roll stiffness past the
point where an axle's inside wheel left the ground — from `rsBalance` 0.555 on a
0.68 m-CG car, 0.745 at 60% front bias, 0.895 on the default chassis, and at the
*low* end of the band on a rear-biased car, where the front inside wheel lifts
instead. Everything reading `balanceFromRsBal` inherited it: `gripNeutralOf`, GRIP
target mode, the Balance Guide band, DNA's `balanceOffset` axis.

**The first diagnosis was wrong, and the wrong version shipped in a commit.** It
blamed `fy`'s `max(0, Fz)` floor and proposed a saturating falloff as the cure.
Prototyping both against the failing cases showed the falloff changes nothing at all
— the reversal survives it identically. The actual cause is that
`latLoadTransfer` has no upper bound: an axle went on "transferring" load past the
point where its inside wheel carried any, and since that surplus could only land on
the outside wheel, the axle *gained* capacity the harder it was stiffened.

The fix is one line of physics — an axle cannot transfer more than it carries:

```js
const tF=Math.min(dWf,wF),tR=Math.min(dWr,wR);
```

Capped inside `mechBalanceLLT` rather than in `latLoadTransfer`, whose other consumer
(the SAG vs LOAD outside-wheel line) wants the uncapped compression the springs see.

Two things worth keeping from this:

- **The cap is inert where nothing lifts.** On every chassis that does not lift at an
  ordinary target the balance is unchanged to the last bit — it is a fix, not a silent
  recalibration.
- **The saturating falloff went in anyway, on its own merits.** `fy` is now
  `Fz/(1+k*(Fz/FzRef-1))` instead of `Fz*max(0,1-k*(Fz/FzRef-1))`: same value and same
  slope at `FzRef`, so `TIRE_LOAD_SENS` keeps its meaning and `MECH_BAL_GAIN` needed no
  refit, but it saturates rather than turning over at `z/FzRef≈3.8` and going negative
  at `≈7.7`. Neither clamp is reachable in the tunable band, so this half fixed nothing
  live — it removes two clamps standing in for physics at the edge of a model whose
  whole job is the edge. What it costs, measured where users see it: the grip-neutral point (`gripNeutralOf`) moves by up to 0.025, toward 0.5 on cars far from
  an even weight split — 0.690 → 0.666 on a 63%-front FWD car, 0.371 → 0.388 at 41% front,
  under 0.005 near 50/50. That is the figure that matters: GRIP-mode targets and DNA's
  `balanceOffset` are stored as offsets from it, so a saved GRIP tune's absolute target moves
  by exactly this much. Accepted deliberately (physics over compatibility); no migration.

`LIFT` survives as a **soft** envelope flag rather than a hard one. The model is sound
through lift now; what is still worth saying belongs to the car, not the model — an
axle with a wheel in the air has stopped responding to roll stiffness, so more bar on
that end buys nothing and the balance curve goes flat.

`tests-balance.js` asserts monotonicity across the whole band with no exemption, names
the five (chassis, rsBalance) points that used to reverse, and checks that the curve
goes flat rather than backwards inside the lifted region. `tests.js`'s hand-maintained
mirror of the model was updated in the same change — it would otherwise have kept the
old formula and passed every one of its own assertions, which is the exact failure mode
that file is documented as having.

## Added — the app now says when a balance figure is extrapolated

Every limit of the mech-balance calibration was documented and none of it was visible:
the tyre-series fit's 2.5–3.5 Hz / 269–476 kg / 215–335 mm bounds, and the CG estimate
silently saturating at 1500 mm. A figure from outside them was displayed exactly like
one from inside.

`balanceEnvelope` now returns the bounds the current tune is outside and the FIT? badge
in the Handling Balance header shows them. The part worth remembering is the severity
split: a default build sits below the fitted Hz band (its 2.2 Hz against a 2.5 Hz floor),
so a single-severity badge would have been amber on a fresh load — which is how a warning
colour stops meaning anything. Soft flags (extrapolation of a fit) are muted; only hard
ones (the model has stopped answering — `LIFT`, `CG`) colour it amber.

## Added — property tests for the mech-balance model, and what they found

`tests-balance.js` asserts the model's shape rather than its values — monotonicity,
Kf/Kr scale invariance, mirror symmetry, continuity, the balance band's overshoot
direction and continuity across the gap's sign crossover. Shape rather than values
because most of the chain has no measured ground truth, so pinned numbers would make
every legitimate recalibration a test failure; the two properties with history (the
DRIFT band sign inversion, `balanceBandRange`'s V-shape miss) are now properties
instead of anecdotes.

The first run failed on the most basic one: `balanceFromRsBal` is not monotonic. The
cause is `fy`'s zero-load floor and it is recorded in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md) — open, surfaced in the UI as a hard `LIFT` flag,
not silently fixed. A second failure that run *was* the test's own fault (the LLT
convention is that balance FALLS with front roll-stiffness share, since the return is
front-minus-rear grip capacity and a stiffer front understeers); it is kept as an
explicitly-worded test because getting that sign backwards would invert every
recommendation the app makes.

## Fixed — a MEAS. NAT BAL reading kept being used after the chassis moved out from under it

`arbScaleStale` guards step 2 against step 1 drifting. Step 1 had no guard against
the chassis it stands in for, and needed one more than step 2 did, because of how
the reading is applied:

```js
const naturalMechBalanceOf=ch=>{
  if(ch.useMeasuredNatBal&&ch.measuredNatBal!=null)return clamp(ch.measuredNatBal);
  return natGeomOf(ch);
};
```

The reading is returned **verbatim**. It does not correct the geometry estimate,
it replaces it, and nothing downstream reconsiders it. So editing front weight
bias, track widths or tyres after taking a reading left the app reporting a
natural balance the car no longer has — silently, with no way to tell a reading
that still describes the car from one that does not. Everything anchored to
natural balance rides on it: the Balance Guide, GRIP BIAS, MECH and CO-SOLVE
targets, and the ARB click scale solved against it.

**What counts as stale.** `measuredNatBalRef` (codec id 78) records what the model
itself predicted at the moment of the reading — `natGeomOf(ch) + tireCorrOf(ch)`,
the geometry estimate plus the tyre term, which is exactly the quantity the reading
replaces. `natBalStale` is then one subtraction against the live prediction.

`NAT_BAL_STALE_TOL` is **0.01**: the resolution MEAS. NAT BAL is typed and shown
at, so a smaller move cannot be distinguished from the precision of the measurement
it would invalidate. Exact equality — what `arbScaleStale` uses — is right there
because it compares two stored readings; this compares against a live
floating-point model. On the default chassis 0.01 works out at about one point of
front bias (1 pt ≈ 0.0100, so 2 flags and 1 does not) or three centimetres of
track, both pinned in `tests-beamng.js`.

**Uniform weight does not trip it, and that is correct rather than a gap.** Corner
mass is in both the numerator and denominator of `natGeomOf`, so it cancels exactly
— measured at 5.6e-17 for a 50% weight increase, i.e. zero. Only the front/rear
split moves the prediction, which is also physically right: at equal Hz both axle
roll stiffnesses scale by the same mass factor. This was worth measuring, because
the first framing of this issue assumed a large weight change would invalidate a
reading. It does not.

Surfaced the way step 2 already surfaces its own staleness: the STEP 1 card's chip
goes amber and reads RE-MEASURE 0.47 instead of SET 0.47, an amber block under the
reading names both predictions and says the ARB scale below rests on the same
reading, and the sidebar gains a NAT BAL: RE-MEASURE button beside the existing ARB
one, with the reading's own number going amber.

Readings saved before id 78 carry `null` and are never flagged — nothing to compare
against, and guessing would flag every pre-existing reading at once. Same treatment
`measuredArbNatHz` gets via `NAT_BAL_REF_HZ`.

`natGeomOf` is factored out of what were three copies of the same expression
(`naturalMechBalanceOf`'s fallback, `natOffsetOf`'s subtraction, and now
`natBalRefOf`); a test pins that the fallback and `natGeomOf` stay identical.

Eight cases in `tests-beamng.js`, and verified in the browser: taking a reading at
52% front bias records a reference of 0.4703; 53% does not flag, 54% does, and
returning to 52% clears it — matching the unit tests and the stated sensitivity.

## Changed — LOAD CODE warns when ARB is taken without the part that gives it units

`arbManF`/`arbManR` are the only codec fields whose units depend on another
field — clicks under a click-scale `gameMode`, roll stiffness under a physical
one — and `gameMode` rides with the `ride` part while they ride with `arb` (see
[CODEC.md](CODEC.md) ids 46/47). So ticking ARB without SPRINGS across that
boundary copies numbers the receiving mode reads as a different quantity.

This became reachable by fixing the `sanitizeTune` clamp in the entry below: until
then the value was crushed to 65 before any merge ran, so the cross-part case
landed on a legal number by accident.

**The condition is four terms, and all four are needed:**

```js
pending && importSel.arb && !importSel.ride
  && pending.tune.fe.arbMode === 'man'
  && isPhysical(pending.tune.fe.gameMode) !== isPhysical(cur.fe.gameMode)
```

`computeTune` reads the MAN pair only in its `arbMode==='man'` branch, so under
any other stiffness mode the wrong-unit values ride along inert while the solver
recomputes bars from the intent fields. Measured, one BeamNG code read in HORIZON
with only `arb` ticked:

| incoming `arbMode` | ARB output |
|---|---|
| `man` | **65 / 65** — pinned at the ceiling |
| `auto` | 9.9 / 9.5 |
| `share` | 8.8 / 8.5 |
| `roll` | 15.4 / 14.7 |

Nor is an inert value a landmine: the MAN button reseeds the pair from the solved,
already-clamped output.

**Warned, not blocked.** The output is clamped to something legal either way, and
this picker's ticks are deliberately independent — a cross-part refusal would be
the first control here that overrides the reader. Same choice MEASURE makes with
its A/B spread warning, and RESTORE with its replace counts: state the consequence,
let the user decide. The text names what actually happens rather than the
mechanism — *"Taking ARB without SPRINGS would pin both bars at the 65-click
ceiling"* — and the ceiling comes from `limitsOf(cur.fe.gameMode).arb`, so it is
right in MOTORSPORT too.

Three options were weighed and rejected; the reasoning is kept in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md), which now records the parts split as a
deliberate limitation with a guard rather than an open defect. One of those —
converting inside `mergeTune` — was first filed with a wrong objection (that
`mergeTune` cannot see the chassis; it holds both, and `SHARE_PARTS` orders `ch`
before `arb`). The real objection is that `arbScaleOf` is a per-car calibration, so
the conversion is only right when `ch` is ticked too.

Verified in the browser across all four terms: fires for a BeamNG MAN code read in
HORIZON with SPRINGS unticked; silent with SPRINGS ticked, with ARB unticked, for a
HORIZON MAN code read in HORIZON, and for a BeamNG code whose `arbMode` is AUTO
(carrying the same out-of-range `arbManF`).

## Fixed — a blank `fe.gameMode` blanked the app on every reload

Originally found by accident: a console command meant for the SHARE modal's mode
`<select>` hit the **first** select in the DOM instead — the header's game-mode
combobox — and set it to a value that is not one of its options. Per the DOM spec
the select's value became `''`, the change handler carried that through, and
`fe.gameMode` was `""` from then on. Reproduced a second time, by the same
mechanism and equally by accident, while verifying the RESTORE panel.

Two independent weaknesses turned that into a permanent blank page.

**1. `computeTune` and `App` read `lim` unguarded.** `GAME_LIMITS[""]` is
`undefined`, and both dereference it — `lim.damping` in the click-fitting branch,
`lim.arb` in the ARB branches, `dampOut(v,lim)` in the output column. The guards
that existed nearby were for a different hazard: `feelToPhysics` writes
`lim?.arb??ARB_UTIL_REF` and `isPhysical` optional-chains, because BeamNG's entry
is `{damping:null,arb:null,physical:true}` — a *known* mode with null ceilings.
None of that helps against a value that is not a mode at all.

`limitsOf(gm)` now returns `GAME_LIMITS[gm] ?? GAME_LIMITS[DEF_FE.gameMode]`, and
both origins use it. Note there were **two** origins, not the one the issue
originally named: fixing only `computeTune` gets past the first throw and straight
into `dampOut`'s, for the same blank page.

**2. Rehydration never validated the value.** `mergeDefaults` is a plain spread,
so `gameMode:""` beat `DEF_FE.gameMode` on every reload until localStorage was
edited by hand.

`repairFe` now fixes it, passed to `usePersist` as a new optional `repair`
argument that runs once on the rehydrated value **before the first render**.

**Why not a mount effect, which is what this was first written as.** `usePersist`'s
`set` closes over the render-time value — its own NOTE says so — so two effects
writing the same key in one tick clobber each other. An effect-based repair set the
state correctly and then lost the persisted value to the ARB ceiling effect, which
also runs on mount, also writes `fe`, and computed from the pre-repair value.
Measured: after a poisoned reload the header select read `horizon` while
localStorage still held `""`, so the app looked fixed and was poisoned again next
load. Repairing at rehydration happens before any effect exists to race it, and
`lim` is already correct on render 1 — which an effect could never achieve, since
effects run after the render that would have thrown.

`repair` does not itself rewrite localStorage; the stored value heals on the next
ordinary write to the key. That is harmless because the repair is idempotent and
runs on every load, and in practice the first mount effect to touch `fe` heals it
immediately — verified.

Verified by poisoning `suspos_fe_v8` to `gameMode:""` and reloading: no crash, the
sidebar and output column render, the header select reads `horizon`, and storage
read `horizon` again after load. Two cases added to `tests-beamng.js`'s mode
plumbing section — `limitsOf` never returns undefined for junk (`''`, an unknown
name, wrong case, `null`, `undefined`, `0`, `{}`) and passes real modes straight
through, and `computeTune` survives a junk mode with output identical to the
default mode. The second was confirmed to fail with the guard removed.

**Only `gameMode` is repaired.** Every persisted enum has the same rehydration
hole, but `gameMode` is the only one whose bad value crashes rather than falling
through to a default branch, because it is the only one indexing a table whose
result is dereferenced unguarded. The general per-key validator stays open in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md), rewritten to describe what is left rather than
what was fixed.

## Fixed — a shared BeamNG tune with ARB mode MAN arrived with no bars

`fe.arbManF`/`arbManR` are the one pair of `fe` fields whose **units** depend on
`fe.gameMode`: Forza clicks in a click mode, roll stiffness in a physical one. The
App effect that runs on a mode switch converts between them by
`arbScaleOf(ch)·track²`, so 20 clicks becomes about 26,000 on the default chassis.

`sanitizeTune` clamped both to a hardcoded `1..65`:

```js
arbManF: cl(fe?.arbManF, 1, 65, 20),
arbManR: cl(fe?.arbManR, 1, 65, 20),
```

Measured round trip through `encodeTune` → `decodeTune` → `sanitizeTune` on the
default chassis:

| | front | rear |
|---|---|---|
| BeamNG MAN roll stiffness | 25947 | 24952 |
| decoded raw | 25947 | 24952 |
| after `sanitizeTune` | **65** | **65** |
| ARB output before sharing | 25947 | 24952 |
| ARB output after sharing | **65** | **65** |

The codec was never the problem — it carried the numbers exactly. The reader's
bars collapsed to roughly nothing, and `gameMode` and `arbMode` both survived, so
the tune *looked* intact and only one section was wrong. Nothing threw, which is
why no suite noticed: `tests-share.js` proved `decode(encode(x))` merges
identically to `x`, and it did — both sides were sanitized, so both were wrong the
same way. A round-trip test that sanitizes both ends cannot see a sanitize bug.

The same constant was Horizon's ceiling applied to **MOTORSPORT**, whose limit is
40. A Motorsport code carrying `arbManF: 65` passed through unchanged; `computeTune`
clamped the *output* to 40 in its MAN branch, so the tune was right
while the MAN entry field displayed 65 under a `/ 40` maximum. That is exactly the
stale-field state the ARB ceiling effect in `App` exists to prevent — but that
effect keys on `fe.gameMode` *changing*, and loading a Motorsport code while
already in Motorsport does not change it.

`sanitizeTune` now resolves `gameMode` into `sgm` before the object literal (it was
already resolving it correctly two lines further down — the clamp simply never
asked) and derives the bounds from it: `0..200000` in a physical mode, matching
`computeTune`'s own `Math.max(0, arbManF ?? 0)` floor, and `1..GAME_LIMITS[mode].arb`
in a click one. Both mirror the MAN entry field's `min`/`max`, so what a code can
carry and what the UI can type are one range.

Five cases added to `tests-share.js` under **gameMode-dependent ARB MAN bounds**,
confirmed to fail against the old clamp (3 of 5 failing, the other 2 pinning
behaviour that was already correct). The floor case is the one worth keeping in
mind: clicks floor at 1, physical at 0, and the old clamp returned 1 for both.

## Documented — the ARB share part is not self-describing

Fixing the above unmasks a second issue rather than creating one: `gameMode` rides
with the `ride` part and ids 46/47 ride with `arb`, so ticking ARB alone from a
code written in a different kind of mode now imports a preserved value in the wrong
units. The output stays clamped, so it is a stale-display problem rather than a
wrong-tune one. Filed in [KNOWN_ISSUES.md](KNOWN_ISSUES.md) with the options, since
which way to resolve it is a decision about what a share part promises.

## Changed — RESTORE says what it is about to replace, and takes two taps

RESTORE is the most destructive action in the app: it replaces whole garage kinds,
and the garage is outside undo history (see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)),
so a replaced entry is gone. It was four tick rows with fixed subtitles and a
single RESTORE click, and it never said how much was arriving or how much of yours
was leaving — "Tune-only entries" reads exactly the same whether the file holds one
build or ninety, and nothing anywhere named the number that actually matters: how
many of your saves stop existing.

That is the reverse of the standard the rest of the app had already settled on.
LOAD CODE next door stages a pasted code, prints its real values, tags the parts
that already match, and applies only what is ticked — on a path where getting it
wrong costs one undo. RESTORE, where getting it wrong costs the garage, asked for
less.

Each row now carries the file's count for that kind beside its label, and a second
line stating the trade as it currently stands — `3 restored, replacing your 1
entry`, `12 here, not taken — your 4 entries kept`, `None in this backup — your 2
entries kept` — amber only on the rows that actually drop something. A summary box
gives the net: what the garage becomes, how much came from the file, how much of
yours was kept, and, when anything is replaced, an amber line saying it cannot be
recovered and to BACKUP first. RESTORE is a two-tap `ConfirmBtn` (a new module-scope
wrapper around the existing `useTwoTap`, since the caller is an IIFE inside a render
and cannot hold a hook), matching the garage's own delete.

One `chosen(kind)` predicate drives the printed counts and the entries actually
dropped, so the summary cannot describe a different restore than the one that runs.
It keeps the existing rule that a kind the file has none of never counts as chosen
however its tick is left; that guard was already correct and is now also stated on
the row.

Verified against a garage of 4 cars / 2 builds / 1 chassis / 1 DNA restoring a file
of 12 cars / 0 builds / 3 chassis / 2 DNA: with CARS unticked the panel promised
11 entries — 5 from the file, 6 kept, 2 replaced — and the garage afterwards held
exactly that, ids unique.

**Unrelated, but found while verifying this:** driving the panel from the console
with `document.querySelector('select')` hit the *header's* game-mode combobox
instead of the modal's, set it to a non-option, and produced the persistent blank
page that [KNOWN_ISSUES.md](KNOWN_ISSUES.md)'s `gameMode` entry describes — by the
same mechanism it was originally found by. Still filed rather than fixed, and still
only reachable from the console. Hand-writing entries into `suspos_garage_v2` also
crashes the garage cards, because that path skips `parseBackup`'s `normalizeEntry`;
that one is expected, and is noted in [PERSISTENCE.md](PERSISTENCE.md).

## Changed — DECODE is two numbered steps, and prints no decode until one is typed

The DECODE tab was the shape MEASURE had just been lifted out of, unchanged: five
cards in the same `auto-fit` grid, one of them a HOW TO USE card carrying all four
stages of instruction — PURPOSE, ENTER, IMPORT TUNE, IMPORT AS DNA — as prose,
beside the fields rather than on them. The grid wrapped by window width, so the
card explaining what to do could land after the cards it explained.

Two things were worse here than in MEASURE.

**The card printed a decode of numbers nobody entered.** `ckSpr` / `ckDmp` /
`ckArb` seed from stock figures observed on a test vehicle (400/300 lb/in and so
on) because `Field` needs a number to render. DECODED TUNE read those seeds on
open and showed a complete, confident Hz + ζ breakdown, with IMPORT TUNE and
IMPORT AS DNA live beside it — a full decode of the placeholder, indistinguishable
from a decode of a real tune. The same class of problem as the ARB reading boxes
opening at 0.50 with nothing to say they were unset, and it is fixed the same way:
`ckEntered` flips the first time a spring, damper or ARB field is edited, step 2's
chip reads WAITING until it does, and the readouts and both buttons are not
rendered at all until then. Hidden rather than dimmed, because the point is that
there is no decode yet and a greyed-out number is still a number on screen.
Vehicle Mass deliberately does not flip it: those fields write to `ch` and are
shared with the sidebar, so editing one is not entering a tune.

**The two destinations differed only in a paragraph far from the buttons.**
IMPORT TUNE overwrites this car's RIDE, DAMPERS and ANTI-ROLL BARS; IMPORT AS DNA
touches this car not at all and replaces a draft in a different modal. That is the
only real decision in the tab, and at the point of clicking it was two adjacent
buttons of equal weight with the distinction three cards away. They now stack
under a **WHERE IT GOES** phase, each with a line of its own saying what it keeps
and what it touches.

The rest follows MEASURE: an intro strip, `STEP 1 · TUNE INPUTS` with `CkPhase`
dividers per input group (mass, springs, damping, bars), then `STEP 2 · DECODED
TUNE`. The step-2 title keeps DECODED TUNE below the number because
[TUTORIALS.md](TUTORIALS.md), the glossary and [DNA.md](DNA.md) all name it.
Nothing was dropped: the ±50 Damping Bias warning, the ARB unit explanation, the
mass-sync note and both button tooltips all survive, attached to what they
describe. `Phase` / `Chip` / `Note` / `Warn` were local to the MEASURE block and
are now module-scope `CkPhase` / `CkChip` / `CkNote` / `CkWarn` / `CkIntro`, since
two tabs have to read as one procedure language.

## Changed — Tune Check no longer closes on a backdrop click

Every modal in the app closes when you click the dim margin around it. For
`CheckerModal` that was a way to lose work with no warning and no trace.

MEASURE step 2's two ARB readings live in the component's own state — they are
scratch values until `MEASURED` is tapped, and deliberately so. The procedure the
card describes is: set the bars in Forza, come back, type reading 1, go set the
other pair, come back, type reading 2. It requires leaving and returning, and the
card says outright to take both in one sitting. A single click that missed the
660px panel discarded both, reset Measure Hz, and left no sign anything had been
there.

The backdrop handler is gone from this modal only; ✕ is the way out. The other
modals keep theirs — none of them holds anything you would mind losing.

The readings were left as component state rather than lifted into `App`, which
would have survived a close as well. `probeHz` re-seeds from *this car's* saved
`measuredNatBalHz` on every open, and `App` has no car identity to re-seed
against, so lifting it would make loading a different garage entry silently keep
the previous car's Measure Hz — reintroducing, from the other direction, the bug
the entry below this one fixed.

## Fixed — MEASURE ARB solved on springs the reading was never taken on

`solveArbScale` was handed the live Measure Hz field. The natural-balance offset
it subtracts, `displayNatOffsetOf`, is isolated at `ch.measuredNatBalHz` — the Hz
the step 1 reading was actually recorded at. Those are the same number only while
the field has not moved since step 1 was taken, and `probeHz` reset to a flat 2.20
on **every open**. So any car whose MEAS. NAT BAL was saved at another Hz — every
car measured before the default moved from 2.5, and any car the user chose a
different Hz for — reopened the card showing spring rates for 2.20, told the user
to keep step 1's springs, and then solved whichever springs were on the car
against an offset from a different frequency.

Swept over three cars, taking the readings exactly as the card instructs:

| step 1 saved at | solved scale | correct |
|---|---|---|
| 2.5 Hz | 325–370 | 495–545 (−31 to −34%) |
| 3.0 Hz | 200–213 | 485–611 (−59 to −65%) |
| 1.8 Hz | 970–1092 | 510–546 (+90 to +102%) |

Silently, too. Both readings shift the same way, so the A/B spread stays narrow
and `ARB_SCALE_SPREAD_WARN` never fires — the one check that might have caught it
is the one guaranteed not to. An error of 30–100% dwarfs the ±5% of reading noise
the rest of this card is built to manage.

`arbSolveHz` now anchors both solves to `ch.measuredNatBalHz ?? NAT_BAL_REF_HZ`,
the springs step 2 is defined to be taken on. `probeHz` seeds from the same value
on open, so a calibrated car reopens showing the rates its reading belongs to. If
the field is then moved without re-taking step 1, `arbHzMismatch` says which Hz
the solve is using and that step 1 has to be retaken to measure at the new one —
rather than quietly solving against rates the card itself is printing.

Two smaller things found in the same pass. A scale measured against a NAT BAL
that was later cleared stayed in force with **no way back to the default**: that
state renders step 2's locked branch, and every route to the DEFAULT toggle runs
through step 1, so the only advice on offer was RE-MEASURE, which needs step 1
back. The locked branch now carries its own `USE DEFAULT` button. And the
"readings now give n" hint compared `Math.round(arbScaleNew)` against a raw
`ch.measuredArbClick`; the toggle always stores a rounded value, but codec id 74
decodes a raw number, so a fractional scale from an old or hand-made code would
have nagged forever on a car already exactly where it wanted to be. Both sides
are rounded now.

## Changed — the ARB scale is picked with a toggle, not an APPLY/RESET pair

Which click scale a car uses is a mode — the shared default, or this car's
measured one — but step 2 ended in two action buttons that named what they did
and never what was in force. Nothing on the card said which scale the ARBs were
currently being computed against. RESET read as "throw away my work" rather than
"use the default", which is what it actually selected. APPLY sat there looking
available with nothing to apply, disabled only by opacity. And the readings' own
result and the car's current setting were collapsed into one `Click scale` row
that quietly changed meaning depending on whether both readings were in.

It is now a **SCALE IN USE** toggle, `DEFAULT 540` against `MEASURED n`, the same
idiom as every other either/or in the app, under a RESULT row that only ever
reports what the readings give. `MEASURED` is disabled until there is something
to select — a fresh pair of readings, or a scale already applied — and carries the
number it would switch to, so the choice is visible before it is made.

`DEFAULT` still nulls `measuredArbClick`/`measuredArbNat`/`measuredArbNatHz`, as
RESET did, because `sanitizeTune` holds the invariant that `useMeasuredArbClick`
being false means those fields are null; a toggle that left them populated would
round-trip differently through a share code than it looked on screen. The typed
readings live in the modal's own state, so flipping back is one tap for as long
as it is open — which is the part a toggle promises and this keeps.

One thing the old pair could not say: with a scale applied and a reading then
edited, the card now points out that the readings give a different number than
the one in use, and which tap moves to it. Before, the stale value simply stayed.

## Changed — MEASURE is two numbered steps instead of three side-by-side cards

The measure tab presented HOW TO USE, NAT BAL SETUP and ARB SCALE SETUP as three
equal cards in an `auto-fit` grid. Nothing about that said the two procedures are
ordered, though they strictly are: `solveArbScale` needs the natural-balance
reading, taken on the same springs, before it can solve anything. The grid wrapped
them 2-across, so reading order depended on window width; HOW TO USE described the
first procedure only, while the second carried its own numbered list, so one
procedure's instructions lived apart from its controls and the other's lived with
them; and the only progress signal anywhere was the words NOT SET.

MEASURE is now a single column: a short strip saying what the two readings buy and
that they must be taken in order, then `STEP 1 · NAT BAL SETUP` and `STEP 2 ·
ARB SCALE SETUP`. Each step's header carries a state chip — NOT SET / SET 0.47 /
DEFAULT 540 / RE-MEASURE 612 — so the tab's state is readable without parsing any
prose. Step 2 states that it is locked until step 1 is set, rather than silently
offering nothing. Within a step, `Phase` dividers break the work into the same two
beats both procedures actually have: what to set in the game, then what to type
back from it, which replaced the ARB card's four-item prose list with captions
attached to the inputs they describe (`READING 1 — SET FRONT 1 · REAR 65` above
the box for that reading). Step 1 gained a CLEAR button; clearing previously meant
finding the ✕ in the sidebar.

**Nothing was dropped to make it shorter.** Every warning survives with more
prominence, not less: the unsolvable-reading CHECK flag, the A/B spread warning,
the stale-scale RE-MEASURE notice, the both-readings-needed note under a disabled
APPLY, and the corner masses, which moved into the Hz caption rather than being
deleted as clutter. The card titles keep their old names under the step numbers
because the tutorials and docs cite them by name; the tutorial bodies were
refreshed to describe the stepped layout and the 2.20 Hz default they still called
2.5.

## Changed — MEASURE ARB averaged two readings without showing either

`solveArbScale` solves each of the two bar readings for a click scale on its own,
and the card averaged them into one number. Both per-reading solves existed in
state and neither was ever rendered, so a pair that disagreed by 70% looked
exactly like a pair that agreed — and the average of a good reading and a bad one
is a bad scale that nothing flags. Each reading's scale now sits beside its box,
and past `ARB_SCALE_SPREAD_WARN` the pair is called out with what usually causes
it: springs moved between readings, MEAS. NAT BAL taken on a different setup, or
a typo. APPLY still averages — the warning informs, it does not block.

**That threshold shipped wrong and was corrected the same day.** It was first
0.25, reasoned from "each reading is worth about ±6%, so their difference carries
about 10%" — a figure never measured. Measuring it: 2-decimal rounding *alone*,
on a car the model fits exactly, spreads the two solves by up to 29.5% over eight
cars, because the two bar configurations have different sensitivities and the
same ±0.005 lands very differently in scale space. A front/rear scale asymmetry
the single-scale model can't express pushes it to ~34% at 5% and ~38% at 10%, and
probing at the ceiling widens it again. 0.25 sat *below* the noise floor and
would have fired on flawless data. It is now **0.45**, still far below a real
mistake (a mistyped reading runs 70%+), and the wording suggests rather than
accuses. The lesson is the ordinary one: a tolerance is a measurement, not an
intuition, and a warning that fires on good data is one people learn to ignore.

The probe default also moved **2.5 Hz → 2.20**. Softer probe springs leave the
bars accounting for more of the displayed balance, so the same 2-decimal reading
pins the scale harder: swept over four representative cars, ±6.8% of the scale at
2.5 Hz, ±6.0% at 2.20, ±4.8% at 1.5. Not lower by default because the spring rate
it asks for has to still exist in the game's range on a heavy car; the field
already went to 1.0 and now says softer is better.

The probe's high bar also moved from **70% of the ARB ceiling to the ceiling**
(`lim.arb`): a wider bar spread leaves the bars accounting for more of the
displayed balance, ±5.3% of the scale against ±5.8% at the new default Hz. The
two changes are not additive — the ceiling's advantage shrinks and reverses as
the springs soften, since by 1.0 Hz the balance sits far enough toward the
extremes for the tyre-in-series term to compress it. No car's reading leaves the
card's 0.05–0.95 entry bounds at any scale in `ARB_SCALE_MIN..MAX`, which is what
made the ceiling safe to use.

`NAT_BAL_REF_HZ` stayed at 2.5 deliberately. It is the Hz that readings taken
before `measuredNatBalHz` existed were taken at — frozen history, not the card's
current default. Moving it with the default would have silently reinterpreted
every legacy reading at springs it was never measured on.

## Fixed — MANUAL diff crammed accel and decel into two columns on a narrow sidebar

PRO's MANUAL differential laid each accel/decel pair out as a two-column grid,
fixed at `1fr 1fr` regardless of how much room there was. In the sidebar that is
at most `sidebarWidth` wide — 340px at the desktop minimum, less than that on a
phone — so each column had to hold a `Field` label, its number box, its unit and
a `typical: n–n%` hint in about 150px. The labels wrapped and the boxes collided.

The grid now falls back to a single column below `sidebarWidth` 400, so the AWD
block reads front accel, front decel, rear accel, rear decel, center split top to
bottom. Nothing about the fields themselves changed, and the wide layout is
untouched. SPORT was already single-column there, because it has no decel field
to pair with.

## Changed — a code is staged in parts, and a link can carry one

Loading a share code used to be all-or-nothing on the three codec groups: paste, tick
CHASSIS/FEEL/DRIVETRAIN, press OVERWRITE, and the chosen groups landed on the live tune
immediately. Two things were wrong with that. FEEL is the group people actually want half
of — taking a friend's dampers meant taking their bars and their ride frequency too — and
there was no way to see what a code contained before it replaced what you had.

A decoded code is now **staged**: `decodeTune` → `sanitizeTune` lands in a `pending` state
that nothing on screen reads, and the picker shows what the code carries per part, tagging
the parts that already match yours. APPLY SELECTED resolves it through `mergeTune`, DISCARD
throws it away. `fe` splits into SPRINGS / DAMPERS / ARB, so the parts are the five things
people trade, and each `sanitizeTune` migration (settle → `dampBalMode`, `arbBalMode:'man'`
→ `arbMode:'man'`) stays inside one part and can never be applied by halves. The tier is
listed without a tickbox, which is what "shown, never applied" already meant.

The ticks are always on screen — with nothing staged they summarise your own values — and
**a load never moves them**. The choice made before pasting is the one that applies;
staging that silently re-ticked parts would be a picker that picks for you.

**An opened link stages too, it does not apply.** COPY LINK wraps the code in `#t=`, and
opening one used to be impossible, so nothing was being replaced — but it would have been
the obvious behaviour to ship, and it is the one that makes a link dangerous to click. The
hash is cleared with `history.replaceState` as soon as it is read, so a reload cannot
restage an old code over the work done since.

TO GARAGE takes the same merge as APPLY, so the entry it writes is exactly what APPLY
would have given you. Garage *loads* stay whole-tune: the picker is for codes and links.

The wire format did not move — no new ids, no version bump. Parts are only how a decoded
code is applied. `tests-share.js` is the new suite that holds that line: every codec field
must belong to exactly one part, so a field added later with no part fails a test.

## Changed — a DNA can be shared, on its own codec

A personality could not leave the device it was made on. Share codes carry the stamped tune, which
is chassis-specific — the exact thing a DNA exists to escape — and a DNA group in `CODEC_FIELDS`
was rejected because tune-codec ids are permanent and would have been spent threading
`DEF_GROUPS`/`encodeTune`/`decodeTune`/`sanitizeTune` for an object no solver reads.

`encodeDNA`/`decodeDNA` sidestep that: their own version, their own ids, their own `DNA-` prefix,
no shared table. The same rules apply for the same reasons — ids permanent, defaults omitted (a
DNA at every default encodes to just its version), unknown ids ignored. The code carries the axes,
`slack`, `keep` and the name, and decodes through `sanitizeDNA`, so a pasted code is the same
shape a saved DNA is.

The prefix is load-bearing in one more place: `decodeTune` checks for it first, so a DNA code
pasted into TUNE CHECK or LOAD CODE is named rather than reported as corruption. One guard covers
all three tune-decoding paths.

`tests-docs.js` grew a second codec check at the same time. Its id-table check scanned the whole
of CODEC.md, so the new DNA table's ids 1–9 were weighed against `CODEC_FIELDS` and every one
"disagreed". Each check now reads the section it names, and the DNA ids are checked against
`DNA_CODEC_IDS`.

## Changed — DNA axes can carry slack, and the ride dots no longer vanish

Two limits of the axis model, both about a target being stated more precisely than it is meant.

**Every axis was a point target.** The compiled tune had to land on it within `dnaTolerances`'
quantisation allowance or the axis missed, and the resolver would start spending other axes to
reach it. A personality rarely means that: GT3 wants a small bar contribution, not exactly 4.5%.
Axes now carry an optional per-axis `slack`, a half-width added to the quantisation allowance when
the resolver decides whether an axis hit. It is sparse and defaults to 0, so every existing DNA
behaves as it did. With GT3 asking for 8.5% share in Motorsport with share ranked first, a point
target drags platform 3.30 → 3.64 Hz to hit the share exactly; ±3% of slack meets the share where
it lands and leaves platform on its own target.

This is also the mechanism the archetype share seeds needed. They were each moved to a value that
lands on Motorsport's 40-click bars rather than where the roll seed put them; slack would let them
be seeded where they belong with the reachable range expressed. The seeds are deliberately left
alone — that is an in-game tuning decision.

**The ride stiffness and rear multiplier dots were hidden under a non-FRONT reference.** The
reasoning was sound — those sliders hold the average or the rear, while the axis is the front —
but hiding the dot left no sign the DNA had set the control at all. They now show in slate, with a
title saying the slider is not showing that axis. Nothing about the measurement changed;
`measureDNA` always read `tune.fHz` regardless of reference.

## Changed — the DNA resolver can move two axes together

`applyDNA` tried one candidate at a time, and rejected any move that broke an axis ranked above
it. That left reachable targets unreached: on a rear-biased chassis in Horizon, GT3 with balance
ranked first needs pitch to move, pitch drops share under its 1-click floor, and share alone
cannot reach balance — so both single moves were refused and the balance miss was accepted,
although the two together clear it.

When no single candidate clears a row and two are eligible, the resolver now moves the less
protected one with the other released from its guard, then moves that one to repair itself. Two
1-D searches, not a grid. A pair is legal under the existing rule because its cost is its more
protected member's: that member alone could already have spent everything ranked below it.

Over every archetype, eight chassis, three games and all 120 `keep` permutations — 11,520
applies — 30 resolutions improved, none got worse, and the worst case went from well under a
millisecond to 9.4 ms, against the suite's 50 ms cap.

Measured at the same time and **not** changed: raising the 96-step scan to 288 improved 8 cases
and made 12 worse. The search is greedy, so a nearer clearing value can lead the rest of the
resolution somewhere worse. The step count stays where it is.

## Fixed — IMPORT AS DNA overwrote the draft's diff axes with the live car's

`dnaFromDecoded` passed the live `dr` into `dnaReadBack`. A share code carries no
drivetrain — `decodedFe` patches `fe` only — so those diff settings belonged to whatever
car happened to be loaded, not to the tune being imported. `measureDNA` read them as
real numbers, which meant the keep-`from` fallback never fired and `diffExit`/`diffEntry`
in the editor were replaced by values the decoded tune had never stated. It now passes
`{...dr, diffManual:true}`, which is `measureDNA`'s own signal that a tune says nothing
about its diff, so both axes read `null` and fall back to the draft.

The general rule this broke: `dnaReadBack` exists so an axis a tune cannot speak for
keeps the value it was handed. Handing it a *different* source's data defeats that
without tripping any of its guards.

## Fixed — RESTORE left saved DNAs unticked

After parsing a backup file, `setRestoreSel` wrote `chassis`/`build`/`car` and no `dna`
key. The checkbox went from controlled to uncontrolled and rendered unticked, and since
RESTORE is disabled while nothing is selected, a DNA-only backup looked like it could
not be restored at all. The DNA kind was added to the backup selector when it shipped
and missed at this one site.

## Changed — the DNA priority order is editable, and counts as an edit

The `keep` order shipped in the format and in `sanitizeDNA` with no way to change it: a
saved DNA could only ever carry its archetype's order. The DNA modal now has a PRIORITY
list with ▲/▼ per axis.

`dnaEdited` compares `keep` as well as the axis values, so reordering renames the draft
`… (edited)` and REVERT restores the reference's order. It has to: the order is part of
the personality, not a view setting. On the default chassis in Horizon, GT3's own order
(platform first) accepts two misses, while ranking `balanceOffset` first clears both —
the resolver moves platform 3.30 → 3.72 Hz and share 4.5 → 11.7% instead. Across the
archetypes, six chassis and all three games, permuting `keep` produced up to six
distinct outcomes for a single DNA.

## Changed — the stored Hz grid went from 0.01 to 0.001, so BOTTOM G's steps are all live

`hzToRs` and `sanitizeTune` both rounded `fe.rideStiffness` to 0.01 Hz. That matched
the Hz sliders' own 0.01 step exactly, so on those sliders it was invisible — but
BOTTOM G's does not write Hz directly. It solves Hz from a g target whose slider steps
by 0.01 g, through `Hz ∝ √g`, so `dHz/dg = Hz/2g` and one g step shrinks in Hz terms
as the target rises: ~0.007 Hz at 1 g, ~0.002 Hz at the stiff end. Above roughly 1 g on
any realistic ride height one g step was worth less than one grid tick, so it rounded
back to where it started and **the tune did not move**. It took two to five steps to
change anything, and closer to ten near the ceiling. Measured before the fix at
3.00/3.01/3.02/3.03 g: 2.44/2.45/2.45/2.45 Hz. After: 2.442/2.446/2.450/2.454 Hz.

The grid is now 0.001 Hz — finer than any step that slider can take at any ride
height. **The Hz sliders keep their 0.01 step**, which is what arrows and the wheel
move by; the grid is the floor under the inputs, not a step. Typing a 3dp Hz value now
also survives, and the BOTTOM G's ↔ HZ round trip is exact rather than landing a tick
off.

Two things had to move with it, both because they were written against the old number:

- The resolve effect's no-op guard was `Math.abs(rs-fe.rideStiffness)>0.001`. One tick
  now **is** 0.001, so that test would have discarded every single-tick resolve and
  stranded the target one step from the Hz it asks for. It is a sub-grid epsilon now.
- `compileDNA` keeps rounding `platformHz` to 0.01, which is `DNA_AXES.platformHz`'s
  own step and the precision every archetype seed is written to. 0.01 is a subset of
  the 0.001 grid, so the patch is still a `sanitizeTune` fixed point — but
  `dnaTolerances`' 0.005 allowance is half of *that* step, not of the sanitize grid,
  and both the comment and the DNA test name said otherwise.

Unaffected: the secondary axle (`rearHzMan`/`rearHzMult` were always clamp-only, never
rounded), the codec (`encodeTune` writes raw numbers — no id, no version bump, and old
codes decode identically), and BeamNG, where both axles are re-derived from the snapped
spring rate anyway.

## Changed — garage entries and share codes record the tier they were saved in

`uiMode` lives in its own localStorage key, not in `ch`/`fe`/`dr`, so nothing about
a saved tune said whether it was authored in BEG, INT or PRO — which is most of what
tells you how much of it was hand-set versus left to the lower tiers' automatic
modes. Garage entries now carry `tier`, shown as a `… TIER` chip beside the existing
auto-tags, and share codes carry it as codec id 77 in a new `meta` group, surfaced in
LOAD CODE before you import.

**Shown, never applied.** Loading a PRO tune while in BEG does not switch tier. Two
reasons, either sufficient: switching tier runs the BEG/INT fallback effects, which
rewrite `arbBalMode` and `rearHzMode` — so applying a sender's tier could silently
rewrite the very tune it just loaded — and `canAccessMode` can lock a tier outright,
so the demand may be unmeetable.

Provenance rules, each chosen so the field records one fact and not a later one:

- Saving stamps the current tier; rewriting re-stamps it, since the payload is being
  replaced and the old tier would describe contents that are gone.
- An entry's COPY CODE carries *that entry's* tier, not the current session's.
- A code imported TO GARAGE keeps the *sender's* tier.
- Unknown is omitted, never defaulted: entries and codes predating the field show no
  chip and read "Tier not recorded" rather than asserting BEG.

That last rule is why `DEF_META.tier` is `null`, a value `TIER_ENC` cannot encode:
the encoder's "skip anything still at its default" test can then never fire for a
real tier, so every new code carries id 77 — including `beginner`, which encodes to
`0` and would otherwise be indistinguishable from an absent field.

## Changed — mode toggles now translate the current value instead of snapping

Three toggles describe the same underlying quantity two different ways, but each
held its own stored slider value, so switching jumped the car to whatever the
other slider was last left at.

- **RIDE · STIFFNESS HZ → BOTTOM G's** already seeded `rideBottomG` from the
  current Hz, and the BOTTOM G's slider writes `rideStiffness` as it moves, so
  that pair was already symmetric. What was not: both directions rehomed a
  `rearHzMode` of `shared` (the EQUAL BOTTOM-OUT split, which only exists under
  BOTTOM G's) to `flatRide`, which re-derived the front/rear split and visibly
  moved both axles. It now rehomes to `multiplier` pinned at the ratio the car is
  already sitting at, which reproduces the exact same two frequencies. The RIDE
  REF. buttons got the same treatment, including `independent` → SHARED, where the
  old `flatRide` fallback contradicted the tooltip's own promise that switching
  reference never changes the actual Hz.
- **DAMPERS · REBOUND MODE CHARACTER ↔ SETTLE TIME** carried nothing at all.
  CHARACTER now seeds `reboundZeta` from `physics.baseZeta` (the anchor actually
  in force), and SETTLE TIME seeds `settleTarget` from
  `settleTimeFromZeta(baseZeta, refHz)`, where `refHz` is the same pre-CO-SOLVE
  ride-reference Hz the back-solve itself uses — using `tune.rHz` here would land
  the round trip a few hundredths off.

Four more toggles in the same class were seeded in the same pass, after an audit
of every `tog` button for a stored value on each side:

- **DAMPERS · BUMP MODE, INDEPENDENT → BUMP RATIO.** Half of this pair was already
  done — RATIO→INDEPENDENT seeds `bumpZeta` — and the return trip was bare. Now
  `100·physics.bumpZeta/physics.baseZeta`. A CROSSED tune still moves: RATIO tops
  out at 100% and cannot express bump above rebound.
- **CO-SOLVE · SPRING SHARE, AUTO → MAN.** The slider reads `tune.coSolveAutoS`
  under AUTO and `fe.springShare` under MAN, so the handle visibly jumped.
- **BALANCE · Balance Target, GRIP → TARGET.** Seeds the delta GRIP resolved to.
  The first attempt wrote `feEffective.arbBalTarget` straight in and pinned the
  slider at its `+0.43` ceiling: that field is an absolute balance, the stored one
  is a delta from NAT (`resolveArbBalTarget` adds `naturalMechBalanceOf` back on).
- **ARB · STIFFNESS → BASIC.** Every other ARB mode already seeded; BASIC now
  inverts its own budget formula against `tune.rsAbF+rsAbR`. Approximate by
  design — click quantisation, limit pinning and a 1% step worth ~0.6 clicks all
  sit in the way — but it lands near the bars on screen instead of at 50%.

The same defect turned up once more outside the toggles themselves. **Dropping a
tier, PRO → INT**, rehomes a `rearHzMode` of `mech` to `multiplier` because MECH is
PRO-gated — and landed on the stale stored `rearHzMult`, re-deriving the split and
silently moving rear Hz. It now seeds the ratio exactly as the MULTIPLIER button
does, via a ref written during render (that effect sits above where `physics` is
declared). BEGINNER is unaffected: the effect above it has already set
`rearHzMode` to `multiplier`, so the branch never fires there. The neighbouring
`arbBalMode` mech/coSolve → `weight` fallback is deliberately left as-is — WEIGHT
has no single companion value, and `arbBias` is a shared reinterpreted slider.

Considered and left alone: ALIGNMENT AUTO→MANUAL, where MANUAL reasonably means
"my saved numbers" rather than "the recommendation, now editable"; `rearHzMode`'s
FLAT RIDE and MECH, which derive the split outright and have no value to hold; and
Damping Bias and the ARB Balance Modes, which reinterpret one shared slider rather
than swapping stored values, already recorded as intentional.

The ζ↔time round trip is exact below critical damping. Above it, returning to
CHARACTER lands on the underdamped twin rather than the typed value, because a
settle time maps to two ζ roots and `rateToZeta` deliberately prefers the
underdamped one. `settleTarget` also clamps to 0.10–1.50s, so a very stiff or
very soft anchor can land at the end of the slider instead of its exact time.

## Changed — ARB Bias is hidden under MAN ARB stiffness

MAN sets front/rear ARB clicks directly and bypasses the budget/split solve
entirely, so `arbBias` never reaches the output. The Balance Mode picker was
already gated on `arbMode!=='man'` for that reason, but the ARB Bias slider was
gated only on Balance Mode, so it stayed visible and inert in MAN. Now gated the
same way. The stored value is untouched — leaving MAN restores it.

## Changed — a bar at a Forza click limit now holds the roll balance

A bar past `lim.arb` or under 1 click used to be clamped on its own, which shifted
the roll balance its split was solved for. The out-of-range bar is now pinned and
the other re-solved to hold that balance. Across 399 pinned cases in a sweep (WEIGHT,
NEUTRAL, CHASSIS × AUTO/SHARE) the gap to the unclamped balance fell from a mean of
0.058 to 0.021; what remains is cases where the re-solved bar hits a limit too.

Considered alongside it and rejected: scaling both Hz axles to hold the ratio when
one leaves the band. It only matters at extreme multipliers, makes the Ride
Stiffness slider disagree with the Hz actually run, and removes the ratio-flattening
that was quietly easing balance targets. The band clamp warning, which says to move
the multiplier toward 1.00, is the better answer there.

## Fixed — MULTIPLIER under a FRONT/REAR reference clamped the derived axle silently

The SHARED multiplier path was fixed to raise `rearHzClamped` (see "the Hz band
clamp reported the wrong axle" below), but the FRONT/REAR multiplier path kept
`secondaryHzClamped=false`. Ride Stiffness 3.2 Hz × 3.00 asked for a 9.6 Hz rear
and delivered 5.5; 1.0 Hz × 0.50 asked for 0.5 and delivered 0.8 — no banner, no
amber Hz, no CLAMPED badge. Found by a sweep of every clamp flag against the
delivered tune (210,600 cases); this was the only flag that failed to fire. The
flag now comes from the raw request like every other path, so the existing
`hzClampNote` banner covers it.

## Changed — `solveTune`'s target-correction loop now runs in BeamNG too

The secant loop that re-runs the solve until the reported balance meets the
target was skipped in physical modes, since BeamNG has no tyre-series display
offset. But BeamNG snaps springs to 500 N/m after CO-SOLVE solves the rear Hz,
and the snapped front no longer matches the front the rear was solved against,
so the final balance drifts. Running the loop there too cut the mean BeamNG
CO-SOLVE miss in the sweep from 0.0013 to 0.0008 and the cases a hand-picked
Spring Share could beat from 70 to 25; the worst miss left is about 0.005,
the spring grid's own resolution. No other code changed.

## Fixed — CO-SOLVE Auto Spring Share stopped short under ROLL stiffness mode

With ARB Stiffness Mode ROLL, the ARB budget is whatever roll stiffness the springs
leave unmet. At strongly biased Balance Targets, raising `S` stiffens the springs
until they meet the roll target alone and the budget hits zero — and `simUtil`
returned `abUtil:0` there, which the search read as "ARB relaxed". It backed off to
the `S` just below that point, where the bars were floored and too weak to help.
A 65/35 FWD car asking for 0.75 landed at 0.51; `S=100` reached it within 0.0004.
A sweep (6 chassis × 3 games × 4 ARB modes × targets 0.25–0.75) found 102 such
misses, all ROLL. Zero budget now reports unbounded ARB strain, same reasoning as
the floor-strain fix below: ARB can deliver none of the correction, so springs take
it all. After the fix no unpinned case misses by more than 0.006; the misses left
are pinned at `S=100` and no spring share does better.

## Fixed — CO-SOLVE Auto Spring Share measured spring strain before the Hz clamp

`simUtil` in `resolveCoSolveSpringShare` measured `spUtil` from the rear roll
stiffness *before* `clampHz`, while everything downstream used the clamped Hz.
Once the rear Hz hit its limit the search believed springs were delivering more
correction than they could, and handed them too large a share. `spUtil` now reads
the clamped stiffness. Same pass hoisted loop-invariant work out of `simUtil`
(`arbScaleOf`, the front spring roll stiffness, and a recomputed copy of
`targetRsBalance` and its `K`). Unclamped cases are unchanged; all suites pass.

## Changed — measured values lost their sliders (experiment branch)

A slider suits a value you choose by feel. It doesn't suit one you read off a spec
sheet or the game's tuning screen: nobody drags to find 3,200 lb. `Field` and
`FeelSlider` gained a `noSlider` prop that keeps the number box (typing, wheel
stepping, clamping) and drops the range input. Front Weight Bias, MEAS. NAT BAL,
Target Speed and Bottom-Out g lost theirs too at first, then got them back:
each is a value you move along to try, not one you copy down. Stored values, codec and `sanitizeTune` are untouched. The list
of which controls are which is in [SLIDERS.md](SLIDERS.md).

## Changed — slider − / + nudge buttons removed

On touch screens (768px and narrower) every slider row had a − and + button either
side of its number field that stepped the value by one. Useful when they were added,
but they crowded the row and broke its alignment. Removed. `stepBy` stays because
the mouse wheel on a focused number field or slider still uses it; touch users drag
the slider or type a value.

## Fixed / changed — mobile sidebar drawer

- The drawer popped in and out instead of sliding: its `display` toggled to `none`,
  and a transform can't animate out of that. It now stays mounted and hides with
  `visibility`, and the backdrop fades with it (see CODE_MAP's
  intentionally-retained legacy section).
- The width was a fixed 300px, which left a 20px backdrop strip on a 320px phone.
  It's now 88% of the screen, capped at 360px.
- A leftward swipe on the drawer (over 60px, mostly horizontal) closes it. A touch
  that starts on an `input`, `select` or `textarea` is ignored. Without that,
  dragging a slider thumb left closed the drawer mid-drag.
- Phones only: the pinned VISUALS footer hides while a sidebar field has focus
  (keyboard up), and its scroll area is capped at 32vh instead of 50vh, so the
  controls keep their height.

## Fixed — tutorial leftovers found on the phone walkthrough

- Three steps were long enough to need scrolling or fill a phone screen: INT
  "Corner Exit & Entry" and "ARB Stiffness & Balance Mode", PRO "Mech Balance
  Target". Trimmed; none scrolls at 375×812.
- Both "Reading the Results" steps said "the right panel", which is not where the
  results are on a phone. Now "the results panel".
- The beginner tour ends on a garage step, and the garage overlay stayed open
  behind the complexity popup. `closeTut` now closes it when the closing step
  spotlights `garage`.

## Fixed — on phones the tutorial card covered the control it pointed at

Sidebar targets always placed the card "just right of the sidebar", clamped to the
screen edge. On a phone the sidebar is nearly full-width, so the clamp dropped the
card straight on top of the spotlit control — for most beginner steps, including
the Balance step whose TRY IT asks the user to drag that slider. The card also
anchored only to `focus[0]`, so a two-zone step (Layout & Build Type) covered its
second zone. The side placement now needs the whole card to fit beside the sidebar;
otherwise the card goes above or below the target, anchored to all focus zones
together. A sidebar section taller than the screen pins the card to the bottom edge
rather than centring it over the section's middle.

## Changed — tutorial tier gating is now explained

INT and PRO were locked until the previous tier's guide had been opened, but nothing
said so: a click on a locked tier just switched to the prerequisite tier and opened
its guide. Locked tier buttons now show 🔒, dimmed, with a tooltip naming the guide
that unlocks them; the redirected guide's first card says why it opened; and the
complexity popup after BEG/INT names the tier that just unlocked. The gating rules
themselves are unchanged.

## Changed — the beginner guide loads a preset at step 3 and keeps every step short

Results used to appear only at step 12 of 13, so a new user read eleven steps about
inputs with an empty results panel. "Load a Preset" is now step 3, straight after
units, and every later step refines a tune that is already on screen. "Saving Your
Own" moved to the end, where there is something worth saving.

"Getting Around" (~160 words, `focus:null`, which dimmed the whole page) is cut to ☰,
undo/redo and ⓘ and now spotlights `toolbar`; header-button detail is left to the ⓘ
hints. "Output Toolbar" drops ↩ / ↪, now covered earlier. No step exceeds about 70
words, so no step's text triggers ▼ SCROLL FOR MORE. The "Load any FACTORY preset"
task moved with the preset step.

## Changed — the beginner guide offers a QUICK START path

The beginner guide's first card now offers QUICK START (Units, Factory Presets,
Balance, Reading the Results) beside FULL TOUR. The quick path is the `quick:true`
steps of `TUTORIALS.beginner` filtered by `tutSteps`, not a second array, so it
can't drift from the full tour. It closes through `closeTutEnd` like the full tour.

## Changed — tier guides can resume where they were left

The current step used to be session state, so a reload lost it and `?` always
restarted at step 1. The last step per tier guide now persists in
`suspos_tutorial_step_v1`; `?` offers RESUME AT STEP n / START OVER. DONE clears it,
as does RESET with Tutorials ticked. It is clamped on read because a guide can
shrink between visits.

## Changed — tutorial steps can carry a task

Steps take an optional `task: {text, check}`. The card shows the text with ○ and
flips it to ✓ once `check(fe, snapshotAtStepOpen)` passes, so "changed" means changed
during this step rather than ever. NEXT is never blocked. The beginner guide's
Factory Presets, Ride Stiffness and Balance steps have tasks.

## Changed — closing the BEG/INT guide early now shows the complexity popup; tutorial reset includes the balance guide

The complexity popup (pointing at BEG / INT / PRO and `?`) used to appear only on
DONE ✓ at the end of the beginner or intermediate guide, so anyone who closed a
guide with ✕ never saw where the tier buttons were. ✕ and DONE now share one
handler, `closeTutEnd`; PRO and the balance guide still don't show the popup.

RESET with Tutorials ticked now also clears `suspos_baltut_seen_v1`. It previously
left it set, so the Handling Balance guide could never be seen again after a reset.

## Changed — Damping Balance Mode is now STANDARD / SYNC, with SYNC sub-modes

NEUTRAL moved under SYNC, which now reveals TIME SYNC / HYBRID / EQUAL FORCE. The old
SYNC is now labelled TIME SYNC and the old NEUTRAL is EQUAL FORCE. HYBRID is new: the
per-axle mean of the TIME SYNC and EQUAL FORCE ζ solves. Stored values are unchanged
(`sync` = TIME SYNC, `neutral` = EQUAL FORCE, still index 2); `hybrid` takes codec index 3, so old codes
decode as before.

## Changed — Vehicle DNA moved out of GARAGE into its own modal

The DNA editor and MY DNA left the GARAGE drawer for a modal opened by a DNA button in
the sidebar toolbar, left of CHECK. TUNE CHECK's IMPORT AS DNA now closes the checker and
opens that modal. The `dnaOpen` open-state key went with the section; `dnaSavedOpen`
still collapses MY DNA inside the modal. Saved DNAs are unchanged garage entries of kind
`'dna'`, so nothing persisted moved.

## Changed — sidebar RESET became an icon

The toolbar's RESET button now shows a red ⟲ (aria-label and tooltip unchanged)
to free width in `zone-toolbar` for another button. On the (then 300px) touch sidebar the
row was already wrapping; the word label was the easiest width to reclaim.

## Changed — a measured ARB scale is flagged when MEAS. NAT BAL moves

MEASURE ARB solves the click scale against the current MEAS. NAT BAL, on springs
at its Hz. Re-measuring NAT BAL afterwards silently left a scale solved against
the old anchor, and the card could only tell you in words to re-measure. APPLY
now records both values (codec ids 75/76, chassis group). `arbScaleStale` shows
RE-MEASURE on the card and an ARB SCALE: RE-MEASURE button under the sidebar's NAT BAL
row when they no longer match, including when NAT BAL is cleared. Scales applied
before this change have nothing recorded, so they count as unknown and are never
flagged; the alternative was warning on every older save.

To revert: drop ids 75/76 from `CODEC_FIELDS` (retire them, never reuse),
`arbScaleStale` and its call sites, and the two fields from `DEF_CH`,
`sanitizeTune` and APPLY/RESET.

## Fixed — tutorials and glossary described the old balance model

After the tyre-series change, the help text still described the model that change
replaced. The PRO "Mech Balance Target" step called the slider an absolute
0.20–0.90 rear share, but it had become an offset from NAT. The glossary said the
plain spring-and-bar split "is the number Forza displays", which is exactly the
assumption the tyre-series change disproved. Neither said where the natural
balance's reference Hz comes from, and ARB SCALE SETUP had no help at all.

Now:
- The PRO track has a "Calibrating ARB Scale" step, and the NAT BAL step
  mentions the saved Hz and the ✕ button.
- The glossary adds Tyre Compliance and ARB Scale.
- MECH and CO-SOLVE say they aim at the balance Forza displays.

The ARB SCALE SETUP card itself also got numbered steps. They cover which bars to set, which box each reading goes in, that both readings are needed before APPLY works, and to re-measure after changing MEAS. NAT BAL.

Text only. Every new step reuses an existing focus id.

## Changed — the balance display counts the tyres in series; ARB click scale 540

The app still overshot the game at big balance offsets after the ARB scale fix:
"close, but not quite" past about ±0.15. A far-offset sweep separated springs
from bars (Rear Hz MECH with ARB 1/1, against MECH with equal springs) and found
the bars fine and the springs short: the game moved 0.70 of the app's predicted
shift at 2.5 Hz, less at 3.0 and 3.5 Hz. That pattern — a ratio falling as the
springs stiffen — is the tyre acting as a spring in series with the suspension.
Fitted across 33 readings on three cars: a 3.94 Hz tyre on a 269 kg corner,
stiffening with √load, no width term; rms about 0.006 against 0.040 without it.
The Ultima's rows were predicted before they were measured.

What changed:

- `computeTune`'s `mechBalance` in the Forza modes is the tyre-series display
  (`displayRsBalance`). The solvers still work in suspension space, and
  `solveTune` wraps `feelToPhysics` + `computeTune` to re-run the target modes
  until the displayed balance meets the target. All three solve call sites use it.
- `ARB_RS_SCALE` 285 → 540. The old values had the tyre's softness folded into
  each click; with the tyre modelled, a click is about 1.9× the suspension
  stiffness. Solved modes (AUTO, SHARE, ROLL, the balance modes) therefore print
  roughly half the clicks for the same requested stiffness — AUTO had in effect
  been asking for about twice its intended bar share in-game. MAN clicks are kept
  and read stiffer.
- MEASURE ARB's solve is now a bisection through the display model. Its stored
  field moved to `measuredArbClick` (codec ids 73/74) and ids 70/71 are retired:
  a scale measured before this is about half the new meaning and is dropped
  rather than misread. Re-measure.
- MEASURE NAT BAL stores the Hz it was read at (`measuredNatBalHz`, id 72): the
  model's equal-Hz natural moves a little with Hz on uneven cars.
- Targets that need big spring splits now ask for them, and hit Forza's spring
  limits sooner. On the sweep cars those limits were real (MX-5 front min 246,
  Scirocco rear min 305.6 and max 1528, Ultima front min 217.8 and max 1088.9).
- `tests-dna.js`'s FrontHeavy pitch-rescue scenario moved from balance offset 0
  to −0.10: with springs 0.7× as effective, offset 0 was out of reach at any pitch.

**If this needs reverting.** It is one commit (`d22d813`, "Model the tyres in series
in Forza's balance display"), tests and docs included, independent of the MEASURE
NAT BAL double-count fix and the MEASURE ARB commit before it, which stay. What a
revert does to data:

- Saved chassis carrying `measuredArbClick`/`measuredNatBalHz`: the reverted
  `sanitizeTune` doesn't know them and drops them. MEASURE ARB is lost (re-measure
  under the old model); the nat bal reading itself is kept.
- Share codes made after this carry ids 72–74: the reverted decoder skips them as
  unknown ids. Mark 72–74 **retired** in CODEC.md then, since codes in the wild
  carry them — they must never be reused for anything else.
- Ids 70/71 come back with the meaning they always had (the pre-tyre click scale),
  so old codes and saves work again. That is restoring the original field, not
  reusing an id, so the never-reuse rule isn't broken — but move them out of the
  Retired list.
- Undoing only the scale while keeping the tyre model is not a partial revert:
  540 is fitted under the tyre term, and 285 without it double-counts the tyre.

## Changed — ARB click scale raised to 285, and MEASURE ARB added

`ARB_RS_SCALE` was 240, described as validated across three cars. That check
had only compared balance near the natural point, where springs dominate and the
bars barely register. A sweep with MAN bars on the same three cars (front- and
rear-biased, equal springs, MEASURE NAT BAL on) found the bars shift Forza's
balance by up to 0.12, and fitted scales of about 310, 258 and 339. The
Ultima's and Scirocco's within-noise ranges don't overlap, so no single value
can be right for every car. The default moved to 285, which roughly halves the
error on the MX-5 and Scirocco and barely changes the Ultima. MEASURE ARB
(`ch.measuredArbScale`, codec ids 70/71) sets the scale per car from two
in-game readings.

Existing builds: for the same target, the solved modes now print about 16% fewer
clicks. MAN builds keep their clicks, so their roll stiffness, roll angle and
balance readout change instead.

## Fixed — MEASURE NAT BAL counted the tyre-width correction twice

With MEASURE NAT BAL on, every solve site set
`natOffset = naturalMechBalanceOf(ch) − geometric estimate` and the reported
balance was `rsBalance + tireCorr + natOffset`. The measured value is read off
Forza's own mech balance display, which already includes the tyre-width effect,
so `natOffset` had silently absorbed `tireCorr` and the formula added it a
second time. Invisible on matched tyres (`tireCorr` = 0); on staggered tyres
the app read high by exactly `tireCorr` at every setting.

Found during in-game ARB calibration on an Ultima Evo (245/335 tyres, measured
0.65): at equal Hz and 1/1 bars the app showed 0.674 while Forza showed 0.65,
and 0.024 is `0.08·ln(335/245)`. Refitting the tyres square moved Forza's
reading to 0.62, the size the tyre term predicts, which confirms the measured
value carries the tyre effect. The target solves (MECH, CO-SOLVE, Rear Hz MECH)
were affected too: they subtracted and re-added the same inflated offset, so the
app reported the target as hit while Forza read about `tireCorr` lower. That
matches the long-standing report that the app overshoots the game.

Fixed with `natOffsetOf(ch)`, which subtracts `tireCorr` and returns 0 when not
measuring; all four sites use it. Unmeasured cars and measured cars on matched
tyres give the same output as before (differences of order 1e-11 from the old
near-zero subtraction). After the fix the Ultima's five in-game rows match
Forza's absolute readings within its 2-decimal display. Guarded by a
`tests-beamng.js` test that fails on the old code.

## Changed — DAMPERS summary gains AVG ζ and a measured settle row

The summary showed rebound ζ, bump ζ and the analytic settle time, which
sees rebound ζ only. Setting rebound to 59% read as "at the settle optimum"
while the car, with softer bump, behaved closer to 47%. Two rows now sit
under SETTLE: **AVG ζ**, the per-axle bump/rebound mean, and **MEAS**, the
bump-aware settle measured off the DYNAMICS trace.

SETTLE itself is unchanged, for the reason in the entry on the DYNAMICS
settle marker below: SETTLE TIME mode back-solves against it. MEAS is
shown *beside* it rather than replacing it. The chart's window fit and
`curveSettle` moved to a top-level `measureSettle` so the chart and the row
cannot drift apart.

## Changed — Balance Guide strip recentred on 0.50, Δ colours matched to the marker

The strip ran 0.20–0.90, so its midpoint was 0.55 and an even roll-stiffness split
sat left of centre. It now runs 0.10–0.90 with 0.50 in the middle. Only the drawn
axis moved; the RANGE band's own 0.20–0.90 clamp is unchanged.

The CURRENT/TARGET Δ line coloured oversteer blue and understeer amber, while the
marker above it coloured above-range (oversteer side) orange and below-range blue —
an above-range value showed an orange marker over a blue "OS". The Δ line now uses
the marker's colours: orange for OS, blue for US.

The per-build fraction table, which the RANGE and GRIP GAP blocks each carried a
copy of (`_fracMap` / `_ggFracMap`), is now one `BALANCE_BAND_FRACS` read through
`balanceBandFracs`. Values unchanged.

---

## Fixed — TUNE CHECK's tune import handed back a damper split that wasn't the one typed

`importDecoded` anchored `reboundZeta` to whichever axle damped *harder* and wrote
`dampingBias` as `200 · (1 − ratio)`. Both halves were right once. The patch has always
set `rideRef:'front'`, and STANDARD's exact-anchor axle used to follow the Damping Bias
slider's *sign*, so the dominant axle really was the anchor. When that changed — the
anchor now follows Ride Reference, see the comment on the STANDARD branch in
`feelToPhysics` — the decode was not updated with it, and the scale factor was never
right for `zetaR = zetaF · (1 − dampingBias/100)` either.

Measured on the shipped code, default chassis, 400/300 lb/in springs:

| typed | imported |
|---|---|
| rebound 6 / 4 | 6 / 3 — the rear 25% too soft, because the bias moved it twice as far as asked |
| rebound 4 / 6 | 7.2 / 9 — both wrong, because the rear's ζ was written onto the front anchor |

The front-dominant case was a quiet 25% error. The rear-dominant case put the rear
axle's damping ratio on the front axle and scaled from there, so nothing about the
result described the tune that was entered. Neither showed a warning: the numbers just
came out different from the ones on screen, and the card's "best-effort approximation"
hint made that look expected.

Now the front axle is the anchor to match `rideRef:'front'`, the bias is
`100 · (1 − ζR/ζF)`, and bump ratio reads off the front too. 6/4 round-trips exactly.

Two limits that remain are the model's, not bugs, and both are documented rather than
hidden: one Damping Bias slider drives the rebound *and* bump splits, so a tune whose
bump split differs from its rebound split cannot be reproduced exactly; and the slider's
±50 stops at a rear ζ of 0.5–1.5× the front, so a wider split now says so in the
DECODED TUNE card instead of silently landing somewhere else. See
[KNOWN_ISSUES.md](KNOWN_ISSUES.md).

Found while factoring `importDecoded` into the `decodedFe` patch that TUNE CHECK's new
IMPORT AS DNA button shares, which is how the round-trip came to be checked at all.

---

## Changed — Ride Height F/R raised to 4 ft, CG Height cap to 1500mm

The Ride Height F/R inputs stopped at 24in / 61cm, too low for lifted off-road and
rally builds. They now go to 48in / 122cm, and `sanitizeTune`'s `rideHeightF/R` clamp
went from 0.61m to 1.22m to match. The clamp has to move with the inputs: it runs on
every load and share-code decode, so a stale 0.61 would quietly cut a saved 40in
ride height back to 24in.

CG Height's 900mm cap went to 1500mm with it. At 900mm the RIDE HEIGHT → CG estimate
saturated at about 22in of ride height on ordinary tyres, so most of the new range
changed nothing, and 900mm was already short of lifted trucks. The cap lives in three
places that must agree: the `cgHeight` clamp in `sanitizeTune`, the `Math.min` in the
RIDE HEIGHT → CG effect, and the manual CG Height input's `max`. A share code carrying a
CG height above 900mm decodes to that value now; before, it was clamped to 900mm.

---

## Changed — BEG's Balance slider centres on WEIGHT, not NEUTRAL

Touching BEG's Balance slider switched ARB mode to NEUTRAL, and a Beginner preset load
did the same. NEUTRAL's centre solves the bar split so the bars *cancel* the springs'
front/rear bias and total roll stiffness lands on the weight distribution. With springs
off 50/50 through the rear multiplier, cancelling them needs a lopsided bar split: on a
50/50 RWD car at 3.30 Hz ×0.96 with AUTO bars, a centred slider labelled NEUTRAL solved
the front bar to its 1-click floor and the rear to 38.7. The OVERSTEER half then did
nothing to the bars (still 1 / 39 at +50) because ARB Bias could only push further past a
floor it was already on; only the UNDERSTEER half moved them, back toward 19 / 19.

The slider now keeps ARB mode on WEIGHT, which BEG already enters with. Its centre is the
bars split by weight and the springs at whatever MULTIPLIER ratio is set; off centre it
nudges both toward the requested handling, WEIGHT's ARB Bias (±20 points of bar split)
and the rear Hz multiplier (±4%), as it already did for the springs. The same car now reads
18.8 / 19.5 at centre, 26.3 / 11.7 at −50 and 11.3 / 27.3 at +50. Its centre is a little
more understeer than before (bTot −2.8 against −0.1), because the bars no longer offset
the springs' front bias. NEUTRAL mode itself
is unchanged and still selectable at INT/PRO.

---

## Changed — undo rebuilt with redo, and moved to the sidebar toolbar

The old undo was an effect that snapshotted `{ch, fe, dr, al}` 600 ms after changes
stopped, and popped that list on ↩. It had no notion of an action, and four things were
wrong with it:

- **A load right after an edit lost the state between them.** Both landed inside one
  600 ms window and became one snapshot, so ↩ jumped past the pre-load tune.
- **Undo across a game-mode change could corrupt MAN ARBs.** Restoring a snapshot with a
  different `gameMode` flipped `physMode`, and the unit-conversion effect converted
  `arbManF`/`arbManR` again, though the snapshot already held them in the right units.
- **Undo past a tier switch left PRO modes in BEG/INT.** The fallback effects fire only
  when `uiMode` changes, and a restore doesn't change it.
- **Undoing APPLY kept the DNA link**, so the sidebar judged the old tune against a DNA
  that was no longer applied. DNA.md documented that as intended; it stopped making
  sense once APPLY became one step.

Its replacement is `makeHistory` plus explicit steps: `commit` for discrete actions,
coalesced bursts for continuous edits, raw setters for deriving effects, and a
`restoringRef` / `restoreTick` pair so effects neither double-convert nor skip the tier
clamp after a restore. Snapshots now carry `dnaApplied`. Redo arrived with it (↪,
Ctrl/⌘+Shift+Z, Ctrl+Y), both buttons moved from the header to beside RESET, and the
cap went from 50 to 100 steps. Details in [CODE_MAP.md](CODE_MAP.md#undo--redo).

---

## Changed — Vehicle DNA's roll axis became ARB share

`rollDegPerG` (ROLL °) was replaced by `arbShare` (SHARE %), and the DNA format moved to
v2. A roll target was unreliable to hit: body roll scales with CG height, which the app
estimates, so a value that landed on one chassis missed on a lower or higher one — in
BeamNG too, where the bars have no ceiling. Share doesn't depend on CG; its misses come
from the game's bar range instead, which is exact. `computeTune` gained `shareClamped`
and `arbShareTol` as SHARE's counterparts of `rollClamped`, and the sidebar ARB Share
field now steps by 0.5 so DNA values can be set by hand. The archetype seeds and the
measurements behind them are in [DNA.md](DNA.md#arb-share-rather-than-roll-degrees).

---

## Fixed — RESTORE deleted every entry of a kind the backup file didn't contain

RESTORE replaces the ticked kinds and keeps the rest. A kind absent from the file had
its checkbox greyed out, but the box stayed ticked, and the replace step read the tick
state alone. So restoring a builds-only file deleted every chassis and car entry in
the garage, replacing them with nothing. Found while adding saved Vehicle DNAs as a
fourth kind, where it would have hit every restore: no backup made before that has a
DNA in it. A kind now counts as selected only when the file carries at least one entry
of it.

---

## Changed — leaving PRO asks first while a Vehicle DNA is applied

The BEG/INT fallback effects rewrite `arbBalMode` MECH → WEIGHT (and BEG also resets
`dampBalMode` and `dampingBias`) with nothing to restore them on returning to PRO, so a
compiled DNA tune silently stopped solving for its balance target. The header tier
buttons now go through `requestMode`: with a DNA link it shows STAY PRO / SWITCH, and
SWITCH removes the link along with the tier change. Switching tiers without a link is
unchanged.

---

## Fixed — the Balance Guide band dropped grip-neutral when a fraction pair straddled 1.0

Introduced by the overshoot fix directly below, found reviewing it the same day.

`balanceBandDelta` made the band delta V-shaped in `frac` on a negative gap, bottoming
out at `frac = 1` — grip-neutral. The RANGE block and the GRIP GAP widget still built
each band from `min`/`max` of the two endpoint deltas. That was correct while the delta
was `frac*gap` and therefore monotonic, but a pair straddling 1.0 now has its low
extreme *between* its endpoints. Every such pair lost grip-neutral from its band on
every rear-biased chassis: DRIFT on all three layouts (0.90–1.55, AWD 0.75–1.30) and
RWD DRAG (0.60–1.05).

The `hi ≥ lo + 0.03` floor made it worse. With `lo` truncated upward, the floor could
lift `hi` beyond anything the fractions produce, so the band shifted toward oversteer
rather than only narrowing. Default chassis geometry, `natMechBalance` scale:

| Layout / front bias / build | Before | After |
|---|---|---|
| AWD 45% DRIFT | 0.457–0.487 | 0.430–0.463 |
| AWD 36% DRIFT | 0.382–0.412 | 0.299–0.398 |
| RWD 45% DRIFT | 0.441–0.490 | 0.430–0.490 |
| FWD 40% DRIFT | 0.380–0.485 | 0.357–0.485 |
| RWD 45% DRAG | 0.435–0.474 | 0.430–0.474 |

The entry below gives RWD 45% DRIFT and DRAG as moving to 0.441–0.490 and
0.435–0.474; those were the truncated bands.

Fixed with `balanceBandRange(fracLo, fracHi, gap)`, which returns the lowest and highest
delta over the whole pair — the two endpoints plus `frac = 1` when the pair straddles
it — and which both widgets now call. Checked against the previous `index.html` over
every layout and build, front bias 30–70% in half-point steps, and three tyre staggers:
no band moved anywhere `gap ≥ 0`, every change was a negative-gap straddling pair, and
every new band equals the fraction pair's exact range.

It changed two claims in KNOWN_ISSUES' sub-1-fraction entry, both of which rested on
the truncated bands. The AWD DRIFT/TRACK inversion covers every rear-biased chassis, not
only "below about 45%". And FWD/RWD lose their ordering in a strip just under the
crossover (47.1–49.5% front), where every band is at the 0.03 minimum width and DRIFT
and TRACK differ by about 0.001 — the truncation had been lifting DRIFT there by
accident.

The lesson is the one the V-shape paragraph already stated and the code did not act on:
once a function stops being monotonic, its endpoints stop being its extremes.

## Fixed — DRIFT's overshoot aimed at understeer on every rear-biased chassis

The PRO Balance Guide's RANGE band scales its bounds as a fraction of
`gap = (1 - natGripBalance) - natMechBalance`, the distance from NATURAL to GRIP
TARGET. Fractions above 1.0 exist to recommend overshooting *past* grip-neutral
into sustained rotation — DRIFT at 0.90–1.55 on FWD/RWD, 0.75–1.30 on AWD, and
RWD DRAG at 0.60–1.05. The band computed those bounds as `frac*gap`, which
carries the gap's sign. "Past grip-neutral" therefore meant "further toward
oversteer" only while `gap` was positive; on a negative gap the same
multiplication carried the overshoot past neutral in the **understeer**
direction — the exact opposite of what the fractions are for.

Reproduced with the real `naturalMechBalanceOf`/`balanceFromRsBal` lifted out of
`index.html`, and confirmed against the live widget in a browser at PRO / RWD /
DRIFT / 45% front bias:

| front bias | gap | NAT | RANGE | grip balance across the band |
|---|---|---|---|---|
| 45% | −0.111 | 0.540 | 0.369–0.441 | 0.467–0.511 |
| 52% | +0.061 | 0.470 | 0.525–0.565 | 0.501–0.525 |
| 60% | +0.256 | 0.391 | 0.621–0.788 | 0.495–0.552 |

At 45% front the chassis is already oversteer-prone (`natGripBalance` 0.570) and
the DRIFT band landed mostly on the *understeer* side of neutral. The sharpest
symptom was that the build table inverted end to end on that chassis: OFFROAD
0.547–0.565, RALLY 0.534–0.552, STREET 0.527–0.547, TRACK 0.507–0.534, DRAG
0.501–0.531, DRIFT 0.467–0.511 — the more rotation a build wanted, the less it
recommended.

Fixed by pulling the band edge into a module-level `balanceBandDelta(frac, gap)`
that anchors an above-1 fraction's overshoot at grip-neutral and adds
`(frac-1)*|gap|`, so it points at oversteer under either sign. Fractions at or
below 1.0 are untouched: those interpolate toward grip-neutral and were already
direction-correct either way. The helper guards on `gap >= 0` as well as
`frac <= 1`, redundantly on purpose — it keeps the positive-gap branch on the
identical expression, verified bit-identical across every layout/build pair from
49.6% to 75% front bias, so no existing recommendation moved. The RANGE block and
the GRIP GAP sub-widget both call it rather than each holding their own copy of
the arithmetic, since the two are supposed to agree on what "in range" means.

`min`/`max` on the two deltas stays necessary after the fix, for a new reason:
with a negative gap the delta is V-shaped in `frac` with its minimum at
`frac = 1`, so neither end of a fraction pair is reliably the lower bound.

At RWD 45% front the DRIFT band moves from 0.369–0.441 (grip 0.467–0.511) to
0.441–0.490 (grip 0.511–0.541), and RWD DRAG from 0.424–0.474 to 0.435–0.474.
In GRIP balance-target mode the GRIP GAP sub-widget follows: where it previously
judged grip-neutral already inside the DRIFT band and stayed hidden, it now
suggests a wider rear tyre (+5mm at 45% front, +10mm at 40%) to bring
grip-neutral up into the band — the right advice for a drift build on a
rear-biased car, and a coherence check that the two widgets still agree.

A cosmetic defect in the same block was fixed alongside, and it is the tell that
nobody had looked at this branch on screen: the RANGE delta caption hard-coded
its signs as `Δ+{_dlo} → +{_dhi}`, so a negative gap rendered "Δ+-0.17 → +-0.10".

What this fix does **not** resolve is the ordering of the `frac ≤ 1` builds on a
strongly oversteering chassis, which is a question about what a sub-1 fraction
means rather than a sign error. It is open in
[KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Fixed — "the rare chassis whose natural balance already sits past its own grip target" was not rare

The Balance Guide RANGE gap, `gap = (1 - natGripBalance) - natMechBalance`, was
described as going negative only for a rare chassis — in
[PHYSICS.md](PHYSICS.md)'s Balance Guide RANGE section, in the code comment beside
`_fracMap`, and in the resolved `min`/`max` entry further down this file. Measured
against the real `naturalMechBalanceOf`/`balanceFromRsBal` lifted out of
`index.html`, the sign turns out to track front weight bias almost exactly and
flips just under 50% front: 49.51% on `DEF_CH`, 48.39%–51.61% across the track-width
range, 44.34%–54.71% across tyre stagger, and completely unmoved by CG height or
total weight. Every mid- and rear-engined car is therefore on the negative side,
not a rarity — a bias-only sweep from 35% to 65% front is negative at 48.7% of
its points.

The phrase had propagated to three places from one original claim, which is the
case CLAUDE.md's "grep the phrase across all of them" habit exists for. All three
now describe the real distribution, with the measurements recorded in PHYSICS.md
so the next reader does not have to re-derive them.

The mis-characterisation was load-bearing, not cosmetic: believing the negative
branch was exotic is why nobody checked what the `fracHi>1` overshoot does there.
That defect was real, and is fixed in the entry above.

## Fixed — the FWD EXIT hint named the wrong lock direction

The EXIT slider's FWD hint read "Toward GRIP reduces lock … Toward ROTATE
increases lock for cleaner pivot and less push". Both halves were backwards.
On FWD the slider is displayed flipped
(`value={ch.layout==='FWD'?-(dr.diffBiasExit??0):…}`) while `computeDiff`'s
accel term keeps RWD's sign, so the ROTATE end is *less* front accel lock, not
more. Probed against the real `computeDiff` (FWD, 60% front, Track/Race):

| EXIT slider | stored `diffBiasExit` | front Accel | `bDiffAccel` |
|---|---|---|---|
| −50 (GRIP) | +50 | 28% | −2.35 |
| 0 | 0 | 20% | −1.68 |
| +50 (ROTATE) | −50 | 13% | −1.09 |

The slider itself is correct — right is still the oversteer-leaning end, because
*less* front lock is what frees a FWD car's rotation, and `bDiffAccel` rises
from −2.35 to −1.09 across that sweep. Only the hint's description of the lock
was wrong, and it contradicted the `Accel %` readout sitting directly beneath
it. `tests.js` already asserted the underlying direction ("FWD: higher
EXIT/ENTRY → more accel lock" on the *stored* value), and the MATCH CHASSIS
entry below recorded the same measurement from a live check — the hint was
never checked against either.

Rewritten to mirror the RWD/AWD phrasing: "Toward GRIP increases lock — more
corner-exit traction, but more push. Toward ROTATE reduces lock for a freer
pivot and less understeer."

The block comment above the slider was the likelier source of the error — it
asserted "right = more lock = more rotation-leaning, same as RWD/AWD always
used", chaining a true claim (right = more rotation-leaning, every layout) to a
false one (right = more lock, FWD excepted). Corrected to separate the two,
since that conflation is exactly what the hint encoded. The AWD front-axle EXIT
hint (PUSH↔NEUTRAL, `diffFrontExitBias`) was checked at the same time and is
correct: PUSH does increase front accel lock there.

**Lesson:** on FWD, balance direction and lock direction point opposite ways —
that is the whole reason the UI flip exists. Any copy about this slider has to
say which of the two it is describing. The `Accel %` readout under the slider
is the cheapest check available: sweep the slider and read it.

## Fixed — PRESETS.md described the diff-bias *slider* sign as the stored sign

[PRESETS.md](PRESETS.md)'s "Reading the columns" section sent readers to
[SLIDERS.md](SLIDERS.md) for `diffBiasExit`/`diffBiasEntry` with the gloss
"positive = oversteer-leaning per the convention documented there". SLIDERS.md's
convention is the app-wide **right = OVERSTEER** rule for *sliders*, and both of
these sliders reach it through a sign flip, so the gloss was wrong for the
stored values the preset table actually lists:

- `dr.diffBiasEntry` stored positive is **STABLE** (understeer-leaning) on every
  layout — `computeDiff` says so in a comment (`−50=loose, +50=stable`), and the
  slider negates unconditionally (`value={-(dr.diffBiasEntry??0)}`). The same
  table's STREET row already read `diffBiasEntry +10 (STABLE-leaning)`, directly
  contradicting the column note a few lines below it.
- `dr.diffBiasExit` stored positive is more accel lock on the driven axle, which
  is oversteer-leaning only on RWD/AWD; the slider flips it for FWD, where the
  reading is GRIP.

Corrected in place: the column note now describes the stored fields and names
the flip at each slider, and the preset rows spell the side out per row the way
the Damping Char column does (RALLY `−15` and DRIFT `−18` as LOOSE-leaning,
exit sides qualified "on RWD/AWD"). SLIDERS.md's EXIT/ENTRY rows keep their
correct `Right = OVERSTEER-leaning` reading and now state the stored polarity
beside it, since PRESETS.md points there.

**Lesson:** "positive = oversteer" is three different claims in this codebase —
the `bXxx` contributor sign ([FORMULAS.md](FORMULAS.md)), the slider reading
([SLIDERS.md](SLIDERS.md)), and the stored field. A doc that hands one
convention off to another doc by reference is where they get conflated. No code
changed.

## Changed — factory presets author damping as ζ, and Beginner no longer drops it

STREET, TRACK, MOTORSPT and X COUNTRY stored their damping as Settle Targets
(`dampCharMode:'settle'`, 0.55s / 0.40s / 0.25s / 1.00s) and carried no
`reboundZeta` of their own. Beginner's `loadPreset` forces `dampCharMode:'zeta'`,
so in Beginner those four presets silently fell back to `DEF_FE`'s 70% while INT
and PRO back-solved the target. **The same preset produced two different tunes by
tier.** On the default chassis in HORIZON, STREET gave rebound 4.3 / 4.5 clicks in
INT/PRO and 9.9 / 10.5 in Beginner — more than double.

It surfaced while seeding the Vehicle DNA archetypes ([DNA.md](DNA.md)): converted
to ζ, the presets spanned 30–70% in an order that made no sense (STREET lighter
than RALLY in INT/PRO, everything near 70% in Beginner).

All four now use CHARACTER mode with the ζ their old target back-solved to at
their own Hz, to one decimal: STREET 30.3, TRACK 36.6, MOTORSPT 45.8, X COUNTRY
40.7.

- **INT/PRO: unchanged.** Checked against the previous `index.html` with the real
  solver across 6 presets × 3 chassis × 3 game modes: 52 of 54 identical in every
  spring, damper and ARB output. The two exceptions are TRACK on a heavy FWD
  chassis in HORIZON and MOTORSPORT, where front bump moves 5.2 → 5.1 — one 0.1-click
  step from rounding 36.637 to 36.6. Whole numbers were tried and rejected: they
  move dampers on the default chassis too.
- **Beginner: changed deliberately.** It now gets the damping the presets were
  authored with. STREET rebound 9.9 / 10.5 → 4.3 / 4.5, TRACK 11.2 / 10.9 → 5.9 /
  5.7, MOTORSPT 14.3 / 12.2 → 9.4 / 8.0, X COUNTRY 4.0 / 3.7 → 2.3 / 2.2 (default
  chassis, HORIZON). RALLY and DRIFT were already ζ presets and do not move.

The trap worth remembering is that a mode override on load is only safe when every
preset supplies the field that mode reads. PRESETS.md's "Adding a new preset" now
says so. The conversion also makes an existing Beginner limitation routine — three
of these ζ values sit below the Character slider's reach; see
[KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Fixed — the Hz band clamp reported the wrong axle, or no axle at all

`physics.rearHzClamped` is the single flag behind the amber RIDE banner, the output
panel's `warnBox`, and the `CLAMPED`/`⚠` markers on the Hz readouts. It means "the
derived axle was clamped", and three separate paths in `feelToPhysics` stopped it
meaning that.

**Under a REAR ride reference it was hard-set to `false`.** The primary/secondary
assignment step wrote `rearHzClamped=false` instead of carrying
`secondaryHzClamped` across, so every front-axle clamp went unreported — including
the ordinary case of inverse FLAT RIDE at a low Target Speed, which floors the
front at `HZ_MIN`. The reference axle is the one that is never clamped, so the flag
was reporting the only axle that could not need it.

**In the SHARED multiplier path it was hard-set to `false` too.** Avg 5.0 Hz at a
×3.00 multiplier asks for a 7.50 Hz rear, silently delivers 5.50, and so delivers a
2.2 ratio rather than the 3.0 requested, with nothing on screen saying so.

**`frontHz` had no ceiling in the SHARED multiplier and MECH paths.** Both clamped
it with `Math.max(HZ_MIN, …)` and no `Math.min(HZ_MAX, …)`, so a multiplier below
1.0 — avg 5.0 Hz at ×0.50 gives 6.67 — printed a front Hz above the band with no
marker beside it. The MECH path's flag test (`frontHz<=HZ_MIN||rearHz>=HZ_MAX`) also
read the clamped results rather than the raw ones, so a solve landing exactly on a
bound reported itself as clamped when nothing had moved.

All three SHARED sites now go through one `splitAvgHz` helper that clamps both
axles and derives the flag from the raw values, and the REAR assignment carries
`secondaryHzClamped` through. The three sites were byte-identical copies of the
same six lines, which is how two of them drifted from the third.

Found alongside a rewrite of the banner copy itself, which had claimed a "1.6×
front" cap that nothing has ever applied, told the user to *increase* Ride
Stiffness (the wrong direction under a front reference, and contradicting the RIDE
section's own advisory), and always said "Rear". The rewritten note was correct but
unreachable for the REAR case until the flag was fixed — see
[PHYSICS.md](PHYSICS.md) for which modes can raise it today.

## Changed — SECTIONS −/+ no longer toggles things that are not sections

The sidebar's SECTIONS `−`/`+` buttons mapped over `Object.keys(open)`. That object
also holds `balanceExpanded`, `factoryOpen` and the four `vis*` visualisation cards,
so `+` popped the balance detail overlay and every visualisation card open and `−`
closed the GARAGE factory list — none of them sections, and the blast radius grew
with every flag added to `open`.

They now walk an explicit `SECTION_KEYS` list. This also replaces the invariant that
a missing key silently opts a section out of expand-all: the earlier fix for
`alignment` added the key to the initialiser, which worked, but left the next
section to fall into the same trap. See [CODE_MAP.md](CODE_MAP.md).

## Fixed — the rear-Hz clamp warning described a cap that never existed (resolved)

Both output layouts rendered "Rear Hz capped at 1.6× front" whenever
`physics.rearHzClamped` was set. Nothing in the app has ever capped a front/rear
ratio: every branch in `feelToPhysics` clamps the derived axle to `HZ_MIN`/
`HZ_MAX`, the band. The sentence carried two further errors:

- **The advice was backwards.** It said to *increase* Ride Stiffness, which under
  a FRONT ride reference pushes the rear further out of the band. The RIDE
  section's own flat-ride advisory says to *lower* it, so the two contradicted
  each other on screen.
- **It always said "Rear".** Under a REAR ride reference the clamped axle is the
  front; under SHARED both axles are solved together.

Replaced by a single `hzClampNote` derived once in `App()` and consumed by both
layouts. It names the axle actually clamped, quotes the band and the clamped
value, and picks advice per `physics.rearHzMode` — leading with Target Speed for
FLAT RIDE, since raising it shrinks the traverse offset toward zero and so moves
the derived axle back toward the reference for *either* Ride Reference, unlike a
stiffness nudge whose correct direction flips with the anchor.

The two layouts previously held byte-identical copies of the wrong sentence, which
is how a fix to one would have missed the other. That duplication is the reason it
is now computed in one place rather than written twice correctly.

## Fixed — SECTIONS expand-all skipped ALIGNMENT (resolved)

`open`'s initial `useState` listed every collapsible sidebar section except
`alignment`. The section itself worked — `undefined` is falsy so it rendered
collapsed, and its own header toggled it — but the SECTIONS `+`/`−` buttons
blanket-toggle `Object.keys(p)`, so a key absent from that object is skipped
entirely. Expand-all therefore left ALIGNMENT closed until the user had opened it
by hand at least once, or until a PRO tutorial step wrote the key via the
`tutFocus` effect.

PRO-only, cosmetic, and self-healing after one manual toggle, which is why it
survived. Fixed by initialising `alignment:false` alongside the other section
keys. The invariant — every section needs its key present from the start, even at
`false` — is now written down in [CODE_MAP.md](CODE_MAP.md), since adding a
section is exactly when it is easy to miss again.

## Fixed — flat-ride docs said "stiffer" where they meant frequency, and miscredited a source

Two documentation errors around `flatRideRearHz`, both caught by checking the
literature rather than the code. No behaviour change.

**"Rear 10–20% stiffer than front"** appeared in the `flatRideRearHz` comment, in
[PHYSICS.md](PHYSICS.md), and in the FLAT RIDE entry below. Every ratio in that
material is a **frequency** ratio, and rate goes as Hz², so read as spring rate
the same band is 21–44%. Olley's own statement of the rule is front natural
frequency ≈ 80% of rear, i.e. rear ≈ ×1.25 — slightly above the 10–20% band the
docs quoted, which comes from Penske and Race Comp rather than from Olley.

**"Olley's 'Flat Ride' Revisited"** was credited to Sharp & Pilbeam. It is Crolla
& King, Vehicle System Dynamics 33(sup1), 762–774, 1999. Sharp & Pilbeam have a
genuinely related paper, *"Achievability and Value of Passive Suspension Designs
for Minimum Pitch Response"* (1993), which is not the same work. The companion
citation was also tightened: the *Nonlinear Engineering* paper is Marzbani et
al., *"Flat Ride; Problems and Solutions in Vehicle"*, 1(3–4), 101–108,
doi:10.1515/nleng-2013-0002, rather than Jazar alone.

Worth noting what survived the check: the speed-dependence limitation recorded
under FLAT RIDE is correct, and it is the main modern criticism of the criterion.
Crolla & King separately report that Olley tuning still gives a marked pitch
suppression advantage at higher speeds, so the mode is not obsolete.

## Fixed — INDEPENDENT bump mode was inert under SYNC and NEUTRAL damping balance

Reported as "bump mode independent is currently unusable in damping balance mode
sync and neutral modes". It was, and for two compounding reasons in one line of
code. Under `dampBalMode` SYNC or NEUTRAL, `feelToPhysics` (and its `computeTune`
re-run) resolved the bump zetas as:

```js
bumpZetaF = Math.max(10, Math.min(zetaF, bumpZeta));
bumpZetaR = Math.max(10, Math.min(zetaR, bumpZeta));
```

**The same typed value went to both axles.** The Damping Bias slider moved
`zetaF`/`zetaR` and nothing else, so it steered the rebound stroke while bump sat
flat — and SYNC's and NEUTRAL's entire premise (equal settle time, equal damping
force) applied to half the damper. On the default chassis in SYNC at bias 0,
front 2.0 Hz / rear 2.4 Hz, rebound 70%: rebound solved to 70/58 for an exactly
equal 0.305 s, while bump ran 39/39 and settled 0.305 s front against 0.262 s
rear. Nothing in the UI said so.

**Then the clamp to rebound ζ made the residue nonsense.** Whichever axle's
rebound sat below the typed value got clipped to it, so the only front/rear bump
split that survived was an artifact of that clipping — with a rear-biased slider
the two axles could land at 60/60 (no split at all), and at a firm anchor a typed
90% against a 70/58 rebound came out 70/58, meaning the top third of a slider
that reaches 115% did literally nothing. The clamp also contradicted the rest of
the app, which treats bump above rebound as warned-but-allowed (`⚠ CROSSED`)
rather than impossible.

RATIO mode was never affected: one percentage scaling both rebound zetas carries
their split onto bump for free. That is exactly what INDEPENDENT lacked, so the
fix gives the typed value its own trip through the same solver as its own
`refZeta` — `balModeZetas(mode, …)` now picks `forceZetas`/`settleZetas` by mode
for both anchors, at both call sites, so the two cannot drift apart. Bump then
clamps to 10–200% like STANDARD's independent branch, not to rebound. Same
scenario after the fix: bump 39/33 at bias 0 in SYNC, both settling 0.305 s;
90% typed comes out 90/75 and is flagged `⚠ CROSSED` instead of silently clipped.
See [PHYSICS.md](PHYSICS.md#the-bump-stroke-gets-the-same-split).

Two display bugs fell out of the same misreading and were fixed with it:

- The Bump ζ readout printed the raw typed number. Since *every* Balance Mode
  splits that anchor, it was one axle's ζ at best (STANDARD, at the ride-reference
  axle) and neither axle's under SYNC/NEUTRAL. It now shows `F x% | y% R` when
  the axles diverge, matching what the RATIO readout already did.
- `⚠ CROSSED` compared the typed bump against `fe.reboundZeta`. That is the wrong
  yardstick under SETTLE TIME, where the anchor is back-solved rather than typed,
  and under any split at all. It now compares each axle against its own rebound ζ.

Also fixed while in there: the RATIO→INDEPENDENT toggle seeded the typed value
from `physics.bumpZetaF` unconditionally, which is only the anchor axle under a
FRONT ride reference — under REAR it seeded from the derived axle and the tune
jumped on a mode switch that is supposed to be continuous. It now seeds from the
anchor axle (midpoint under SHARED, which anchors neither), clamped to the
slider's own 10–115 range so a firm rebound can't leave the handle pinned at one
end while the tune runs something else.

## Fixed — physical-unit output was snapped for display but the reported physics was not

Found during a documentation review rather than by a test run — there is no CI,
and `node tests.js` is the suite that usually gets run, so `tests-beamng.js` sat
at 35/41 from 2026-08-15 until this was picked up.

`2f640b3` (*"Revamp BeamNG output panel into two-column per-axle layout"*) added
rounding to BeamNG's real slider increments — 500 N/m spring, 1000 N/m anti-roll,
100 N/m/s damper — and applied it inside `springOut`/`dampOut`/`arbOut` only,
explicitly as a display concern. The comment on `roundTo` said so: *"every solver
calculation keep[s] consuming the raw unrounded v … so this cannot affect
thresholds or math."*

That was the bug. The rounding was correct; treating it as cosmetic was not.
The output panel printed a snapped value next to physics derived from the
**pre-snap** target, so the two did not describe the same tune:

> Front spring printed as **45500 N/m** beside **1.75 Hz**. On the default
> chassis 45500 N/m gives **1.7476 Hz**; 1.75 Hz needs **45627 N/m**, which the
> slider cannot hold. Same for ζ and for every balance figure fed by `rsAb`.

This is the identical mistake, in a different mode, to the one already recorded
below under *"damping ζ% output showed the pre-clamp target, not what the click
value actually does"* — and the fix is the same shape. Forza quantises to its
click grid and then back-calculates (`impliedZeta` from the clamped clicks, and
`rsAbF`/`rsAbR` from the rounded ARB clicks) *"so the balance bar shows what the
game will really do"*. Physical modes now do that against BeamNG's grid:
`computeTune` snaps, then derives Hz, ζ, settle times, roll stiffness and the
balance bar from the snapped values. The grid moved to `PHYS_SNAP` beside the
calibration constants so the solver can reach it. See
[PHYSICS.md](PHYSICS.md#physical-unit-output-beamng-game-mode).

Springs are snapped **before** the damper solve and before `rsSpF`/`rsSpR`, so one
forward pass leaves everything downstream consistent with no second solve. Forza
does not snap springs — its spring input is fine-grained enough that the pre-snap
Hz is the Hz you get.

Two things deliberately kept out of it:

- **ARB `MAN`** is a typed value, not a solved one, and Forza's `MAN` likewise
  bypasses `clk()`'s 0.1-click rounding. Snapping it would have overwritten a
  number the user entered; `tests-beamng.js` guards this.
- **Motion ratio** still never reaches the physics. See the caveat below.

### The `mr ≠ 1` corner this leaves behind

The grid physically belongs to the number on the slider, which is the wheel rate
*after* the `/mr²` division. Snapping there would have made Hz and the balance bar
move whenever a motion ratio was entered — precisely what the display-only motion
ratio invariant forbids, and what `tests-beamng.js`'s *"motion ratio never reaches
the physics"* case asserts.

So `snapPhys` snaps in **wheel-rate space, with no `mr` term**. The consequence:
at `mr ≠ 1` the printed number is snapped a second time by the output helper after
the division, and can land up to half a step from the rate the reported physics
describes. At the default `mr` of 1.0 the two coincide exactly, so only tunes that
opt into the advanced field are affected, and the residual is bounded by half a
grid step either way.

Resolving it properly means deciding whether the motion-ratio invariant should
survive at all, which is a larger question than this fix — the same field is
already implicated in the deferred ARB lever-arm work in
[PHYSICS.md](PHYSICS.md#physical-unit-output-beamng-game-mode).

### On the grid values themselves

`PHYS_SNAP`'s 500 / 1000 / 100 arrived inside a layout commit with no recorded
derivation beyond *"confirmed in-game"*. They are now load-bearing for the
reported physics rather than for display alone, so they deserve the same scrutiny
as a calibration constant if anyone re-checks them against the game.

`tests-beamng.js` is back to 41/41, with the assertions that pinned the old
behaviour rewritten rather than deleted: *"spring rate is mode-invariant"* became
*"mode-invariant up to BeamNG's slider grid"*, the cross-mode ARB identity now
allows for both games' quantisation, and *"physical damping keeps full precision"*
became *"snaps to BeamNG's grid, not to Forza's 0.1 clicks"* — the claim that
actually mattered. `tests.js` unchanged at 119/119.

## Fixed — brake bias floor of 50% made rear bias unreachable

**The floor.** `recBrakeBias` was clamped to `[50, 68]`. `cade75d` raised the
floor from 45 to 50 as part of a genuinely correct fix — the previous formula
subtracted from static weight distribution and ignored that braking transfers
load forward, so it produced over-aggressive rear bias (its example: 45% front
for a 44%-front Porsche). Adding the CG/wheelbase weight-transfer term was
right. Raising the floor on top of it was an overcorrection: the weight-transfer
term already front-biases the typical recommendation on its own, so the floor
stopped being a nonsense-guard and became a silent truncator.

It bound hardest exactly where the community *does* recommend rear bias —
trail-braking and drift (~46–47% front for front-engine, ~46% for mid/rear-
engine). A 39%-front rear-engine car (`wtMod` ≈ +9) solves to 43 on DRIFT and
40 on DRAG; both were silently reported as 50.

Three downstream things were unreachable as a direct result, and all three
had been written as if they weren't:

- the `brakeBias<50 → ['REAR','#ef4444']` indicator in **both** BRAKES cards —
  a dead branch, since the clamp floor *was* 50
- `HandlingVerdict`'s tip *"Reduce front brake bias to add entry rotation"* —
  advice the recommendation engine would not itself follow
- `bBrakeEntry = -(brakeBias-50)*BRAKE_BIAS_SCALE` could only ever be
  **negative or zero**, so the brakes contributor could never push oversteer —
  contradicting its own hint text, which describes the positive case

Floor lowered to **45**. Build-type mods deliberately left alone: they were
set while the floor masked them, but re-tuning them is a calibration question
with no telemetry behind it — the same trap as `DIFF_BIAS_SCALE`/
`BRAKE_BIAS_SCALE` in the open bar-scale entry below.

**Why there is no manual override to fall back on — by design.** Brake bias
once had one: `7932982` added a BRAKES section with an AUTO/MANUAL toggle,
manual bias, and brake pressure, and at `cade75d` the resolver still read
`br.brakeManual ? br.brakeBias : recBrakeBias`. `1c66ba2` removed the UI and
`082d51e` (codec rewrite) then pruned `brakeManual`/`brakeBias`/`brakePressure`
as dead state. **This was intentional, not a regression** — worth stating
plainly because `1c66ba2`'s message ("Fix tutorial card positioning under CSS
zoom") does not mention brakes, so the git history reads like an accident and
an audit could easily "restore" it.

The rationale is the app's general contract: SUSP.OS produces a *starting
point* to enter into the game, and users finalise by feel in-game — the same
way other tuning calculators work. A manual brake field would only be used
after the point where the user has left the calculator, so it earns nothing.
That is why brakes and alignment are auto-only and why the BRAKES card says
"Fine-tune in 1% steps by feel." See
[CODE_MAP.md](CODE_MAP.md)'s intentionally-absent note.

This is also why the floor mattered independently of the missing override: with
no manual escape hatch, the clamped AUTO value *is* the number the user takes
into the game, so a floor of 50 sent trail-braking and drift builds to a
starting point the formula never asked for.

Related tier quirk, not fixed: `_brakeGripAdj` is gated on `uiMode==='pro'`,
so BEG/INT and PRO produce brake recommendations differing by up to ±3% for
the same car.

## Changed — default Mech Balance Target moved 0.65 → 0.60, and the NAT hint described the wrong baseline

Two independent findings from checking the mech-balance model against
published community and vehicle-dynamics sources.

**1. The default target sat at the edge of the usable window.** The Forza
tuning community's documented range for road/circuit work is 0.55–0.65 with
**~0.60 as the neutral baseline**; 0.62–0.65 is specifically categorised as a
rotation-biased (touge) setting, and above 0.65 reads as instability.
`MECH_BALANCE_TARGET` shipped at **0.65** from the commit that introduced BAL
mode (`a8c94e1`) and was never revisited — so every fresh build defaulted to
the rotation-biased extreme while presenting itself as the neutral default.
Now `0.60`. This moves the default *target*, not any formula; `tests.js`'s
MATCH CHASSIS block still sees a positive gap on its 50/50 fixture (NAT ≈0.49
vs target 0.60, previously 0.65) so its polarity assertions are unaffected.
The mirrored copy of the constant in `tests.js` was updated in step — it is
duplicated there because `index.html` has no build step.

**2. The BALANCE GUIDE's NAT hint described a baseline the code doesn't
compute.** The hint read *"NAT is the car's natural balance with equal spring
rates and no ARBs."* But `naturalMechBalanceOf` is
`m_r·t_r² / (m_f·t_f² + m_r·t_r²)` — mass- and track-weighted, i.e. spring
rate scaled to corner mass (**equal ride frequency**), not equal spring rates.
With genuinely equal spring rates and equal track widths the answer would be
0.50 for every car, which is not what the strip shows. Hint text corrected.
This is exactly the hint-vs-formula drift [FORMULAS.md](FORMULAS.md) opens by
warning about, and the same class of bug as the Damping Bias incident recorded
there.

Also corrected in passing: the GRIP-mode entry below cited
`MECH_BALANCE_TARGET` as 0.55. It was 0.65 at the time of that fix and has
never been 0.55.

**Not changed — the displayed number is still an unverified match to Forza's.**
`computeTune`'s comment claims `mechBalance` "matches what Forza displays as
Mech Balance." Forza does not publish the formula, and the community reference
documenting the stat explicitly describes its internal definition as opaque.
Two facts sit in tension and can't both be right: the app's quantity is
definitionally *roll stiffness distribution*, which the racing literature
targets at **front weight bias + ~5% front** (a **rear** fraction near 0.43 for
a 52/48 car), yet the in-game window everyone tunes to is 0.55–0.65 rear.
Either the app's number equals Forza's and real-world LLTD is a different
quantity, or vice versa. Resolving it needs telemetry, not a code change, so
the claim is left standing but flagged here. Note the app *does* compute
textbook LLTD separately — `mechBalanceLLT`/`gripBalance`, surfaced as **GRIP
BIAS** — and that path was verified term-by-term against the standard
elastic + geometric load-transfer decomposition and found correct.

## Fixed — BOTTOM G's share codes re-solved against the wrong ride height (resolved)

`rideHeightF`/`rideHeightR` were excluded from the share codec (see
`docs/CODEC.md`) on the reasoning that they were pure calibration inputs to
`ch.cgHeight` (codec id 4), which already travels as a self-contained
absolute value — true for that one consumer. But BOTTOM G's stiffness mode
(codec ids 63/64, see `docs/PHYSICS.md#bottom-gs-stiffness-mode`) added a
second consumer: its `useEffect` re-solves `rideStiffness` (id 7) from the
persisted `rideBottomG` target against `ch.rideHeightF/R` *directly*, and
does so regardless of whether the RIDE HEIGHT → CG toggle is on. Since ride
height itself never travelled with the code, decoding a BOTTOM G's-mode tune
on a device whose local ride height differed from the sender's silently
re-solved to a different Hz — the g-target read identically, but the actual
spring frequency the receiver got was never the one the sender tuned.

Fixed by adding `rideHeightF`/`rideHeightR` as codec ids 65/66 (`group:'ch'`)
and giving them entries in `sanitizeTune`'s chassis object — they previously
weren't clamped/returned there either, so even if a caller had passed them
through decode they'd have been silently dropped before reaching `setCh`.
Same root cause as the earlier `useMeasuredNatBal`/`measuredNatBal` fix (ids
60/61): a field assumed "computed-locally, shared-as-output" turned out to
have a second consumer that needed the raw input, not just the one output
already covered.

## Fixed — TUNE CHECK import silently froze ARB balance when already on BEG/INT (resolved)

`importDecoded` (TUNE CHECK's DECODE tab) always sets `arbMode:'man'` to hold
the exact imported ARB clicks, but MAN was PRO-only — its toggle button was
hidden below PRO, and a downgrade `useEffect` (keyed on `[uiMode]`) reset it
back to `'auto'` whenever *leaving* PRO. That effect only fires on a tier
*change*, so a user already on BEG or INT who opened TUNE CHECK and hit
its import button (IMPORT? then, IMPORT TUNE now) never triggered it: `arbMode` stuck on `'man'` with no visible
indicator, no editing UI at BEG (its ANTI-ROLL BARS card is read-only), and —
since MAN bypasses the budget/split solve entirely — the FEEL section's
Balance slider silently stopped moving ARB balance at all, despite its own
hint text still claiming it does.

First fix attempt promoted `uiMode` to `'pro'` as a side effect of import, so
the exact ARB split always had a tier that could hold it; rejected as too
surprising a side effect for what should be a "convert these numbers" button.
Fixed instead by ungating MAN itself: it's no longer `uiMode==='pro'`-gated
in the Stiffness Mode button row, and the downgrade effect no longer resets
`arbMode` away from `'man'` on leaving PRO. MAN is a stable value at every
tier now, selectable directly at INT; BEG still has no raw-value ARB editing
UI (same as it has none for springs or dampers), so it stays import-only
there, but the imported value now sticks correctly instead of being silently
orphaned.

## Fixed — Balance Guide RANGE band collapsed to a sliver when natural balance already passed grip target (resolved)

The RANGE band (`lo, hi = natMechBalance + fracLo*gap, natMechBalance +
fracHi*gap`, see `docs/PHYSICS.md`'s Balance Guide RANGE section) assigned
`fracLo`'s delta to `lo` and `fracHi`'s delta to `hi` unconditionally. That's
correct while `gap` (NATURAL→GRIP TARGET) is positive, but for a chassis
whose natural mech balance already sits past its own grip-neutral point
— `gap` negative — multiplying by the larger fraction (`fracHi`)
produces the *more negative* delta, so the fixed assignment put `lo` above
`hi`. The existing `hi=Math.max(lo+0.03,...)` floor caught the inversion and
kept the widget from rendering nonsense, but it also collapsed the
recommended band to a fixed 0.03-wide sliver near natural instead of
properly widening on the correct (downward) side, same as it does for the
positive-gap case.

Verified with a constructed chassis (30% front bias, narrow rear tyre,
equal tracks) where `gap≈-0.67`: the old formula gave a 0.30-wide sliver
(0.332–0.362); the fix gives a properly-scaled 0.20–0.332 band (clamped by
the 0.20 absolute floor, not the bug). Fixed by taking `min`/`max` of the
two fraction-scaled deltas before assigning them to `lo`/`hi`, in both the
RANGE block and its mirrored GRIP GAP sub-widget. The band's width was the
only thing this fix changed.

Two claims made in this entry at the time have since been measured and were
wrong. A negative `gap` is not an edge case — it is every chassis under
about 50% front weight bias, so the whole mid- and rear-engined half of the
roster (see [PHYSICS.md](PHYSICS.md)'s Balance Guide RANGE section for the
crossover measurements). And "the direction was never wrong" held only for
the `fracLo`/`fracHi` ≤ 1 builds this fix was exercised against; for the
`fracHi>1` builds the direction *was* wrong once `gap` went negative, which
took `balanceBandDelta` to fix — see the DRIFT overshoot entry near the top
of this file.

## Fixed — UI copy sold Butterworth as a settling-time claim (resolved)

Found in the copy audit that followed the settle-marker work below, after a
user asked what Butterworth still means once the settle readout stopped
agreeing with it. Three places described ζ≈70% in *settling* terms — "the
sweet spot, settling cleanly in one or two cycles" (quick glossary and the
DAMPERS tips card), and the same phrasing in the ζ glossary entry.

Butterworth (ζ = 1/√2 ≈ 0.707) is a **frequency-domain** property: the
damping ratio at which the response has no resonant peak, so no road
frequency is amplified more than the rest. It says nothing about how long a
single bump takes to settle, and the numbers do not line up with the
settling story it was being used to tell — at ζ=0.707 a single bump
overshoots ≈4.3% (`e^-πζ/√(1-ζ²)`), which is one small overshoot, not "one
or two cycles", and the quickest ±10% settle sits nearer ζ≈59%.

The glossary's own **Butterworth** entry was already correct ("the flattest,
smoothest response with no resonant peak"); the other entries have been
brought in line with it, and the three optimums are now stated where they
are likely to be compared: ≈59% quickest settle after one bump, ≈70%
flattest response to a continuous surface, 100% quickest with no overshoot.
The default is unchanged and the sweep defends it — at 1.75 Hz, ζ=70%
settles in 0.23s against 0.21s at the ζ=60% optimum, so the flat response
costs about two hundredths of a second.

Also corrected while in there: the Rebound ζ / Bump ζ / Bump Ratio readouts
labelled **everything** above 70% as "BUTTERWORTH", so ζ=95% announced
itself as Butterworth. Butterworth is a point, not a region — the label now
covers 68–72% only, and above that the readout says FIRM. Zone colours and
slider markers are unchanged.

## Fixed — the DYNAMICS chart's settle markers described a different curve than the one drawn (resolved)

Third in the settle-time family below, and the one that was purely a
*presentation* mismatch: the dashed vertical markers in the VISUALS
DYNAMICS chart were drawn at `tune.settleF`/`settleR`, straight from
`settleTimeFromZeta`, while the trace beside them came from
`computeOscillation`. Those are two different models of the same axle:

- `settleTimeFromZeta` is a **simplified decay envelope**, and not a bound
  in either direction: it drops the `1/√(1-ζ²)` amplitude factor that the
  standard envelope formula `-ln(0.1·√(1-ζ²))/(ζωn)` keeps (that one *is* a
  true upper bound), and it has no equivalent of the `(1+ωn·t)` factor at
  critical damping. Measured against the closed-form trace at 1.4 Hz it ran
  **long** below ζ≈79% (0.582s vs 0.546s at ζ=45%) and **short** above it
  (0.262s vs 0.442s at ζ=100% — 41% early, in the direction that flatters
  the tune). So the old marker was not biased one way; it drifted either
  side of the truth depending where the tune sat.
- `settleTimeFromZeta` takes **rebound ζ only**. `computeOscillation`
  alternates rebound and bump ζ by velocity sign, so on a tune with a wide
  split the two disagree again whenever overshoot clears the band (ζ≲60%):
  at 1.4 Hz, ζreb=30%, the measured settle moves 0.83s → 0.58s as bump ζ
  goes 30% → 60%, a change the marker could not see at all.

Fixed by measuring settle off the plotted points — a local `curveSettle`
finds the last sample pair straddling |x|=0.1 and interpolates, the same
shape as the neutral-crossing `firstCrossing` beside it — and by fitting
the chart window in two passes (size from the analytic estimate, measure,
re-fit, re-integrate), because `computeOscillation`'s `nPts` is fixed and
its step size therefore depends on the window length; measuring on the
final points is what keeps the marker consistent with the polyline drawn.

Deliberately **not** propagated to the DAMPERS section, the damper detail
rows, or `tune.settleF`/`settleR` themselves. Those are the per-axle spec
figure, and SETTLE TIME Rebound Mode back-solves `baseZeta` by inverting
`settleTimeFromZeta` — swapping in a trace measurement there would break
the target→readout round-trip (type 0.55s, get 0.55s back) for no gain,
since the back-solve only needs to invert *consistently*. The consequence
is that the chart's readout and the DAMPERS figure legitimately differ —
chart lower on most tunes, higher past ζ≈85% — which the chart's hint now
states outright.

Known characteristic, not a bug: "last band exit" steps discontinuously at
**ζ≈59.1%**, where the first overshoot peak stops clearing ±10%
(`e^(-πζ/√(1-ζ²)) = 0.1`). At 1.4 Hz the exact settling time goes 0.456s at
ζ=59% → 0.267s at ζ=60%. The textbook settling-time definition has the same
discontinuity; the envelope formula hid it by never looking at the peaks.
Right at the step the marker is knife-edge sensitive — a peak grazing the
band edge — so it jumps between ζ=58% and 60%. Everywhere else the Euler
measurement is within ~1–2% of the closed-form answer (verified against an
RK4 reference at dt=1e-5, including the asymmetric bump/rebound case the
closed form cannot cover).

**The ±10% band is now drawn on the chart**, added after a ζ sweep made the
readout look wrong when it was not. Two things are unreadable without it:

- Past ζ≈60% the settle marker lands *before* the neutral-crossing ring —
  at 1.75 Hz, ζ=95%: settle 0.33s, neutral 1.09s. Correct, and impossible
  to believe with no band drawn: the trace enters the band on the way down
  and never leaves, so it counts as settled while still creeping the last
  10% back to ride height.
- The number falls in **steps**, not smoothly, as rebound ζ rises. Measured
  in-app at 1.75 Hz with Bump Ratio 56%: 0.93 (ζ=25%) → 0.69 → 0.68 → 0.66
  → 0.42 (ζ=45%) → 0.41 → 0.39 → 0.21 (ζ=60%) → 0.22 → 0.23 → … → 0.35
  (ζ=100%). Each drop is an overshoot peak falling inside the band; between
  drops, more rebound damping buys almost nothing, and past ζ≈60% it makes
  things worse. The old envelope readout hid all of this behind a smooth
  1/ζ curve, which is the "it used to feel right" the change trades away.

**Found while verifying the above, not fixed:** that same step is where the
real settling-time minimum lives, which makes the UI's *"critical damping is
the fastest possible settle"* true of the envelope model only. Against the
actual response, ζ≈59.1% settles in 0.267s where ζ=100% takes 0.442s — 1.65×
slower. SETTLE TIME Rebound Mode's back-solve clamps at ζ=100% on the
grounds that it is "the true fastest achievable"; that is self-consistent
with the envelope model it inverts (and the clamp is still right to stop
there rather than run into overdamped territory), but an aggressive target
would be better served near ζ≈59%. Left alone deliberately — changing it
means changing what SETTLE TIME *means* and would move every tune saved
under it, which is a bigger call than a chart fix. The same algebra
reproduces the classic ζ≈0.78 optimum for a 2% band, which is the standard
check that this is the real curve and not an artefact.

## Fixed — settle-time formula treated overdamped ζ as faster, not slower (resolved)

Both the displayed settle time (`tune.settleF`/`settleR`) and the SETTLE
TIME Rebound Mode's back-solve for `baseZeta` used a single-branch formula,
`t = 2.302/(ζ·ωn)` (`rate=ζ` throughout), across the *entire* ζ range
including overdamped (ζ>100%, up to the slider's 200% max). That formula is
exact for underdamped ζ (≤100%) — the response envelope really does decay
as `e^-ζωn·t` there — but wrong for overdamped ζ, where the real decay is
governed by the *slower* of two poles, `rate=ζ-√(ζ²-1)`, which *falls* as ζ
rises past 100%. Critical damping (ζ=100%) is the fastest possible settle;
pushing ζ higher makes it settle more slowly (correctly described elsewhere
in the UI as "sluggish"), not faster.

Two consequences before the fix: (1) the settle-time readout kept reporting
*shorter* settle times as a user cranked ζ past 100%, the opposite of the
real behavior; (2) SETTLE TIME mode's back-solve, chasing an aggressive
(short) target time at a low Hz, could push `baseZeta` past 100% up toward
its 200% clamp — which in reality made the axle settle *slower*, silently
defeating the point of the target.

Fixed by extracting a shared `settleTimeFromZeta(zetaPct,hz)` (used for both
the forward readout and, inverted, the back-solve) that branches on ζ vs.
100%, and by lowering the back-solve's clamp ceiling from 200% to 100% —
an unreachable target now stops at critical damping (the true fastest
achievable) instead of overshooting into overdamped territory. See
`docs/PHYSICS.md`'s `settleTimeFromZeta` section.

## Fixed — SYNC Damping Balance Mode's "equal settle time" broke the same way past critical damping (resolved)

`settleZetas` (SYNC's implementation) held `ζ·Hz` constant between axles —
the same naive assumption the settle-time formula above had, and broken for
the identical reason: "equal `ζ·Hz`" only means "equal real settle time"
while both axles stay underdamped (ζ≤100%). A Hz mismatch between axles, a
Damping Bias skew, or simply a high Rebound ζ/Settle Target anchor (up to
the 200%/critical-damping-and-beyond range) could push the derived axle
past 100% ζ, at which point SYNC's core promise — both axles finish
settling at the same time — silently stopped holding, even though the
(already-fixed) `settleF`/`settleR` readout would show the resulting
mismatch honestly.

Concrete case: Rebound ζ=200% (heavily overdamped) anchoring a SHARED ride
reference at front/rear Hz of 1.15/1.31 — the old formula produced settle
times of ~1.19s front vs ~0.97s rear (a 22% mismatch) despite SYNC being
active. The whole point of SYNC failed exactly when a user pushed damping
hard enough to need it least gracefully.

Fixed by giving `settleZetas` its own rate-aware solve: it derives the
other axle's zeta by matching real decay rate (via `dampRate`/`rateToZeta`,
the same rate function `settleTimeFromZeta` uses), not raw ζ, falling back
to critical damping (100%) when the target axle's Hz is too low to ever
physically match the reference's settle time. `balancedZetas` (the plain
linear solver) is unchanged and still correct for `forceZetas`/NEUTRAL,
since damping force is linear in ζ regardless of over/underdamped — only
settle time needed the nonlinear treatment. Verified in-browser: the case
above now settles at ~1.11s on both axles. See `docs/PHYSICS.md`'s
`settleZetas` section and the "settle mode ride-reference anchoring" tests
in `tests.js`.

## Fixed — MAN ARB stiffness still registered as MECH/CO-SOLVE balance mode enabled (resolved)

Stiffness Mode MAN (direct front/rear ARB clicks) is supposed to bypass the
ARB budget/split solve entirely — `computeTune`'s `arbMode==='man'` branch
does this correctly (`index.html` around the `if(arbMode==='man')` check).
But four separate UI-facing "is a mech/co-solve target active" checks only
looked at `arbBalMode` (`'mech'`/`'coSolve'`), never at `arbMode`, so a
leftover `arbBalMode` of MECH or CO-SOLVE from before switching to MAN kept
the app displaying as if a target were still being solved toward, even
though ARB itself was no longer participating in any solve:

- `chassisAnalysis.hasMechTarget` (drives the BALANCE GUIDE's target marker)
- the BALANCE section's `_hasMechTarget` (shown twice — gates the "Balance
  Target only applies in..." message and the CURRENT/TARGET label)
- `computeTune`'s `mechBalClamped` (drove a "Mech balance target couldn't
  be reached" warning even though nothing was targeting it)
- the Handling Balance widget's `showTgt` (main output panel — showed a
  TGT marker/value even in MAN mode)

Fixed by adding `arbMode!=='man'` to the `arbBalMode==='mech'||'coSolve'`
clause in all four, while preserving the existing `arbMode==='man' &&
rearHzMode==='mech'` case (Hz MECH mode keeps solving spring Hz toward the
target independently of ARB stiffness mode, so that combination correctly
still counts). Verified: MECH balance mode + switching Stiffness Mode to
MAN now correctly falls back to "Balance Target only applies in..." and
drops the TGT marker; switching back to AUTO restores it.

Not touched: the ANTI-ROLL BARS section's MECH/CO-SOLVE "ARB SPLIT"
readout boxes (`(fe.arbBalMode??'weight')==='mech'/'coSolve'` blocks) still
show under MAN — CO-SOLVE's rear-Hz solve genuinely keeps running
independent of `arbMode` (see `computeTune`'s `arbBalMode==='coSolve'`
branch, which isn't gated on `arbMode` at all), so a blanket hide would
wrongly remove the still-functional SPRING SHARE control. Properly
resolving this needs to split "ARB-derived readouts" (stale under MAN)
from "Hz-derived readouts" (still live) rather than one on/off flag —
left as a follow-up, not fixed here.

**Follow-up review found a fifth site the fix above missed:** `showTgt`
(the Balance Guide widget's own "is a target active" check, main output
panel) still read `... || (arbMode==='man' && rearHzMode==='mech')` — the
Hz-MECH clause restricted to MAN — while the four sites above correctly
treat `rearHzMode==='mech'` as unconditional. Concretely: with
`arbMode='auto'` and `rearHzMode='mech'`, the spring-Hz solve was actively
targeting Mech Balance and the BALANCE section showed live target controls,
but the widget's own TGT marker stayed hidden — contradicting the sidebar
one screen away. Fixed by dropping the `arbMode==='man'&&` restriction so
`showTgt` matches `hasMechTarget`. Verified in-app: AUTO stiffness mode +
MECH Hz mode now shows TARGET in the BALANCE GUIDE strip instead of CURRENT.

## Fixed — GRIP mode's resolved target wasn't reaching several read sites (resolved)

`feEffective.arbBalTarget` is documented as "the single funnel that resolves
both TARGET and GRIP modes to an absolute value ... for every downstream
display," but six call sites bypassed it and called `resolveArbBalTarget(ch,fe)`
directly instead — a function that only understands TARGET-mode deltas and has
no concept of GRIP mode. Whenever `arbBalTargetMode==='grip'`, all six instead
showed/used a stale or default (`MECH_BALANCE_TARGET`, 0.65 at the time) value rather than
the live grip-derived target the physics engine was actually solving toward:
`computeDiff`'s MATCH CHASSIS correction, the alignment MECH-mode gap, the RIDE
section's Hz-readout text, both SpringDial/ArbDial ghost rings, and the
`mechBalClamped` warning text. Fixed by reading `feEffective.arbBalTarget`
(already resolved, GRIP-aware) at all six sites instead; `computeDiff`'s call
site now passes `feEffective` rather than raw `fe`. Verified in-app: switching
Balance Target mode to GRIP now shows the same TARGET value in the BALANCE
GUIDE strip, the ARB SPLIT readout, and the RIDE section's solved-Hz text —
previously the RIDE/warning text lagged behind with the old TARGET-mode value.

## Fixed — share codes reinterpreted the Balance Target against the wrong baseline (resolved)

`arbBalTarget` (id 40) and `arbBalDelta` (id 54) are both stored as *deltas*
from `naturalMechBalanceOf(ch)`, specifically so a shared build "re-targets
correctly against whatever chassis it's applied to." But `useMeasuredNatBal`/
`measuredNatBal` were excluded from the codec, on the assumption that this
followed the same "computed-locally, shared-as-output" pattern as
`useRideHeightCG`. It didn't: `ch.cgHeight` (ride-height CG's output) is a
self-contained absolute value, but `naturalMechBalanceOf(ch)` is the *baseline*
a delta gets re-expanded against on the receiving end. Since the measured
override never travelled, a receiver always decoded with
`useMeasuredNatBal=false`, so the baseline silently fell back to geometry —
which can differ substantially from what the sender measured in-game (the
MEASURE NAT BAL entry above cites a real 0.49-vs-0.42 case). The delta then
re-expanded against a different baseline than the sender used, so the
receiver's absolute Mech Balance Target silently diverged from what the sender
actually tuned toward. The identical gap affected GRIP mode, since
`gripBalTarget = 1 - natGripBalance + arbBalDelta` and `natGripBalance` has the
same measured-or-geometry split.

Fixed by adding `useMeasuredNatBal`/`measuredNatBal` to the codec as ids 60/61
(`group:'ch'`, same reasoning as `motionRatioF/R`) — see
[CODEC.md](CODEC.md) for the field table and semantic-change note. Also
widened `sanitizeTune`'s decode clamp on `arbBalTarget` from a flat `±0.70` to
`[0.20-natMechBalance, 0.90-natMechBalance]`, matching the live Field's actual
reachable range (the flat clamp could silently truncate deltas beyond ±0.70 for
chassis with a low natural balance). Verified in-app: with MEASURE NAT BAL set
to 0.65 and Balance Target in GRIP mode, the generated share code decodes
(`60:1|61:0.65`) to the same NAT/TARGET values (0.65/0.42) as the sender after
loading it into a reset instance; an old-format code without ids 60/61 still
decodes cleanly with `useMeasuredNatBal` falling back to its default.

## Fixed — NEUTRAL+AUTO ARB budget could blow up with ARB Bias + high Rear Multiplier (resolved)

`computeTune`'s NEUTRAL ARB balance mode (AUTO stiffness only) expands
the ARB roll-stiffness budget when the natural AUTO budget is
too small to let the F/R split fully cancel the springs' balance-bar bias.
That expanded budget was computed once, before ARB Bias was applied — but
ARB Bias then shifts the split away from that exact-cancel point anyway. At
a high Rear Multiplier (1.25×+ — springs strongly rear-biased) combined
with ARB Bias pushed to REAR HEAVY, this left both front *and* rear ARB
oversized (a real case hit 63.1/65.0, both effectively maxed) instead of
the moderate values a rear-heavy bias should produce.

Fixed by only running the expansion when ARB Bias is centred (`0`) — the
only case where "reach exact cancellation" is the actual goal. Any nonzero
bias means the user has already opted out of exact cancellation, so the
budget stays at its natural AUTO size. Verified: same car (2.90 Hz front,
1.25× rear multiplier) with ARB Bias at full rear-heavy went from 63.1/65.0
(MAX/MAX) to 18.9/19.7 (LOW/LOW); ARB Bias at 0 is unaffected (still
reaches the springs-cancelling split and still shows "ARB MAXED — CAN'T
FULLY CANCEL" honestly when the game's 65-click limit is a genuine
constraint).

## Fixed — MEASURE NAT BAL calibration was ignored by WEIGHT/NEUTRAL ARB modes (resolved)

The Tune Check "MEASURE NAT BAL" flow lets a PRO user replace the
track-width geometry prediction with an actual in-game Mech Balance
reading (`ch.measuredNatBal`, read via `naturalMechBalanceOf(ch)`). That
calibration only ever reached `resolveArbBalTarget` — the MECH/CO-SOLVE
target and the informational "NATURAL"/"CUR" display — never the ARB
split WEIGHT and NEUTRAL modes actually compute. Both of those read raw
`ch.frontBias` directly (`arbBalance` in `feelToPhysics`, and NEUTRAL's
`nf0` in `computeTune`), completely bypassing the calibration.

Since WEIGHT is the default mode, this meant a user's in-game measurement
had zero effect on their actual tune for anyone not specifically in
MECH/CO-SOLVE. Real case: measured 0.49 in-game, calculator predicted
CUR 0.42 (from the uncalibrated formula), applied tune actually read 0.50
in Forza — an 0.08 gap the calibration was supposed to prevent.

Fixed by adding a new PRO-only Balance Mode, **CHASSIS** (`index.html`
`computeTune`, `arbBalMode==='chassis'` branch) — same split formula as
WEIGHT, but anchored to `naturalMechBalanceOf(ch)` instead of raw
`ch.frontBias`, so it honours a MEASURE NAT BAL reading (or at minimum the
track-width-corrected geometry) instead of the cruder heuristic. WEIGHT
and NEUTRAL themselves were deliberately left unchanged — swapping their
formula would shift ARB output for every BEG/INT tune too, since
`naturalMechBalanceOf`'s fallback is track-width-weighted even at default
geometry, not just weight-fraction. CHASSIS scopes the fix to PRO only.

## Fixed — MECH/CO-SOLVE solved a real correction against a MEASURE NAT BAL target that needed none (resolved)

A deeper version of the bug above, found by a user with a 50/50-weight-distribution
car whose measured natural balance (0.55) differs from what the track-width
geometry formula predicts (~0.49, since the front track is wider than the
rear). `resolveArbBalTarget` correctly resolves the MECH/CO-SOLVE **target**
through `naturalMechBalanceOf(ch)` (the measured reading, when set). But the
solvers that figure out *how much springs/ARBs need to move* to reach that
target — `resolveCoSolveSpringShare`'s `R_baseline`, `feelToPhysics`'s CO-SOLVE
Kcs pre-inversion `Rbl`, and `computeTune`'s ARB-split `_mechTgt`/final
`mechBalance` — all independently recomputed the *geometric* equal-Hz,
zero-ARB ratio from raw track width/mass, never consulting
`naturalMechBalanceOf(ch)`. So even with the Mech Balance Target sitting at
"0 from NAT" (target = the measured 0.55 exactly — the UI's own documented
meaning: "no ARB correction needed"), CO-SOLVE saw a target of 0.55 against a
baseline of 0.49 and "corrected" a 0.06 gap that wasn't real, biasing the rear
spring Hz (~1.09–1.20× front) and skewing the ARB split (e.g. 40/60F/R)
instead of leaving both alone. Confirmed live: user's share code
`1|1:2021|2:50|...|60:1|61:0.55` (measured 0.55, weight distribution 50/50,
CO-SOLVE, ROLL stiffness mode) read CUR 0.64 against TGT 0.55 with the rear
spring pinned to REAR ×1.20 — nowhere near the "0 correction" state the 0-delta
target promised.

Fixed by treating the gap between `naturalMechBalanceOf(ch)` and the plain
geometric formula as a constant offset — the same treatment `tireCorr`
already gets — instead of substituting the measured value directly into the
ratio-inversion math (an earlier attempt at this fix did exactly that and made
things worse: it forced the Hz solve to fake-match the measured ratio through
the geometry formula, distorting springs even further from equal). The
offset is subtracted from the solve target going in and added back to the
reported balance coming out, at all three sites, so it cancels in the final
reported `mechBalance` (unchanged) while correctly zeroing the *work* the
solver thinks it needs to do when target and NAT coincide. Verified live with
the reported share code: springs now read REAR ×0.98 (matching the same
small residual `tireCorr` offset the *unmeasured* geometric case shows at its
own natural target — i.e. identical relative behavior, not a new distortion),
ARB split reads 52/48F/R (vs 40/60 before), and MECH BALANCE reads
`NAT 0.55 → CUR 0.55 → TGT 0.55`. `tests.js` (111) and `tests-beamng.js` (41)
unaffected.

**Follow-up (now also fixed):** the `rearHzMode==='mech'` Hz-ratio solve in
`feelToPhysics` (reached whenever Ride Frequency Mode is MECH, for ARB
Balance Modes `weight`/`manual`/`mech` — everything except CO-SOLVE, which
has its own pre-inversion above) had the identical gap: its `rsBalTgt` was
`fe.arbBalTarget` clamped straight through with no tyre-width or NAT-BAL
correction, then fed directly into the same raw track-width/mass ratio
inversion used everywhere else. Confirmed with the same share code
(RIDE HZ MODE = MECH, ARB BAL MODE = MECH): target sitting exactly on the
measured NAT (0.55, 0-delta) still produced `rHz/fHz = 1.1274` instead of
~1.00. Fixed with the same additive-offset treatment — `tireCorr_m` and
`natOffset_m` (gap between `naturalMechBalanceOf(ch)` and the block's own
geometric `_rsBalNat_m`) are now subtracted from `rsBalTgt` before it enters
the ratio math, in both the `shared`-reference and `front`/`rear`-reference
copies of this block. Verified live: `rHz/fHz` now reads 0.9809 (the same
residual as the CO-SOLVE fix — parity, not a new distortion) and
`mechBalance` reads 0.5500 against the 0.5500 target for both `rideRef`
settings. `tests.js`/`tests-beamng.js` still 152/152.

Also checked ARB BAL CHASSIS (`arbBalMode==='chassis'`) while auditing the
other modes — it already anchors directly to `naturalMechBalanceOf(ch)`
(`const natPct=naturalMechBalanceOf(ch)*100`) rather than inverting a ratio
against a geometric baseline, so it was never affected by this bug class.

## Fixed — CO-SOLVE Auto Spring Share fell far short of large Balance Target bias values

Follow-up to the fix above, found on a rear-biased test car (40/60 weight
distribution) whose measured NAT sat 0.08 below the geometric estimate —
then a Balance Target bias was dialed ±0.05–0.15 away from that NAT on top.
CO-SOLVE with **Auto Spring Share** (the default) undershot badly at the
larger bias values — e.g. bias +0.15 (target 0.646) only achieved 0.535, an
11% miss — while switching Spring Share to **manual** and pushing it to
~100% reliably landed within 0.03% of every target in the same sweep. That
gap meant Auto Spring Share was leaving the correction on the table it was
capable of making.

Root cause: `resolveCoSolveSpringShare`'s Auto Spring Share search
(`simUtil`/bisection) picks `S` — how much of the correction springs take
vs. ARBs — by searching for where a spring "utilization" measure crosses an
ARB "utilization" measure. But `abUtil` (`Math.max(abF_s,abR_s)/utilRef`)
only measured how close ARB sat to the **ceiling**. When a large correction
drives one ARB axle toward zero, `abUtil` read as comfortably low — the
search saw no problem and settled on a low `S`, handing most of the
correction to a low-budget ARB. In reality that near-zero axle gets floored
up to the game's 1-click minimum by `clk()` later in `computeTune` — real,
extra stiffness the split never asked for, which steals back part of the
correction ARB was supposed to deliver, and the search never saw it happen
because `simUtil` doesn't model the floor.

Fixed by adding a floor-strain term to `simUtil` — `1/max(0.05, min(abF_s,
abR_s)) - 1`, unbounded the same way ceiling overshoot already is — so
wanting an axle near zero is now treated exactly like wanting one past the
ceiling: both mean "ARB can't cleanly express this split," and the search
hands more of the correction to springs instead of stopping early. Verified
live on the same rear-biased car across a full bias sweep (±0.15): the
worst-case error dropped from ~11% to ~0.13%, and every other point in the
sweep landed under 0.15%. `tests.js` (111) and `tests-beamng.js` (41) both
still pass — the bias=0 / small-bias / default cases the existing test suite
covers were already comfortably inside ARB's floor and ceiling, so `S`
there is unchanged.

## Changed — ARB MAN moved from Balance Mode to Stiffness Mode

MAN (direct front/rear ARB click entry) used to live under Balance Mode
(`arbBalMode:'man'`) alongside WEIGHT/NEUTRAL/MECH/CO-SOLVE. It's now a
Stiffness Mode option (`arbMode:'man'`, alongside AUTO/ROLL/SHARE)
instead, since it bypasses the entire budget+split system rather than
choosing a split within a budget — a stiffness-level concept, not a
balance-level one. Selecting Stiffness Mode MAN now hides Balance Mode
entirely (nothing left for it to control).

Old share codes/saves with `arbBalMode:'man'` still load correctly: a
migration in `sanitizeTune` (share-code path) and a matching one-time
`useEffect` in `App()` (persisted-state path) both rewrite it to
`arbBalMode:'manual'` + `arbMode:'man'` on load — see
[CODEC.md](CODEC.md)'s notes on id 41 for the encoding side of this.

This entry and [CODEC.md](CODEC.md) both said `'weight'` until an audit
checked them against the code. The destination is the invisible `'manual'`
placeholder (`ARB_BAL_MODE_DEC` index 6), added precisely so that migrating
off MAN doesn't light up a Balance Mode button the user never chose —
landing on WEIGHT would defeat the placeholder's whole purpose.
[CODE_MAP.md](CODE_MAP.md)'s retained-legacy section had it right
throughout; the two that were wrong have been corrected.

## Fixed — MATCH CHASSIS ignored layout polarity for FWD (resolved)

`computeDiff`'s MATCH CHASSIS correction biases
`diffBiasExit`/`diffBiasEntry` toward the Mech Balance Target's gap from
natural balance. The correction was applied with the same sign regardless
of drivetrain layout — but more front-axle lock means *understeer* on a
FWD car, while more rear-axle lock means *oversteer* on RWD/AWD (see
[FORMULAS.md](FORMULAS.md)'s `bDiffAccel`/`bDiffDecel` signs). So on a FWD
car with MATCH CHASSIS on, wanting more oversteer would push the correction
the wrong way — toward more front lock, i.e. more understeer.

Fixed by flipping the correction's sign for `ch.layout==='FWD'` only (RWD/AWD
unaffected — their diff-lock polarity already matches the correction's
assumption). Verified manually: FWD Accel lock reads 17% with MATCH CHASSIS
off (baseline), and correctly *drops* to 13% with it on and a
oversteer-wanting target — previously it would have risen instead.

**Lesson:** any correction/nudge formula that's derived assuming one
drivetrain's polarity needs an explicit per-layout check before being
applied generically. This is the same class of bug as the Damping Bias
hint-text mismatch (see [FORMULAS.md](FORMULAS.md)) — trust the underlying
`bXxx` balance formulas over intuition when wiring up a new correction.

**Not a bug (re-verified after an external report claimed otherwise):**
the EXIT slider's UI code flips the sign of the
stored `dr.diffBiasExit` value for FWD only, so the slider's right side
reads as oversteer-leaning despite FWD's lock-to-balance polarity being
opposite RWD/AWD's. `computeDiff`'s `+effBiasExit*0.15` term for FWD
is *intentionally* the same sign as RWD's — the UI flip
already carries the per-layout inversion, so the formula doesn't need to.
An external review (Gemini) analyzed the formula in isolation, missed the
UI-level flip, and proposed flipping the formula's sign too — which would
double-cancel and silently reintroduce this exact bug. Re-verified live:
FWD EXIT slider at −50 ("PUSH") reads Accel 30%; at +50 ("ROTATION") reads
Accel 15% — correctly less lock on the oversteer-leaning side. Both sites
now cross-reference each other in comments to prevent this specific
misdiagnosis from recurring. (The slider's left/right labels were later
unified to GRIP/ROTATE across all layouts for UI consistency — FWD no
longer shows PUSH/ROTATION specifically — but the underlying sign-flip
logic and this verification are unaffected, since only the label text
changed, not the polarity.)

## Fixed — Test coverage gaps: `computeDiff` and `computeAlignment` now covered (resolved)

`tests.js` gained suites for both, previously untested:

- **`computeDiff`**: layout-dependent lock/balance signs for RWD/FWD/AWD,
  diff type scaling (drift/offroad vs race), SPORT's decel lockout, MANUAL
  mode bypassing MATCH CHASSIS, and a regression guard for the MATCH
  CHASSIS FWD-polarity bug above — exactly the test that would have caught
  it immediately instead of it surviving until manual testing.
- **`computeAlignment`**: roll/CG-height compensation, layout-dependent
  camber gain ordering (FWD least reactive, RWD most), the front camber
  clamp floor, toe front/rear lookup-table sanity, caster's FWD flat
  reduction, and a regression guard for the Drift/Drag frozen-camber bug
  above. Writing it also caught a real error in this file's own toe-front
  documentation (see [ALIGNMENT.md](ALIGNMENT.md) — the `(fHz-1.8)×0.010`
  term's direction was written backwards).

## Fixed — `bDiffDecel` pushed the same direction as `bDiffAccel` instead of resisting it (resolved)

Per [FORMULAS.md](FORMULAS.md), the Handling Balance model treated *any*
lock magnitude (accel or decel, on whichever axle is driven) as pushing
the same oversteer/understeer direction. Real-world tuning intuition (and
this app's own EXIT/ENTRY slider hint text) treats decel lock as more
nuanced — e.g. "STABLE increases rear decel lock, which *resists*
lift-off oversteer" implies decel lock reduces oversteer risk, not that it
straightforwardly adds to an oversteer number the way accel lock does. For
RWD/AWD-rear, the old formula had `bDiffDecel` scaling *positive*
(oversteer) with more rear decel lock — directly contradicting the ENTRY
slider's own "resists lift-off oversteer" hint text.

Fixed by flipping `bDiffDecel`'s sign on the driven axle for RWD and
AWD-rear so decel lock always contributes **understeer**, regardless of
layout (`bDiffDecel = -vals.decel*(1-nf)*DIFF_BIAS_SCALE` for RWD; `bRD =
-vals.rearDecel*(1-nf)*C*DIFF_BIAS_SCALE` for AWD). FWD's decel term was
already correct (front decel lock → understeer, matching its own hint
text: "more resistance to rotation on entry") and was left unchanged.
Net effect: decel lock's direction no longer depends on layout the way
accel lock's does — it's understeer-pushing everywhere, matching the
"decel lock resists rotation" tuning intuition. Updated the balance-bar
hint text and the `HandlingVerdict` dominant-contributor tip for "diff
entry" (which previously assumed rear-decel-dominant meant oversteer, and
inferred FWD vs RWD/AWD from the total's sign rather than checking
`diffLayout` directly) to match. See [FORMULAS.md](FORMULAS.md) for the
corrected formula. Verified via `tests.js`'s `computeDiff` layout-sign
suite (`RWD: bDiffDecel negative (understeer) at high lock`).

## Fixed — damping ζ% output showed the pre-clamp target, not what the click value actually does (resolved)

Found immediately after the Damping Balance Mode work above, via a direct design question: ARB
already has a deliberate, documented precedent for this (`rsAbF`/`rsAbR` are recomputed from
the clamped, rounded ARB click values rather than the pre-clamp roll-stiffness target — "so the
balance bar shows what the game will really do," see the BeamNG plan's correction #4 in git
history and [PHYSICS.md](PHYSICS.md)). Damping never got the same treatment: `computeTune`
solved `zetaF`/`zetaR`/`bumpZetaF`/`bumpZetaR` once, used them to compute the raw damper
coefficient, scaled/clamped/rounded *that* into the final `rebF`/`rebR`/`bumpF`/`bumpR` click
values — and then kept displaying the original pre-clamp ζ everywhere (output card sub-labels,
`settleF`/`settleR`, and `bDampBias`'s Handling Balance contribution), even when clamping had
silently pulled the real value far below it. A car requesting 115% ζ on a heavy build could
clamp to 18.1/20.0 clicks (a real ζ of ~17%) while every ζ% readout in the app kept saying 115%.

Fixed by adding `impliedZeta` (the exact inverse of `solveDampRaw`) and reassigning
`zetaF`/`zetaR`/`bumpZetaF`/`bumpZetaR` from the final click values immediately after they're
solved, so everything computed from them afterward — `settleF`/`settleR`, the output cards,
`bDampBias` — describes the click value actually shown, not the target that produced it before
clamping. Verified live: the 115%-target/heavy-car scenario above now correctly reads 17% ζ on
both axles (front and rear converge on the *same* implied ζ despite different Hz/mass and
different final click values, since `solveDampRaw` is linear in ζ — a proportional click
scale-down is mathematically identical to scaling ζ by the same factor). An unclamped scenario
is unaffected beyond ~0.1-click rounding noise. Four regression tests added to `tests.js`
(`impliedZeta — inverse of solveDampRaw...`): a round-trip identity check, a clamped scenario
confirming the implied ζ lands well below an unreachable target, and an unclamped scenario
confirming near-exact agreement.

## Fixed — Damping Balance Mode was hardcoded to SYNC-equivalent under SETTLE TIME (resolved)

Shipped alongside the Damping Balance Mode feature and caught the same day, before release,
after a user pointed out the flaw directly: REBOUND MODE (CHARACTER/SETTLE TIME) and Damping
Balance Mode (STANDARD/SYNC/NEUTRAL) are two independent decisions — REBOUND MODE only decides
how a single anchor ζ is obtained (typed directly, or back-solved from an absolute settle-time
target); Damping Balance Mode decides how that one value becomes a front/rear split. The
initial implementation conflated them: `feelToPhysics` special-cased `dampCharMode==='settle'`
into always using the SYNC formula (`settleZetas`), and the UI hid the Balance Mode selector
entirely under SETTLE TIME on the (wrong) assumption that STANDARD/NEUTRAL had no meaning
there.

Fixed by extracting a single `baseZeta` value (typed `reboundZeta` under CHARACTER, or the
settle-target back-solve under SETTLE TIME) and running the *same* STANDARD/SYNC/NEUTRAL
dispatch against it regardless of REBOUND MODE. Under SETTLE TIME, only SYNC now guarantees
both axles hit the target time — STANDARD/NEUTRAL still anchor the reference axle to it
exactly, but the other axle's real settle time is whatever that mode's split produces, reported
honestly rather than forced equal. Verified live: STANDARD under SETTLE TIME shows the
reference axle exactly at target with the other axle deviating; NEUTRAL produces a third,
distinct split; SYNC still shows EQUAL — all three now behave distinctly under both REBOUND
MODEs.

## Fixed — SETTLE TIME's zeta and bump readouts fell back to the frozen CHARACTER default (resolved)

Two further bugs found immediately after the above fix, while verifying it — both are the same
root mistake in different call sites: reading `fe.reboundZeta`/`physics.reboundZeta`/
`physics.bumpZeta` (the raw CHARACTER-mode inputs) instead of the actual computed
`physics.zetaF`/`physics.bumpZetaF` (which correctly reflect whichever REBOUND MODE + Damping
Balance Mode combination is active).

1. **A DAMPERS-section readout box showed the frozen default instead of the live value.** Its
   `biased` flag (whether to show a two-column F/R breakdown vs. a single combined number) was
   `(fe.dampingBias??0)!==0` — true only when the bias slider is off-centre. But SYNC/NEUTRAL
   can diverge front-to-rear *at bias 0 too* (Hz/mass differ even unbiased), and the "not
   biased" branch displayed `physics.reboundZeta`/`physics.bumpZeta` — fields that are always
   `fe.reboundZeta`/a `reboundZeta`-derived value, never updated for SETTLE TIME's back-solved
   anchor. Reported as "some parts say the correct zeta value, where others report the default
   70%." Fixed by deriving `biased` from actual `zetaF`/`zetaR` divergence
   (`Math.abs(physics.zetaF-physics.zetaR)>0.5`) and using `physics.zetaF`/`physics.bumpZetaF`
   in both branches — the single-number case is now just "the front value," which already
   equals the rear value whenever they're not meaningfully biased, instead of a stale fallback.
   The same stale-field pattern was also found and fixed in the DampingDial visual (VISUALS
   card), the Bump Ratio slider's own preview readout, and the INDEPENDENT bump-mode toggle's
   seed value (all three now read `physics.zetaF`/`physics.bumpZetaF` unconditionally, dropping
   redundant `dampCharMode==='settle'` special cases entirely).

2. **Bump output stayed frozen regardless of Hz.** `bumpZeta` (the RATIO-mode intermediate,
   consumed by the STANDARD branch's %-split and by the INDEPENDENT-bump fallback) was computed
   from the raw `reboundZeta` (`fe.reboundZeta`, the CHARACTER-mode default) rather than
   `baseZeta` (the value REBOUND MODE actually anchors to). Under SETTLE TIME + STANDARD, this
   meant Front Bump/Rear Bump — real output values, not just a display readout — never changed
   when Ride Stiffness or the Settle Target moved, staying pinned at whatever
   `70×bumpRatioVal/100` worked out to. Reported as "damping outputs don't change when the Hz
   is altered, but the zeta is updated" (Rebound ζ *did* correctly track Hz via `baseZeta`;
   Bump ζ silently didn't, because its own anchor computation ran before `baseZeta` existed and
   was never updated to use it). Fixed by reordering `feelToPhysics` so `baseZeta` is computed
   first and `bumpZeta`'s RATIO-mode branch reads it instead of `reboundZeta`. Verified live:
   Front Bump moved from 39% (frozen) to 10% at Hz 3.00 and 26% at Hz 1.00, matching
   `baseZeta×bumpRatioVal/100` exactly at each point. A regression test
   (`tests.js`, "SETTLE TIME mode: bumpZeta anchors to baseZeta, not raw reboundZeta")
   explicitly compares the fixed formula's Hz-sensitivity against the buggy formula's frozen
   output.

**Lesson:** when a feature introduces a new "real" source of truth for a value (`baseZeta`
composing REBOUND MODE with Damping Balance Mode), every existing call site that read the old
raw input directly (`fe.reboundZeta`, `physics.reboundZeta`, `physics.bumpZeta`) needs an
explicit audit — grep for the retired field's every use, not just the primary computation path.
Both of these were readout/display and derived-value sites well outside the formula that was
the actual focus of the change, which is exactly why they were missed on the first pass.

## Fixed — legacy Settle Sync migration silently dropped SYNC on GARAGE-loaded builds (resolved)

Shipped alongside the Damping Balance Mode feature (STANDARD/SYNC/NEUTRAL replacing the old
boolean "Settle Sync" toggle) and caught the same day, before release. `migrateDampBalMode`,
the helper that converts a legacy `settleMode`/`settleBias` pair into the new `dampBalMode`/
`dampingBias` fields, originally decided whether to migrate by checking
`DAMP_BAL_MODE_DEC.includes(fe.dampBalMode)` — "does this object already have a valid balance
mode?" That check is unreliable: `decodeTune` pre-fills *every* `CODEC_FIELD` (including
`dampBalMode`) with its default before overlaying whatever ids a code actually carries, and
`mergeDefaults`/`{...DEF_FE,...e.fe}` do the same for persisted state and GARAGE entry loads.
So a legacy object that still carried `settleMode:true` also arrived with `dampBalMode`
already sitting at `'standard'` — inherited from the spread, not actually chosen — and the
naive check treated that as "already migrated," silently discarding the real
`settleMode`/`settleBias` values.

This was invisible in the two paths exercised during initial testing (a hand-rolled test
object with no `dampBalMode` key at all, and the one-time persisted-state migration effect,
whose *outer* `if(fe.settleMode!=null)` guard happened to make the inner bug unreachable) but
broke the third: `garageLoadBuild`, which loads a saved GARAGE "build" entry into live state.
Loading any build entry saved before this feature existed — with Settle Sync switched on —
silently reverted it to STANDARD mode instead of the equivalent SYNC mode, with no warning.

Fixed by making `fe.settleMode`'s mere *presence* (not `fe.dampBalMode`'s value) the migration
trigger — `settleMode` is only ever present on a pre-migration object, since nothing in the
app writes it anymore, making it the only reliable signal. Also routed `garageLoadBuild`
through the same shared `migrateDampBalMode` helper as `sanitizeTune` and the persisted-state
effect (it previously did a raw `{...DEF_FE,...e.fe}` merge with no migration at all — the
proximate bug reported as "settle time isn't working"). Verified by seeding a legacy GARAGE
entry (`settleMode:true, settleBias:-20`) directly into `localStorage` and loading it via LOAD
BUILD: now correctly resolves to `dampBalMode:'sync', dampingBias:20`. Four regression tests
added to `tests.js` (`migrateDampBalMode — legacy Settle Sync migration`), specifically
including the "dampBalMode already default-filled" case that let this ship in the first place.

**Lesson:** a field's mere presence/validity is not proof it was *chosen* — defaulting logic
(`mergeDefaults`, `decodeTune`'s pre-fill) can populate a "new" field on an old object before
migration code ever sees it. The reliable signal for "does this need migrating" is the
presence of the *legacy* field being replaced, not the absence or validity of the new one.

## Fixed — CHASSIS Balance Mode's SAME/OPPOSITE Split Direction was inverted (resolved)

`computeTune`'s `arbBalMode==='chassis'` branch is meant to mirror WEIGHT's
SAME/OPPOSITE split-direction toggle exactly, just anchored to
`naturalMechBalanceOf(ch)` (a rear roll-stiffness fraction) instead of raw
`ch.frontBias`. WEIGHT's formula is `(arbSplitOpposite ? ch.frontBias :
(100-ch.frontBias)) + arbBias*0.4` — SAME uses the *rear* weight fraction
(`100-frontBias`) directly as `rF` (the rear ARB fraction consumed
downstream by `arbR=budget*rF`). CHASSIS used `(arbSplitOpposite ? natPct :
(100-natPct))` — but `natPct` is already a rear fraction (same role as
`100-ch.frontBias`, not `ch.frontBias`), so the two branches were swapped
relative to WEIGHT's pattern.

Effect: selecting **SAME** in CHASSIS mode actually mirrored the ARB split
*away* from the chassis's natural balance (behaved like OPPOSITE), and
**OPPOSITE** actually reinforced it (behaved like SAME) — contradicting
both the function's own inline comment and the in-app Split Direction hint
text ("SAME tracks the reference balance directly — a front-heavy car gets
a front-heavy ARB split... this is how WEIGHT/CHASSIS behave by default").
PRO-only (CHASSIS mode is PRO-gated) and untouched by `tests.js`, which has
no CHASSIS-mode coverage — nothing caught it before a manual code review.

Fixed by swapping the ternary branches to `(arbSplitOpposite ?
(100-natPct) : natPct)`, matching WEIGHT's SAME/OPPOSITE mapping. Verified
in-app: default chassis (`NAT 0.47`, i.e. front is naturally 53% of roll
stiffness) now reads **F 53% / R 47%** under SAME (front-heavy chassis →
front-heavy ARB split, correct) and **F 47% / R 53%** under OPPOSITE
(mirrored around 50/50, correct) — previously these were swapped.

## Fixed — Alignment Mode's MECH/GRIP nudge was nearly invisible (resolved)

The ALIGNMENT sidebar presented BUILD/MECH/GRIP/MANUAL as four co-equal
buttons, but comparing their output showed the differences were hardly
noticeable. Two compounding causes: (1) the MECH/GRIP toe nudge
(`±0.05×k`) was smaller than `computeAlignment`'s 0.1° toe rounding step for
most realistic gaps/strengths, so it got rounded away to nothing — toe
essentially never visibly changed between modes; (2) GRIP's gap
(`gripGap = -(natGripBalance-0.5)*2`) was pre-scaled `×2` relative to MECH's
gap before both hit the same `/0.30` saturation clamp, so GRIP reliably
nudged at full strength while MECH rarely did, despite the two being shown
as equivalent options.

The 0.1° toe rounding itself is correct and was kept — Forza's toe input
only accepts one decimal place, so a finer grid would recommend values that
aren't actually enterable in-game (an earlier pass at this fix tried
rounding to 0.05° instead, which had to be reverted for that reason). Fixed
instead by doubling the toe nudge coefficient (`0.05`→`0.10`, see
[ALIGNMENT.md](ALIGNMENT.md)) so a fully-saturated nudge can cross one whole
0.1° step, dropping GRIP's `×2` pre-scale so both nudge sources sit on the
same raw scale, and restructuring the sidebar into an AUTO (→ Nudge:
OFF/MECH/GRIP) / MANUAL hierarchy instead of four flat peer buttons, since
BUILD/MECH/GRIP were never actually equal alternatives — MECH/GRIP are small
nudges layered on the BUILD baseline, and MANUAL is a full bypass. At
typical (non-saturated) gaps/strengths, toe still often rounds back to
BUILD's value — that now reflects the real precision ceiling rather than a
formula bug.

## Fixed — `computeAlignment` was blind to the car's actual balance tuning (resolved)

`computeAlignment` only reacted to build type, drivetrain layout, front
weight bias, front/rear spring Hz, and roll angle — never `natMechBalance`,
`gripBalance`, or the resolved Mech Balance Target. Two cars with identical
build+layout but very different balance tuning got identical camber/toe/
caster recommendations.

Fixed by adding a PRO-only **Alignment Mode** selector (BUILD/MECH/GRIP/
MANUAL) with a Nudge Strength slider — see
[ALIGNMENT.md](ALIGNMENT.md)'s "Alignment Mode (PRO)" section for the full
formula. `computeAlignment` itself (BUILD mode) is unchanged; the nudge is
layered on top, opt-in per mode rather than an always-on background
adjustment, so the design question ("which signal, how strong") became a
user choice instead of something we had to bake in.

## Fixed — Drift/Drag camber ignored CG height and roll angle (resolved)

Every other build's camber target scaled with `rollDeg×camberGain` (itself
derived from `cgHeight`) — see [ALIGNMENT.md](ALIGNMENT.md)'s Camber table.
Drift and Drag instead returned fixed constants regardless of those inputs,
so two drift cars with very different CG heights got the same camber
recommendation.

Fixed by folding Drift (`optimalCamber:-2.5`) and Drag (`optimalCamber:-0.2`)
into the same roll-compensated formula every other build uses, instead of a
separate branch with hardcoded values. Verified manually: Drift camber now
moves from −1.2° to −4.0° (clamp) as CG height goes from 450mm to 800mm on
the same car, where it used to stay frozen at −3.0° regardless.

## Fixed — Dead-code audit (resolved)

A full pass over `index.html` removed code that no consumer referenced —
unreferenced scalars and constants, dead object keys (including
`PRESET_SAVES`' unused `notes` field — *not* the same `notes` field later
added to unified GARAGE entries, which is live user data; same name,
different thing, don't remove it on a future sweep), dead component props,
and two large discarded blocks (a duplicate tyre-width recommendation chain,
and a ~20-binding IIFE prologue whose live twin sat ~550 lines further
down and had already drifted — it destructured a `gap` key
`chassisAnalysis` doesn't return, so its guard was permanently false). The
full itemised inventory lives in the commit messages, not here — `git log
--grep "Dead-code cleanup"` for the pass, `git log -S<identifier>` for any
individual removal.

**Why this needed a custom verification method.** `tests.js` cannot detect
breakage in `index.html` (it duplicates the physics rather than importing
them), and there is no linter or CI. So the pass was gated on a zero-diff
browser harness instead: nine `localStorage` fixtures covering BEG/INT/PRO,
all three ride references, CO-SOLVE, MECH with off-centre weight bias,
asymmetric tyres, and MANUAL alignment; each captured the `outerHTML` of
every `#zone-*` section after expanding all sections and the handling-balance
panel. Because everything removed was unreferenced, the pass criterion was
byte-identical output. Baseline reproducibility was confirmed first (same
fixture, two reloads, zero diffs). Every phase came back CLEAN.

Two limits of that harness are worth recording. It only sees rendered DOM, so
**tooltip text is invisible to it** — `Hint` content is not in the document
until the tooltip is opened, which is exactly how the ALIGNMENT hint bug below
escaped notice. And it cannot reach state that only arises mid-migration.

## Fixed — ALIGNMENT card hint said "Recommended starting point" in MANUAL mode (resolved)

The output panel's ALIGNMENT card built its hint prefix from
`al.alignManual` — a legacy boolean that nothing sets true (`DEF_AL` defines
it `false`; the alignment UI writes `al.mode`). So the hint described the
values as a recommendation even when the user had typed them in by hand.

Fixed by testing the resolved `alignMode` instead. The `al.alignManual`
fallback inside `alignMode` itself, and its `DEF_AL` entry, both stay — they
still migrate state saved before `al.mode` existed.

Found during the dead-code audit but fixed separately, since it changes
behaviour and the cleanup was deliberately zero-diff.

## Fixed — FLAT RIDE offset was doubled, biasing every fresh install toward oversteer (resolved)

`flatRideRearHz` computed `1/rearHz = 1/frontHz − 2·(wheelbase/speed)`. The rear
wheel meets a bump **one** traverse time after the front, not two, so the offset
should be `t`. No comment or doc justified the doubling and git history doesn't
reach past the original single-file import.

FLAT RIDE is `DEF_FE.rearHzMode`, so this was the out-of-box state. On a fresh
install with stock defaults the app produced:

| | before | after |
|---|---|---|
| rear/front Hz ratio | ×1.43 | ×1.18 |
| rear spring | 494 lb/in (**RACE** band) | 334 lb/in (FIRM) |
| handling balance | **+14.9 oversteer** | +6.5 |

Front sat at 1.75 Hz in the ROAD band throughout, so a new user's first view was a
road-frequency front axle paired with a race-frequency rear, and a balance bar
already reading strongly oversteer before they had touched a control.

It also degraded as the user tuned, which is the wrong way round for a default —
the ratio climbed with stiffness (×1.76 at 2.5 Hz front, ×2.07 at 3.0 Hz, where it
hit the `HZ_MAX` ceiling) and with lower target speeds (×3.39 at 30 mph). Olley's
flat-ride rule of thumb is rear ≈10–20% higher in *frequency* than front (every
ratio here is a frequency ratio, not a spring-rate one); the corrected form
gives ×1.18 at the default and stays inside ×1.35 across the practical range.

**This changes output for existing FLAT RIDE tunes**, including saved garage
entries and shared codes — those store the *mode*, not the resolved Hz, so they
re-solve with the corrected offset and get a softer rear. Accepted deliberately as
a bug fix rather than versioned behind a toggle.

`flatRideSharedHz` inverts the same relationship and was re-derived to match
(`t·fHz² − fHz·(2 + 2·avg·t) + 2·avg = 0`); a round-trip check over 24
speed/stiffness combinations confirms the solved pair still averages to the target
and agrees with `flatRideRearHz`.

Two notes for future work:

- `tests.js` kept passing after the app was fixed, because it **mirrors** the
  formula rather than importing it — exactly the silent-drift hazard
  [CODE_MAP.md](CODE_MAP.md) warns about for that file. The mirror is now updated and four assertions pin the
  resulting ratio, so a re-doubling fails immediately.
- The two clamp/band assertions in that suite encoded the old formula's numbers
  rather than independent physics, so their fixtures had to be re-derived. Worth
  remembering that "the tests pass" said nothing here.

## Fixed — Fresh installs defaulted to a track build with a comfort-oriented Hz mode (resolved)

Fixing the `2t`→`t` offset above corrected FLAT RIDE's own math, but FLAT RIDE was
still `DEF_FE.rearHzMode`, and `DEF_DR.buildType` defaulted to `'track'`. Research
into flat-ride methodology (see the caveat now in
[PHYSICS.md](PHYSICS.md#rearsecondary-hz-modes)) found the literature explicit that
flat ride is a comfort/road philosophy — Race Comp: *"Many racecars do not use flat
ride and there can be benefits to higher front frequencies"* — which is backwards
for a `track`-flagged fresh install.

Changed both fresh-install defaults:

- `DEF_FE.rearHzMode`: `'flatRide'` → `'multiplier'` at the existing `rearHzMult:1.20`
  (already the upper end of Penske/Race Comp's published 10–20% band).
- `DEF_DR.buildType`: `'track'` → `'street'`.

**`buildType` could not change alone.** `recommendedDiffType` maps
`street→'sport'`, `track→'race'`; `DEF_DR.diffType` was hardcoded `'race'`,
matching `track` exactly. Changing only `buildType` would have shown a spurious
amber "RECOMMENDED: SPORT / → USE SPORT" mismatch banner on the DIFFERENTIAL card
for every INT/PRO fresh install — trading one first-launch rough edge for another.
`DEF_DR.diffType` moved to `'sport'` alongside it. Checked the AWD center-split
recommendation for the same hazard: `DEF_DR.diffCenter:65` was already a latent
mismatch against `_baseCenterLookup.track`'s `70` (dormant, since that banner is
AWD-only and layout defaults to RWD) — it now matches `_baseCenterLookup.street`
exactly, a side-effect fix rather than a new change.

The BEG-panel RESET button carried its own hardcoded
`rearHzMode:'multiplier', rearHzMult:1.0` — a second, divergent "flat" default
(matched axles) presumably chosen specifically to counter the old `flatRide`
default. Simplified to inherit `DEF_FE` directly now that the two agree.

Also reordered the Hz Mode buttons to **MULTIPLIER, MECH, FLAT RIDE, INDEPENDENT**
(previously FLAT RIDE first) so the button order reflects which modes the new
defaults favour, and added an in-app advisory: when FLAT RIDE's resulting
rear/front ratio exceeds ×1.25 (Olley's own front≈80%-of-rear reference), a banner
suggests raising Target Speed or lowering Ride Stiffness. FLAT RIDE itself is
unchanged and remains fully available.

**Verification note:** the fresh-install default change moved `fHz`/`rHz` (and
everything downstream — springs-R, dampers-R, ARB, balance, roll) for 56 of the
existing 64-case Horizon/Motorsport regression fixtures from last session, because
those fixtures don't override `rearHzMode` and therefore all resolved rear Hz via
whatever the default was. Checked that the front axle is byte-identical in all 64
cases (it's always the reference axle) and that the 8 CO-SOLVE fixtures are
byte-identical (CO-SOLVE overrides `effectiveRHz` regardless of `rearHzMode`) — the
diff is fully explained by the intended default change, not a leak elsewhere.

## Changed — beginner tutorial asks for units as its second step

A "Choose Your Units" step now follows the welcome card and embeds the same
`UnitsPicker` the UNITS modal uses, so a new user sets their units before
reading any numbers. Steps carry an optional `units:true` flag for this.

## Changed — IMP/MET toggle replaced by a UNITS modal

The header's IMP/MET pair (and its compact-header copy in the sidebar) is now one
UNITS button opening a modal that sets weight (lb/kg), spring rate (lb/in /
Forza N/mm / kgf/mm), ride height (in/cm) and speed (mph/km/h) independently, with ALL
IMPERIAL / ALL METRIC shortcuts. Stored as `suspos_units_v2`; the old boolean
`suspos_units_v1` is read once so metric users start all-metric. ALL METRIC (and
that seed) uses kgf/mm for springs, Forza's own metric default.

## Reverted — `NMM_PER_LBIN` back to `/100` to match Forza's metric spring readout

The `/1000` "fix" below was physically correct and wrong for the job. Forza's
metric spring field is labelled N/mm but shows **10× true N/mm** (the number is
really N/cm). Metric audit in-game: Forza showed **1903.7 N/mm** for a spring the
app printed as **190.4 N/mm** — exactly 10×. The app exists to produce numbers
typed straight into the game, so the MET readout now mirrors Forza's label again.
Forza's kgf/mm has the same 10× quirk (confirmed in-game), so the kgf/mm
option added in the UNITS modal mirrors it too.
Tune Check keeps its one decimal / 0.1 step, which matches Forza's own display.
BeamNG (N/m) is unaffected.

## Superseded — `NMM_PER_LBIN` was 10× too high, so every MET-mode spring readout was wrong

`NMM_PER_LBIN` was defined as `LB_IN_TO_NM/100`. `LB_IN_TO_NM` is **N/m** per
lb/in (175.127 — the name is misleading), and N/m → N/mm is a divide by
**1000**, not 100. The correct figure is 1 lbf/in = 4.4482 N / 25.4 mm =
**0.175127 N/mm**; the constant evaluated to 1.751.

Confirmed in the running app before the fix: with the default chassis the
SPRINGS card showed `261 lb/in` under IMP and `457 N/mm` under MET, where the
correct value is **45.7 N/mm**. A 457 N/mm spring would be beyond a formula car;
45.7 is an ordinary sports-car rate. Every metric spring number the app had ever
shown — output card, VISUALS strip, and the Tune Check spring inputs — was off by
exactly one decimal place.

It was **deliberately deferred** during the BeamNG work rather than folded into a
feature commit, because it visibly changes numbers users had been reading and
acting on. This entry records discharging that deferral.

Fixed by correcting the divisor to `1000`. All four consumers route through the
one constant (`springOut`'s MET branch, which feeds both the SPRINGS card and the
VISUALS strip; the Tune Check spring inputs; and the MEASURE-mode probe rate
readouts), so no call site needed its own change.

**One knock-on handled at the same time.** The Tune Check spring input rendered
`Math.round(value * conv)` at `step={1}`. With the corrected constant those
numbers are 10× smaller, so whole-number rounding would have turned ~0.57 lb/in
of entry resolution into ~5.7 lb/in, and 45.7 N/mm would have displayed as "46".
The MET branch now carries one decimal at `step 0.1`, matching the output card.
The BeamNG branch keeps whole N/m at `step 100`, which is right for that unit.

The BeamNG mode was unaffected throughout: BeamNG's slider is **N/m**, so it
converts with `LB_IN_TO_NM` directly and never touched this constant. (An interim
`N_MM_PER_LB_IN` existed while BeamNG output was mistakenly built in N/mm; once
the real unit was confirmed from an in-game screenshot it became unnecessary and
was removed rather than left as a near-duplicate.) Verified post-fix: BeamNG
springs still read ~45,600 N/m and the 64-fixture physics snapshot showed **zero**
diffs, since the constant is display-only and `computeTune` never reads it.

`tests-beamng.js` previously pinned the wrong value deliberately. That assertion
is now inverted to guard the correct one, checked against SI from first principles
(`4.4482216 / 25.4`) rather than against the app's own constants, so a regression
in either `LB_IN_TO_NM` or the divisor is caught. The MET assertion in
`springOut`'s test was also strengthened — it compared the function against the
same constant the function uses, so it passed under any value and pinned nothing.

## Fixed — MAN ARB fields didn't respect the per-game click ceiling (resolved)

Two bugs, found months apart, in the same theme: the MAN-mode ARB click
fields (`fe.arbManF`/`arbManR`) getting out of sync with the game's actual
ceiling (`lim.arb`, 65 for HORIZON / 40 for MOTORSPORT).

1. **The field accepted clicks MOTORSPORT would silently discard.** The
   input hardcoded `max={65}` — `GAME_LIMITS.horizon.arb` — so in
   MOTORSPORT (ceiling 40) anything typed between 41 and 65 was accepted,
   stored, and then quietly thrown away by `computeTune`'s `lim.arb` clamp
   before it reached the output; the field's hint named no limit, so
   nothing on screen contradicted the wrong number. Fixed by binding `max`
   to `lim.arb` and stating the ceiling in the hint, the same way BASIC
   mode's hint already interpolates `${lim.arb}`.
2. **Switching between the two Forza modes didn't reclamp an existing
   value.** A React input's `max` attribute doesn't retroactively clamp a
   value already sitting in state, and the migration effect that converts
   these fields only fires on the *physical vs. click-scale* boundary
   (e.g. BeamNG↔Forza, the only transition where what the field's units
   *mean* changes) — not on a HORIZON↔MOTORSPORT switch. Concretely: set
   MAN ARB F to 55 under HORIZON, switch to MOTORSPORT — the field kept
   showing 55 while `computeTune` silently clamped the real output to 40,
   displayed value and actual output disagreeing with no visible
   indication. Fixed by adding a second effect, keyed on `fe.gameMode`
   rather than the physical/click-scale boundary, that clamps
   `arbManF`/`arbManR` to the new mode's `lim.arb` whenever the
   destination is non-physical and Stiffness Mode is MAN.

General lesson (part 1) matches the `arbCtx`/`lim.arb` pattern used
everywhere else: a game-mode-dependent limit should never be written as a
literal, because only one of the two modes will be right. Lesson (part 2):
binding an input's `max` fixes new entry, not values already in state —
a ceiling that can change at runtime needs its own reclamp effect, not just
a tighter `max`.

## Fixed — GEOMETRY GAP readout could never show a negative sign (resolved)

The BALANCE section's GEOMETRY GAP panel printed its value as
`{dSign}{gap.toFixed(2)}`, where `dSign` was computed as `gap>=0?'+':'-'`.
But `gap` is `Math.abs(_sgap)`, so the test could never be false and the sign
was always `+`. The direction text immediately below it branches correctly on
`targetBal>natBal`, so a negative gap rendered as `+0.10` directly above the
line "Wider front track or narrower rear…" — the number contradicted its own
caption.

Fixed by taking the sign from `_sgap`, the pre-`abs` value.

Worth flagging for future cleanup passes: this **looked** like dead code (a
ternary with an unreachable branch) but was actually lost information.
Deleting `dSign` and hardcoding `'+'` — the obvious "simplification" — would
have made the bug permanent.

## Fixed — CO-SOLVE Auto Spring Share pinned at 100% spring / 0% ARB regardless of target (resolved)

Auto Spring Share is supposed to binary-search for the spring/ARB split `S`
where "spring utilisation" equals "ARB utilisation" — i.e. find a genuine
middle ground rather than dumping the whole balance correction onto one
side. In practice it almost never found one. Two compounding bugs:

1. **Scale mismatch.** Spring utilisation was measured as Hz distance moved
   toward `HZ_MAX`, against the full `HZ_MIN..HZ_MAX` span (~4.7 Hz). ARB
   utilisation was measured as clicks used against the 65-click limit.
   Measured directly with the default chassis and a `+0.15` Mech Balance
   Target delta: across the full `S` sweep, ARB utilisation only dropped
   from 0.71→0.41, while spring utilisation only climbed to 0.17 at `S=100%`
   — it could never reach ARB's floor, so the search always walked to the
   `S=100%` boundary. AUTO behaved like SPRING ONLY in essentially every
   realistic configuration.
2. **Directional clamp.** Spring utilisation was `Math.max(0, ...)`-clamped,
   so any target requiring the rear to *soften* relative to front
   (understeer-leaning deltas — the direction a naturally rear-heavy chassis
   typically needs) pinned the metric at exactly 0 regardless of `S`. `ARB
   CORR` read exactly `-0.000` no matter how large the correction.

Fixed by expressing both sides in the same currency: spring utilisation is
now the incremental rear roll-stiffness the spring correction carries,
converted through the same `ARB_RS_SCALE·track²` relationship real ARB
clicks use, then scaled against `lim.arb` — "how many ARB clicks would this
same physical correction have cost." No arbitrary reference band, and
`Math.abs()` on the signed delta makes it direction-agnostic.

Verified (default chassis, PRO, CO-SOLVE, AUTO on): `+0.15` target now
splits 63% spring / 37% ARB (previously 100/0); `-0.15` splits 84%/16% with
a nonzero ARB contribution (previously exactly 0); a small `+0.05` target
correctly stays spring-only (cheap to do that way, not a regression); a
large `+0.30` target shifts to 34% spring / 66% ARB. A degenerate case
(manually forced 50% ARB share) still pins at spring-only, but for a
legitimate reason confirmed by inspection — both ARB bars were already
maxed at 65 clicks purely from the oversized budget, independent of `S`.

An intermediate fix attempt rescaled spring utilisation against the
Rear/Front Multiplier slider's own 0.50–3.00 band instead of the full Hz
range. Also insufficient — a typical target's Hz ratio shift (~35%) still
only moved the metric to ~0.18 against that scale, short of ARB's floor.
Recorded here so a future pass doesn't reach for the same fix and stop
short of verifying it against a real target.

## Fixed — SYNC/NEUTRAL Damping Balance recompute stayed skipped/mis-anchored under SETTLE TIME + CO-SOLVE (resolved)

A recurrence of the same bug class as "Damping Balance Mode was hardcoded to
SYNC-equivalent under SETTLE TIME" above, at a call site that fix didn't
reach. `computeTune` re-derives `zetaF`/`zetaR` from `effectiveRHz` (the
post-CO-SOLVE rear Hz) so SYNC/NEUTRAL's "both axles hit the same settle
time/force" guarantee still holds after CO-SOLVE moves the rear Hz away from
what `feelToPhysics` originally solved zetas against. The guard excluded
`dampCharMode==='settle'` entirely, so with CO-SOLVE + SETTLE TIME + SYNC or
NEUTRAL all active together (three independent, freely combinable toggles),
the recompute never ran and the damper split stayed solved against the stale
pre-CO-SOLVE rear Hz. Fixing just the guard wasn't enough on its own: the
recompute anchors to `phys.reboundZeta`, the raw CHARACTER-mode slider value
— under SETTLE TIME the real anchor is `baseZeta` (the settle-target
back-solved value), which `feelToPhysics` computed internally but never
returned.

Fixed by dropping the `dampCharMode!=='settle'` exclusion and returning
`baseZeta` from `feelToPhysics` so the recompute can anchor to it instead of
`reboundZeta` (this is a no-op outside SETTLE TIME, where `baseZeta` already
equals `reboundZeta`). Verified numerically in physical-unit mode (no click
quantisation to obscure the result): with CO-SOLVE + SETTLE TIME + SYNC,
front and rear settle times now match to floating-point precision after the
fix, versus a ~25% mismatch before it.

## Fixed — inverse FLAT RIDE (rear→front) kept the doubled traverse-time offset (resolved)

A second, missed instance of "FLAT RIDE offset was doubled" above. That fix
corrected `flatRideRearHz` and `flatRideSharedHz`, but `feelToPhysics` has a
third, mirror-image path — Ride Reference = REAR under FLAT RIDE, which
solves front Hz *from* the user's rear-Hz target — that still divided by
`2*(wheelbase/speed)` instead of the single traverse time `t`. Anyone using
Ride Reference REAR (rather than the default FRONT) got the same class of
error the original fix was meant to eliminate everywhere: at the default
chassis, rearHz=2.0 Hz, 70 mph, the buggy formula solved front Hz to 1.487
instead of the correct 1.706 (~15% off).

Fixed by removing the `2*` so this path mirrors the other two. Verified
numerically against the corrected `flatRideRearHz`/`flatRideSharedHz` math.

## Fixed — CO-SOLVE's Hz-slider pre-inversion ignored Auto Spring Share (resolved)

A gap in the same feature as "CO-SOLVE Auto Spring Share pinned at 100%..."
above. When Ride Reference is REAR or SHARED under CO-SOLVE, `feelToPhysics`
has to pre-invert the Hz slider (the user is setting the rear/shared target,
but the solver works front→rear) through a spring-share ratio `Kcs`. That
inversion assumed a fixed `S=50%`, while `computeTune`'s Auto Spring Share
(the default) resolves the real `S` via a 12-step binary search that
generally lands elsewhere — so the Hz value that comes back out of the full
solve didn't match what the user set on the slider (measured ~4%, ~0.08 Hz,
in a representative case). The analogous MECH-mode solver already runs a
2-pass fixed-point loop specifically to avoid this kind of mismatch; CO-SOLVE
had no equivalent.

Fixed by factoring the Auto Spring Share search out of `computeTune` into a
shared `resolveCoSolveSpringShare` helper, called from both `computeTune`
(unchanged behaviour) and `feelToPhysics`'s pre-inversion via a 2-pass fixed
point on the estimated front Hz — the same pattern MECH mode uses for its
own auto-share estimate. Guarantees both call sites converge on the same
`S` instead of drifting independently. Verified: the manual-share path
(`springShareAuto:false`) still solves the rear Hz to the exact slider
target; the auto-share path now converges to within the 2-pass
approximation instead of the previous ~4% miss.

## Fixed — LOAD CODE for CHASSIS reset the locally-calibrated ride-height CG fields (resolved)

`useRideHeightCG`/`rideHeightF`/`rideHeightR` are deliberately excluded from
the share codec (see [CODEC.md](CODEC.md)) so they stay locally remembered
per the note there. But the LOAD CODE handler applied the decoded chassis as
`setCh({...DEF_CH,...ic})` — defaults overlaid only by the codec's fields —
rather than merging over the *current* chassis state, so loading any share
code that included CHASSIS data silently reset the user's ride-height CG
calibration back to `DEF_CH`'s defaults (`useRideHeightCG:false`,
`rideHeightF:0.13`, `rideHeightR:0.12`) with no warning.

Fixed by merging over the current chassis instead of the defaults
(`{...DEF_CH,...prev,...ic}`) — the decoded fields still win where the codec
carries them, but anything absent from the codec (ride-height CG, and any
future local-only chassis field) now survives a code load unchanged.

## Fixed — restoring a v2 backup file could produce duplicate garage entry ids (resolved)

`unifyLegacy` (the legacy v1 backup/migration path) explicitly dedups entry
ids against a running `used` Set before they enter the garage list, with a
comment noting duplicate ids are a "silent render corruption" hazard (the
garage list keys `<EntryCard>` by `id`). The v2 restore path never got the
same treatment — it applied `parseBackup`'s output straight into `entries`
with no id check, so re-importing a previously-exported v2 file (or merging
two export files) whose entries shared ids with entries already in the
garage produced duplicate React keys.

Fixed by dedup'ing incoming ids against the ids being kept at the RESTORE
button handler, using the same bump-on-collision approach as
`unifyLegacy`. v2 entries carry explicit `createdAt`/`updatedAt` (unlike
legacy ones, which use `id` as a timestamp fallback), so bumping `id` alone
is safe here and doesn't disturb sort order.

## Fixed — PRO-only MAN ARB clicks and MANUAL diff mode survived a downgrade to BEG/INT (resolved)

Two related tier-gating gaps found together, both missing from the
"BEG/INT: fall back to simple modes if switching down from PRO" effect that
already resets `arbBalMode`/`rearHzMode`:

1. **ARB Stiffness Mode MAN** (direct front/rear click entry) is a separate
   PRO-only control from `arbBalMode` — its fields render on
   `fe.arbMode==='man'` alone, with no `uiMode==='pro'` check, and nothing
   reset `arbMode` on downgrade. A user who enabled MAN mode on PRO kept
   full editable access to it after dropping to INT.
2. **MANUAL differential mode** (`dr.diffManual`) and its AUTO/MANUAL toggle
   are both PRO-gated, but nothing reset `diffManual` on downgrade either —
   so a user who set MANUAL on PRO and downgraded got a completely blank
   DRIVETRAIN diff section: the AUTO block stayed hidden (`diffManual` still
   true) and the MANUAL block plus the toggle to get back to AUTO were both
   gated behind PRO, with no way back short of returning to PRO.

Fixed by extending the same downgrade effect to also reset `arbMode` to
`'auto'` and `dr.diffManual` to `false` when leaving PRO tier.

## Fixed — garage sort comparator called `Date.now()` fresh on every comparison (resolved)

`stampOf()` falls back to `Date.now()` for entries with no
`updatedAt`/`createdAt` (hand-edited or corrupted entries), and the garage
list's `recent`/`oldest`/`kind` sort comparators called it directly inside
the comparator function rather than precomputing it once. Since
`Date.now()` returns a different value on each call, two timestamp-less
entries being compared could get different "now" values on different
invocations during the same sort — an inconsistent comparator, which can
produce unstable ordering.

Fixed by precomputing a `stampOf` value per visible entry once, before
sorting, and having the comparators read from that instead of calling
`stampOf` themselves.

## Fixed — ARB MAN fields could never be omitted from a share code once touched (resolved)

`CODEC_FIELDS` resolves each field's "is this at default, and can it be
omitted" check against `DEF_GROUPS.fe` (`=DEF_FE`), but `DEF_FE` never
defined `arbManF`/`arbManR` (ids 46/47) — their real nominal default of 20
lived only in `sanitizeTune`'s clamp calls. So the codec's default came out
as `undefined`, which a real value can never equal, and `encodeTune` could
never omit these two fields once a user's `fe.arbManF`/`arbManR` became a
concrete number (i.e. the first time MAN mode was ever touched) — even after
setting them back to 20, every future share code still carried them,
bloating the code without changing what it decoded to.

Fixed by adding `arbManF:20,arbManR:20` to `DEF_FE`, matching
`sanitizeTune`'s fallback.

## Fixed — four in-app hint/tutorial strings lagged behind recent behavior changes (resolved)

A full audit of every hint and tutorial step against the live formulas turned
up four places where UI copy still described pre-fix or pre-refactor
behavior:

1. **STANDARD Damping Balance Mode's hint** still described the pre-`daad350`
   mechanism, where the bias slider's own sign picked which axle stayed
   pinned at the base ζ ("front bias: front stays firm, rear softens; rear
   bias: rear stays firm, front softens"). Since `daad350` made the pinned
   axle follow Ride Reference instead, that description is only correct for
   one of the two bias directions under the default (FRONT) Ride Reference,
   and wrong outright under REAR. Fixed by rewriting the hint to describe the
   Ride-Reference-anchored mechanism generically instead of naming a fixed
   front/rear direction.
2. **Three tutorial steps** (PRO's "Welcome — Pro Mode", INT's "Chassis", and
   PRO's "Chassis Geometry") described CG Height Source as something PRO adds
   on top of Intermediate. `23791d3` moved it to INT tier months ago; the
   README's tier table was updated at the time, but these three tutorial
   strings were missed. Fixed by dropping "CG height" from the two "what PRO
   adds" lists (Welcome and Chassis Geometry) and moving the mention into the
   INT step instead, where it's actually new.
3. **The Settle Target hint** referenced "Settle Bias" — the pre-rename name
   for what's now the Damping Bias slider. `settleBias` only exists in
   migration/legacy-read code, so the hint pointed at a control name that no
   longer appears anywhere in the UI. Fixed by updating the hint to say
   "Damping Bias."

Also, PRO's "Mech Balance Target" tutorial step quoted static per-layout
target ranges (e.g. "RWD track: 0.60–0.70") that were never derived from the
app's own math — the actual Balance Guide range comes from a per-chassis,
per-build-type calculation (`_fracMap`, see `docs/PHYSICS.md`) that can land
well outside those numbers for a given car. Not a regression from a specific
commit, just guidance that was never grounded in the calculation it sat next
to. Replaced with a pointer to the Balance Guide itself rather than numbers
that could mislead more than they helped.

## Fixed — TutorialPanel forced "SCROLL FOR MORE" on short steps because the card was too narrow (resolved)

`TutorialPanel`'s card width (`CARD_W`) was a flat 264px on every screen
size, in the app's monospace font. On a wide desktop viewport that's a lot of
unused horizontal room next to the card, but the card itself still wrapped
body text into as many short lines as it would on a phone — so even a
brief, brevity-audited 4-sentence step (e.g. PRO's "Chassis Geometry") could
still overflow its `maxHeight` and trigger the "▼ SCROLL FOR MORE" fade,
purely from wrap count rather than actual length. Fixed by scaling `CARD_W`
with viewport width — `min(380, max(264, innerWidth/zoom * 0.24))` — so it
stays at 264px on mobile (unchanged) but widens on desktop, cutting the
wrapped-line count enough that the same audited-brief copy fits without a
scrollbar.

Separately, the RIGHT-panel branch of `measure()` (targets like the
balance-bar or `zone-output`) always floated the card *above* the target,
sized to whatever room existed above it — even when the target sat high in
the viewport with most of the screen empty below it. Fixed by comparing
`availAbove` vs `availBelow` and floating the card on whichever side has
more room, flipping the arrow to point up when the card lands below its
target. `TutorialPanel`'s arrow renderer gained an `'up'` case alongside the
existing `'left'`/`'down'` ones.

A follow-up screenshot (PRO's "Calibrating Natural Balance" step, with the
BALANCE sidebar section expanded) showed the same symptom survived on the
LEFT-panel branch for a different reason: `top` was pinned to a fixed
`midY-80` offset from the focused zone's vertical centre, not to the card's
actual content height. A tall focused section (spanning from the section
header down through the Balance Guide widget) has its midpoint sitting low
in the viewport, so the card got pinned low too — starved to a short box
even though the rest of the screen above it had nothing in the card's way.
Fixed to match the RIGHT-panel branch's approach: measure the card's real
rendered height (`cardRef`) and centre the card on the target's midpoint
using that actual height, clamped to stay fully on-screen, instead of
deriving position from a fixed offset that had no relationship to how tall
the content actually was.

A second follow-up screenshot (PRO's last step, "Output Panel & Tune Check",
`focus:['output']`) showed the RIGHT-panel branch still had a version of the
same bug: `zone-output` spans nearly the full panel height on that step (the
sidebar is closed for it), so both `availAbove` and `availBelow` are small —
the fix above just made it pick whichever cramped sliver was *larger*, which
still wasn't enough room for that step's five-sentence body and still forced
a scrollbar, while the actual open space (available by centring, same as the
`MIN_USABLE` fallback already did for the fully-symmetric case) sat unused.
Fixed by comparing both sides against the card's own measured natural height
instead of a flat 180px minimum — if neither side can actually fit the
content, centre it (full near-viewport-height budget) rather than hug a side
that's merely the less-cramped of two bad options.

## ARB NEUTRAL gains an EQUAL ROLL method

NEUTRAL's only behaviour was to split the bars *against* the springs until the
balance bar cancelled (`bAb = -bSp`), which on a lopsided spring split pushes
the bars hard the other way. A new **Neutral Method** toggle (`fe.arbNeutralEqual`,
codec id 67, default off = the old CANCEL behaviour so existing codes are
unchanged) adds **EQUAL ROLL**: the ARB budget is split in the springs' own
proportion, `rF = rsSpR/rsSp` (+ ARB Bias × 0.01), so `rsAbF/rsSpF = rsAbR/rsSpR`
and each axle's bar carries the same share of that axle's roll stiffness. The
bars then stiffen roll without moving the springs' balance. No budget expansion
is needed. The ARB readout shows each axle's ARB roll %.

## ARB AUTO share formula consolidated into `autoArbShare`

ARB Stiffness Mode AUTO's bar share (`clamp(5, 50, 7 × spring-only roll°) / 100`)
was written out four times: twice in `feelToPhysics`'s MECH pre-inversion, once in
`resolveCoSolveSpringShare`'s spring-share search and once in `computeTune`. Each
copy has to agree with `computeTune`, or the Hz a solver chose would assume a
different ARB share from the one the tune actually applies. All four now call one
module-level `autoArbShare(springRollDeg)`. No output changes. The 7 %/° slope and
the 5–50 % clamp are still uncalibrated round numbers.

## Shared physics helpers replace repeated inline formulas

Three formulas were written out inline across `feelToPhysics`,
`resolveCoSolveSpringShare`, `computeTune` and the UI's chassis analysis. Each now
has one definition:

- `axleRollStiffness(hz, mass, track)`: `(2πf)²·m·t²/2`, one axle's spring roll
  stiffness.
- `rollMomentOf(ch)`: roll moment at 1 g.
- `tyreWidths(ch)` / `tireCorrOf(ch)`: tyre section widths with the 265 mm
  fallback, and the tyre-width mech-balance correction.

No output changes: `feelToPhysics` + `computeTune` gave identical results before
and after across every ARB mode, balance mode, game and several chassis, and the
rendered page text matched. The measured-balance offset
(`naturalMechBalanceOf(ch) − geometric estimate`) was deliberately left inline.
Each site computes its geometric estimate a different way (`A/(1+A)` against
`r/(f+r)`), so one helper would change the floating-point results, and wrapping
only the subtraction would add nothing.

## `feelToPhysics`'s two MECH blocks share `mechSpringSplit`

Rear Hz Mode MECH (outside CO-SOLVE) had two near-copies of about 60 lines each:
one for the SHARED ride reference (average Hz) and one for FRONT/REAR (a fixed
reference axle). They differed only in which front/rear Hz they assumed while
estimating AUTO's ARB share, and in how they turned the final ratio into Hz. The
common part (converting the target to a physical rsBalance, the ARB-share dilution
with its two-pass AUTO estimate, and the resulting Hz ratio) is now
`mechSpringSplit(ch, fe, arbBalModeEarly, hzPairFor)`. Each caller passes its own
Hz estimate through `hzPairFor`. MAN ARB's closed-form solves stay with the
callers, because the two paths solve different equations.

No output changes: identical `feelToPhysics` + `computeTune` results across
145,152 combinations, including every Rear Hz Mode × Ride Reference × ARB mode ×
balance mode.

## One `hasBalTargetSolve`, and a second Balance Target default removed

"Is anything solving toward the Balance Target?" was written inline three times —
once in the chassis recommendations off `feEffective`, twice in the Balance Target
panel off `fe`, with the `arbBalMode` default spelled out in some copies but not
others. HISTORY already records a fix to this predicate's MAN-ARB exception that
reached only some copies. It is now `hasBalTargetSolve(fe)`, verified to agree with
all three originals across every arbMode × arbBalMode × rearHzMode combination,
undefined included.

The chassis recommendations also fell back to `arbBalTarget ?? 0.55` where every
solver falls back to `MECH_BALANCE_TARGET` (0.60). `resolveFeEffective` always
resolves `arbBalTarget` to a number, so the branch is unreachable and nothing
changes today; it now names the same constant so a future caller passing a raw
`fe` cannot aim the recommendations at a different balance from the solve.

Also mechanical, no behaviour change: `clampHz` replaces 15 inline
`Math.max(HZ_MIN,Math.min(HZ_MAX,…))` clamps, and `App` reads `arbBalMode` once
instead of repeating `fe.arbBalMode??'weight'` 25 times.

## `clampBalTarget`, and three more per-scope mode locals

Mechanical, no behaviour change: `clampBalTarget` replaces the five inline
`Math.max(0.20,Math.min(0.90,…))` Balance Target clamps (`sanitizeTune` still
clamps the stored *delta* against its own shifted band, so it is not one of them),
and `App` reads `rearHzMode` and `dampingMode` once each instead of repeating
their defaults 9 and 4 times. Sites reading a different object — `p.` inside state
updaters, `physics.dampingMode`, a garage entry's `e.fe` — keep their own
defaults.

Worth recording for the next mechanical rename: replacing `(fe.rearHzMode??'flatRide')`
by text produced `returnrearHzMode` at one site where the expression followed
`return` with no space. Every Node suite still passed — they exercise the physics
entry points, not JSX — and the app failed to load in the browser. Text-level
edits inside the JSX need a browser load, not just green tests.

## Damper mode locals hoisted to `App`

The last of the per-scope mode locals: `App` reads `dampCharMode` and
`dampBalMode` once instead of repeating `fe.dampCharMode??'zeta'` (4 sites) and
`fe.dampBalMode??'standard'` (3). The damping-bias hint block kept its own copies
under the shorter names `charMode`/`balMode`; it now uses the hoisted ones.
Mechanical, no behaviour change.

## ARB Motion Ratio F / R

BEAMNG's anti-roll output read ~4–6× soft because `arbOut` inverted
`rs = k·track²/2`, which assumes the bar acts at the wheels; a real drop link
attaches inboard, so the N/m needed is larger by `(track/arm)²`. KNOWN_ISSUES had
the research and a specified-but-unimplemented fix. It is now
`ch.arbMotionRatioF`/`arbMotionRatioR` (PRO CHASSIS, physical modes only,
0.20–1.50, default 1.0, codec ids 68/69), applied as `k = 2·rs/(track·mr)²` through
the existing `mrDiv`.

Display-only, exactly like the spring motion ratio: `computeTune` never reads it,
so Hz, roll stiffness, mech balance and the handling-balance figures do not move.
Verified — solver output identical across 145,152 mode combinations, and the ARB
rows' "% roll" / "% ARB" metas unchanged while the printed N/m moved.

Applied at all three N/m ↔ roll-stiffness boundaries, which must agree or a value
will not round-trip: `arbOut`, MAN-mode entry, and the TUNE CHECK import. Display
and entry were checked to invert each other exactly across track widths, ratios and
rates — the asymmetry that caused a real bug during the spring motion-ratio work.

The amber "reads soft" caveat under the ARB rows and on the suspension cards now
shows only while both ratios are 1.0, and names the input rather than telling the
user to scale by hand. The default stays 1.0: the app still ships the unscaled
number rather than inventing a multiplier from one sampled vehicle.

The research behind it, moved here from KNOWN_ISSUES. On the default chassis the output was about 10,300 / 9,800 N/m front and
rear; a stock vehicle's own defaults were 40,000 / 60,000. Three causes were considered:

**Cause 1: `ARB_RS_SCALE` doesn't transfer from Forza — ELIMINATED**

Verified in `index.html`: under `physUnits`, `clk` is `rs => Math.max(0, rs)`. The
constant is not in the path at all. Every reachable physical-mode budget is
physics-derived — ROLL inverts roll moment / target angle, AUTO and SHARE take a
fraction of the *spring* roll stiffness (`rsSp * share/(1-share)`). The only
`ARB_RS_SCALE` budget path is BASIC, which is hidden in physical modes. The Forza
click constant cannot be causing this.

**Cause 2: The rate is specified at the bar, not at the wheel — CONFIRMED, this is the cause**

- BeamNG's docs define `torsionbars` `spring` as **N·m/rad** (torsional) and name
  sway bars as their use case — but the vehicle's tuning slider reads **N/m**, a
  *linear* rate, so that vehicle drives a linear beam rather than a torsionbar.
- The BeamNG forum states the relationship directly: *"the stiffness you get would
  equal the beamSpring you put in multiplied by length of the arm to the power of
  2"* — so the N/m figure is at the bar's own lever and reaches roll stiffness via
  **arm²**.
- The same thread warns *"the motion ratio… definitely means that you shouldn't use
  real life values"* — the identical caveat that motivated the spring/damper Motion
  Ratio input already in the app.

`arbOut`'s `k = 2·rs/track²` assumes the bar's lever arm **is the full track**, i.e.
that the bar acts at the wheels. Any real anti-roll bar attaches inboard on the
control arm, so its arm is shorter and the N/m needed is larger by `(track/arm)²`.
The observed 4–6× implies an arm ratio of ~2.0–2.4×; on a 1.55 m track that puts the
effective arm at roughly 0.63–0.78 m, entirely ordinary drop-link geometry.

**Cause 3: The test vehicle just runs stiff bars — WEAKENED**

The gap is systematic across *both* axles rather than one-off, and its magnitude
matches ordinary geometry rather than an outlier setup. Not excluded on a single
vehicle, but no longer the leading explanation.

## Changed — glossary trimmed of duplicated detail

A bloat pass on `GLOSSARY`. The ζ entry no longer repeats Butterworth's 59/70/100%
comparison; Butterworth itself is condensed. Damping Balance Mode drops its REBOUND
MODE aside. FLAT RIDE + TIME SYNC keeps its claim but not the evidence, which lives
in [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Mech Balance defers the tyre-flex detail to
Tyre Compliance. Response no longer lists its weights, which the bar's own breakdown
shows and which would drift. No term removed.

Intermediate's "Key Terms — Frequency & Damping" step is cut to one line per term.
The ζ entry drops the Butterworth default and its overshoot figure; the glossary
still carries both.

## Fixed — footer MECH BALANCE strip coloured its offset backwards

The PRO footer's MECH BALANCE strip showed a rear-biased CUR offset in blue and a
front-biased one in amber, the reverse of the Balance Guide. It now uses the guide's
colours: orange toward oversteer, blue toward understeer, grey near NAT, green for
TGT, and a grey NAT tick.
