# SUSP.OS — Hints

Every ⓘ hint in the app, and the always-visible help text around the controls,
word for word. Use it to review the wording in one place, check that a hint still agrees
with the math, or find which hint mentions something.

The code is the source of truth. `tests-docs.js` checks this file against
`index.html` in both directions: every piece of hint text in the code must be quoted
here, and every quote here must still be in the code. A reworded, added or removed
hint fails the run until this file is updated. It checks that the words match, not
that they are right: [FORMULAS.md](FORMULAS.md) and [SLIDERS.md](SLIDERS.md) are the
ground truth for what a control actually does, and hint text has contradicted the
math before.

## Reading this file

- **What's here.** Every ⓘ popover (the `Hint` component, and every `hint=` prop on
  `Field`, `FeelSlider`, `Toggle`, `Card`, `VisTrack`, `BiasSeg`, `DirSeg`), plus the
  inline guidance: the Handling Balance and RESPONSE correction tips, the SHARE
  dialog's per-mode description, the BeamNG ARB
  caveat, and the FIT? badge's detail sentences.
- **Hints are short; the depth is in the glossary.** A hint says what the control
  is and which way it pushes, then ends with a `TERMS: … ›` link to its `GLOSSARY`
  entry (the `term` / `hintTerm` prop, or a `TermLink` after a tip or footer). The
  link's label is rendered from the glossary, so it is not hint text and is not
  quoted here.
- **What's not.** Warnings and status messages the app raises about a tune (an
  unreachable target, a clamp, a game limit) are output, not guidance. The TERMS
  glossary itself lives in `GLOSSARY` and has its own modal; each entry's one-line
  summary is in `GLOSSARY_SUM` beside it (see [CODE_MAP.md](CODE_MAP.md#glossary-and-hints)).
  Tutorial text is in
  [TUTORIALS.md](TUTORIALS.md#step-text).
- **Format.** Each entry names the control, then gives its text as a `>` quote. Only
  UI text goes in quotes. `{…}` stands for a value filled in live. A hint that
  changes with layout, tier, game mode or another control's setting gets one quote
  per variant, each labelled. A sentence that's only added under some condition is
  quoted on its own after the base text.
- **Game mode.** "Forza" means a clicks-based game mode, "BeamNG" a physical-unit
  one (`physMode`: N/m and N/m/s output). The results panel renders one card set or
  the other, never both, so each card's text carries no branch for the other mode.
- **Copied exactly, typos and all.** A wording bug is quoted as the app shows it,
  and recorded in [KNOWN_ISSUES.md](KNOWN_ISSUES.md) until it's fixed.

---

## Mode guide (BEG / INT / PRO)

Under every mode selector, one muted line for the choice picked says what that mode is *for* (the
ⓘ beside the label keeps how it works), and a `COMPARE ▸` toggle under it opens inline and stays
open until closed. It holds a side-by-side table, WHAT THIS DECIDES, PICK THIS FIRST (why the mode comes before the slider
under it), and one row per option, shut at first, that opens its text: Pick this if, Feels like, Typical use,
Don't use when, and Watch out where there is one. It explains the modes and never ranks them or quotes the tune: the choice is the
user's. It lists only the options the selector offers in
this tier and game; the selected one reads `· selected`, the default `(default)`, a PRO-only one
`(PRO)`. In INT, a selector with a PRO-only choice ends with a line naming what PRO adds. `OptionSeg`
draws line and toggle (`GuideLine`) from `MODE_GUIDE`, keyed by the control's layout id; the
layout's MODE NOTES switch hides them all (see the Layout panel below). Chassis Layout (FWD / RWD /
AWD) is the one selector without them.

Balance Mode's line follows the Split Direction or Neutral Method under it: WEIGHT · SAME or
WEIGHT · OPPOSITE, NEUTRAL · CANCEL or NEUTRAL · EQUAL ROLL. The tables are plain markdown tables, not quotes (a quote must match
the source as one run of text); `tests/tests-docs.js` checks them, and every quote below, against
`MODE_GUIDE` directly.

### BUILD → Build Type (and BEG's Build)

`build.type`. The line under the selector, for the option picked:

STREET (default):

> Road and mixed use. Forgiving diff and brakes, mild camber. Pair with ★ STREET for springs and dampers.

TRACK:

> Road cars on a circuit. More camber and caster than STREET, more lock on power, brakes a little forward.

RACE:

> Race cars on slicks and aero. The most camber of the grip builds; diff and brakes as TRACK.

DRIFT:

> Sustained slides. Rear diff near full lock on and off throttle, the most camber, brakes moved back.

RALLY:

> Loose and mixed surfaces. Softer diff, moderate camber, a calmer balance band.

OFFROAD:

> Rough ground and jumps. The softest diff, little camber, the most stable balance band.

DRAG:

> Straight-line launches. Hard lock on power, none off it, near-zero camber, the most rear brake.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> What the car is for: an input to AUTO, like Layout. The build sets the starting points AUTO works from for the differential's locks and the brake balance, and in PRO the Balance Guide's RANGE band. It also suggests an alignment, which the button on the ALIGNMENT card applies; each output card names the build where it acts. It reaches springs and bars only through RANGE: with Balance Target RANGE and a mode that solves to it, the build's band is the target. Otherwise springs, dampers and bars come from your settings, or from the ★ preset for the build, under FACTORY in the garage. In INT and PRO a ◆ on a mode selector marks the option that suits the build, with why in COMPARE; it never switches the mode.

Under PICK THIS FIRST:

> Pick the build first. It puts the diff and brakes near where the car wants them, and keeps them there when you change the car; its alignment is one tap on the ALIGNMENT card. The ALIGNMENT sliders, EXIT, ENTRY and Brake Bias are for the last few clicks. If you find yourself pushing one of them to its end, the build is probably wrong for how you drive the car.

The table (rows for the options the selector offers):

| Build | Camber | RWD lock on / off | Brakes | Diff fitted |
|---|---|---|---|---|
| STREET | −1.0° | 28 / 15% | no offset | SPORT |
| TRACK | −1.5° | 35 / 12% | 3 pts forward | RACE |
| RACE | −2.0° | 35 / 12% | 3 pts forward | RACE |
| DRIFT | −2.5° | 100 / 90% | 5 pts back | DRIFT |
| RALLY | −0.8° | 25 / 8% | no offset | RALLY |
| OFFROAD | −0.3° | 18 / 5% | 3 pts back | OFFROAD |
| DRAG | −0.2° | 65 / 0% | 8 pts back | RACE |

Under the table:

> Camber is what the build suggests, before roll is added, once applied from the ALIGNMENT card; locks are before EXIT and ENTRY move them.

**STREET** in COMPARE:

Pick this if:

> the car is driven on the road, in mixed events, or you don't know yet.

Feels like:

> the forgiving one. The diff lets the inside wheel spin a little before it locks, so the tail steps out slowly on power and lifting mid-corner tucks the nose in gently rather than swinging the rear. The mild camber gives a little less mid-corner grip than TRACK but stops straighter under heavy braking.

Typical use:

> road cars in Horizon's road races and open-world driving; touge; a first tune on any car.

Don't use when:

> the car lives on a circuit (TRACK, or RACE on slicks), it is meant to slide (DRIFT), or the road is gravel or dirt (RALLY).

**TRACK** in COMPARE:

Pick this if:

> a road car on a circuit: sticky road tyres, kerbs, fast corners.

Feels like:

> sharper than STREET. The extra camber keeps the outside front tyre flatter, so the car bites harder in the middle of a long corner; more caster makes the steering heavier and quicker to self-centre. More lock on power drives the car out of the corner harder, but too much throttle too early steps the tail out. Brakes 3 points forward make trail-braking steadier.

Typical use:

> Forza Motorsport and Horizon circuit races in road-car classes; BeamNG track days.

Don't use when:

> the car is a race car on slicks (RACE), the road is bumpy or loose (the camber and lock cost grip there), or you want the car to slide (DRIFT).

**RACE** in COMPARE:

Pick this if:

> a race car: slicks, aero, a motorsport chassis.

Feels like:

> TRACK with more camber. The outside tyres stay flat at the high cornering loads slicks and downforce reach, so the car carries more speed through the middle of the corner; the price is a little more distance in a straight-line stop and less grip on a bumpy braking zone.

Typical use:

> GT, touring car and prototype classes; Forza Motorsport's race-car classes.

Don't use when:

> the car is on road tyres (TRACK), or it is driven on the street.

**DRIFT** in COMPARE:

Pick this if:

> you want the car to slide on purpose and hold the angle.

Feels like:

> the rear wheels are locked together on and off throttle, so the tail breaks loose on power and stays out, and lifting doesn't snap it straight. The most camber keeps the front biting at big steering angles, and brakes 5 points back let a dab of brake swing the rear. It is hard work in a straight race: every exit wants to slide.

Typical use:

> drift zones and events, tandem runs, sideways fun on RWD and AWD cars.

Don't use when:

> racing for time (the locked rear costs traction on exit), and FWD cars, which have no driven rear to lock.

**RALLY** in COMPARE:

Pick this if:

> the car runs on gravel, dirt or snow, with some tarmac.

Feels like:

> the diff locks less, so one wheel can spin over a loose patch without pulling the car sideways. Moderate camber keeps the whole tread on a surface that moves under it. In PRO the Balance Guide aims a little toward understeer, so the car stays calm over crests and on landing.

Typical use:

> rally stages, Horizon's dirt and cross-country races with roads, mixed-surface events.

Don't use when:

> pure tarmac (STREET or TRACK grip more), and big jumps and rough ground (OFFROAD).

**OFFROAD** in COMPARE:

Pick this if:

> rough ground, rocks and jumps: trucks, buggies, crawlers.

Feels like:

> the softest diff lets each wheel find grip on its own over ruts and rocks. Little camber, because long suspension travel moves the camber a long way anyway. Brakes sit 3 points back, and in PRO the Balance Guide aims furthest toward understeer, so the car lands straight and stays put on off-camber ground.

Typical use:

> Horizon cross-country, trucks and buggies, BeamNG trails and crawling.

Don't use when:

> corners taken at grip on a road (RALLY or STREET), and smooth tarmac.

**DRAG** in COMPARE:

Pick this if:

> straight-line launches and quarter-mile runs.

Feels like:

> hard lock on power puts both driven wheels down together off the line; no lock off throttle, so the car doesn't twitch when you lift at the end. Near-zero camber puts the whole tread flat for the launch. It turns lazily, and the most rear brake can make it nervous if you brake into a corner.

Typical use:

> drag races and top-speed runs.

Don't use when:

> any race with corners.

### ANTI-ROLL BARS → Stiffness Mode

`arb.mode`. The line under the selector, for the option picked:

AUTO (default):

> Pick this if you're starting out: the bars follow the chassis and the springs, so they stay sensible as you change things.

BASIC:

> Pick this if you tune the bars by feel in clicks and want them to stay where you put them.

ROLL °:

> Pick this if you know how far the body should lean: the bars are sized to hold that angle.

SHARE %:

> Pick this if the bars should carry a set share of the roll stiffness, scaling with the springs.

1-WHEEL %:

> Pick this if bumps are the problem: the bars are capped by how much they stiffen a one-wheel hit.

MAN:

> Pick this if you already know the bars you want: type front and rear, and nothing sizes or splits them.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How much bar the car has in total, and what that total follows when the rest of the tune changes. Balance Mode, below, splits the total front to rear; Stiffness Mode never moves the balance.

Under PICK THIS FIRST:

> Pick the mode for what you want kept. Each holds something different as you change the springs or the car: AUTO a roll that follows the chassis, BASIC a click level, ROLL ° a lean angle, SHARE % a share of the roll stiffness, 1-WHEEL % a bump feel. The slider under the mode only sets its level. If you keep re-setting that slider every time the springs change, another mode holds what you want by itself.

The table (rows for the options the selector offers):

| Mode | You set | When the springs get stiffer | Best when |
|---|---|---|---|
| AUTO | an offset from the chassis's natural roll | the bars get softer | a first tune; springs still changing |
| BASIC | one level, by clicks | the bars stay put | tuning by feel in Forza |
| ROLL ° | a lean angle at 1 g | the bars get softer, holding the angle | you know the lean you want |
| SHARE % | the bars' share of roll stiffness | the bars get stiffer with them | circuit tunes that scale together |
| 1-WHEEL % | a cap on one-wheel bump stiffness | the bars may grow, within the cap | rough roads, gravel, off-road |
| MAN | front and rear bars, typed | nothing follows | copying a known tune |

**AUTO** in COMPARE:

Pick this if:

> you have no roll or share figure in mind, or the springs are still changing.

Feels like:

> the car leans about as much as its chassis naturally would, met halfway by your springs. Soft springs get help from the bars, so a soft car doesn't wallow; stiff springs get softer bars, so each wheel still rides a bump on its own. At 2.5 Hz or stiffer, AUTO gives almost no bar until AUTO Offset asks for more.

Typical use:

> the first stop on every build; STREET, RALLY and OFFROAD tunes, where softer bars on stiffer springs is what you want.

Don't use when:

> a stiff circuit car that needs its bars for crisp turn-in: AUTO leaves them near the floor. Move AUTO Offset toward more bar, or use SHARE %.

**BASIC** in COMPARE:

Pick this if:

> you want one dial for overall bar stiffness, in Forza, without a target behind it.

Feels like:

> the bars hold their clicks whatever the springs do. Raise the level and the car leans less and turns in quicker, at the cost of a harsher ride over one-wheel bumps and kerbs; lower it and the car leans more and soaks bumps up. 0% is about 1 click, 100% the game's limit.

Typical use:

> Forza tunes set by feel; matching a click level you already know works.

Don't use when:

> the springs are still changing (stiffer springs with the same bars feel softer in roll), and BeamNG, which has no click range (BASIC is hidden there).

**ROLL °** in COMPARE:

Pick this if:

> you have a body-roll target, or want two cars to lean the same.

Feels like:

> the lean you set is the lean you get at 1 g. Around 0.5–1° the car is flat and quick to change direction, like a race car; 3–5° it rolls and lets the suspension work over rough ground. Change the springs and the bars change to keep the angle.

Typical use:

> TRACK and RACE cars flattened to a figure; RALLY and OFFROAD set to a looser lean; comparing setups at equal roll.

Don't use when:

> a target softer than the springs alone already give: the bars drop to their floor and ARB Bias has nothing to move. A very low target on soft springs drives the bars to their limit.

**SHARE %** in COMPARE:

Pick this if:

> you want bars and springs to keep the same proportion as you retune.

Feels like:

> stiffer springs get stiffer bars. A higher share moves load across the car faster: crisper turn-in and a flatter car, but more skittish over one-wheel bumps and kerbs, where the bar ties the wheels together. A lower share lets the springs do the work: softer over bumps, slower to settle into a corner.

Typical use:

> TRACK and RACE tunes where bars and springs rise together; the factory builds, which compile to it.

Don't use when:

> rough surfaces (1-WHEEL % caps what matters there), and when you don't have a share in mind (AUTO picks one).

**1-WHEEL %** in COMPARE:

Pick this if:

> the car runs over rough ground and you want each wheel to follow it.

Feels like:

> each wheel rides a rut or a rock without dragging the other side with it, and the line under the slider shows the roll that leaves. A low cap is a supple car that leans more; a high one a flatter car that kicks over one-wheel bumps. Under MECH and CO-SOLVE the cap holds even when the target wants more bar.

Typical use:

> RALLY and OFFROAD (5–10%), bumpy STREET roads; tarmac up to about 30%.

Don't use when:

> smooth circuits, where roll control matters more than bumps (ROLL ° or SHARE %).

**MAN** in COMPARE:

Pick this if:

> you're copying a tune or the game's own setup, bar for bar.

Feels like:

> exactly what you type. Nothing follows: change the springs, the weight or the car and the bars stay where they are, and Balance Mode and ARB Bias disappear because there is nothing left for them to split.

Typical use:

> copying a known tune; checking what a particular pair of bars does.

Don't use when:

> you'll keep changing the springs or the car, or you want the app to balance the bars for you.

### ANTI-ROLL BARS → Balance Mode

`arb.balMode`. The line under the selector, for the option picked:

WEIGHT · SAME (default):

> Pick this if you've only entered weight and front bias, or you want the car's own character kept, just sharper.

WEIGHT · OPPOSITE:

> Pick this if the car's weight is the problem: a nose-heavy car that won't turn, or a tail-heavy one that steps out.

NEUTRAL · CANCEL:

> Pick this if you set the springs for ride and want the bars to undo the push or pull the springs add.

NEUTRAL · EQUAL ROLL:

> Pick this if you like the balance your springs give and only want the car flatter.

CHASSIS (PRO):

> Pick this if you've entered real wheelbase and track widths, or taken a MEASURE NAT BAL reading.

MECH (PRO):

> Pick this if you have a specific Mech Balance number and want the bars alone to hit it.

CO-SOLVE (PRO):

> Pick this if MECH runs out of bar to reach your target, or you'd rather share the change with the rear springs.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Your bars resist body roll. How their stiffness is split front to rear decides which end of the car gives up first in the middle of a corner. Balance Mode picks where that split starts; ARB Bias only trims from there.

Under PICK THIS FIRST:

> The right mode puts the car near the balance you want before you touch a slider, and keeps the tune behaving the same when you load it on another car. ARB Bias is for the last few clicks. If you find yourself dragging it past halfway, the mode is probably wrong for this car, and the slider can't fix that: under WEIGHT it only reaches 20 points of split either way.

The table (rows for the options the selector offers):

| Mode | The split starts from | It knows about | Best when |
|---|---|---|---|
| WEIGHT · SAME | the weight split | weight only | nothing measured yet; you like the car as it is |
| WEIGHT · OPPOSITE | the weight split, mirrored | weight only | the car's weight is what you're fighting |
| NEUTRAL · CANCEL | the point where bars undo the springs | your springs | springs chosen for ride, bars for balance |
| NEUTRAL · EQUAL ROLL | the springs' own split | your springs | the springs' balance is already right |
| CHASSIS | the car's natural balance | geometry, or your NAT BAL reading | the car is measured |
| MECH | your Mech Balance Target | the target | you have a number to hit, springs stay put |
| CO-SOLVE | your Mech Balance Target | the target, and moves rear springs | the target is too far for bars alone |

**WEIGHT · SAME** in COMPARE:

Pick this if:

> you've only entered weight and front bias, or the car already feels right and you want it rolling less, not behaving differently.

Feels like:

> the car keeps the balance it was born with, just with less lean. A nose-heavy car still runs wide in long corners: past the apex you're adding steering lock while the car drifts to the outside. A mid- or rear-engined car stays eager to rotate: lifting mid-corner tightens the line quickly. WEIGHT ignores the springs, so a stiffer rear spring (Rear/Front Multiplier above 1) adds its own looseness on top.

Typical use:

> the first stop on any build. STREET and RALLY front-engined cars, where a mild push is a useful safety margin. Any car you already enjoy.

Don't use when:

> the car's natural lean is the complaint, such as a FWD hatch that pushes in every corner, or a mid-engined car that snaps when you lift. SAME keeps that lean. Use OPPOSITE instead of pulling ARB Bias to its end.

**WEIGHT · OPPOSITE** in COMPARE:

Pick this if:

> the car's weight distribution is what you're fighting.

Feels like:

> the bars lean against the heavy end. On a front-heavy car (FWD hatch, front-engined GT) the rear bar becomes the stiffer one: through a long corner the front holds its line instead of washing wide, and lifting off tucks the nose toward the apex. On exit the inside rear wheel may lift off the ground; on FWD that's harmless and is the classic hatchback setup. On a rear-heavy car the front bar becomes the stiffer one: turn-in is a touch slower to bite, but the tail no longer steps out when you lift or crest a rise mid-corner.

Typical use:

> FWD hatches and front-engined GT cars on STREET, TRACK and RACE; mid- and rear-engined cars that feel nervous.

Don't use when:

> the car is close to 50/50 (a 55%-front car only goes from 52% to 48% front bar); DRIFT on a rear-heavy car (it fights the rotation you want); a powerful front-engined RWD car, where the stiff rear bar unloads the inside rear on exit so it spins up and steps out on throttle. There, keep OPPOSITE and pull ARB Bias a little left, or add GRIP on the diff's EXIT.

**NEUTRAL · CANCEL** in COMPARE:

Pick this if:

> you chose the springs for how the car rides (a stiffer rear for a level ride over bumps, say) and want the bars to undo the effect that has on balance.

Feels like:

> the springs set how the car rides bumps and pitches under braking, while the bars take the springs' push or pull back out; the Handling Balance bar's springs-and-bars reading lands at zero. It does not correct the car's own weight lean: a nose-heavy car still pushes. To cancel a stiffer rear spring the bars usually end up strongly front-heavy, often 75–85% front, so the front feels stiff over kerbs and one-wheel bumps and the inside front can feel light in tight corners.

Typical use:

> FLAT RIDE or a high Rear/Front Multiplier on STREET comfort tunes; any tune where Ride Balance was set for ride feel rather than handling.

Don't use when:

> the springs are near equal (little to cancel); you want to fix weight lean (use OPPOSITE); RALLY and OFFROAD, where a very stiff front bar makes the front skip over ruts (use the 1-WHEEL stiffness mode to cap the bars).

Watch out:

> ARB Bias reaches 50 points here, from front-only to rear-only bars, so move it a little at a time.

**NEUTRAL · EQUAL ROLL** in COMPARE:

Pick this if:

> the springs already give the balance you like, and you want the car flatter and quicker to respond without changing it.

Feels like:

> less body lean and a crisper response to the first bit of steering, but the same end gives up first as with springs alone. Each axle's bar carries the same share of that axle's roll stiffness, so a one-wheel bump feels alike at both ends.

Typical use:

> TRACK and RACE, once the balance is set with the Rear/Front Multiplier and you only need more roll stiffness.

Don't use when:

> you don't like the springs' balance (this keeps it exactly); a soft STREET tune where you want the bars to change the handling (they won't).

**CHASSIS** in COMPARE:

Pick this if:

> you've entered the real wheelbase and track widths, or taken a MEASURE NAT BAL reading, and want WEIGHT's behaviour from the car's true balance.

Feels like:

> the same as WEIGHT on an ordinary car. It differs where geometry and weight disagree: a wide rear track or wider rear tyres put the centre less loose than WEIGHT would; a narrow rear puts it looser. SAME keeps the car's real character; OPPOSITE counters it.

Typical use:

> any build once the car is measured; cars on staggered tyres or with track-width upgrades.

Don't use when:

> you haven't measured or entered geometry. CHASSIS then guesses from defaults and is no better than WEIGHT, only less honest about it.

**MECH** in COMPARE:

Pick this if:

> you have a specific Mech Balance number, from the Balance Guide, a target mode or another tune, and want the bars alone to hit it while the springs stay as set.

Feels like:

> the balance lands exactly on the target, as Forza's Mech Balance display reads it. The price is bar stiffness: a target far from the car's natural balance can drive one bar to its limit (1 or 65 clicks in Horizon), and that end then crashes over kerbs and one-wheel bumps. There's no ARB Bias: the target is the dial.

Typical use:

> calibrated TRACK and RACE cars; matching a known tune.

Don't use when:

> the car isn't calibrated (the target number means little); the target is far from natural (the bars max out; use CO-SOLVE); loose surfaces, where a maxed bar makes that end skip.

**CO-SOLVE** in COMPARE:

Pick this if:

> MECH can't reach your target with the bars alone, or you'd rather spread the change between the bars and the rear springs.

Feels like:

> the bars move less than under MECH, but the rear spring rate moves too, so the ride changes with it. A stiffer rear is busier over bumps, squats less on throttle, and the inside rear can lift in tight corners (FLAGS warns past ×1.20 rear/front). Spring Share sets how much each side carries.

Typical use:

> RACE cars with targets far from the car's natural balance; any car where MECH reports a bar at its limit.

Don't use when:

> you tuned the rear springs for ride (CO-SOLVE will move them); the car isn't calibrated; RALLY and OFFROAD, where rear spring rate is part of what keeps the car settled on rough ground.

In INT, where the PRO-only choices are missing, a last line:

> PRO adds CHASSIS (WEIGHT from the car's measured balance), MECH and CO-SOLVE (the bars solved to a Mech Balance Target).

### ANTI-ROLL BARS → Split Direction (WEIGHT / CHASSIS)

`arb.splitDir`. The line under the selector, for the option picked:

SAME (default):

> The usual choice: the heavier end gets the stiffer bar, so the car keeps its own balance with less lean.

OPPOSITE:

> To counter a heavy end: the lighter end gets the stiffer bar, leaning against the car's balance.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Under WEIGHT and CHASSIS, which way the bar split leans from the car's balance: with it (SAME) or against it (OPPOSITE). WEIGHT reads that balance from the weight split, CHASSIS from the car's measured natural balance.

Under PICK THIS FIRST:

> This is the bigger of the two moves under WEIGHT and CHASSIS. On a 60%-front car SAME and OPPOSITE sit about 0.04 Mech Balance apart, some 20 steps of ARB Bias, and the gap grows the further the car is from 50/50. Pick the direction first; ARB Bias trims from it.

The table (rows for the options the selector offers):

| Direction | A front-heavy car gets | A rear-heavy car gets | Best when |
|---|---|---|---|
| SAME | the stiffer bar at the front | the stiffer bar at the rear | the car's own balance is what you want |
| OPPOSITE | the stiffer bar at the rear | the stiffer bar at the front | the car's weight is the problem |

**SAME** in COMPARE:

Pick this if:

> the car's balance is fine and you want it flatter, not different.

Feels like:

> nothing about the car's character changes, only how much it leans. A nose-heavy car keeps its gentle push past the apex; a tail-heavy car stays quick to rotate when you lift. The further the car is from 50/50, the more lopsided the bars.

Typical use:

> the first stop on every build; front-engined STREET and RALLY cars, where a little push is a margin.

Don't use when:

> the car's own lean is the complaint, a FWD hatch that pushes everywhere or a mid-engined car that snaps on a lift. Use OPPOSITE rather than dragging ARB Bias to its end.

**OPPOSITE** in COMPARE:

Pick this if:

> the weight distribution is what you're fighting.

Feels like:

> on a front-heavy car the rear bar is stiffer: the front holds its line through long corners and a lift tucks the nose in, though the inside rear can lift on exit. On a rear-heavy car the front bar is stiffer: turn-in bites a touch later, but the tail stays put over a crest or a lift.

Typical use:

> FWD hatches and front-engined GT cars on STREET, TRACK and RACE; nervous mid- and rear-engined cars.

Don't use when:

> the car is near 50/50 (there is little to mirror); DRIFT on a rear-heavy car; a powerful front-engined RWD car, where the stiff rear bar lets the inside rear spin up on exit.

### ANTI-ROLL BARS → Neutral Method (NEUTRAL)

`arb.neutralMethod`. The line under the selector, for the option picked:

CANCEL (default):

> The usual choice: the bars take the springs' push or pull back out, so the springs can be set for ride alone.

EQUAL ROLL:

> To add roll stiffness without moving the balance: each axle's bar carries the same share of its roll stiffness.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Under NEUTRAL, what the bars are split against: the push or pull the springs add to the balance (CANCEL), or the springs' own front-to-rear proportion (EQUAL ROLL).

Under PICK THIS FIRST:

> The two land far apart whenever the springs are unequal: to cancel a stiffer rear spring, CANCEL often puts 75–85% of the bar at the front, where EQUAL ROLL stays at the springs' own split. Pick the method for what the springs are there for; ARB Bias trims from it.

The table (rows for the options the selector offers):

| Method | The bars | The balance | Best when |
|---|---|---|---|
| CANCEL | split against the springs | springs and bars together read zero | springs chosen for ride |
| EQUAL ROLL | split like the springs | the springs' own, kept | the springs' balance is already right |

**CANCEL** in COMPARE:

Pick this if:

> the springs are set for ride (FLAT RIDE, a stiffer rear for a level ride) and the handling is to be set elsewhere.

Feels like:

> the springs decide how the car rides bumps and pitches under braking; the bars undo their effect on balance. The car's own weight lean stays: a nose-heavy car still pushes. With a stiffer rear spring the front bar ends up much the stiffer, so the front feels firm over kerbs and the inside front light in tight corners.

Typical use:

> STREET comfort tunes on FLAT RIDE or a high Rear/Front Multiplier.

Don't use when:

> the springs are near equal (little to cancel); RALLY and OFFROAD, where a very stiff front bar skips over ruts. ARB Bias reaches 50 points here, front-only to rear-only bars, so move it a little at a time.

**EQUAL ROLL** in COMPARE:

Pick this if:

> the springs give the balance you like and you only want the car flatter.

Feels like:

> less lean and a crisper first bit of steering, with the same end giving up first as on springs alone. A one-wheel bump feels alike at both ends.

Typical use:

> TRACK and RACE, once the balance is set with the Rear/Front Multiplier.

Don't use when:

> you don't like the springs' balance (this keeps it exactly), or you want the bars to change the handling.

### CHASSIS → CG Height Source

`chassis.cgSource`. The line under the selector, for the option picked:

RIDE HEIGHT (default):

> The default: CG height estimated from your ride heights and tyre size.

MANUAL:

> For a measured CG height (the BeamNG helper's, or your own): type it in. Ride heights still count.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Where the centre-of-gravity height comes from. CG height sets how much weight moves under braking, power and cornering, so it feeds the brake recommendation, the body roll and the bars sized from it.

Under PICK THIS FIRST:

> The estimate follows the ride heights, so lowering the car lowers the CG and everything that reads it. A typed CG stays put. Pick the source you trust more; the ride heights count either way.

The table (rows for the options the selector offers):

| Source | CG height | When you lower the car | Best when |
|---|---|---|---|
| RIDE HEIGHT | estimated from ride heights and tyres | the CG drops with it | there is no measured figure |
| MANUAL | typed, or the BeamNG helper's | the CG stays | you have a measured CG |

**RIDE HEIGHT** in COMPARE:

Pick this if:

> you have no measured CG and both ride heights are entered.

Feels like:

> the CG moves with the car. Lower it and weight transfer falls: the recommended brake bias moves back and the car rolls less, so the bars sized from the roll follow. It is a rough estimate, since engine position and body height aren't inputs, but it beats a guess.

Typical use:

> every Forza car, and BeamNG cars without a measurement.

Don't use when:

> you have a measured CG (MANUAL), or no ride heights entered (it is greyed until they are).

**MANUAL** in COMPARE:

Pick this if:

> you have a measured CG height, from the BeamNG helper or your own.

Feels like:

> the CG you type stays put while the ride heights change, so lowering the car no longer moves the brakes or the bars through the CG. The ride heights still set the travel BOTTOM G's and LANDING read.

Typical use:

> BeamNG cars measured with the helper; race cars with a published CG figure.

Don't use when:

> you would be guessing the figure: the estimate from ride heights is better than a guess.

### RIDE → Ride Ref.

`ride.ref`. The line under the selector, for the option picked:

FRONT (default):

> The usual choice: the slider sets the front, and RIDE BALANCE derives the rear from it.

SHARED:

> To set overall stiffness and the front/rear split as two dials: the slider sets the average of both.

REAR:

> When the rear matters most: the slider sets the rear, and RIDE BALANCE derives the front from it.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Which axle the stiffness slider sets; RIDE BALANCE derives the other. Switching never moves the springs: both axles stay where they are and only the axle the slider follows changes. It also picks the axle the damping is anchored on.

Under PICK THIS FIRST:

> Pick the end whose feel you are tuning. When the slider moves, the reference axle goes exactly where you put it and the other follows by rule. If you keep re-setting RIDE BALANCE to hold one axle in place while the other moves, that axle should be the reference.

The table (rows for the options the selector offers):

| Ref. | The slider sets | Damping anchored on | Best when |
|---|---|---|---|
| FRONT | front Hz | the front | the front sets the feel: most cars |
| SHARED | the average of both | both, balanced about it | overall stiffness and split as two dials |
| REAR | rear Hz | the rear | the rear is the end that matters |

**FRONT** in COMPARE:

Pick this if:

> you tune by how the front feels: turn-in, steering weight, how the nose rides bumps.

Feels like:

> the slider changes front stiffness exactly and the rear follows at the ratio RIDE BALANCE holds, so the whole car firms up or softens without the balance moving. The front is what you feel through the steering, which makes it the easiest end to judge from the seat.

Typical use:

> most builds: road and circuit cars, front-engined cars, a first tune.

Don't use when:

> the rear is what you are fitting the car around, such as a drag car's squat on launch or a rear-engined car whose rear spring sets the ride (REAR).

**SHARED** in COMPARE:

Pick this if:

> you want one dial for how stiff the whole car is and another for how that stiffness is split.

Feels like:

> the slider firms or softens both ends together about their average, and RIDE BALANCE's ratio moves stiffness from one end to the other without changing the average. Neither end stays put when the slider moves, so the steering feel changes with it. Damping balances about both axles instead of anchoring on one.

Typical use:

> comparing setups at the same overall stiffness; BOTTOM G's tunes where both axles should bottom out together (it unlocks RIDE BALANCE SHARED).

Don't use when:

> you want one end held exactly while you tune the other, or RIDE BALANCE INDEPENDENT, which SHARED doesn't offer.

**REAR** in COMPARE:

Pick this if:

> the rear axle is what you are fitting the car around.

Feels like:

> the rear spring goes exactly where you put it and the front follows. A front multiplier of ÷1.20 keeps the front at 83% of the rear however stiff the rear gets. Damping anchors on the rear too, so SETTLE TIME holds the rear's settle time.

Typical use:

> DRAG builds, where the rear's squat on launch is the tune; rear-engined cars whose rear spring sets the ride.

Don't use when:

> you judge the car through the steering, or it is a first tune (FRONT is easier to read).

### RIDE → Stiffness

`ride.stiffMode`. The line under the selector, for the option picked:

HZ (default):

> The usual choice: set how stiff the springs are, as ride frequency. The bands read SOFT to RACE.

BOTTOMG:

> For cars that hit the ground: set how hard a hit the springs take before bottoming, and the Hz is solved.

MANUAL:

> Type the game's own numbers. They stay put when the car changes.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> What the stiffness slider is measured in. HZ sets the springs as a ride frequency. BOTTOM G's sets the load, in g, at which the reference axle runs out of travel, and works the Hz out from its ride height. MANUAL has no slider: you type each axle's spring rate.

Under PICK THIS FIRST:

> On any one car HZ and BOTTOM G's give the same springs; they part when the ride height changes. Under HZ, lowering the car keeps the springs and it bottoms out sooner. Under BOTTOM G's, lowering the car stiffens the springs so it still bottoms at the same load. Under MANUAL the rates stay whatever changes, weight included. Pick what you want held, then set the slider.

The table (rows for the options the selector offers):

| Mode | You set | When you lower the car | Best when |
|---|---|---|---|
| HZ | spring frequency, in Hz | the springs stay; it bottoms sooner | smooth roads and circuits |
| BOTTOMG | the load that bottoms the reference axle | the springs stiffen to hold that load | jumps, rough ground, cars that scrape |
| MANUAL | front and rear spring rate | the springs stay; it bottoms sooner | copying a tune out of the game |

**HZ** in COMPARE:

Pick this if:

> the car rarely runs out of travel, or no ride heights are entered.

Feels like:

> the springs keep their rate whatever else changes. Higher Hz answers the steering sooner and pitches less under braking, and rides bumps harder; lower is softer over bumps and slower to settle into a corner. Lowering the car on the same Hz leaves less travel, so a big hit can reach the bump stops.

Typical use:

> STREET, TRACK and RACE builds; every tune before ride heights are entered.

Don't use when:

> the car bottoms out on landings or bumps and you keep adding Hz to stop it: BOTTOM G's sizes the springs for that directly.

**BOTTOMG** in COMPARE:

Pick this if:

> the car lands jumps, crosses rough ground or runs low enough to scrape, and ride heights are entered in CHASSIS.

Feels like:

> the springs are sized for travel rather than feel. A higher g stiffens them, so the car takes a harder hit before the bump stops; a lower g softens them and lets the car use all its travel. Change the ride height and the springs re-solve to bottom at the same load. The slider keeps the SOFT to RACE bands, carried into g.

Typical use:

> RALLY and OFFROAD builds, trucks and buggies, lowered cars that scrape.

Don't use when:

> no ride heights entered (it is greyed until they are), or a smooth circuit, where how the springs feel matters more than the travel they leave.

**MANUAL** in COMPARE:

Pick this if:

> you have the spring rates already: a tune you are copying, or numbers you found in the game.

Feels like:

> exactly the rates you type. Nothing follows: add weight and the same springs ride softer, change the build and they stay. Ride Balance goes, since there is no second axle left to work out, and so does CO-SOLVE; the other ARB Balance Modes still set the bars around your springs.

Typical use:

> copying a known tune; checking what a particular pair of springs does.

Don't use when:

> you'll keep changing the car, or want one slider to move both axles together (HZ).

### RIDE → Ride Balance

`ride.hzMode`. MECH is PRO-only and hidden under NEUTRAL CANCEL; INDEPENDENT is not offered under RIDE REF. SHARED; SHARED only with RIDE REF. SHARED and STIFFNESS BOTTOM G's. The line under the selector, for the option picked:

MULTIPLIER (default):

> The usual choice: the other axle keeps a fixed ratio to this one, so the balance holds as you change stiffness.

MECH (PRO):

> To hit the Mech Balance Target with the springs: the other axle's Hz is solved for it.

FLAT RIDE:

> For bumpy roads at speed: the rear runs a little stiffer so the car stays level instead of rocking.

INDEPENDENT:

> For a pair of frequencies you already know: set the other axle by hand.

SHARED:

> For rough ground: both axles solved to bottom out at the same g.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How the other axle's spring frequency follows the one the stiffness slider sets. The front-to-rear spring ratio is one of the big balance levers: a stiffer rear rotates the car, a stiffer front steadies it.

Under PICK THIS FIRST:

> Each mode holds something different when the stiffness slider moves: MULTIPLIER a ratio, FLAT RIDE a level ride over bumps at speed, INDEPENDENT the other axle itself, SHARED the same bottom-out load at both ends. Pick what you want held; the slider under it is for the last few points. If you re-set the ratio every time you change stiffness, another mode holds what you want by itself.

The table (rows for the options the selector offers):

| Mode | The other axle | Balance | Best when |
|---|---|---|---|
| MULTIPLIER | a fixed ratio of the reference | set by the ratio | a first tune; balance by springs |
| MECH | solved for the Mech Balance Target | the target, carried by the springs | a number to hit, bars capped |
| FLAT RIDE | a little stiffer, timed to the wheelbase | a little toward oversteer | bumpy roads at speed |
| INDEPENDENT | typed, free of the reference | whatever the pair gives | a known pair of frequencies |
| SHARED | solved to bottom out at the same g | follows the ride heights | jumps and rough ground |

**MULTIPLIER** in COMPARE:

Pick this if:

> you want the front-to-rear spring balance held while you change overall stiffness.

Feels like:

> above ×1.00 the rear is stiffer: the car turns in more eagerly and rotates more on a lift, and too much lets the rear step out over a mid-corner bump. Below ×1.00 the front is stiffer: steadier, with more push past the apex. ×1.20 is the default; MATCH (×1.00) is equal frequency.

Typical use:

> every build to start. Beginner always runs it, with Balance moving the ratio.

Don't use when:

> the springs are set for a level ride over bumps at speed (FLAT RIDE), or you are copying both frequencies from another tune (INDEPENDENT).

**MECH** in COMPARE:

Pick this if:

> you have a Mech Balance number and want the springs, not the bars, to reach it.

Feels like:

> the balance lands on the target and the ride changes with it: a target looser than the car's natural balance stiffens the rear, which rides bumps harder and can lift the inside rear in tight corners. The bars stay where their own mode puts them.

Typical use:

> cars whose bars are capped (1-WHEEL %) or near their floor; calibrated TRACK and RACE cars.

Don't use when:

> the springs are tuned for ride; the target is far from natural (the other axle reaches the 0.5–6.0 Hz limit and reads CLAMPED); NEUTRAL CANCEL, which hides it.

**FLAT RIDE** in COMPARE:

Pick this if:

> the car pitches nose to tail over bumps and dips at speed.

Feels like:

> the rear meets each bump a moment after the front; a slightly stiffer rear catches up, so both ends come back together and the body stays level instead of see-sawing. The stiffer rear rotates the car a little too. It does nothing for dive under braking or squat on power.

Typical use:

> STREET and RALLY on fast, bumpy roads; long-wheelbase cars. With TIME SYNC damping it gives the least pitch in the app.

Don't use when:

> smooth circuits, where balance matters more than ride; stiff or slow builds where the ratio passes ×1.25 (the app warns): raise Target Speed or lower stiffness rather than drop flat ride.

**INDEPENDENT** in COMPARE:

Pick this if:

> you know both front and rear Hz, from another tune or a measurement.

Feels like:

> the other axle stays exactly where you type it. Move the stiffness slider and only the reference axle changes, so the balance shifts with every move: a stiffer front alone adds push, a stiffer rear alone adds rotation.

Typical use:

> copying a known tune's springs; testing one axle on its own.

Don't use when:

> you'll change overall stiffness again (each change moves the balance; MULTIPLIER holds it), or RIDE REF. SHARED, which doesn't offer it.

**SHARED** in COMPARE:

Pick this if:

> both ends should take the same hit before bottoming, with RIDE REF. SHARED and STIFFNESS BOTTOM G's.

Feels like:

> each end is sized to its own ride height, so the end with more travel gets the softer spring and the car lands level: neither end reaches its stops before the other. The ratio follows the ride heights, not the balance, so the handling moves when they change.

Typical use:

> OFFROAD and RALLY trucks and buggies; any car that lands jumps.

Don't use when:

> tarmac, where the ratio should be set for balance, or no ride heights entered (it is greyed).

In INT, where the PRO-only choices are missing, a last line:

> PRO adds MECH: the other axle's Hz solved so the springs carry the Mech Balance Target.

### DAMPERS → Rebound Mode

`dampers.reboundMode`. The line under the selector, for the option picked:

CHARACTER (default):

> The usual choice: set the damping feel directly, as ζ. The bands on the slider name the feel.

SETTLE TIME:

> When timing matters: say how fast the car should settle after a bump, and the ζ is solved.

MANUAL:

> Type the game's own numbers. They stay put when the car changes.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How the rebound damping on the reference axle is set: as a damping ratio, ζ (CHARACTER), or as the time the car takes to settle after a bump (SETTLE TIME), with the ζ solved from it. Damping Balance Mode then splits it front to rear. MANUAL skips both: you type each axle's rebound.

Under PICK THIS FIRST:

> On any one car CHARACTER and SETTLE TIME give the same damping; they part when the springs change. CHARACTER holds the ζ, so stiffer springs settle faster. SETTLE TIME holds the time, so stiffer springs get less ζ. MANUAL holds the game's numbers. Pick what you want held, then set the slider.

The table (rows for the options the selector offers):

| Mode | You set | With stiffer springs | Best when |
|---|---|---|---|
| CHARACTER | rebound ζ, in % | the car settles faster | tuning by feel; most builds |
| SETTLE TIME | seconds to settle | the ζ drops to hold the time | one settle time kept across retunes |
| MANUAL | front and rear rebound | the numbers stay, so the ζ drops | copying a tune out of the game |

**CHARACTER** in COMPARE:

Pick this if:

> you tune by feel, or have a ζ from another tune or a preset.

Feels like:

> higher ζ holds the body tighter: the car settles sooner after a bump and takes its set at turn-in sooner, but rides harsher and can skip over rough patches. Lower ζ is softer: the body keeps moving after a bump and leans into a corner more slowly.

Typical use:

> every build to start; the ★ presets are set in ζ.

Don't use when:

> you want the car to settle in a set time whatever the springs do (SETTLE TIME).

**SETTLE TIME** in COMPARE:

Pick this if:

> you think of damping as how soon the car is still again after a bump or a direction change.

Feels like:

> the reference axle settles in the time you set. Short, around 0.3 s, is planted: still again almost at once, on a firmer ride. Long, 1 s and more, is supple over rough surfaces but can leave the car still moving mid-corner. Change the springs and the ζ re-solves to keep the time.

Typical use:

> holding one settle time across cars or spring changes; with TIME SYNC, both axles settle together in the time you set.

Don't use when:

> you want past critical damping (the solve stops at 100% ζ); under STANDARD, HYBRID or EQUAL FORCE only the reference axle keeps the time.

**MANUAL** in COMPARE:

Pick this if:

> you have the rebound numbers already: a tune you are copying, or a setting you like in the game.

Feels like:

> exactly what you type. Nothing follows: below 100% ζ, stiffer springs on the same numbers lower the ζ but settle in the same time, while more weight lowers the ζ and settles slower. The table below shows both. Damping Balance Mode and Damping Bias go, because you set each axle yourself. BUMP RATIO becomes a share of the rebound you typed.

Typical use:

> copying a known tune; trying one click more or less on one axle.

Don't use when:

> you'll keep changing the springs or the car and want the damping to keep up (CHARACTER).

### DAMPERS → Damping Balance Mode

`dampers.balMode`. The line under the selector, for the option picked:

STANDARD (default):

> The simple choice: Damping Bias scales the other axle off the anchor, up to 2× at ±50.

TIME SYNC:

> For an even settle: both axles finish settling at the same time, from their own Hz.

HYBRID:

> A middle ground: each axle halfway between equal settle time and equal damping force.

EQUAL FORCE:

> When one end feels harsher: both axles push the same damping force, counting corner mass.

LEAST ROCK:

> For a calm car over bumps: the split that rocks it back least at the damping you set.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How the rebound damping is split front to rear, from the ζ on the reference axle. The end that settles first takes its load sooner, so the split decides how the car takes turn-in and quick direction changes. It barely moves the mid-corner balance.

Under PICK THIS FIRST:

> Each mode makes something different equal between the axles: STANDARD the ζ, TIME SYNC the settle time, EQUAL FORCE the damping force, HYBRID halfway between the last two. LEAST ROCK evens nothing: it finds the split that rocks the car least after a bump. When the springs or weights differ front to rear they land far apart, so pick what you want even first; Damping Bias is for the last few clicks.

The table (rows for the options the selector offers):

| Mode | Equal at 0 bias | Takes into account | Best when |
|---|---|---|---|
| STANDARD | rebound ζ | nothing else | a first tune; springs near equal |
| TIME SYNC | settle time | spring frequency | even settling; with FLAT RIDE |
| HYBRID | halfway between time and force | frequency and corner mass | neither extreme feels right |
| EQUAL FORCE | damping force | frequency and corner mass | one end feels harsher |
| LEAST ROCK | nothing: it finds the least rock | frequency, wheelbase, speed and bump | the nose dips back after bumps |

**STANDARD** in COMPARE:

Pick this if:

> the springs are close front to rear, or you want Damping Bias to set the front/rear ratio directly.

Feels like:

> at 0 bias both axles run the same ζ. With a stiffer rear spring the rear then settles first, so it takes its load sooner at turn-in and the car rotates a little more readily; with a stiffer front, the reverse. Damping Bias scales the other axle, up to 2× at ±50.

Typical use:

> every build to start; the presets; Beginner, which always runs it.

Don't use when:

> the front and rear springs differ a lot and you want the ends to settle together (TIME SYNC).

**TIME SYNC** in COMPARE:

Pick this if:

> you want both ends still again at the same moment after a bump or a direction change.

Feels like:

> the car comes back level as one piece: neither end finishes first, so a mid-corner bump doesn't start a rocking that shifts the balance. The stiffer axle gets less ζ. Corner mass is ignored, so a heavy end can still feel softer. Damping Bias makes one end settle faster, up to 2× at ±50.

Typical use:

> STREET and RALLY on bumpy roads; with FLAT RIDE, the least pitch in the app; SETTLE TIME, where it carries the time to both axles.

Don't use when:

> one end still feels harsher than the other (EQUAL FORCE), or the springs are near equal (it lands close to STANDARD).

**LEAST ROCK** in COMPARE:

Pick this if:

> the nose dips back down after a bump and you don't want to add damping.

Feels like:

> the car lifts its nose over a bump and comes level with less of a dip after it. It moves the other axle only as far as it pays, so a car that hardly rocks stays near even. The damping on the reference axle never changes. Damping Bias moves the other axle off that split, up to 2× at ±50.

Typical use:

> cars with near-equal springs or a softer rear, which rock most; soft cars on bumpy roads.

Don't use when:

> you want something exactly even between the ends (TIME SYNC or EQUAL FORCE), or the car is firmly damped already: there is little rock left to take out.

**HYBRID** in COMPARE:

Pick this if:

> TIME SYNC leaves one end harsh and EQUAL FORCE leaves the ends settling out of step.

Feels like:

> close to equal settle time and close to equal force, without exactly either. On a car with even weight and springs it barely differs from the other two; it matters when one end is both heavier and stiffer.

Typical use:

> front-engined cars with a stiffer rear spring; a step past TIME SYNC when it doesn't feel right.

Don't use when:

> you know whether time or force should be even (use that mode), or it is a first tune (STANDARD is easier to read).

**EQUAL FORCE** in COMPARE:

Pick this if:

> one end crashes or skips over bumps while the other rides them.

Feels like:

> the damper force is matched end to end, counting the weight on each corner, so neither end thumps over a bump the other rides. The heavier end gets less ζ and settles a little later than the lighter one. Damping Bias shifts force toward one end, up to 2× at ±50.

Typical use:

> front- or rear-heavy cars; cars whose ends sit on very different springs.

Don't use when:

> the car is near 50/50 on near-equal springs (it lands close to STANDARD), or you want the ends to settle together (TIME SYNC).

### DAMPERS → Bump Mode

`dampers.bumpMode`. The line under the selector, for the option picked:

BUMP RATIO (default):

> The everyday choice: bump stays a set share of rebound, so retuning rebound carries bump along.

INDEPENDENT:

> For a bump the ratio cannot give, such as soft bump under firm rebound: set bump ζ yourself.

LANDING:

> For cars that leave the ground: bump sized to catch a fall you set. The ζ it needs is also a check on your springs.

MANUAL:

> Type the game's own numbers. They stay put when the car changes.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How the bump (compression) damping is set: as a share of rebound, as its own ζ, or from a drop the car should catch without bottoming. MANUAL takes the game's own numbers, front and rear. Bump decides how the car takes kerbs, bumps and landings; rebound how it settles after.

Under PICK THIS FIRST:

> Each mode holds something different when the rest of the tune moves: BUMP RATIO keeps bump in step with rebound, INDEPENDENT keeps the bump you typed, LANDING keeps the drop the car catches, MANUAL keeps the game's numbers. Pick what you want held first; the slider under it sets the level.

The table (rows for the options the selector offers):

| Mode | You set | When you retune rebound | Best when |
|---|---|---|---|
| BUMP RATIO | bump as a % of rebound | bump follows | most builds |
| INDEPENDENT | bump ζ | bump stays | soft bump under firm rebound |
| LANDING | a drop to catch, as % of ride height | bump stays; the springs move it | jumps and big hits |
| MANUAL | front and rear bump | bump stays | copying a tune out of the game |

**BUMP RATIO** in COMPARE:

Pick this if:

> you tune rebound by feel and want bump to come with it.

Feels like:

> a higher ratio is firmer over kerbs and sharp bumps and takes its set sooner at turn-in, on a harsher ride; a lower one lets the wheels follow the road and soaks bumps up, but the body moves more first. Bump stays below rebound, as on most cars.

Typical use:

> every build to start; the presets.

Don't use when:

> you want soft bump under firm rebound, or bump above rebound (INDEPENDENT), or the job is catching landings (LANDING).

**INDEPENDENT** in COMPARE:

Pick this if:

> you want bump and rebound set apart: soft bump under firm rebound, or the bump from another tune.

Feels like:

> bump stays where you put it while rebound moves. Soft bump under firm rebound lets the wheel rise over a bump easily and holds the body down as it returns: supple, but still tied down. Bump above rebound is a crossed tune, firm over kerbs and quick to spring back.

Typical use:

> rough roads and broken tarmac; copying a tune.

Don't use when:

> you'll keep changing rebound and want bump to follow (BUMP RATIO).

**LANDING** in COMPARE:

Pick this if:

> the car lands jumps or takes big hits, and both ride heights are entered in CHASSIS.

Feels like:

> bump is the softest that catches the drop without bottoming, so the car is no firmer over small bumps than landings need. A bigger drop firms bump everywhere. Damping only goes so far: when even the most can't catch the drop the readout says ⚠ MAX, and the fix is stiffer springs or more ride height.

Typical use:

> RALLY, baja and trophy-truck builds; OFFROAD; any car that jumps.

Don't use when:

> tarmac, where bump is about kerbs and turn-in, not landings; no ride heights entered (it is greyed).

**MANUAL** in COMPARE:

Pick this if:

> you have the bump numbers already: a tune you are copying, or a setting you like in the game.

Feels like:

> exactly what you type. Nothing follows: change rebound, the springs or the weight and bump stays where it is. Bump Balance and Bump Bias go, because you set each axle yourself.

Typical use:

> copying a known tune; trying one click more or less on one axle.

Don't use when:

> you'll keep changing rebound and want bump to follow (BUMP RATIO), or the car has to catch landings (LANDING).

### DAMPERS → Bump Balance

`dampers.bumpBalMode`. EQUAL CATCH is offered only under BUMP MODE LANDING. The line under the selector, for the option picked:

SAME (default):

> The usual choice: bump splits the same way as rebound.

STANDARD:

> The simple choice for bump: Bump Bias scales the other axle's bump off the anchor, up to 2× at ±50.

TIME SYNC:

> For an even bump: both axles' bump settles in the same time, from their own Hz.

HYBRID:

> A middle ground for bump: each axle halfway between equal timing and equal force.

EQUAL FORCE:

> When one end kicks: both axles' bump pushes the same force, counting corner mass.

EQUAL CATCH:

> For jumps: each axle's bump is solved so both catch the same drop.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How the bump damping is split front to rear, apart from rebound. SAME splits it like rebound; the others give bump a mode and a Bump Bias of its own. The split decides which end soaks up a kerb or a landing and which end kicks.

Under PICK THIS FIRST:

> Most cars want bump split like rebound, so SAME covers both strokes with one choice. Leave it only when bump has a different job, such as landing level after a jump, and use Bump Bias for the last few clicks.

The table (rows for the options the selector offers):

| Mode | Equal at 0 Bump Bias | Best when |
|---|---|---|
| SAME | whatever rebound has equal | one choice for both strokes |
| STANDARD | bump ζ | a plain ratio for bump |
| TIME SYNC | bump settle time | both ends rising over a bump together |
| HYBRID | halfway between time and force | neither extreme feels right |
| EQUAL FORCE | bump force | one end kicks over kerbs |
| EQUAL CATCH | the drop each axle catches | landing level after jumps |

**SAME** in COMPARE:

Pick this if:

> you have no reason for bump and rebound to split differently.

Feels like:

> one choice covers both strokes: the end that settles first after a bump also takes the bump firmer. Damping Bias moves both together; under MANUAL rebound, the numbers you typed there do.

Typical use:

> every build to start.

Don't use when:

> a car that jumps and should land level (EQUAL CATCH, under LANDING), or one end kicks over kerbs while rebound feels right (EQUAL FORCE for bump).

**STANDARD** in COMPARE:

Pick this if:

> you want bump split by a plain ratio, apart from rebound.

Feels like:

> at 0 Bump Bias both axles run the same bump ζ. Firming the front's bump makes the nose take kerbs harder and sharpens turn-in; firming the rear's makes the rear react sooner to a bump and can make it hop.

Typical use:

> rebound on TIME SYNC or EQUAL FORCE with bump split by hand.

Don't use when:

> you have no reason to split bump differently from rebound (SAME).

**TIME SYNC** in COMPARE:

Pick this if:

> you want both ends to rise over a bump and settle together.

Feels like:

> front and rear take a bump in step, so a crest or a dip doesn't pitch the car. Corner mass is ignored, as in rebound's TIME SYNC.

Typical use:

> rebound on EQUAL FORCE with bump kept in step; bumpy roads at speed.

Don't use when:

> one end kicks over kerbs (EQUAL FORCE), or rebound already runs TIME SYNC (SAME does the same job).

**HYBRID** in COMPARE:

Pick this if:

> neither TIME SYNC nor EQUAL FORCE feels right for bump.

Feels like:

> close to equal bump timing and close to equal force at once; it differs from both only when one end is heavier and stiffer.

Typical use:

> front-engined cars with a stiffer rear spring on bumpy roads.

Don't use when:

> you know whether time or force should be even for bump, or it is a first tune (SAME).

**EQUAL FORCE** in COMPARE:

Pick this if:

> one end crashes over kerbs or bumps while the other rides them.

Feels like:

> both ends resist a bump with the same force, so the light end doesn't kick while the heavy end soaks it up.

Typical use:

> front- or rear-heavy cars over kerbs; rebound on TIME SYNC with bump on force.

Don't use when:

> a car near 50/50 on near-equal springs (it lands close to STANDARD).

**EQUAL CATCH** in COMPARE:

Pick this if:

> the car jumps and should land level, under BUMP MODE LANDING.

Feels like:

> each axle solves its own bump from its own springs and ride height, so neither end bottoms first and the car comes down flat. Bump Bias lets one end catch a bigger drop than the other, up to 2× at ±50.

Typical use:

> RALLY, OFFROAD, trucks and buggies that jump.

Don't use when:

> one axle has far less travel than the other: its bump climbs to catch the same drop and it rides hard everywhere.

### ALIGNMENT → Alignment Mode

`align.mode`. The line under the selector, for the option picked:

AUTO (default):

> The usual choice: one baseline worked out for your car, or your build's suggestion, then the sliders shift it by feel.

TERRAIN:

> For fast rough ground, as trophy trucks and gravel rally cars run: tyres flat at rest, slight toe-in, high caster.

MANUAL:

> For an alignment you already have, such as one in the game: type the exact values.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Where camber, toe and caster come from: recommended for the tyres to sit flat mid-corner (AUTO) or flat at rest on rough ground (TERRAIN), or typed in (MANUAL).

Under PICK THIS FIRST:

> AUTO and TERRAIN keep the alignment matched to the car: change the springs or the weight and it follows. A new build changes only what the card suggests. AUTO aims for cornering grip, so more body roll gets more camber; TERRAIN aims for straight-line traction and stability, so it does not. The sliders under either move it by feel. MANUAL holds exact values and follows nothing, so it is for copying, not tuning.

The table (rows for the options the selector offers):

| Mode | You set | When the springs or weight change | Best when |
|---|---|---|---|
| AUTO | feel offsets from a recommendation | it follows | every tune |
| TERRAIN | a Rest Camber, then feel offsets | it follows (camber by Rest Camber) | fast rough ground: desert, gravel |
| MANUAL | exact camber, toe and caster | it stays | copying the game's alignment |

**AUTO** in COMPARE:

Pick this if:

> you want the alignment recommended and kept matched to the car.

Feels like:

> the baseline aims the tyres at −1.0° mid-corner with straight toe; a build's suggestion moves that: most camber for RACE and DRIFT, least for DRAG and OFFROAD. More body roll gets more camber. The sliders move it: more camber for mid-corner bite, front toe-out for a sharper turn-in, rear toe-in for a calmer rear.

Typical use:

> every build; share codes, which carry AUTO or TERRAIN, never MANUAL.

Don't use when:

> a soft, heavy truck for fast rough ground: its body roll runs the camber to the game's limit (TERRAIN).

**TERRAIN** in COMPARE:

Pick this if:

> the car spends its time on rough ground at speed, where traction and a straight line matter more than cornering grip.

Feels like:

> little camber (Rest Camber, about 0.3° on OFFROAD with none at the rear, like a solid axle), so the tyre lands flat for drive and braking; a little toe-in both ends to hold a line; high caster, about 6.5–7°, to track straight over bumps. Body roll no longer adds camber, so mid-corner grip is less than AUTO gives on smooth ground.

Typical use:

> OFFROAD trucks and prerunners on soft springs; RALLY on gravel; any build that keeps pinning AUTO's camber at −5.

Don't use when:

> smooth tarmac and circuit driving, where mid-corner camber is the grip (AUTO).

**MANUAL** in COMPARE:

Pick this if:

> you have an alignment you want exactly, from the game or another tune.

Feels like:

> exactly what you type, and nothing follows: change the springs or the weight and the camber stays put. A share code carries the nearest AUTO (or TERRAIN) setting instead, so the values can shift a little when someone loads it.

Typical use:

> copying the game's own alignment; holding a tested alignment while you tune the rest.

Don't use when:

> the springs are still changing, or you want to share the alignment exactly (codes carry AUTO or TERRAIN).

### BRAKES → Brakes

`brakes.stock`. The line under the selector, for the option picked:

RACE (default):

> The usual choice: brake balance is adjustable, so it's set here and counts in the handling balance.

STOCK:

> When the car has no brake balance to set (in Forza, no race brakes): the brakes are left out.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Whether the car has a brake balance to set. RACE: Brake Bias is set here and counts in the handling balance. STOCK: the brakes are left out of the tune and the balance.

Under PICK THIS FIRST:

> Pick what the car really has. In Forza the balance is adjustable only with race brakes fitted; tuning a bias the car can't use moves the balance readouts for nothing.

The table (rows for the options the selector offers):

| Brakes | Brake Bias | In the handling balance | Best when |
|---|---|---|---|
| RACE | set here | counts at entry | race brakes fitted |
| STOCK | not set | left out | no balance to set |

**RACE** in COMPARE:

Pick this if:

> the car can adjust its brake balance (in Forza, race brakes are fitted).

Feels like:

> the bias decides how the car turns in on the brakes: more front steadies entry and pushes, more rear lets the car rotate as you trail the brakes, and too far rear spins it. The recommendation starts near the car's weight plus braking transfer.

Typical use:

> any car with adjustable brakes, and BeamNG cars.

Don't use when:

> the car has no brake balance to set (STOCK).

**STOCK** in COMPARE:

Pick this if:

> the car can't adjust its brake balance: in Forza, it has no race brakes.

Feels like:

> nothing in the car changes; the app stops counting a bias the car doesn't have, so the balance readouts show only what you can tune.

Typical use:

> stock-brake Forza builds.

Don't use when:

> the car has race brakes or an adjustable balance: you give up a lever for corner entry.

### BRAKES → Centre (PRO)

`brakes.centre`. The line under the selector, for the option picked:

REC (default):

> The safe default: the recommended bias for your build, then Brake Bias shifts it by feel.

GRIP:

> The most stopping power in a straight line: both axles reach their limit together at your Decel.

ENTRY:

> Tuned for turn-in balance: set how loose trail braking should feel against mid-corner, and the bias is solved.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> What Brake Bias shifts from. REC is the recommendation for your build; GRIP is the bias at which both axles reach their limit together in a straight stop; ENTRY solves the bias for how the car turns in on the brakes.

Under PICK THIS FIRST:

> The centres sit several points apart on most cars, and each follows something different: REC the chassis and build, GRIP the braking load you set, ENTRY the turn-in balance you ask for. Pick the one that names what you want from the brakes; Brake Bias is for the last few points.

The table (rows for the options the selector offers):

| Centre | Brake Bias starts from | Follows | Best when |
|---|---|---|---|
| REC | the recommendation | weight, CG, build | a first tune |
| GRIP | both axles at their limit together | your Decel | the shortest straight-line stop |
| ENTRY | the bias that puts ENTRY BRK where you ask | Entry vs MID | turn-in under trail braking |

**REC** in COMPARE:

Pick this if:

> you want a sensible bias that follows the car and the build.

Feels like:

> the bias sits near the car's weight plus braking transfer, moved by the build: forward for TRACK and RACE, back for DRIFT and DRAG. Most cars stop straight and turn in a little tight; Brake Bias moves it toward LOOSE or STABLE.

Typical use:

> every build to start.

Don't use when:

> you want the shortest stop (GRIP) or a set turn-in feel under trail braking (ENTRY).

**GRIP** in COMPARE:

Pick this if:

> stopping distance matters most: long straights into hard stops.

Feels like:

> both axles reach their limit together braking in a straight line, so neither locks first and the car stops shortest. A taller CG, a shorter wheelbase or a harder Decel moves it forward. It leaves out the build's offset, so a DRIFT car loses its rearward bias.

Typical use:

> TRACK and RACE builds with heavy braking zones.

Don't use when:

> you want the brakes to help rotate the car on entry (ENTRY, or REC's DRIFT offset).

**ENTRY** in COMPARE:

Pick this if:

> you tune how the car turns in on the brakes against how it holds mid-corner.

Feels like:

> you ask for an entry looser (+) or tighter (−) than mid-corner and the bias is solved for it. Looser lets the rear come round as you trail the brakes; tighter keeps the nose pushing until you release. Each point of bias is worth about half a percent, so the 40–68% span stops it near +7% and −5%.

Typical use:

> TRACK and RACE once mid-corner balance is set; with PHASE Balance Target.

Don't use when:

> mid-corner is still wrong (fix that first, since ENTRY is measured against it), or you brake in a straight line and turn after (GRIP).

### DRIVETRAIN → Diff Type (Forza Horizon)

`drive.diffType`. The line under the selector, for the option picked:

RACE:

> For grip on tarmac: a strong lock on and off throttle. The TRACK, RACE and DRAG fit.

SPORT (default):

> The forgiving fit: lock on power only, none off it, and no centre split. The STREET fit.

RALLY:

> For loose surfaces: a gentler lock, so a wheel can spin on a loose patch without pulling the car off line.

OFFROAD:

> For rough ground: the gentlest lock, so each wheel finds grip on its own over ruts and rocks.

DRIFT:

> For sustained slides: the strongest lock, holding both rear wheels together on and off throttle.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Which differential the car has fitted, in Forza Horizon. Each type has its own lock curve, so the same lock % does more or less, and SPORT has no decel lock or centre split at all. ◆ marks the type for your build.

Under PICK THIS FIRST:

> The type changes how every lock behaves; EXIT and ENTRY only move the locks within it. If you find yourself pushing EXIT or ENTRY to its end, check the type first.

The table (rows for the options the selector offers):

| Type | Lock | Off throttle | Recommended for |
|---|---|---|---|
| RACE | strong | decel lock | TRACK, RACE, DRAG |
| SPORT | moderate, on power only | no lock | STREET |
| RALLY | gentle | decel lock | RALLY |
| OFFROAD | gentlest | decel lock | OFFROAD |
| DRIFT | strongest | decel lock | DRIFT |

**RACE** in COMPARE:

Pick this if:

> the car races on tarmac and you want to tune the lock on and off throttle.

Feels like:

> the driven wheels lock together hard on power, so the car drives out of a corner with both wheels pushing; too much and it pushes wide on exit (FWD) or steps out (RWD). The decel lock steadies the car when you lift or brake into a corner.

Typical use:

> TRACK, RACE and DRAG builds; any circuit car.

Don't use when:

> loose surfaces (RALLY, OFFROAD), or a road car you want forgiving (SPORT).

**SPORT** in COMPARE:

Pick this if:

> a road car you want easy to drive, on and off throttle.

Feels like:

> on power the wheels lock gently, so the tail steps out slowly; off power there is no lock, so lifting mid-corner lets the car rotate freely. An AWD car's centre split can't be tuned.

Typical use:

> STREET builds; the default.

Don't use when:

> the car rotates too much when you lift (with no decel lock nothing resists it: fit RACE and move ENTRY toward STABLE), or an AWD car whose centre split you want to tune.

**RALLY** in COMPARE:

Pick this if:

> the car runs on gravel, dirt or snow.

Feels like:

> the lock builds gently, so a wheel that hits a loose patch spins up instead of yanking the car off line, and the car stays steerable on power through a slide.

Typical use:

> RALLY builds; mixed-surface events.

Don't use when:

> pure tarmac, where the gentle lock costs drive out of slow corners (RACE).

**OFFROAD** in COMPARE:

Pick this if:

> the car crosses rough ground, rocks and ruts.

Feels like:

> each wheel turns at its own speed over uneven ground, so the car climbs over ruts without hopping and doesn't push wide when one wheel is in the air.

Typical use:

> OFFROAD builds: trucks, buggies, cross-country.

Don't use when:

> racing on a road, where it gives up drive on exit (RALLY or RACE).

**DRIFT** in COMPARE:

Pick this if:

> the car is built to slide.

Feels like:

> both rear wheels turn together whatever the throttle does, so the tail breaks loose on power and holds its angle, and lifting doesn't snap the car straight.

Typical use:

> DRIFT builds on RWD and AWD.

Don't use when:

> racing for time (the lock costs traction on exit), and FWD cars.

### DRIVETRAIN → Differential Mode (PRO)

`drive.diffMode`. The line under the selector, for the option picked:

AUTO (default):

> The usual choice: every lock is worked out from your car and the sliders below.

MANUAL:

> For locks you already know: set each one by hand.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Whether the differential's locks are worked out for you (AUTO) or typed in (MANUAL).

Under PICK THIS FIRST:

> AUTO keeps the locks matched to the car: change the build, the diff type or the weight and they follow, with EXIT, ENTRY and POWER SPLIT for the last few clicks. MANUAL holds exact values and follows nothing, so it is for copying, not tuning.

The table (rows for the options the selector offers):

| Mode | You set | When the build or diff changes | Best when |
|---|---|---|---|
| AUTO | EXIT, ENTRY, POWER SPLIT, by feel | the locks follow | every tune |
| MANUAL | each lock % | the locks stay | copying known locks |

**AUTO** in COMPARE:

Pick this if:

> you want the locks worked out and kept matched to the car.

Feels like:

> the locks start where the build and diff type put them. EXIT moves the lock on power, ENTRY the lock off it, and on AWD POWER SPLIT moves drive front to rear. Switching to MANUAL copies the locks across, so nothing jumps.

Typical use:

> every build; the only mode below PRO.

Don't use when:

> you're copying exact locks from another tune or the game (MANUAL).

**MANUAL** in COMPARE:

Pick this if:

> you have exact lock values to copy, from another tune or the game.

Feels like:

> exactly what you type: accel and decel lock, front and rear with a centre split on AWD. Nothing follows, and the diff type's typical range sits under each field. Leaving PRO puts the diff back on AUTO.

Typical use:

> copying a known tune's locks; testing one lock value.

Don't use when:

> the build or diff type may still change, or you want to tune by feel with EXIT and ENTRY (AUTO).

### DRIVETRAIN → Split Mode (PRO, AWD)

`drive.splitMode`. The line under the selector, for the option picked:

SET (default):

> The usual choice: set the split yourself with POWER SPLIT.

SOLVE EXIT:

> To place corner exit: say how loose exit should be against mid-corner, and the split is solved.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> How an AWD car's centre split is chosen in AUTO: set by hand with POWER SPLIT, or solved so corner exit sits where you ask against mid-corner.

Under PICK THIS FIRST:

> SET holds a split; SOLVE EXIT holds an exit balance and moves the split when the springs or bars change to keep it. Pick what you want held, then set the slider.

The table (rows for the options the selector offers):

| Mode | You set | When the springs or bars change | Best when |
|---|---|---|---|
| SET | the rear share of drive | the split stays; exit moves | a split you know |
| SOLVE EXIT | exit against mid-corner | the split moves; exit stays | tuning exit balance |

**SET** in COMPARE:

Pick this if:

> you know the split you want, or tune it by feel.

Feels like:

> more drive to the rear rotates the car on power out of a corner, and too much steps it out; more to the front pulls it straight and pushes wide. The split stays where you put it whatever else changes.

Typical use:

> every AWD build to start.

Don't use when:

> you want exit balance held while you change the springs and bars (SOLVE EXIT).

**SOLVE EXIT** in COMPARE:

Pick this if:

> you think of the split as how loose exit should be against mid-corner.

Feels like:

> you set Exit vs MID: + is a looser exit, the car rotating as you add power; − a tighter one that holds the line. The split is solved inside 45–90% rear and reads LIMIT when that isn't enough. Change the springs or bars and the split moves to keep the exit.

Typical use:

> AWD TRACK and RACE cars once mid-corner balance is set.

Don't use when:

> the Balance Target is PHASE, which balances exit itself (SOLVE EXIT idles), or a SPORT diff, which has no centre lock.

### BALANCE → Balance Target (PRO)

`balance.targetMode`. The line under the selector, for the option picked:

NATURAL (default):

> The simplest: a set offset from where this car naturally sits.

RANGE:

> The recommended start: the middle of the band for your layout and build.

GRIP:

> For a car neutral at the limit mid-corner: cancels the chassis's own lean.

PHASE:

> For balance through the whole corner: entry, mid and exit spread evenly about neutral.

MANUAL:

> For a value you already have, such as from another tune: a raw Mech Balance figure.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> What the Mech Balance Target is measured from, for MECH, CO-SOLVE and RIDE BALANCE MECH. Each mode is an anchor; Balance Offset moves the target off it.

Under PICK THIS FIRST:

> The anchors sit far apart on most cars and follow different things when the car changes: NATURAL the chassis, RANGE the build, GRIP grip-neutral mid-corner, PHASE the whole corner. Pick the anchor that names what you want; Balance Offset is for the last few thousandths.

The table (rows for the options the selector offers):

| Mode | The target is | Follows | Best when |
|---|---|---|---|
| NATURAL | the car's natural balance, plus offset | the chassis | a first tune; a safe start |
| RANGE | the middle of the build's band | the build and layout | the balance the build wants |
| GRIP | grip-neutral mid-corner | the chassis's grip | neutral at the limit |
| PHASE | entry, mid and exit spread about neutral | brake bias and drive split too | balance through the whole corner |
| MANUAL | a raw Mech Balance figure | nothing | a value from another tune |

**NATURAL** in COMPARE:

Pick this if:

> you want the car's own balance, or a small step off it.

Feels like:

> at 0 offset the car keeps the balance its chassis gives it; in-game tests on four cars found a little understeer at the limit there, a safe start. The offset steps it looser or tighter, and the target follows when the chassis changes.

Typical use:

> a fresh build; any car you like as it is.

Don't use when:

> the car's natural balance is the problem (GRIP cancels it; RANGE aims for the build).

**RANGE** in COMPARE:

Pick this if:

> you want the balance the build is meant to have, whatever the car's own lean.

Feels like:

> the target sits mid-band for your layout and build: a little understeer at the limit for STREET, nearer neutral for TRACK, a little loose for DRIFT. RALLY and OFFROAD aim further toward understeer, so the car lands straight.

Typical use:

> any build; tunes that move between cars.

Don't use when:

> you want the car neutral at the limit (GRIP), or balanced across entry and exit too (PHASE).

**GRIP** in COMPARE:

Pick this if:

> you want the car neutral at the limit in the middle of the corner.

Feels like:

> the springs and bars cancel the chassis's own lean, so neither end lets go first mid-corner. Entry and exit keep the brakes' and drive's lean: an RWD car can still be loose on power.

Typical use:

> TRACK and RACE cars; tuning entry and exit separately from a neutral middle.

Don't use when:

> you want a margin of understeer (NATURAL or RANGE), or exit is the problem (PHASE counts it).

**PHASE** in COMPARE:

Pick this if:

> you want the worst of entry, mid and exit as small as the bars and springs can make it.

Feels like:

> mid-corner is set off neutral by half the brakes' and drive's own lean. An RWD car, loose on power, gets a mid-corner a little tight so exit lands near neutral; FWD the reverse. Move the brake bias or power split and the bars move with them.

Typical use:

> TRACK and RACE cars where every phase matters; RWD cars loose on exit.

Don't use when:

> you're still changing the brakes or the split (the target moves each time), or the diff lock is your exit tool (PHASE doesn't count it).

**MANUAL** in COMPARE:

Pick this if:

> you have a Mech Balance figure from another tune or the game and want it held exactly.

Feels like:

> the target stays where you type it whatever the car does, so a change of chassis or build can leave it far from where the car wants to be.

Typical use:

> matching a known tune's Mech Balance.

Don't use when:

> the car or build may change (NATURAL and RANGE follow it).

### ANTI-ROLL BARS → Spring Share (PRO, CO-SOLVE)

`arb.springShare`. Not an `OptionSeg` (an AUTO button over a slider), so `GuideLine` is drawn by hand under the slider; the line stays at full strength while AUTO dims the slider. The line under the selector, for the option picked:

AUTO (default):

> The usual choice: the share is picked so springs and bars end equally close to their limits.

AUTO OFF:

> To lean on one side: more of the correction from the springs (right) or the bars (left).

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Under CO-SOLVE, how the balance correction is shared between the rear springs and the bar split.

Under PICK THIS FIRST:

> AUTO keeps the springs and the bars equally far from their limits as the target moves, so neither runs out first. Turn it off only to lean on one side on purpose; the slider then sets the share.

The table (rows for the options the selector offers):

| Spring Share | The share | Best when |
|---|---|---|
| AUTO | springs and bars equally close to their limits | most builds |
| AUTO OFF | set by the slider | leaning on springs or bars on purpose |

**AUTO** in COMPARE:

Pick this if:

> you want the target reached without either side running out first.

Feels like:

> neither the rear springs nor the bars are pushed hard: the bars stay clear of their floor and ceiling and the rear springs move only as far as they need. Turning AUTO off starts the slider where AUTO was, so nothing jumps.

Typical use:

> every CO-SOLVE tune to start.

Don't use when:

> the rear springs are set for ride and should move as little as possible (AUTO off, toward ARB ONLY).

**AUTO OFF** in COMPARE:

Pick this if:

> you want more of the correction from one side on purpose.

Feels like:

> toward SPRING ONLY the rear spring rate carries the change: the bars stay nearer even and the rear rides firmer or softer. Toward ARB ONLY the springs stay as set and the bars split harder, so one end gets stiff over one-wheel bumps.

Typical use:

> a target out of reach (raise the share); rear springs tuned for ride (lower it).

Don't use when:

> you have no reason to prefer one side (AUTO).

### BEG → Balance Mode

`beg.balMode`. Under the Balance slider, drawn by `OptionSeg` from its `guide` key. While automatic bars sit at their minimum the buttons grey out and a second line says so (see the BEG panel). The line under the selector, for the option picked:

KEEP MY CAR (default):

> The bars follow the weight split, so the car keeps its own character.

COUNTER MY CAR:

> The bars lean against the heavy end, so the car turns more like a balanced one.

COMPARE ▸ opens, under WHAT THIS DECIDES:

> Which way the bars split at Balance's centre: with the car's weight (KEEP MY CAR) or against it (COUNTER MY CAR). The Balance slider moves from there.

Under PICK THIS FIRST:

> This is the bigger move: on a nose-heavy car the two are about as far apart as Balance moves the bars either way. Pick the one that matches what you want from the car, then use Balance for the last few clicks.

The table (rows for the options the selector offers):

| Mode | A nose-heavy car | Best when |
|---|---|---|
| KEEP MY CAR | keeps its gentle push | you like how the car drives |
| COUNTER MY CAR | turns more like a balanced car | the car's weight is the problem |

**KEEP MY CAR** in COMPARE:

Pick this if:

> you like how the car drives and want it flatter, not different.

Feels like:

> a nose-heavy car still runs a little wide past the apex; a tail-heavy one stays quick to rotate when you lift. Only the lean changes.

Typical use:

> the first stop on any car.

Don't use when:

> a front-heavy car that won't turn, or a rear-heavy one that steps out when you lift (COUNTER MY CAR).

**COUNTER MY CAR** in COMPARE:

Pick this if:

> the car's weight is what you're fighting.

Feels like:

> a front-heavy car holds its line through long corners and tucks its nose in when you lift; a rear-heavy car bites a touch later at turn-in, but its tail stays put.

Typical use:

> FWD hatches, front-engined cars that push, nervous mid-engined cars.

Don't use when:

> the car is close to 50/50 (little changes), or it is a DRIFT car with a heavy rear.

---

## Phase tags (BEG / INT / PRO)

A small tag beside a balance slider's label names the part of the corner it acts in, so the bias
sliders read as different tools (`PhaseTag`, from `SLIDER_PHASE` by the slider's layout id; BEG's
Balance and Throttle pass theirs). MID: ARB Bias, the Rear/Front Multiplier (F/R Ratio), BEG's
Balance. ENTRY: Damping Bias, Brake Bias, Entry vs MID. EXIT: POWER SPLIT, Exit vs MID, BEG's
Throttle. BUMPS: Bump Bias. The diff's Exit and Entry (and AWD's front Exit) carry `SLIDER_PHASE`
entries too, but their labels already name the phase, so no tag is drawn. Sliders that act
throughout (stiffness, damping, alignment) have none. Hovering the tag gives its `title`:

> Acts at turn-in: braking, lifting off and quick direction changes.

> Acts through the middle of the corner, loaded and turning.

> Acts on throttle, out of the corner.

> Acts over kerbs, bumps and landings.

The glossary's "Which Phase Each Slider Acts In" (`balance-phases`) is the long form.

---

## Slider sections: EACH END ▸ (BEG / INT / PRO)

Under each balance slider, Beginner's four, and the INT/PRO stiffness, rebound, bump, camber offset
and toe offset sliders, an `EACH END ▸` toggle opens a short section
inline, open until closed (`SliderGuide`, from `SLIDER_GUIDE` by the slider's layout id, or a BEG
slider's `guide` key): what each end does to the car, under the slider's own end labels, where it
is used, and the point past which another mode or control is the better tool. The ⓘ keeps the
one-line hint. The layout's MODE NOTES switch hides it with the mode guide.

**ARB Bias** (`arb.bias`), ends UNDERSTEER / OVERSTEER:

◂ UNDERSTEER:

> a stiffer front bar. The front takes more of the load in a corner, so the car runs a little wider past the apex and stays calm when you lift or crest a rise mid-corner.

OVERSTEER ▸:

> a stiffer rear bar. The car turns in more eagerly and rotates when you lift; too far and the tail steps out mid-corner, and the inside rear can lift and spin on exit.

Typical use:

> the last few points of mid-corner balance, after Balance Mode has put the split close. The TYPICAL bracket shows where the build usually sits.

When to stop:

> past about halfway under WEIGHT or CHASSIS, the mode is doing the wrong job: switch Split Direction first (the ≈ line under the slider says when that lands the same). Under NEUTRAL the reach is 50 points, so small moves go a long way.

**Rear / Front Multiplier, F/R Ratio** (`ride.hzMult`). The slider's own ends print numbers (×0.50, ×3.00), so the section names them:

> FRONT STIFFER

> REAR STIFFER

◂ FRONT STIFFER:

> the front springs carry more of the roll: the car is steadier mid-corner and over a crest, with more push past the apex. Below ×1.00 the front also rides bumps harder than the rear.

REAR STIFFER ▸:

> the rear springs carry more: the car turns in sharper and rotates more readily, and the rear rides bumps firmer. The higher it goes, the more the rear skips over mid-corner bumps.

Typical use:

> balance by springs. The TYPICAL bracket shows the build's range: about ×1.05–1.20 for STREET, near ×1.00 for TRACK and RACE, ×1.15–1.35 for DRIFT.

When to stop:

> if you re-set it every time the stiffness changes, or set it for ride over bumps, Ride Balance FLAT RIDE or INDEPENDENT holds that for you; if you are using it for a balance the bars could give, ARB Bias costs the ride less.

**Damping Bias** (`dampers.bias`), ends FRONT / REAR:

◂ FRONT:

> the front is relatively firmer: it takes its set first at turn-in, so entry feels planted and leans toward understeer, and quick direction changes rotate more slowly.

REAR ▸:

> the rear is relatively firmer: it takes its set first, so the car rotates more readily on turn-in and changes direction faster; too far and it feels nervous in quick transitions.

Typical use:

> turn-in and quick direction changes, once the mid-corner balance is right; it barely moves the mid-corner balance.

When to stop:

> pushed past about halfway to even out settling or force between the ends, Damping Balance Mode TIME SYNC or EQUAL FORCE does that by rule (the ≈ line says when).

**Bump Bias** (`dampers.bumpBias`), ends FRONT / REAR:

◂ FRONT:

> the front bump is firmer: the nose takes kerbs and sharp bumps harder and dives into them less, while the rear soaks them up.

REAR ▸:

> the rear bump is firmer: the rear reacts sooner to a bump and can hop over kerbs on exit, while the front soaks them up.

Typical use:

> which end soaks up a kerb, a crest or a landing. Under EQUAL CATCH it decides which end catches the bigger drop, up to 2× at ±50.

When to stop:

> pushed past about halfway to even out bump between the ends, Bump Balance TIME SYNC or EQUAL FORCE does that by rule (the ≈ line says when).

**Brake Bias** (`brakes.bias`), ends STABLE / LOOSE:

◂ STABLE:

> brakes moved forward: the car stops straight and turns in tight under braking, and the fronts lock first if you brake too hard.

LOOSE ▸:

> brakes moved back: the rear helps rotate the car as you trail the brakes into a corner; too far and the rears lock first and the car spins under heavy braking.

Typical use:

> a few points either side of the centre; it reaches only 10 points each way.

When to stop:

> pinned at an end, the centre is wrong for how you brake: in PRO, Centre GRIP gives the shortest straight stop, and ENTRY solves the bias for the turn-in feel you ask for.

**Entry vs MID (PRO, Centre ENTRY)** (`brakes.entryTarget`). A `Field`, whose ends print numbers, so the section names them:

> TIGHTER (−)

> LOOSER (+)

◂ TIGHTER (−):

> entry tighter than mid-corner: the nose keeps pushing while you trail the brakes, and the car rotates only once you release them.

LOOSER (+) ▸:

> entry looser than mid-corner: the rear comes round as you trail the brakes, pointing the car at the apex; too much and it snaps on a hard stop into a tight corner.

Typical use:

> set mid-corner balance first, since ENTRY is measured against it. Brake Bias shows the bias the solve picked.

When to stop:

> when the bias stops at its end and says so, the brakes alone can't reach the target: tune entry with the diff's Entry or the mid-corner balance instead.

**Exit (diff)** (`drive.exit`), ends GRIP / LOOSE:

◂ GRIP:

> cleaner traction on power. On RWD and AWD, less rear lock, so the inside wheel can spin a little rather than the tail stepping out; on FWD, more front lock, which pulls the car out of the corner but adds push.

LOOSE ▸:

> more rotation on power. On RWD and AWD, more rear lock, so the tail steps out as you add throttle; on FWD, less front lock: a freer pivot with less understeer and more inside-wheel spin.

Typical use:

> the line on throttle out of the corner, once mid-corner is right. The readout shows the lock it gives.

When to stop:

> pinned at an end, check Diff Type first, since each type scales the lock. On a RWD DRIFT build the right half does nothing: the rear is already fully locked.

**Entry (diff)** (`drive.entry`), ends STABLE / LOOSE:

◂ STABLE:

> more decel lock. On RWD and AWD the rear stays in line when you lift or trail the brakes; on FWD it adds understeer on entry.

LOOSE ▸:

> less decel lock: the car rotates more freely into the corner as you lift; too far on RWD and a lift mid-corner swings the tail.

Typical use:

> how the car rotates on a lift or under trail braking. A SPORT diff has no decel lock, so the slider is hidden there.

When to stop:

> if the car still swings on a lift at full STABLE, the problem is mid-corner balance or the brakes, not the diff: look at ARB Bias or Brake Bias.

**Front Exit (AWD)** (`drive.frontExit`), ends PUSH / LOOSE:

◂ PUSH:

> more front lock on power: the front pulls harder out of the corner, adding understeer on exit.

LOOSE ▸:

> less front lock: the front lets the rear do the work, so exit is freer.

Typical use:

> AWD cars with strong rear rotation that want the front to help pull them straight.

When to stop:

> if you are pushing it to PUSH to stop the tail stepping out on power, move POWER SPLIT toward FRONT or the rear Exit toward GRIP first.

**Power Split (AWD)** (`drive.powerSplit`), ends FRONT / REAR:

◂ FRONT:

> more drive to the front: the car pulls straight out of corners and pushes wide when you add power early.

REAR ▸:

> more drive to the rear: the car rotates on power and feels more like RWD; too far and the tail steps out on exit.

Typical use:

> AWD exit balance. The recommended split already leans rear for the build: the REC mark, which a click sets.

When to stop:

> if you move it every time the springs or bars change, to hold the same exit, PRO's Split Mode SOLVE EXIT holds the exit for you.

**Exit vs MID (PRO, SOLVE EXIT)** (`drive.splitMode`), ends PUSH / LOOSE:

◂ PUSH:

> exit tighter than mid-corner: the car holds its line as you add power, and runs a little wide if you push it.

LOOSE ▸:

> exit looser than mid-corner: the car rotates as you add power, tightening the line; too far and it steps out.

Typical use:

> set once mid-corner is right. 0 is traction-neutral, each axle driven in proportion to its load.

When to stop:

> when the split reads LIMIT, the target needs more than 45–90% rear can give: move the rear Exit lock or the mid-corner balance instead.

**Ride Stiffness / Bottom-Out** (`ride.stiffness`), ends SOFT / STIFF:

◂ SOFT:

> softer springs: the tyres follow bumps and kerbs better on rough ground, but the car leans and pitches more, answers the steering later and runs out of travel sooner.

STIFF ▸:

> stiffer springs: less lean and pitch, and a quicker answer to the steering, but the car rides bumps harder and skips over rough surfaces instead of gripping.

Typical use:

> set it early, to suit the surface: the bars and dampers build on it. The TYPICAL bracket shows where the build usually sits.

When to stop:

> if you keep adding stiffness to stop the car leaning, use the bars: they cut roll without making the car harsher when both wheels hit a bump. If it is to stop the car bottoming, Stiffness BOTTOM G's sets that load directly.

**Rebound ζ / Settle Target** (`dampers.reboundZeta`, `dampers.settle`), ends SOFT / FIRM:

◂ SOFT:

> softer rebound: the wheels drop into dips freely, but the body floats and takes longer to settle after a bump or a change of direction.

FIRM ▸:

> firmer rebound: the body is held down, settles in fewer movements and takes its set sooner at turn-in; too far and the wheels can't drop back in time, so the car sinks down over a run of bumps and loses grip.

Typical use:

> how quickly the body settles after a bump or a quick change of direction. The TYPICAL bracket shows where the build usually sits.

When to stop:

> past 100% ζ the car settles slower, not faster, so stop well short of it. If only one end floats or feels tied down, use Damping Bias; if the car bottoms out, that is bump and springs, not rebound.

**Bump Ratio / Bump ζ** (`dampers.bumpRatio`, `dampers.bumpZeta`), ends SOFT / FIRM:

◂ SOFT:

> softer bump: sharp hits and kerbs are soaked up and the tyres stay on the road, but the car dives and squats faster and can use up its travel on a big landing.

FIRM ▸:

> firmer bump: the car holds itself up under braking and on landings; too far and it skips across kerbs and rough roads instead of absorbing them.

Typical use:

> below rebound on nearly every car: lower for rough roads and kerbs, higher for smooth circuits.

When to stop:

> if landings still use up the travel, Bump Mode LANDING sizes bump for the drop itself. If one end skips and the other doesn't, set Bump Balance to anything but SAME and use Bump Bias.

**Camber F** (`align.ofsCamberF`), ends LESS / MORE:

◂ LESS:

> less negative camber: the front tyres sit flatter on the straight, which helps braking, but the outside front gives up grip sooner in a corner and the car pushes wide.

MORE ▸:

> more negative camber: the outside front holds on better once the car leans, so it turns more mid-corner; too far and the tyre runs on its inside edge, which costs braking grip.

Typical use:

> trimming front grip mid-corner, a tenth or two at a time. AUTO has already allowed for the build and the car's roll.

When to stop:

> if a few tenths don't cure the push, camber isn't the cause: use ARB Bias. To move both ends together, use the target above instead: Camber Target, or Rest Camber under TERRAIN.

**Camber R** (`align.ofsCamberR`), ends MORE / LESS:

◂ MORE:

> more negative camber: the outside rear holds on better mid-corner, so the tail is steadier; too far and the rear tyres run on their inside edges, which costs traction in a straight line.

LESS ▸:

> less negative camber: the rear tyres sit flatter for better drive in a straight line, but the outside rear gives up grip sooner and the car rotates more.

Typical use:

> trimming how firmly the rear holds mid-corner, a tenth or two at a time.

When to stop:

> if the tail steps out only on throttle, use the diff's Exit; if it is loose all through the corner, ARB Bias is the stronger tool.

**Turn-in** (`align.ofsToeF`), ends STABLE / SHARP:

◂ STABLE:

> toward toe-in: the car tracks straighter and is calmer over bumps and under braking, but slower to answer the first touch of steering.

SHARP ▸:

> toward toe-out: the front bites sooner as you turn in; too far and the car wanders on the straights and the front tyres drag.

Typical use:

> the first moment of turn-in. Move it one 0.1° step at a time.

When to stop:

> past a step or two you mostly add drag and wander. For a sharper entry, move Brake Bias toward LOOSE or Damping Bias toward REAR instead.

**Rear stability** (`align.ofsToeR`), ends PLANTED / FREE:

◂ PLANTED:

> more toe-in: the rear stays in line when you lift, brake or get on the power, but the tyres drag on the straights and the car is slower to rotate.

FREE ▸:

> less toe-in: the rear rotates more freely when you lift and the tyres roll easier; too far and the tail is nervous under braking and at speed.

Typical use:

> calming or freeing the rear when you lift or brake. Move it one 0.1° step at a time.

When to stop:

> stop where the rear toe reaches 0 on most builds: past it the rear toes out and the tail is hard to catch. If it is still nervous under braking, use Brake Bias; on throttle, the diff's Exit.

**BEG Balance** (`beg.balance`), ends UNDERSTEER / OVERSTEER:

◂ UNDERSTEER:

> a stiffer front: the car runs a little wider past the apex and stays calm when you lift mid-corner.

OVERSTEER ▸:

> a stiffer rear: the car turns in sooner and rotates when you lift; too far and the tail steps out mid-corner.

Typical use:

> the last few clicks of mid-corner balance. ★ is the build preset's; TYPICAL is where builds like it usually sit.

When to stop:

> past halfway, the Balance Mode under it is probably the wrong one: try the other (the ≈ line says when that lands the same).

**BEG Throttle** (`beg.throttle`), ends GRIP / LOOSE:

◂ GRIP:

> the power goes down more cleanly: less wheelspin, and a tail that stays in line on exit.

LOOSE ▸:

> the car rotates more on power, tightening the line as you add throttle; too far and the tail steps out.

Typical use:

> how the car leaves a corner. Centre is the build's own lock.

When to stop:

> if the car is still loose on exit at full GRIP, the mid-corner balance is the problem: move Balance left. On a RWD DRIFT build the right half does nothing.

**BEG Stiffness** (`beg.stiffness`), ends SOFT / STIFF:

◂ SOFT:

> softer springs: the car soaks up bumps and kerbs, leans and pitches more, and answers the steering more slowly.

STIFF ▸:

> stiffer springs: the car leans less and answers the steering sooner, but rides bumps harder and skips over rough surfaces.

Typical use:

> matched to the surface: soft for rough roads and off-road, stiff for smooth circuits. TYPICAL shows where the build usually sits.

When to stop:

> if the car feels wrong at either edge of TYPICAL, check the Build: each build's ★ preset sits where that kind of car works.

**BEG Damping** (`beg.damping`), ends SOFT / FIRM:

◂ SOFT:

> softer damping: the body keeps moving after a bump and the car floats over rough ground, slower to settle into a corner.

FIRM ▸:

> firmer damping: the car settles sooner after a bump and takes its set quicker at turn-in, but rides harsher and can skip.

Typical use:

> how the car settles after a bump. FASTEST SETTLE, at centre, is the quickest return to rest.

When to stop:

> far right on a rough road, or far left on a smooth circuit, usually means the Build or Stiffness is wrong, not the damping.

---

## Mode suggestions (BEG / INT / PRO)

When a bias is doing by hand what another mode does by itself, one faint line in the hint colour
sits under the bias slider, naming that mode (`ModeSuggest`; the finders sit beside `switchSeed`).
No icon, no amber. It reads as below, followed by a **USE** button and **✕**:

> ≈ {mode} at {bias} · {why} ·

with, when no value of the new mode's bias keeps every printed value:

> {n} printed value{s} would move

**USE** switches the mode and sets the new mode's bias to the value that keeps the printed tune,
in one undo step. **✕** hides the line until the bias moves by the setting's `near` (10 on the ±50
sliders) or its mode changes, for this session only. A layout's MODE NOTES switch hides it, as it
hides the mode guide's lines. The mode buttons themselves are unchanged.

It shows only when all three hold:

1. **The numbers match.** The other mode gives the same output the bias controls with its own bias
   near its centre: within ±10 and at most half the user's, who is at least ±20 out. Brake Bias,
   whose shift runs ±10, uses ±4 and ±2; the Balance Target 0.02 and 0.01 (`SUGGEST_LIM`).
2. **The pair is one of these.** Nothing else is suggested: never a Build Type, MECH, CO-SOLVE,
   CHASSIS or MANUAL.
3. **The mode is in this tier.**

It is worked out 300 ms after the last change, so it never appears while a slider moves.

**ANTI-ROLL BARS → ARB Bias, and BEG's Balance** — from WEIGHT or CHASSIS, matching the bar split
before click rounding. Not while the bars have almost no stiffness to split, or under MAN.
SAME → OPPOSITE (BEG: COUNTER MY CAR):

> leans against the weight on its own, on any car

OPPOSITE → SAME, and in BEG COUNTER MY CAR → KEEP MY CAR:

> the bias is undoing what OPPOSITE adds

> the bias is undoing what COUNTER MY CAR adds

WEIGHT → NEUTRAL · CANCEL, INT and PRO only, and only when the rear/front spring ratio is ×1.25 or
more (or ×0.8 or less) and the bias pushes against the springs. At an ordinary ratio SAME −50
lands near CANCEL's centre on most cars, a coincidence with no reason to switch:

> undoes the springs on its own, and keeps up when they change

**DAMPERS → Damping Bias, and Bump Bias** — from STANDARD (Bump Bias: Bump Balance STANDARD),
matching the rear/front ζ ratio. TIME SYNC:

> follows the spring ratio

EQUAL FORCE:

> follows weight and springs

**BRAKES → Brake Bias** (PRO) — Centre REC plus a shift landing near GRIP's bias. GRIP:

> follows braking load and grip

**BALANCE → Mech Balance Target / Balance Offset** (PRO, while a solve aims at the target) — a
NATURAL or RANGE offset landing near another mode's anchor. NATURAL, RANGE, GRIP, PHASE:

> follows the car's natural balance

> follows the build's RANGE band

> follows the car's grip balance

> balances entry, mid and exit as the car changes

---

## Build-mode marks (INT / PRO)

A mode selector's option that suits the Build Type carries a small ◆ (`BUILD_MODE`, beside
`MODE_GUIDE` in `index.html`). It is guidance, not a button and not a preset: the ★ still means
only the build's factory preset, a Build pick never switches a mode, and nothing stores the mark.
Beginner shows none. A build left out of a selector's rows has no ◆ there; a default that is just
the default gets none, but for DIFF TYPE on STREET, where SPORT is a real recommendation.

Nudge ✱ marks a strong reason: those entries also get a line under their selector pointing into
COMPARE (at most one per section). The others get the ◆ and COMPARE's WHY FOR <BUILD> only.
Estimate rows are listed in [KNOWN_ISSUES.md](KNOWN_ISSUES.md). DIFF TYPE's rows are the diff
recommendation itself (`DIFF_TYPE_BY_BUILD`, `DIFF_REC_REASON`).

**The ◆** sits in the option button's top-right corner (`data-build-mode`, a CSS `::after` in the
build colour, so the label and the column fit are unchanged; `buildModeColorOf`), titled "Suits RALLY: see COMPARE"
unless the button has its own title (a greyed one's "Enter ride heights in CHASSIS"). No ◆ where the
layout hides that choice (the edit view shows it, faded), and none with MODE NOTES off. A choice the
selector doesn't offer here (a PRO-only one in INT, EQUAL CATCH outside LANDING) has no button to
carry it; a greyed one keeps it. Balance Target's ◆ is grey (C_TAG), not violet: it sits beside the
Balance Guide, so a violet ◆ there would read as a marker on it.

**The nudge line**, under the picked option's line and above COMPARE ▸ (`data-build-nudge`):

> ◆ {option} suits {BUILD}. See why ▸

with DIFF TYPE's option as "{type} diff" (`buildNudgeLabel`: its options share the builds' names,
so "RALLY suits RALLY" would read as an echo), and the greyed button's title after the first sentence where it is greyed. **See why** opens
COMPARE with the ◆ option's row open and scrolls to it, once: COMPARE's own toggle reopening it later doesn't scroll; it never picks the mode. A section shows at most one: the
first nudge entry, in the table's order, that is offered, not hidden and not picked. None shows in
a section where a mode suggestion line shows (the suggestion is about this tune; the ◆ about the
build; one under a slider the layout hides doesn't count). While the suggestion snapshot is worked
out after an edit (300 ms) the last worked-out sections stand (`suggestedSecsOf`), so no line drops
out on a drag's first tick and moves the slider below it under the finger. On a phone See why takes
a tap around its text (`.bm-why::after`), as the ⓘ marks do. Once the
◆ option is picked there is no line: the lit button with its ◆ says it.

**WHY FOR {BUILD}** heads the ◆ option's text in COMPARE, above Pick this if, on a left rule in the ◆'s colour:
the row's why, then, when the build's factory preset loads another option, one more sentence
(`buildModePresetNote`):

> The {BUILD} preset loads {option}; {◆ option} is the step after it.

(DIFF TYPE: "The {BUILD} preset loads {type}.") The block's tags add "◆ {BUILD}", and the table row
gets a ◆. A Build pick changes all of it on the next render; nothing is stored or undone separately.

| Selector | Build | ◆ | Nudge | Estimate | Why |
|---|---|---|---|---|---|
| `balance.targetMode` | TRACK | GRIP | — | — | A circuit tune is judged neutral at the limit mid-corner, which is what GRIP aims for. |
| `balance.targetMode` | RACE | GRIP | — | — | A circuit tune is judged neutral at the limit mid-corner, which is what GRIP aims for. |
| `balance.targetMode` | DRIFT | RANGE | — | yes | A drift car's balance sits far from most cars' own lean. RANGE aims at the DRIFT band instead of a step off natural. |
| `arb.mode` | TRACK | ROLL ° | — | yes | A circuit car is tuned to a lean figure. ROLL ° holds it while the springs change (TRACK runs 1.2–2.0°). |
| `arb.mode` | RACE | ROLL ° | — | yes | A race car is tuned to a lean figure. ROLL ° holds it while the springs change (RACE runs 0.6–1.2°). |
| `arb.mode` | RALLY | 1-WHEEL % | ✱ | — | Gravel and broken roads hit one wheel at a time. 1-WHEEL % caps the bars by what they add to that hit, so each wheel follows the ground (RALLY runs 5–10%). |
| `arb.mode` | OFFROAD | 1-WHEEL % | ✱ | — | Rocks and ruts lift one wheel at a time. A low 1-WHEEL % keeps the bars out of the way (OFFROAD runs 2–8%). |
| `arb.balMode` | TRACK | NEUTRAL · EQUAL ROLL | — | — | Circuit tunes set balance with the Rear/Front Multiplier. NEUTRAL then adds roll stiffness without moving it. |
| `arb.balMode` | RACE | NEUTRAL · EQUAL ROLL | — | — | Circuit tunes set balance with the Rear/Front Multiplier. NEUTRAL then adds roll stiffness without moving it. |
| `arb.neutralMethod` | TRACK | EQUAL ROLL | — | — | Flatter and quicker to respond, at the balance the springs already give. |
| `arb.neutralMethod` | RACE | EQUAL ROLL | — | — | Flatter and quicker to respond, at the balance the springs already give. |
| `ride.ref` | OFFROAD | SHARED | — | yes | With BOTTOM G's, both axles bottom out on the same hit, and RIDE BALANCE SHARED unlocks. |
| `ride.ref` | DRAG | REAR | — | — | A drag tune is the rear's squat on launch, so the rear spring is the one you set. |
| `ride.stiffMode` | RALLY | BOTTOMG | ✱ | — | Rally cars run out of travel before they run out of Hz. BOTTOM G's sets the springs by the hit they take before bottoming. |
| `ride.stiffMode` | OFFROAD | BOTTOMG | ✱ | — | Trucks and buggies land jumps. BOTTOM G's sets the springs by the landing they take before bottoming. |
| `ride.hzMode` | RALLY | FLAT RIDE | — | — | Fast, bumpy stages: FLAT RIDE times the rear to the front, so the car doesn't pitch over crests. |
| `ride.hzMode` | OFFROAD | SHARED | ✱ | — | Both ends take the same hit before bottoming, so neither axle bottoms first on a landing. |
| `dampers.balMode` | RALLY | TIME SYNC | ✱ | — | Stage roads hit both axles in quick succession. TIME SYNC settles both ends at the same moment, so the car stays level over crests and ruts. |
| `dampers.bumpMode` | RALLY | LANDING | ✱ | — | Bump set from a drop height, so the car takes a landing without bottoming. |
| `dampers.bumpMode` | OFFROAD | LANDING | ✱ | — | Bump set from a drop height, so the car takes a landing without bottoming. |
| `dampers.bumpBalMode` | RALLY | EQUAL CATCH | ✱ | — | Under LANDING, both axles catch the same drop, so the car lands level. |
| `dampers.bumpBalMode` | OFFROAD | EQUAL CATCH | ✱ | — | Under LANDING, both axles catch the same drop, so the car lands level. |
| `brakes.centre` | TRACK | GRIP | — | — | Braking zones into hard stops reward stopping distance. GRIP centres the bias on the grip each axle has. |
| `brakes.centre` | RACE | GRIP | — | — | Braking zones into hard stops reward stopping distance. GRIP centres the bias on the grip each axle has. |
| `drive.diffType` | STREET | SPORT | ✱ | — | accel-only lock — clean exit traction without decel snap |
| `drive.diffType` | TRACK | RACE | ✱ | — | sharpest, most predictable lock — best for grip driving |
| `drive.diffType` | RACE | RACE | ✱ | — | sharpest, most predictable lock — best for grip driving |
| `drive.diffType` | DRIFT | DRIFT | ✱ | — | most aggressive engagement — maximises rotation and wheelspin |
| `drive.diffType` | RALLY | RALLY | ✱ | — | softer lock curve — suited to mixed-surface transitions |
| `drive.diffType` | OFFROAD | OFFROAD | ✱ | — | most compliant — low-traction stability and forgiveness |
| `drive.diffType` | DRAG | RACE | ✱ | — | sharpest, most predictable lock — best for grip driving |
| `drive.splitMode` | TRACK | SOLVE EXIT | — | — | Once mid-corner is set, the split is set by how loose exit should be against it. |
| `drive.splitMode` | RACE | SOLVE EXIT | — | — | Once mid-corner is set, the split is set by how loose exit should be against it. |
| `align.mode` | OFFROAD | TERRAIN | — | yes | Desert trucks run their tyres flat at rest, not mid-corner. TERRAIN keeps a soft truck's body roll from running the camber to the limit. |

No ◆ for any build:

- `build.type`: the build itself.
- `drive.diffMode`: AUTO is every build's answer; MANUAL is for copying a tune.
- `arb.splitDir`: chosen by the car's weight, not the build; the ARB Bias suggestion covers it.
- `dampers.reboundMode`: how you think about damping, not what the build needs.
- `chassis.cgSource`: about the data you have, not the build.
- `brakes.stock`: about the car's brakes, not the build.
- `arb.springShare`: a CO-SOLVE detail, not a build choice.
- `beg.balMode`: Beginner's, which shows no ◆.

## BEG panel

The BEG sidebar's panel, in three headed groups: **1 · YOUR CAR** (Layout, Weight, Front
Weight Bias), **2 · WHAT IT'S FOR** (Build) and **3 · FEEL** (Stiffness, Balance, Damping,
Throttle). Layout and Build share their text with the INT/PRO controls through `HINT_LAYOUT`
and `HINT_BUILD_TYPE`, so the two tiers can't drift apart. In the quotes below `{build}` is the
build picked (`BUILD_LABEL`).

Each FEEL slider draws its build's TYPICAL bracket and a clickable build point, **★**: the
value of that build's factory preset (`buildPresetOf`). The label is a bare ★ so it fits beside
the centre's own label; each hint names the build.

**Layout** (also CHASSIS, INT/PRO):

> Which wheels the engine drives. It changes the differential and alignment recommendations.

**Build** (also Build Type in BUILD, INT/PRO):

> The car's intended use, an input to AUTO like Layout. It shifts the differential and brake recommendations and the RANGE balance band, and suggests an alignment (the button on its card). In INT and PRO, a ◆ marks the modes that suit it.

Under it, beside **USE ALL**, which loads the build's preset (its title says so: *Load the
{preset} factory preset: every FEEL slider to its ★ mark, and its diff. One ↩ undoes it.*):

> The ★ marks below are the {preset} preset. Picking a build moves the results' diff locks{AWD:, centre split} and brake balance, not these sliders. Its alignment is the button on the ALIGNMENT card.

It once ended "Picking a build moves nothing by itself.", true only of the FEEL sliders: a pick
moves every card Build Type is an AUTO input to.

**Weight:**

> Total vehicle weight. Find this on the car's stat page.

**Front Weight Bias:**

> Share of weight on the front axle, from the car selection screen. 50% = an even split.

**Stiffness:**

> How stiff the springs are. Softer soaks up bumps and leans more; stiffer leans less and reacts quicker, and wants a smooth surface. ★ is the {build} preset's; TYPICAL is where {build} builds usually sit.

**Balance** (readout MORE UNDERSTEER / AS THE CAR / MORE OVERSTEER; centre point YOUR CAR):

> Moves the handling from where your car sits on its own (centre, YOUR CAR). Right turns in and rotates more; left is steadier. It moves the bar split and the rear spring ratio together. ★ is the {build} preset's.

Its Balance Mode (KEEP MY CAR / COUNTER MY CAR) has the picked option's line and a COMPARE
section under it, from the [mode guide](#beg--balance-mode). A second line,

> Bars at minimum: springs carry Balance.

shows, with the choice greyed, when automatic bars carry under 2.5% of the roll
stiffness: stiff springs leave them at their minimum, and moving the split changes nothing.

**Damping** (the box shows rebound ζ; centre point FASTEST SETTLE):

> Rebound damping, as rebound ζ in the box. SOFT is lighter and livelier (agile); FIRM settles bumps and weight shifts quicker and is more planted (stable). Bump damping follows it. ★ is the {build} preset's.

**Throttle** (readout MORE TRACTION / AS BUILT / MORE ROTATION, or MAX LOCK):

> How the car behaves on power out of a corner, through the diff's lock. GRIP puts the power down more cleanly; LOOSE lets the car rotate more.{note} ★ is the {build} preset's.

`{note}` is empty except on a RWD DRIFT build, where it is:

> On RWD DRIFT the rear is already fully locked: the right half does nothing.

Notes under Throttle: with a MANUAL diff (the tier switch clears it, but a share code or garage
load can bring one in at BEG) the slider is locked, reading SET IN PRO, over *Diff set by hand in Pro.*; and
when the diff's entry lock is not 0 on a diff that has one (Beginner has no slider for it, so the
note says what it is rather than naming the field):

> Off throttle into corners the diff is also set, to {±n} ({steadier|looser}): INT has a slider for it.

**Switching into Beginner**, when its simple modes (`BEG_LOCK`) changed anything or springs or dampers
were on MANUAL (Stiffness, Rebound Mode, Bump Mode), a dismissable note at the top names what
(`BEG_LOCK_LABEL`):

> Beginner uses simple damping and balance modes, so switching here reset {settings}. Back in INT or PRO, ↩ restores {them}.

---

## CHASSIS

Layout uses `HINT_LAYOUT`, quoted under [BEG panel](#beg-panel).

In PRO the section is split by where each value comes from, under three `SrcHead`
group headers: **FROM THE GAME** (*stat, selection & upgrade screens*) — Layout,
Weight, Front Weight Bias, TYRE SIZE, CG Height Source with Ride Height, and MEASURE
NAT BAL; **LOOK UP ONLINE** (*not shown in game · car's spec sheet*) — Wheelbase and
Track Width; **ESTIMATES** (*not shown anywhere · typical values*), shown only when it
has something in it — a MANUAL CG Height and BeamNG's motion ratios. Below PRO every
input is in-game and there are no headers. With MANUAL CG in PRO, the CG source block
reads *CG Height is entered under ESTIMATES below ↓*.

**Weight:**

> Total vehicle weight, from the car's stat page. Scales the spring, damper and ARB outputs.

**Front Weight Bias:**

> Share of weight on the front axle, from the car selection screen. 50% = an even split; most front-engined cars are 52–58%.

**TYRE SIZE** (INT and PRO; the text differs by tier, since GRIP BIAS is PRO-only):

> Sidewall size, e.g. 265/35R18, from the upgrade screen. Its radius feeds the RIDE HEIGHT CG estimate below.

> Sidewall size, e.g. 265/35R18. Wider = more grip at that end: it moves GRIP BIAS, not roll stiffness.

**MEASURE NAT BAL** (PRO; last item under FROM THE GAME):

> Reads natural balance from the game instead of predicting it from the track widths below, which it then hides. Opens Tune Check's MEASURE step; the reading shows here and ✕ clears it.

**Wheelbase** (PRO):

> Axle-to-axle distance. Forza doesn't show it: look it up in the car's spec sheet online. Typical cars run 2400–2900 mm. Still used when a MEASURE NAT BAL reading replaces the track widths.

**Track Width F / Track Width R** (PRO; while a measured natural balance is in use they are replaced by *Track widths not needed: the MEASURE NAT BAL reading above replaces them.*):

> Distance between left and right wheels at the front. Forza doesn't show it: look it up online, or skip it with MEASURE NAT BAL. Typical: 1400–1800 mm. Wider = more roll resistance.

> Distance between left and right wheels at the rear. Forza doesn't show it: look it up online, or skip it with MEASURE NAT BAL. Typical: 1400–1800 mm, often slightly wider than the front. Wider = more roll resistance.

**Motion Ratio F / R** (PRO, BeamNG) — `{side}` is front or rear:

> How far the {side} spring and damper move per unit of wheel travel; 1.0 = direct-acting. Lower raises the output rates. Leave at 1.0 unless you know the geometry.

**Damper MR F / R** (PRO, BeamNG) — `{side}` is front or rear, `{ax}` F or R:

> Where the {side} damper mounts. SAME uses Motion Ratio {ax}; OWN takes its own ratio, for a damper on a different point of the arm than the spring. Moves the printed damping only.

**JBEAM ADJUST** (PRO, BeamNG) — on the Spring F row only, scale then offset:

> The jbeam's multiplier on the menu value: "$=$spring_F * 0.8" is 0.8. 1 when there is none.

> The jbeam's constant, with its sign: "$=$damp_bump_R - 1000" is −1000. 0 when there is none.

**ARB Motion Ratio F / R** (PRO, BeamNG):

> Length of the {side} anti-roll bar's arm as a fraction of track; a typical inboard link is 0.4–0.5. Lower raises the printed ARB rate only, not the solve.

**CG Height Source:**

> RIDE HEIGHT estimates CG height from the ride heights plus tyre radius, once both are entered. MANUAL takes a CG height you type, such as the BeamNG helper's. Ride heights count either way.

**Ride Height F / Ride Height R** (always shown; blank = not set) — `{unit}` is the length unit:

> Front ride height at rest, as the car's stat/tuning screen shows it ({unit}). Measures travel, and feeds the CG estimate. Blank = not set.

> Rear ride height at rest, as the car's stat/tuning screen shows it ({unit}). Blank = not set.

**CG Height** (MANUAL source):

> The game doesn't show CG height: use about 400–460 mm for sports cars, 480–550 for sedans, 580–700 for SUVs. Higher = more roll and load transfer.

---

## DRIVETRAIN

**DIFF TYPE** (INT/PRO, Horizon only):

> Match the diff fitted to the car: the same lock % locks harder on RACE or DRIFT than on RALLY or OFFROAD. SPORT is accel-only, so its decel controls hide.

**Differential Mode** (PRO):

> AUTO (default) works out every lock from your car and the sliders below. MANUAL has you set each lock % directly.

### AUTO sliders

**FRONT AXLE → EXIT** (AWD, INT/PRO):

> Front accel lock. Toward PUSH = more front pull and exit understeer; useful on AWD cars with strong rear rotation. Toward LOOSE = less front lock than AUTO, a freer exit.

**EXIT** — FWD, RWD, then AWD (the rear axle's EXIT):

> Front accel lock. Left (GRIP) = more stable, less wheelspin: more lock for exit traction, but more push. Right (LOOSE) = less lock, less understeer.

> Rear accel lock. Left (GRIP) = more stable, less wheelspin: less lock, cleaner exit traction. Right (LOOSE) = more lock, more power oversteer on exit.

> Rear accel lock, with the front lock easing as it rises (F.Accel, above). Left (GRIP) = more stable, less wheelspin: less lock, more traction. Right (LOOSE) = more lock, more exit oversteer.

**MANUAL diff below PRO** — a note under the diff controls, in place of the AUTO sliders, when a
share code or garage load brings a MANUAL diff in at BEG or INT. It reads "This tune's diff locks
were typed in MANUAL, a PRO-only mode:", then the locks in use (accel and decel, or front, rear and
center split on AWD; decel left out on a Sport diff), then:

> Switch to PRO to edit them or return to AUTO.

**ENTRY** (not on a Sport diff) — FWD, RWD, then AWD:

> Front decel lock. STABLE = more lock, more entry understeer. LOOSE = less lock, freer corner entry.

> Rear decel lock. STABLE = more lock, resists lift-off oversteer. LOOSE = less lock, freer rotation on entry.

> Rear decel lock. STABLE = more lock, resists lift-off oversteer. LOOSE = less lock, more rear rotation on entry.

**Split Mode** (PRO, AWD, not on a Sport diff):

> SET takes the POWER SPLIT slider. SOLVE EXIT picks the split for you, from the springs and bars as they are, so corner exit sits where you put it against mid-corner. Idle while the Balance Target is PHASE, which balances exit itself.

Under SOLVE EXIT while the Balance Target is PHASE, a note under the buttons:

> PHASE is balancing EXIT with the springs and bars, so SOLVE EXIT is idle and POWER SPLIT below sets the split.

**Exit vs MID** (SOLVE EXIT, in place of POWER SPLIT):

> How much looser (right) or tighter (left) corner exit sits than mid-corner, in grip %. 0 is traction-neutral; REC is where the recommended split puts it. The split it takes shows on the right.

**POWER SPLIT** (AWD), and MANUAL's Centre Split below: one hint, `powerSplitHint`, naming the
REC mark's split and the build's reason (`CENTER_REASON`). It took over from the output's CENTRE
SPLIT box, which said the same beside a → USE until it was removed:

> Share of drive sent to the rear; toward REAR = more oversteer. REC {n}% rear for a {BUILD} build: {reason}. Click REC to set it. It follows your car: weight bias, CG height and wheelbase move REC, and the split keeps its distance from it.

PRO adds the breakdown that box listed:

> Traction-neutral {n}% · {BUILD} bias +{n}%.

### MANUAL fields (PRO)

Every lock field (not Centre Split) marks the selected diff type's typical range on its
own slider, as a zone labelled `TYPICAL lo–hi%` (`typicalMarks`; see
[SLIDERS.md](SLIDERS.md)). AWD Front Decel's is a single point, `TYPICAL 0%`. Centre Split
marks the recommended split instead, as a `REC` point.

AWD, **Front Accel / Front Decel / Rear Accel / Rear Decel / Centre Split:**

> Front lock under power. Higher = more front pull on exit, but more understeer.

> Front lock off throttle. Keep it at 0: any more strongly adds entry understeer.

> Rear lock under power. Higher = more exit oversteer.

> Rear lock off throttle. Lower = more entry rotation (and lift-off oversteer); higher = a more stable entry.

Centre Split takes POWER SPLIT's hint, above.

RWD / FWD, **Accel Lock** — RWD uses the AWD Rear Accel text above; FWD:

> Front lock under power. Higher = more exit understeer.

RWD / FWD, **Decel Lock** (not on a Sport diff) — RWD uses the AWD Rear Decel text above;
FWD:

> Front lock off throttle. Lower = less entry understeer.

---

## BUILD

Build Type uses `HINT_BUILD_TYPE`, quoted under [BEG panel](#beg-panel).

---

## BRAKES (INT+)

**Brakes** (RACE / STOCK), first in the section:

> STOCK = no race brakes fitted. Forza only lets you set brake balance with race brakes, so STOCK leaves the brakes out of every calculation: no bias to set, and nothing from the brakes in the balance.

On STOCK every other BRAKES control is hidden and this line stands in for them:

> Stock brakes: brake bias is left out of the balance and the outputs. Your bias settings are kept for RACE.

**Brake Bias** — `{recommended}` is `recBrakeBias`:

> Shifts the recommended brake bias ({recommended}% front). LOOSE moves it rearward for more rotation on the brakes; STABLE forward for a steadier entry. Stays within 40-68%.

With Centre on GRIP (PRO), `{grip}` is `gripBrakeBias`:

> Shifts the GRIP brake bias ({grip}% front). LOOSE moves it rearward for more rotation on the brakes; STABLE forward for a steadier entry. Stays within 40-68%.

The readout is `{bias}% F`, with `· HELD` added when the centre minus the shift lands outside 40–68%
and the bias sits on the stop instead (`brakeBiasHeld`), as the diff's hint says `held to` for a
clamped lock.

**ENTRY BRK** (PRO, under the Centre toggle) — the ENTRY phase's BRK term, signed, coloured
neutral / oversteer / understeer as in the expanded panel; `{entry g}` is `ENTRY_G`, `{ideal}` the
rounded `idealBias`:

> What this brake bias adds to the ENTRY (trail-braking) phase, as in the expanded Handling Balance panel. 0 at GRIP with a {entry g} g Decel ({ideal}% front on this car); each point of bias moves it about half a percent.

**Centre** (PRO):

> REC = the recommendation, with build offsets. GRIP = where both axles reach their braking limit together at the Decel below. Brake Bias shifts either. ENTRY = solved for trail braking: how turn-in on the brakes sits against mid-corner.

**Entry vs MID** (PRO, Centre ENTRY):

> How much looser (+) or tighter (−) the car should be trail braking into the corner than mid-corner, in the expanded panel's grip-margin percent; the bias is solved for it. 0 = like mid-corner. The off-throttle diff and damping are not included.

With Centre ENTRY the Brake Bias slider is replaced by a plain `{bias}% F` readout. When the target
is out of reach the `brake.entry` flag says so, and the readout carries its badge.

**Decel** (PRO, Centre GRIP):

> How hard GRIP assumes you brake. More decel moves more load forward, so GRIP moves forward: about 1.0 g for threshold braking, less for a lighter trail-brake. Left = more decel, a steadier entry; right = less, a looser one.

---

## BALANCE (PRO)

**Balance Target** (the target-mode toggle):

> What the target is measured from: NATURAL = offset from natural balance, RANGE = from the RANGE middle, GRIP = from GRIP TARGET, PHASE = from PHASE TARGET, MANUAL = a raw value (e.g. 0.60).

**Mech Balance Target** — NATURAL, then MANUAL:

> Offset from natural balance: 0 = natural, positive = more rear bias (oversteer), negative = more front (understeer). The TYPICAL bracket is the BALANCE GUIDE's RANGE for this build.

> The raw Mech Balance to solve toward, e.g. 0.60; it stays put when the chassis changes. Above 0.50 = oversteer tendency, below = understeer. The TYPICAL bracket is the BALANCE GUIDE's RANGE for this build.

**Balance Offset** — RANGE, then PHASE, then GRIP:

> Offset from the middle of the RANGE band: 0 = middle, positive = more rear bias (oversteer), negative = more front (understeer).

> Offset from PHASE TARGET: 0 spreads entry, mid-corner and exit evenly about neutral, positive = more rear bias (oversteer), negative = more front (understeer).

> Offset from GRIP TARGET: 0 cancels the chassis's grip tendency, positive = more rear bias (oversteer), negative = more front (understeer).

**EXIT Load** — PHASE only, under Balance Offset:

> How hard you drive out of a corner, in g. PHASE balances EXIT at this load against ENTRY's 0.3 g of braking: more load makes the drivetrain's push or rotation larger, so the target moves further to offset it.

**BALANCE GUIDE** (E3): the header, the CHASSIS rows NATURAL, GRIP BIAS and FOOTPRINT, the YOUR
TUNE strip's legend, the readouts CURRENT, from platform, from grip neutral and RANGE, and the
anchors line:

> Your mech balance against two zeros: NATURAL (platform neutral, the car with nothing added) and GRIP TARGET (grip neutral). Left is understeer (US), right oversteer (OS). Tap each row's ⓘ for details.

> Platform neutral: the chassis's own mech balance before any spring or ARB correction, predicted from geometry or your MEASURE NAT BAL reading.

> The car's own at-limit grip margin at its natural split, before tuning: − = the front lets go first (understeer), + = the rear does. Same unit as the Handling Balance bar. Not a mech balance, so not on the strip.

> Average track and tyre width against a 1.6 m, 265 mm reference, which reads 1.00. Wider feels more planted, narrower more agile. A character, not a balance: it leans the car neither way, and ignores mass, CG and wheelbase.

When tyre stagger alone moves GRIP BIAS by more than 1.0% (`staggerTermOf`), a line under GRIP BIAS says so:

> Tyre stagger shifts this by {n} percentage points. Read that size as an estimate; its direction holds.

> ▮ NATURAL, platform neutral: the car with no balance added. │ GRIP TARGET, grip neutral: where the grip model reads 0, what GRIP mode targets at a 0 offset. ▬ RANGE, the band for your layout and build.

> What your springs and bars achieve: green inside RANGE, orange above it (OS), blue below (US). When a target solve can't reach its request, a faded REQUEST marker shows where you asked for.

> CURRENT minus NATURAL: how much balance your tune adds to the car. ≈ platform within 0.015.

> CURRENT's at-limit grip margin, the Handling Balance bar's MID: how far the tune sits from where neither end lets go first.

> Recommended target band for your layout and build: a set amount of at-limit understeer or oversteer either side of GRIP TARGET, given below as grip margin. RANGE mode aims at its middle. It moves slightly with spring stiffness, as GRIP TARGET does.

> What brings CURRENT into RANGE, aiming at its middle: the setting to change when something solves toward a target, else the bars. Advisory: in GRIP and PHASE you may sit outside RANGE on purpose.

> What each anchored Balance Target mode aims at with a 0 offset; the active mode's is white. PHASE is at your brake bias, drive split and EXIT Load.

The readouts print `+0.064 · OS` / `≈ platform` (from platform), `−1.2% · US` (from grip neutral)
and `✓ in range` or `0.004 OS of range` (RANGE), from the "Balance Guide readouts" helpers. When
a MECH or CO-SOLVE request misses CURRENT by more than 0.01, the strip draws a REQUEST arrow, and the
`arb.balTarget` flag's badge sits beside YOUR TUNE. The anchors line reads
`anchors: GRIP 0.638 · PHASE 0.538 · RANGE mid 0.590`, PHASE adding `(out of reach)` past the
target band; the active mode's anchor is white only while something solves toward a target. The
guide's signed figures (GRIP BIAS, the readouts, RANGE's grip caption) print a true minus,
`fmtGuideSigned`, and RANGE's status is judged on the distance as printed, so a miss under 0.0005
reads `✓ in range`.

**MOVE** (`balanceMoveOf`), between the readouts and the anchors: `nothing: in range` inside the
band; with no target solve, `−0.018 toward US: rear bar softer or front bar stiffer` (toward OS:
`front bar softer or rear bar stiffer`); with one, `set the offset to …` (NATURAL),
`set MANUAL to …`, `set Balance Offset to …` (GRIP, PHASE, RANGE), or, when the setting already aims
at the middle and CURRENT is still outside, `a bar is at its limit; change springs or the other bar`
when a bar is at an end of its travel, else `the springs and bars can't reach it; change ride
stiffness or the bar settings` (RIDE BALANCE MECH, or MAN bars). PHASE with no anchor reads
`PHASE TARGET unavailable`. In range is the RANGE readout's own test.

**Balance Target controls locked** (nothing solves toward a target). Under MANUAL springs, then under MANUAL springs
and MAN bars, where the UNLOCK button goes too:

> The Balance Target controls unlock when something solves toward the target: with MANUAL springs, that is ARB Balance Mode MECH (ANTI-ROLL BARS). Until then the BALANCE GUIDE shows your car's current balance.

> The bars and springs are both typed by hand, so nothing can solve toward a target. The BALANCE GUIDE shows your car's current balance.

MEASURE NAT BAL sits in CHASSIS (see above), not here.

---

## ANTI-ROLL BARS

**Stiffness Mode** — the base text, then the BASIC sentence (Forza only), then the
rest; `{unit}` is "clicks" on Forza and, on BeamNG:

> rates in N/m

> Total ARB stiffness. AUTO: from the car's roll tendency.

> BASIC: a direct level.

> ROLL °: a target roll angle. SHARE %: a fraction of roll stiffness. 1-WHEEL %: capped in one-wheel bump. MAN: {unit} entered directly, so Balance Mode hides.

**ARB Stiffness** (BASIC, Forza) — `{limit}` is the game mode's ARB click limit:

> Overall ARB level: roughly 1 click at 0% to {limit} clicks (this game mode's limit) at 100%, per axle at an even split. Unlike SHARE %, it doesn't follow spring rate.

**AUTO Offset** (AUTO):

> Moves AUTO's roll target, the chassis's natural roll (equal 2.5 Hz springs, no bars) blended half-and-half with your springs' own. Right (+) = less roll, more bar; left (−) = more roll, less bar. Stiffer springs get softer bars either way.

Under the slider, a mono line: `target N.NN°/g · natural N.NN°`, AUTO's own target (its budget before
any growth) and the chassis's natural roll, plus `· raised for Balance Target`, muted like the rest of the line
while something holds the bars above it (`tune.arbAutoHeld`): `Balance Target` under MECH or
CO-SOLVE, `ARB Bias` when the bias steps past what AUTO's budget reaches, `NEUTRAL CANCEL` for CANCEL's
own growth.

**Target Roll Angle** (ROLL °):

> Body roll the bars are solved to allow. Low (≈0.5–1°) = stiff bars, flat cornering. High (≈3–5°) = soft bars, so the suspension articulates over terrain.

The box has no slider to draw a TYPICAL bracket on, so the build's band is a sentence at the end
(`BUILD_TYPICAL.arbRoll`; DRAG has none, and adds nothing):

> Typical for {build}: {lo}–{hi}°.

**ARB Share** (SHARE %):

> ARBs' share of total roll stiffness. 0% = springs only; the TYPICAL bracket is where this build usually sits. Higher = stiffer bars relative to springs, more abrupt load transfer.

**One-Wheel Coupling** (1-WHEEL %):

> Caps the bars by what they add to a one-wheel bump: on each axle, bar ÷ (2 × springs) in roll stiffness. Gravel ≈ 5–10%, tarmac up to ≈ 30%. Balance Mode still splits the bars; this sets how much there is to split.

Under the slider, two mono lines: `roll share N.N% · binds FRONT` (REAR, BOTH, or `no bars` at 0%),
the roll the cap leaves and the axle that reaches it first (`tune.arbWheel.bind`), then
`1-wheel Hz F N.NN (+N.N%) · R N.NN (+N.N%)`, each axle's spring Hz × √(1 + r) from the bars as
printed. An axle whose 1-click bar is already past the cap (`tune.arbWheel.floor`) is the
`arb.wheelCap` flag's to say.

**ARB F / ARB R** (MAN) — `{side}` is Front or Rear; BeamNG, then Forza:

> {side} Anti-Roll Spring Rate in N/m, as BeamNG's slider shows it. No ceiling; track width, ARB Motion Ratio and JBEAM ADJUST move this number.

> {side} ARB clicks, entered directly. This game mode's limit is {limit} clicks per axle.

**CO-SOLVE under MANUAL springs** — the button is greyed, with the tooltip `MANUAL springs are set by hand`.

**Balance Mode** (INT/PRO, not in MAN) — the base text, then the sentence PRO adds:

> Splits the bars front/rear. WEIGHT: by weight. NEUTRAL: from the springs (CANCEL offsets them, EQUAL ROLL matches them).

> CHASSIS: by natural balance. MECH, CO-SOLVE: solve to the Mech Balance Target.

**Split Direction** (WEIGHT / CHASSIS):

> SAME (default) follows the reference balance: a front-heavy car gets a front-heavy ARB split. OPPOSITE mirrors it around 50/50 so the bars counteract that tendency.

**Neutral Method** (NEUTRAL):

> CANCEL (default) splits the bars against the springs so the balance bar returns to neutral. EQUAL ROLL splits them in the springs' own proportion, adding stiffness without moving the springs' balance.

**Spring Share** (CO-SOLVE):

> How much of the balance correction comes from rear spring stiffness rather than the ARB split. AUTO searches for it; turn AUTO off to set it here.

**ARB Bias** — NEUTRAL with EQUAL ROLL, NEUTRAL with CANCEL, CHASSIS, then WEIGHT:

> Moves the ARB split off the springs' own proportion; centre leaves their balance untouched. UNDERSTEER = stiffer front bar. OVERSTEER = stiffer rear bar. Each step is 0.002 Mech Balance, ±0.10 at the ends.

> Moves the ARB split off the point that cancels the springs; centre cancels their bias. UNDERSTEER = stiffer front bar. OVERSTEER = stiffer rear bar. Each step is 0.002 Mech Balance, ±0.10 at the ends.

> Moves the ARB split off the car's calibrated natural balance, which centre matches. UNDERSTEER = stiffer front bar. OVERSTEER = stiffer rear bar. Each step is 0.002 Mech Balance, ±0.10 at the ends.

> Moves the ARB split off the car's weight balance, which centre matches. UNDERSTEER = stiffer front bar. OVERSTEER = stiffer rear bar. Each step is 0.002 Mech Balance, ±0.10 at the ends.

---

## RIDE

**RIDE REF.:**

> Which axle the stiffness slider sets. FRONT or REAR: that axle, the other is derived. SHARED: the average, with the mode below setting the ratio. Switching never changes the actual Hz.

Under MANUAL springs, where the mode guide's line and COMPARE go too, since they are about the slider:

> Which axle the damping modes anchor on. MANUAL springs are typed for each axle, so this never moves them.

**STIFFNESS**:

> What the stiffness slider below sets. HZ: spring frequency. BOTTOM G's: the vertical load at which the RIDE REF. axle bottoms out. BOTTOM G's needs ride heights (CHASSIS). MANUAL: type the game's own spring rates.

**Front Spring / Rear Spring** (STIFFNESS MANUAL), **Front / Rear Rebound** (REBOUND MODE MANUAL) and **Front /
Rear Bump** (BUMP MODE MANUAL) — `{side}` is Front or Rear. Springs in Forza, dampers in Forza, then either in
BeamNG (`{what}` is Spring, Rebound or Bump):

> {side} spring rate as the game shows it, in the unit picked under UNITS. It stays put when the car changes.

> {side} {what} clicks as the game shows them, 1 to {limit}. They stay put when the car changes.

> {side} {what} in {unit}, as BeamNG's slider shows it, with no ceiling. It stays put when the car changes; its Motion Ratio and JBEAM ADJUST do move it.

**Front / Rear / Avg Bottom-Out** (BOTTOM G's) — `{axle}` is front, rear or average,
following RIDE REF.:

> Vertical load, in g, at which the {axle} axle bottoms out, from static ride height and 1g sag. Saved with the build; Hz re-solves to hold it.

**Ride / Rear / Avg Stiffness** (HZ) — RIDE REF. REAR, SHARED, then FRONT:

> Rear spring frequency, the reference; the mode below derives the front. The TYPICAL bracket is where this build usually sits.

> Average of front and rear spring frequency; both axles move together while the mode below holds the ratio.

> Front spring frequency, the reference; the mode below derives the rear. The TYPICAL bracket is where this build usually sits.

**RIDE BALANCE** — the base text, then the sentence PRO adds:

> Derives the other axle's Hz. MULTIPLIER: fixed ratio. FLAT RIDE: less pitch bounce at Target Speed. INDEPENDENT: by hand. SHARED: same bottom-out g.

> MECH: from Mech Balance Target, not under NEUTRAL CANCEL. Hidden in CO-SOLVE.

**Target Speed** (FLAT RIDE) — RIDE REF. SHARED, REAR, then FRONT:

> Sets how the Avg Stiffness is split front/rear using flat-ride timing; the average stays put.

> Speed at which front and rear hit bumps in phase. Right (CITY) = lower speed, softer front. Left (OFF) = disabled, equal front and rear Hz.

> Speed at which front and rear hit bumps in phase. Right (CITY) = lower speed, stiffer rear. Left (OFF) = disabled, equal front and rear Hz.

**Rear Multiplier / Front Multiplier / F/R Ratio** (MULTIPLIER) — SHARED, REAR, then
FRONT:

> Rear-to-front Hz ratio; shifts stiffness between axles while Avg Stiffness holds the average.

> Front Hz as a fraction of rear Hz. ÷1.20 = front is 83% of rear Hz.

> Rear Hz as a multiple of front Hz. ×1.00 = matched; ×1.20 is a typical start. Higher leans toward oversteer.

**Front Hz / Rear Hz** (INDEPENDENT) — RIDE REF. REAR, then FRONT:

> Front spring frequency, set by hand; the stiffness slider above still sets the rear.

> Rear spring frequency, set by hand; the stiffness slider above still sets the front.

---

## DAMPERS

**EXPERIMENTAL: PILL** (the toggle above every other control, `suspos_damp_pill_v1`)
> A new way to set dampers, still being tried out. Same tune, same share codes: switching changes only what you see here.

**The pill's key** (the ⓘ beside TYPICAL)
> Dashed boxes: this build's usual rebound (white) and bump (teal). Purple: where the car rocks after a bump. The curve marks 10%. Thin cyan outline: under 1%. Grey hatching: an axle's rebound passes 100%.

Without ride heights the Test landing card's line, Enter ride heights in CHASSIS, is a button that goes there; it is plain text while the layout
hides that box.

**The pill's WHAT STAYS PUT note** (one line under its dropdowns, for the stroke last touched: what its first dropdown keeps, then what its
balance means, then any bias as an offset; {unit} is clicks, or N/m/s in BeamNG). Written out here as the app joins them, so not as quotes:

| Keeps | Reads |
|---|---|
| DAMPING, rebound | The damping stays; {unit} follow the car. |
| DAMPING, bump | Bump damping stays; {unit} follow the car. |
| SETTLE TIME | The settle time stays; damping follows the springs. |
| RATIO | Bump stays a share of rebound. |
| LANDING | Always the least bump that catches the drop. |
| CLICKS | The {unit} stay; damping changes with the car. |

| Balance | Reads |
|---|---|
| EVEN ζ | Same damping ratio at both ends. |
| TIME | Both ends settle together. |
| HYBRID | Halfway between TIME and FORCE. |
| FORCE | Both ends push equally hard. |
| ROCK (rebound only) | The split that rocks least at this damping, without leaning far to one end. |
| SAME AS REBOUND | Bump is split like rebound. |
| EQUAL CATCH | Both ends catch the same drop. |

**The pill's COMPARE KEEPS ▸, COMPARE BALANCE ▸ and WHAT MOVING R DOES ▸** (or B; under that note, for the same dot, one open at a time) are the standard controls' COMPARE ▸ and
EACH END ▸ text below, not a second copy: `pillWords` puts it in the pill's names (EVEN ζ for STANDARD, TIME for TIME SYNC, FORCE for EQUAL FORCE, ROCK for LEAST ROCK,
CLICKS or N/M/S for MANUAL, DAMPING for CHARACTER and INDEPENDENT) and drops what it says about sliders the pill doesn't have. The third gives a dot
both its directions, or up and down alone where it is locked, or bump is tied to rebound or to EQUAL CATCH. MODE NOTES off hides these, the note and the ◆ in the dropdowns.

**The pill's car** (the ⓘ on the side view under the pill)
> Let go of B and the car takes the test landing; let go of R and it takes a bump. Slow motion, not exaggerated. It stands at your ride heights, wheelbase and tyre sizes: the gap over each tyre is the travel before the bump stops. The body is a sketch.

Without ride heights:

> Let go of a dot and the car takes a bump. Slow motion, not exaggerated. Its height is a placeholder until you enter ride heights in CHASSIS. The body is a sketch.

When a change to the car (weight, springs, a loaded chassis) has moved the printed dampers since a damper setting was last changed, a line under
the note shows both: The car change moved Rebound 5.0 / 6.0 → 5.4 / 6.3. Changing any damper setting, an undo or a reload clears it.

Under the pad, **R balance** (or **B balance**, the dot last touched) names a strip of buttons, one per line: ζ, TIME, FORCE, HYBRID, and ROCK (rebound only).
HYBRID's and ROCK's own lines are drawn on the pill only while a dot is held to them.
Another balance keeps the dot's offset; pressing the one it is on takes the offset off, and that button's hover text ends "Press again for no offset".
The names on the pill itself are only names. With R's five, the label is just R.

The padlock at the end of the strip locks that dot's balance, with any offset from its line. Its hover text, for R: "Lock R's balance where it is: it then only moves up and down"; locked, "R only moves
up and down. Press to unlock"; greyed, "R has no balance of its own to lock".

The status line under it shows the worst live damper flag; with none, what the last change made on the pill did, for 6 s (`pillReport`, such as
TIME: rear rebound 6.4 → 5.4 · rear bump 3.6 → 3.0 · ROCK 0.3 → 5.8%); otherwise `pillSays`' plain words. The report gives facts, never a
verdict, and goes early when the next drag starts or the tune changes some other way. The words come from ζ and the
bias alone; they are a description, not a grade.

**REBOUND MODE** (INT/PRO) — MANUAL, SETTLE TIME, then CHARACTER:

> MANUAL: type front and rear rebound as the game shows them. Nothing is solved, and they stay put when the car changes. DAMPING BALANCE MODE goes, since each axle is set by hand.

> SETTLE TIME: set a target settle time and the app back-solves the rebound ζ that hits it on the ride-reference axle. DAMPING BALANCE MODE below sets how the other axle follows.

> CHARACTER: type rebound ζ directly on the slider below; nothing is back-solved.

**Settle Target** (SETTLE TIME):

> Target settle time after a bump; the app back-solves the rebound ζ that hits it. Right = shorter, tighter and more controlled. Left = longer, softer and more comfortable. Damping Bias skews the F/R timing.

**Rebound ζ** (CHARACTER):

> Damping ratio for the rebound (extension) stroke. The TYPICAL bracket is where this build usually sits; 70% (default) is Butterworth. Above 70% feels planted but stiff; above 100% (overdamped) sluggish.

**DAMPING BALANCE MODE:**

> How the anchor ζ becomes a front/rear split. STANDARD: a plain ratio. TIME SYNC: equal settle time. EQUAL FORCE: equal force. HYBRID: between those two. LEAST ROCK: least rocking after a bump.{tail}

`{tail}` depends on BUMP BALANCE. On SAME:

> Bump follows it unless BUMP BALANCE below says otherwise.

On any other choice (the heading then reads DAMPING BALANCE MODE · REBOUND):

> BUMP BALANCE is set below, so this splits rebound only.

**Damping Bias** — TIME SYNC, HYBRID, EQUAL FORCE, LEAST ROCK, then STANDARD. `{anchor}` is "the
Settle Target" under SETTLE TIME and "Rebound ζ" under CHARACTER:

> TIME SYNC: skews settle time front/rear; centre = equal settle time (anchored to {anchor}). Left (FRONT) makes the front settle faster, right (REAR) the rear.

> HYBRID: centre sits halfway between TIME SYNC and EQUAL FORCE (anchored to {anchor}). Left (FRONT) firms the front, right (REAR) the rear.

> EQUAL FORCE: skews actual damping force front/rear; centre = equal force (anchored to {anchor}). Left (FRONT) shifts force to the front, right (REAR) to the rear.

> LEAST ROCK: centre is the split that rocks the car least after a bump at this damping (anchored to {anchor}). Left (FRONT) firms the front, right (REAR) the rear.

> Your Ride Reference axle holds the base ζ (anchored to {anchor}); the other scales up to 2× at ±50 (SHARED: √2 each way). Firmer front leans understeer, firmer rear oversteer.

**BUMP MODE** — MANUAL, INDEPENDENT, LANDING, then BUMP RATIO:

> MANUAL: type front and rear bump as the game shows them. Nothing is solved, and they stay put when the car or the rebound changes. BUMP BALANCE goes, since each axle is set by hand.

> INDEPENDENT: set bump ζ directly, decoupled from rebound, e.g. soft bump with firm rebound.

> LANDING: set a drop height as a % of ride height and the app solves the softest bump ζ that absorbs it without bottoming, from the RIDE REF. axle's Hz and ride height. For rally, baja and trophy-truck builds.

> BUMP RATIO: set bump damping as a percentage of rebound ζ, so the two strokes stay linked.

BUMP MODE's line and COMPARE section are under the [mode guide](#mode-guide-beg--int--pro).

**Bump Ratio:**

> Bump damping as a percentage of rebound. Lower = softer over sharp hits, more compliant on rough roads; higher = more consistent between strokes. The TYPICAL bracket is where this build usually sits.

Under Bump Ratio and Bump ζ, in the Forza games, when 1 click is firmer on both axles than the build's
usual Bump ζ (`bumpFloorNote`; OFFROAD on most cars):

> Forza's softest bump, 1 click, is about {z}% ζ on this car, firmer than {build}'s usual {lo}–{hi}%. 1 click is as close as the game allows.

**Drop** (LANDING) — `{axle}` is front, rear or average by RIDE REF.; the drop's height, in the CHASSIS length unit, starts the slider's readout:

> Drop height the {axle} axle should absorb before the bump stops (the top {zone}% of travel), as a % of its ride height. Bump ζ solves to the softest that catches it, so it depends only on BOTTOM G's and this %. FLOOR means even 1% catches it.

**Bump ζ:**

> Bump damping ratio set directly, independent of rebound. Keep it below rebound for normal handling; BUMP BALANCE (or, on SAME, rebound's own split) divides it front/rear.

**BUMP BALANCE:**

> How the bump anchor becomes a front/rear split. SAME: as rebound, with the same Damping Bias. Any other choice gives bump its own mode and Bump Bias. EQUAL CATCH (LANDING only): each axle absorbs the same drop.

Under MANUAL rebound:

> How the bump anchor becomes a front/rear split. SAME: in the ratio of the rebound you typed. Any other choice gives bump its own mode and Bump Bias. EQUAL CATCH (LANDING only): each axle absorbs the same drop.

**Bump Bias** (BUMP BALANCE not SAME) — EQUAL CATCH, TIME SYNC, HYBRID, EQUAL FORCE, then STANDARD.
`{anchor}` is "Bump Ratio", "Bump ζ" or "the LANDING drop" by BUMP MODE:

> EQUAL CATCH: each axle solves its own bump ζ to absorb the drop; centre = equal drop. Left (FRONT) makes the front catch a bigger drop (firmer), right (REAR) the rear.

> TIME SYNC: skews bump settle time front/rear; centre = equal (anchored to {anchor}). Left (FRONT) firms the front bump, right (REAR) the rear.

> HYBRID: centre sits halfway between TIME SYNC and EQUAL FORCE for bump (anchored to {anchor}). Left (FRONT) firms the front bump, right (REAR) the rear.

> EQUAL FORCE: skews bump damping force front/rear; centre = equal force (anchored to {anchor}). Left (FRONT) shifts it to the front, right (REAR) to the rear.

> Your Ride Reference axle holds the bump anchor ({anchor}); the other scales up to 2× at ±50 (SHARED: √2 each way).

---

## ALIGNMENT (INT+)

**ALIGNMENT MODE:**

> AUTO: tyres flat mid-corner, from layout, weight bias, ride Hz and roll. TERRAIN: flat at rest for rough ground: little camber, slight toe-in, high caster. The sliders below move either. MANUAL: type exact values. Switching carries the numbers across.

**Rest Camber** (TERRAIN, in the Camber Target's place; `HINT_REST_CAMBER`), with the TERRAIN ⓘ term:

> Camber at rest. TERRAIN sets static camber to it with no roll term, so a soft truck is not pinned at the limit; the rear takes half (OFFROAD 0, a solid axle). The bar and VISUALS still grade mid-corner camber. Mark: the applied default. Bracket: your build.

**Camber Target** (AUTO and MANUAL, `HINT_CAMBER_TARGET`), with the Camber ⓘ term:

> Camber the tyre aims for mid-corner, at the tune's roll. AUTO sets static camber to reach it; the balance bar and VISUALS grade camber against it. Mark: the applied default. Bracket: your build. A FWD front aims 0.3° less.

**Build pick note** (under Build Type, INT/PRO BUILD and Beginner's WHAT IT'S FOR, while the build is
still the one picked): shown on AWD in AUTO, when the pick moved the centre split:

> Build → {BUILD}: centre split {old} → {new}% rear. ↩ undoes it.

**Intent sliders** (AUTO, `ALIGN_INTENT_ROWS`), each with the Alignment Intent ⓘ term:

> Front camber off the AUTO value. Right adds negative camber (more mid-corner grip on the outside tyre, so more turn), left takes it away.

> Rear camber off the AUTO value. Left adds negative camber (more rear grip mid-corner), right takes it away (freer rotation).

> Front toe off the AUTO value. Right is toward toe-out (sharper turn-in), left toward toe-in (steadier on straights).

> Rear toe off the AUTO value. Left adds toe-in (a planted rear on lift-off and braking), right takes it away (freer rotation).

> Caster off the AUTO value. Right adds self-centring and camber while steering at the cost of heavier steering; left lightens it.

**Camber F / Camber R / Toe F / Toe R / Caster** (MANUAL):

> Front static camber. Negative = top of the tyre leans inward.

> Rear static camber. Negative = top of the tyre leans inward.

The toe fields show and take the game's own number (`alignInGame`), so their hints follow the
game mode. Forza:

> Front toe as Forza shows it. Positive = toe-out, negative = toe-in.

> Rear toe as Forza shows it. Negative = toe-in.

BeamNG:

> Front toe. Positive = toe-in, negative = toe-out.

> Rear toe. Positive = toe-in.

> Caster angle. More = stronger self-centring and heavier steering.

---

## VISUALS

What each chart draws is explained in [VISUALS.md](VISUALS.md); this is only what
their ⓘ says.

**Question headers**, one ⓘ each, in order (lean, grip, ride, bottom, tyre), each opening its
`vis-*` glossary entry:

> Mid-corner balance in the Handling Balance bar's own words, from its MID figure. Below: the roll split and bars that set it.

> Which axle runs out of grip first in the phase picked, and what the other has spare; EVEN within 2%.

> The slower axle's settle time after one bump, from DYNAMICS. BUMP > REB = an axle's bump ζ is above its rebound.

> The load that bottoms each axle from rest (MED below 2 g, HIGH below 1.5 g), and the biggest drop both ends catch, as % of ride height.

> The outside tyre's camber at this tune's roll (RALLY ×0.7, OFFROAD ×0.6: a loose surface's grip) against the camber target: ON TARGET within 0.25°. Amber = an alignment value at its limit.

**ROLL SPLIT:**

> The car's front/rear share of roll stiffness: solid = springs, light = ARBs, grey tick = natural balance. Divide right of grey = more front stiffness (toward understeer), left = toward oversteer.

**RIDE Hz** — `{min}`–`{max}` is the Hz band (`HZ_MIN`–`HZ_MAX`):

> Front and rear ride frequency on one SOFT→RACE scale ({min}–{max} Hz). Amber = an axle's Hz hit a limit. Rings: where the derived axle would carry natural balance (grey) or the target (green), from WHICH WAY WILL IT LEAN?

**ARB** — BeamNG, then Forza:

> Front and rear bar stiffness in N/m on one shared scale. BeamNG has no ceiling, so there are no warning bands.

> Front and rear ARB clicks from 0 to the game's ceiling. Bands mark 50 / 75 / 90% of it.

**REBOUND ζ** and **BUMP ζ** (one part, two tracks on a shared 1–200% scale):

> Rebound damping ratio per axle, 1–200%: BOUNCY below 40, SOFT to 70, FIRM to 100, OVERDAMPED beyond.

> Bump damping ratio per axle on the same scale, graded on bump's own bands. The ring is that axle's rebound: a dot past it means bump is above rebound.

**DYNAMICS** — the ⓘ follows the view. RIDE, which adds the CYCLE 2 readout:

> Each axle settling back to ride height after one bump. Strip = ±10% of the initial displacement; dashed line = settle time (last exit); ring = first ride-height crossing. CYCLE 2 = height left after one cycle.

ROLL, which has no CYCLE 2:

> Each axle settling back to ride height after one bump. Strip = ±10% of the initial displacement; dashed line = settle time (last exit from the strip); ring = first ride-height crossing.

BUMP:

> Both axles after a step up in the road; the rear starts when its wheel gets there. White = the car's lean, dashed = the same car with equal Hz. ROCK-BACK = the largest nose-down swing, as % of the bump.

LANDING, under WILL IT BOTTOM OUT?:

> Each end takes the same hit from below: a drop as high as the ride height. More bump reaches the bump stops later and slower, then leaves a gap. LANDING's own drop is judged in words underneath.

WILL IT BOTTOM OUT? with ride heights not set shows one line in place of both its charts:

> CHECKING TRAVEL NEEDS RIDE HEIGHTS: ENTER RIDE HEIGHT F AND R IN CHASSIS.

Under the LANDING chart, and on the pill's Test landing card, the landing in words (`landingSays`): `Both ends bottom out`, `Front bottoms out`,
`Rear bottoms out` or `Both ends catch it`. Under BUMP MODE → LANDING a second line judges its own drop: `Your 220% drop: the front misses it`
(or `the rear misses it`, `neither end catches it`, `caught`). Each plot's readout is `landingEndSays`: `hits its stops at 2.1 mph`, `just reaches its stops` or `0.9 in to spare`.

**SAG vs LOAD** (with both ride heights entered):

> Solid line = compression from rest vs vertical load, from 1 g; dashed = ride height, and where they meet is the g that bottoms that axle. Short-dashed = outside wheel when cornering, from 0 g. Real springs stiffen near the top.

**ALIGNMENT → CAMBER vs ROLL** (Forza modes):

> The outside tyre's camber as the body rolls, from the static camber up by each axle's roll gain. Dashed = the camber target; dot = this tune's roll (×0.7 or ×0.6 with RALLY's or OFFROAD's alignment applied). A dot on its dashed line is AUTO on target.

**ALIGNMENT → RANGES:**

> Each value on its range: camber −5 to +5° and caster 1 to 7°, Forza's full range, and toe ±1°. A value past the strip pins to its end. Ring = AUTO (or TERRAIN); dot = the value in use, amber at LIMIT (held at the game's limit).

---

## Results panel — Forza cards

These six cards only render in Forza game modes (the `!physMode` block); BeamNG gets
the cards in the next section.

**ALIGNMENT** — under TERRAIN, one sentence in place of the next four (`alignHintLead`, which
BeamNG's ALIGNMENT cards share), `{rest}` being the Rest Camber (`restTargetOf`) and `{roll}` the alignment's roll:

> Recommended for fast rough ground. Camber set at rest, {rest}° (Rest Camber, no roll term); slight toe-in both ends; high caster. dyn = camber at {roll}° roll, what a corner leaves.

Otherwise (`alignLeadOf`) the first sentence depends on the alignment mode: MANUAL, then any other, where `{base}` is
`Baseline` or the build whose alignment is applied. The rest depends on layout, FWD then RWD and AWD. `{camber}` is the Camber
Target and `{roll}` the alignment's roll (`alignRollOf`):

> Manual values.

> {base} alignment.

> {lead} Camber targets {camber}° dynamic

> {aim}. FWD front camber reduced for traction.{toe} dyn = camber at the car's roll{surface}.

> {aim} at {roll}° roll{surface}.{toe} dyn = camber at that roll.

`{toe}` is nothing on the baseline, whose toe is 0, and with a build applied:

> Leans to toe-in for stability.

> Front leans toe-out on TRACK/DRIFT; rear toe-in except on DRAG.

`{surface}`, in both layouts' sentences, is nothing, except with RALLY's or OFFROAD's alignment applied (`ALIGN_SURFACE_G`, 0.7 and 0.6):

> ({g} g, a loose surface's)

Then, after either layout's sentence, `{steer}` being `CASTER_REF_STEER`:

> steer = camber caster adds to the outside wheel at {steer}° of steering. LIMIT = held at the game's limit.

and, under AUTO only, the terms behind each value (`computeAlignment`'s `why`, then `adjust`, the
intent offset; terms under 0.005° left out except the build base), e.g. `Camber F: TRACK -1.50, roll -1.38, adjust -0.30.`:

> Built from: {terms}

**ANTI-ROLL BARS:**

> Values for the game's ARB menu. FLOOR or CEILING: pinned at its range. The header names the stiffness and balance modes, then the roll reached. Rows: each bar's share of its axle and of both bars, less what the balance mode sets.

**SPRINGS:**

> Spring rates in the UNITS spring unit, for the tuning menu. Badge: stiffness band, or CLAMPED / LIFT RISK. The header names the Ride Balance mode and ride reference, or the typed rates under MANUAL; rows give what those leave to the solver.

**DAMPERS:**

> Rebound and bump click values for the game's damping menu. The header names the balance mode and where bump comes from, or the typed values under MANUAL; each row gives the figures those leave to the solver, not the ones they set.

**BRAKES** (the same text on the Forza and BeamNG cards):

> Brake balance starting point. Higher front bias adds entry understeer; lower adds rotation. Fine-tune in 1% steps by feel. The header names the Centre; the row gives the centre bias it works out.

It lives in one const, `HINT_BRAKES_OUT`, that both layouts read. With BRAKES on STOCK (INT+) the Balance row reads `STOCK`.
Under the REC Centre the hint adds the terms the recommendation sums (`brakeRecOf`'s `why`: front
weight, braking transfer, the build's offset even at 0, and in PRO the grip term unless 0), e.g.
`REC built from: weight 52, transfer +8, TRACK +3 = 63% front.`, with ` (held to 40–68%)` when the
span clamped it:

> REC built from: {terms} = {bias}% front{ (held to 40–68%)}.

**DIFFERENTIAL** — FWD, RWD, then AWD (`{rear %}` is the centre split; a Sport diff has no
centre lock, so its AWD text stops before "Centre"):

> Starting point; fine-tune in 1% steps. More accel lock adds exit traction and understeer. Decel near zero frees entry rotation.

> Starting point; fine-tune in 1% steps. More accel lock adds exit rotation. Low decel helps entry rotation; raise it for lift-off stability.

> Starting point; fine-tune in 1% steps. Front decel at 0 minimises entry understeer; keep rear decel low for rotation.{not on Sport:} Centre {rear %}% rear.

Under AUTO each diff hint (Forza's DIFFERENTIAL, BeamNG's FRONT and REAR DIFFERENTIAL) adds the
terms each lock starts from (`computeDiff`'s `why`), in Race-equivalent % before the clamp and the
diff type's conversion: the build's base first, then EXIT, FRONT EXIT, ENTRY and the weight split
where they move it (under 0.05 left out), e.g. on a RWD TRACK car with EXIT +10
`Accel: TRACK 35, EXIT +2. Decel: TRACK 12, weight -0.8.`. A lock whose terms sum past its range adds
`(held to {n})` (the effective % it was clamped to). A DRIFT build that lifts the ceiling says so:

> Built from (Race-equivalent %): {lock terms}

> A {BUILD} build lifts {the locks' | AWD: the rear locks'} ceiling to {n}%.

**Card headers** — the Forza cards write their header out (each view's `head`); BeamNG keeps the
short `header`, on its alignment, diff, CENTRE SPLIT and BRAKES cards and, for ARB, SPRINGS and
DAMPERS, on the suspension mode line above the suspension cards (INT+). By card:

- ALIGNMENT: the short header, on Forza's card too: `{AUTO | TERRAIN} · {BASELINE | BUILD}` (plus ` · ADJUSTED`), or `MANUAL`. After it, the
  button `[{BUILD}]`, whose title is `{BUILD}'s suggestion: {offsets} from the baseline.` (or `: the same as the baseline here.`), then
  `Click to apply.`, `Applied. Click for the baseline.`, `Applied, then adjusted. Click to clear the adjustments.` or `Held by your layout.`
- ANTI-ROLL BARS: the stiffness (`AUTO stiffness`, `BASIC {n}% stiffness`, `ROLL target {deg}°`,
  `bars {n}% of roll stiffness`, `MANUAL bars`) · the balance (`split by WEIGHT` / `CHASSIS`,
  `, reversed` with Split Direction, `NEUTRAL: equal roll` / `NEUTRAL: cancels the chassis`,
  `MECH balance → {t}`, `CO-SOLVE balance → {t}`) · `{deg}° roll`.
- SPRINGS: how the rear is set (`rear = front × {m}`, `FLAT RIDE at {speed}`, `rear set to {hz} Hz`,
  `rear solved for MECH {t}`, `both bottom out at {g} g`, `CO-SOLVED with the bars`) ·
  `{FRONT | REAR | AVERAGE} axle reference`; under MANUAL just `400 / 300 lb/in typed`.
- DAMPERS: `{mode} front/rear balance · bump {n}% of rebound` (or `bump catches a {n}% LANDING`,
  `bump set to {n}% ζ`), plus `bump balanced by {mode}` under an own BUMP BALANCE. A stroke on
  MANUAL prints its values instead (`6.0 / 4.0 rebound typed`, `3.6 / 2.4 bump typed`).
- BRAKES: `centred on the recommended bias for a {BUILD} build`, `centred on GRIP at {g} g`,
  `solved for ENTRY {t}% vs mid-corner`, or `STOCK — leave the game value`.
- DIFFERENTIAL: `AUTO locks for a {BUILD} build · {TYPE} diff` or `MANUAL locks · {TYPE} diff`, plus `SOLVE EXIT {target}%` while it sets the split (or `SOLVE EXIT idle (PHASE)`).

**Row figures** — Forza spells out what the BeamNG cards abbreviate: ARB rows read
`{n}% of axle roll` and `{n}% of both bars` (`% roll` / `% ARB` on BeamNG), SPRINGS rows
`{n}% of axle roll`, and a non-Race diff's lock rows `acts like {n}% RACE` (Horizon only: BeamNG's one diff is at Race's scale).
Lock tags are OFF, LOW, MEDIUM, HIGH and MAX.

**Output figures** — which row figures show follows the layout's FIGURES settings (CODE_MAP,
Output figures): under AUTO a figure that only repeats a sidebar setting is left out, and each
tier has its own defaults on top. BEG always shows Hz, the rear's ratio, rebound ζ and bump
`% of reb`, and leaves out the roll shares, settle times, dynamic camber, caster's steer camber
and `acts like`; INT leaves out the roll shares, bump settle time and caster's steer camber, which
PRO shows. Beyond the
ones above: Hz (`{n} Hz`), bottom-out g (`{n} g`), the rear's `R/F ×{ratio}`, `sag {length}`
(off in AUTO); rebound `{n}s settle` and `{n}% ζ`, bump `{n}s settle`, `{n}% of reb` and `{n}% ζ`,
`{n}% force` and `catch {n}%` (both off in AUTO); BRAKES `centre {n}%` (left out while it equals
the value), `shift {±n}` and, PRO, `GRIP {n}% @ {g} g`. A figure's title says what it is:

> Repeats a setting in the sidebar

> Worked out from your settings

**Card line** (INT+, Forza) — under each card: `balance {PHASE} {±n} {US | OS}` per phase the
card acts in (MID for springs, bars and camber; ENTRY for damping, brakes, decel lock and toe;
EXIT for accel lock and rear toe), coloured by side, `≈0` when it rounds to nothing. PRO gives
grip-margin % (`ENTRY BRK` on BRAKES, `EXIT drive` for an AWD split) and, for damping, diff lock
and alignment, a direction (`ENTRY → OS`). ANTI-ROLL BARS adds `front roll stiffness {n}%`.

**Layout panel, TUNE tab, FIGURES** — each card's figures with AUTO / ON / OFF, and ALL AUTO:

> The smaller numbers beside each value. AUTO shows what the solver works out from your settings, leaves out what only repeats one, and keeps a few for the next level; ON and OFF fix a figure either way.

A figure this tier's AUTO leaves out is tagged `· off in AUTO · {TIER} shows it`, naming the first
tier up whose AUTO shows it (`outFigAutoFrom`); a `def:false` figure reads `· off in AUTO`.

**No RECOMMENDED boxes.** The DIFFERENTIAL card lists values only. The diff type for the build
is DIFF TYPE's ◆ (Build-mode marks, above) and the recommended centre split is POWER SPLIT's REC
mark, whose hint gives the build's reason. The RECOMMENDED diff-type box and the CENTRE SPLIT
box, each with → USE, were removed; their hide ids are retired (`HIDE_RETIRED`).

**FLAGS** panel header:

> What is wrong or worth checking. MISSED: you asked for something the tune could not deliver. RISK: delivered, but it may cause trouble. CHECK: an input is stale, unusual or past what was calibrated. × puts a RISK or CHECK away until its figures change.

Its entries are `flagsOf`'s titles, details and fixes: output, not guidance, so they are not quoted
here. Beginner lists only flags one of its own controls can fix, and names that control. × has the tooltip
`Dismiss: it returns when its figures change`, and ↺ on a dismissed entry `Bring this flag back`. A flagged figure's badge has the tooltip `{titles}. Open in FLAGS`, and a hidden control's
button `Your layout hides this control: show it again, and go to it`.

**Changed values** — every output row whose printed value differs from what it showed when the
current round of edits began gets a blue left edge. The layout's CHANGE MARKS (layout panel, TUNE
tab) say what ends a round and how long its marks stay; by default a round closes after a minute
in SUSP.OS, or two minutes in another window (the game), since its last edit or your last switch
to or from another window, whichever came later, and its marks then stay a minute more, counted
only while SUSP.OS has focus. While you are away the marks never clear. The next edit after a
round closes starts a new one. With the "WAS" READOUT on INLINE, or on AUTO on a touch screen,
the row also shows `was {old}` beside the new value. Its title reads:

> Changed in this round of edits (was {old})

An ⓘ inside the output panel opens its tooltip within the panel, starting at the icon, so it
neither covers the sidebar nor the row labels to its left.

## Results panel — BeamNG cards

**FRONT / REAR SUSPENSION:**

> Values in BeamNG's own units: N/m for Anti-Roll and Spring, N/m/s for the dampers.{if soft} Anti-Roll reads soft; see the ≈ figure and the note under the suspension cards.

The second sentence is on a card only while that axle reads soft: its ARB Motion Ratio is still
1.0 and its bar is above 0 N/m. Such a row adds a brighter `≈` figure, its rate at
`ARB_MR_TYPICAL` (0.45).

The soft-ARB note is written once, full width under both suspension cards, and only while at
least one axle reads soft. It is muted rather than amber, since at the default ratio it shows on
nearly every tune, and ends with a TERMS link to ARB Motion Ratio. It names both axles, or the one
that reads soft; PRO adds the second sentence:

> {Anti-Roll, Front Anti-Roll or Rear Anti-Roll} is at the wheel; BeamNG's slider runs ~4–6× higher. Start from ≈, a typical {ARB_MR_TYPICAL: 0.45} arm ratio.

> Know the geometry? Set ARB Motion Ratio {F and R, F or R} in CHASSIS.

**FRONT / REAR DIFFERENTIAL** — FWD/RWD use the Forza DIFFERENTIAL text for their layout. AWD:

> Starting point; fine-tune in 1% steps. Front decel at 0 minimises entry understeer; more front accel lock pulls the nose out of the corner.

> Starting point; fine-tune in 1% steps. Keep rear decel low for rotation; more rear accel lock adds exit rotation.

**CENTRE SPLIT** (AWD):

> Starting point; fine-tune in 1% steps. Base Torque Split is the share of drive sent to the rear axle; more rear adds rotation on exit.

On a Sport diff Base Torque Split reads N/A. No RECOMMENDED box sits under it, as on the Forza card.

**FRONT / REAR ALIGNMENT** — the Forza ALIGNMENT text above (as `{forza text}`), then:

> {forza text} Sliders are %, not degrees: match BeamNG's live readout.

**BRAKES:** as on the Forza card above.

**LOAD TRANSFER** (PRO):

> Loads at 1 g cornering from the balance model, so springs and bars move them. FRONT TAKES is the front axle's share of the transfer; above the weight split leans understeer.

When an inside wheel lifts — `{end}` is front or rear:

> The {end} inside wheel unloads before 1 g: past that point more roll stiffness on that end stops shifting balance.

When both do:

> Both inside wheels unload before 1 g: past that point more roll stiffness on that end stops shifting balance.

**GRIP USE** (PRO):

> Each axle's share of its grip in use when the car reaches its limit: the first to 100% sets understeer or oversteer. Predicted by the balance model, so it needs no laps.

The verdict under the meters — `{where}` is mid-corner, on the brakes, or under power:

> Both axles run out together: balanced at the limit {where}.

> The front runs out first: understeer at the limit {where}.

> The rear runs out first: oversteer at the limit {where}.

On ENTRY and EXIT:

> Includes pitch, the car's own weight transfer, so this predicts the car. The bar's ENTRY / EXIT leave it out to show what your settings change.

---

## Handling Balance bar

### Header and compact bar

**HANDLING BALANCE** — PRO, then BEG, then INT. INT and PRO head the bar with the three phases in
words (`PhaseHeadline`: ENTRY · MID · EXIT, each NEUTRAL, PUSH, LOOSE, STRONG PUSH or STRONG LOOSE,
the one furthest from neutral in bold); BEG keeps `NET {value} pts` and its verdict:

> Each phase in words from its grip margin: PUSH = the front lets go first (understeer), LOOSE = the rear does. NEUTRAL within ±1%, STRONG past 5%. The figures are in the row below.

> NET in points: the car's own lean plus springs and bars. + = oversteer, − = understeer, NEUTRAL within ±3. Tap for the breakdown and a tip.

> Each phase in words: PUSH = understeer, LOOSE = oversteer. MID is the car, springs, bars and camber; ENTRY and EXIT add their lanes. NEUTRAL within ±3 points. Tap for the figures.

**FIT?** (PRO, only while a figure is outside the fitted set). For HZ, MASS and TYRE it is a badge with its
own ⓘ, and no flag:

> Extrapolated, not wrong: {details}. Check the balance figures against the game.

For CG it is the `model.fit` flag's marker: tapping it opens the flag. LIFT is the `grip.lift` flag's.

The details, from `balanceEnvelope` — tags HZ, MASS, TYRE, LIFT, then CG (the only
hard one):

> spring frequencies {F}/{R} Hz vs the fitted {lo}-{hi} Hz

> corner masses {F}/{R} kg vs the fitted {lo}-{hi} kg

> section widths {F}/{R} mm vs the sampled {lo}-{hi} mm

> at 1 g lateral the {wheels} unload completely, so more bar or spring on that end will not move the balance

where `{wheels}` is one of:

> inside wheels of both axles

> inside wheel

(the last preceded by "front" or "rear"), and:

> the ride-height CG estimate ({mm} mm) is below CG Height's {floor} mm floor, so it is clamped and ride-height edits no longer move CG

**MECH** readout (PRO):

> Rear share of roll stiffness as Forza shows it (0.50 = even). The delta is from natural balance: orange = more rear-biased (oversteer), blue = more front-biased (understeer).

**Segment legend** — PRO, then BEG, then INT:

> CAR (grey): the car's own MID lean. SPR and ARB stack from it to MID (white). Lanes stack brakes and drive off MID; arrows are diff, damping and ALIGN. TOTAL (pink) adds the sized ones.

> CAR (grey): the car's own lean. SPR and ARB stack from it to NET (white), the headline. Brakes, diff and damping are listed in the breakdown.

> CAR (grey): the car's own lean. SPR, ARB and ALIGN (camber) stack from it to MID (white). ENTRY / EXIT lanes stack brakes, diff, damping and ALIGN (toe) off MID.

**ENTRY · MID · EXIT** line (PRO) — `{entry g}` and `{exit g}` are `ENTRY_G` and `EXIT_G`:

> ENTRY is MID plus brake bias at {entry g} g braking; EXIT is MID plus the drive split at {exit g} g of drive. An arrow shows which way diff lock pushes, not how far.

The line ends in a faint `excl. pitch`, whose tooltip is the one-line reason GRIP USE's ENTRY / EXIT
can read differently:

> Pitch is left out: no setting changes it. These show what your tune changes; GRIP USE includes pitch to predict the car.

The line is hidden while the expanded panel is open, whose ENTRY / MID / EXIT headings carry the
same three figures.

### Expanded panel — BEG / INT

**Correction tip.** Shown at the top, followed by a TERMS link. Under 3 points either way:

> Setup is well balanced.

plus, when a tuning row is still large (`{NAME}` is the largest one in capitals; CHASSIS is
never named here, since nothing in the tune moves it):

> Keep an eye on {NAME} if the car feels inconsistent.

Otherwise the dominant contributor's tip below. If no contributor is dominant:
"Adjust the Balance slider." in BEG, "Adjust ARB Bias." in INT, and, for a contributor
with no tip of its own, "Adjust the dominant contributor.":

> Adjust the Balance slider.

> Adjust ARB Bias.

> Adjust the dominant contributor.

Each dominant-contributor tip below comes as an oversteer / understeer pair (the total's
sign picks one). In BEG the Balance slider covers springs, bars and damping, and those
tips end with the BEG balance line (`{BEG balance}`):

> Move Balance toward UNDERSTEER to counter it.

> Move Balance toward OVERSTEER to counter it.

CHASSIS:

> The car itself leans toward oversteer before any tuning. Move the balance toward the front to counter it.

> The car itself leans toward understeer before any tuning. Move the balance toward the rear to counter it.

SPRINGS — BEG (two lines), then INT:

> The rear springs are stiff for the weight they carry. {BEG balance}

> The front springs are stiff for the weight they carry. {BEG balance}

> Rear springs are stiff for their load. Lower the rear Hz relative to the front (RIDE multiplier), or move ARB Bias toward UNDERSTEER.

> Front springs are stiff for their load. Raise the rear Hz relative to the front (RIDE multiplier), or move ARB Bias toward OVERSTEER.

Under MANUAL springs:

> Rear springs are stiff for their load. Lower Rear Spring, or move ARB Bias toward UNDERSTEER.

> Front springs are stiff for their load. Lower Front Spring, or move ARB Bias toward OVERSTEER.

ARB — BEG, then INT:

> The rear bar carries more than its share. {BEG balance}

> The front bar carries more than its share. {BEG balance}

> Move ARB Bias toward UNDERSTEER (in MAN, raise ARB F relative to ARB R).

> Move ARB Bias toward OVERSTEER (in MAN, raise ARB R relative to ARB F).

DIFF EXIT, DIFF F and DIFF R in BEG point at the Throttle slider (on AWD it moves the front and rear exit locks together):

> Move Throttle toward GRIP to calm rotation on power.

> Move Throttle toward LOOSE to add rotation on power.

DIFF ENTRY in BEG, which has no slider for the off-throttle lock:

> At BEG the off-throttle diff lock is set by Build and Layout; Throttle moves only the on-power lock.

DIFF EXIT, DIFF ENTRY, DIFF F, DIFF R (INT):

> Move EXIT toward GRIP — less lock on throttle calms exit rotation.

> Move EXIT toward LOOSE to add rotation under power.

> Move ENTRY toward STABLE — more decel lock resists lift-off rotation.

> Move ENTRY toward LOOSE to allow freer rotation on entry.

> Move the FRONT AXLE EXIT toward PUSH — more front lock pulls the nose out of the corner.

> Move the FRONT AXLE EXIT toward LOOSE to free the front on throttle.

> Move the REAR AXLE EXIT toward GRIP, or ENTRY toward STABLE.

> Move the REAR AXLE EXIT toward LOOSE to add rotation under power.

BRAKES — by the sign of the brake contributor, oversteer then understeer; BEG, then INT:

> The BRAKES card's brake bias sits below 50% front, which this bar reads as oversteer. It is computed for this car, not a setting to chase.

> The BRAKES card's brake bias sits above 50% front, which this bar reads as understeer. It is computed for this car, not a setting to chase.

> Brake bias sits below 50% front, which this bar reads as oversteer. Brake Bias toward STABLE steadies entry; set it by feel, not to zero this row.

> Brake bias sits above 50% front, which this bar reads as understeer. Brake Bias toward LOOSE frees entry; set it by feel, not to zero this row.

DAMP (INT; BEG uses its balance line):

> Move Damping Bias toward FRONT — firmer front damping resists weight transfer off the front.

> Move Damping Bias toward REAR to let the front take weight more freely.

Under MANUAL rebound:

> Raise Front Rebound or lower Rear Rebound — firmer front damping resists weight transfer off the front.

> Lower Front Rebound or raise Rear Rebound to let the front take weight more freely.

CAMBER, TOE F and TOE R (INT), oversteer then understeer each:

> The rear's dynamic camber is off its target. Move Camber R toward it (VISUALS → IS THE TYRE FLAT ON THE ROAD? shows where it sits).

> The front's dynamic camber is off its target. Move Camber F toward it (VISUALS → IS THE TYRE FLAT ON THE ROAD? shows where it sits).

> Front toe-out sharpens turn-in toward oversteer. Move Turn-in toward STABLE.

> Front toe-in steadies turn-in toward understeer. Move Turn-in toward SHARP.

> Rear toe-out frees the rear on entry and exit. Move Rear stability toward PLANTED.

> Rear toe-in plants the rear on entry and exit. Move Rear stability toward FREE for more rotation.

INT opens the panel with the three phases' figures, `ENTRY {v} · MID {v} · EXIT {v} pts`.

**Contributor rows** — CAR STARTS (the CHASSIS term, drawn as a tick), then SPRINGS, ARB and, in
INT, CAMBER (BEG: MID · MAKES NET; INT: MID · STEADY STATE), then DIFF F, DIFF R (AWD), DIFF EXIT
and DIFF ENTRY (FWD, then RWD), BRAKES (absent on STOCK), DAMP and, in INT, TOE F and TOE R (BEG:
ENTRY / EXIT · NOT IN NET; INT: ENTRY / EXIT · ADDED PER PHASE):

> Where the car sits before any tuning: its own lean at the limit from tyres, track widths, CG and weight split. The rows below move it from here.

> The front/rear spring split compared with the weight split. + = rear springs relatively stiffer (toward oversteer), − = front stiffer (toward understeer).

> The front/rear anti-roll bar split compared with the weight split. + = rear bars relatively stiffer (toward oversteer), − = front stiffer (toward understeer).

> Front diff lock, on and off throttle combined. More front lock = toward understeer (−).

> Rear diff lock, on and off throttle combined. On-throttle lock pushes toward oversteer (+), off-throttle lock toward understeer (−).

> Front accel lock on-throttle exit. Higher lock = more understeer (−).

> Rear accel lock on-throttle exit. Higher lock = more oversteer (+).

> Front decel lock off-throttle entry. Higher lock = more entry understeer (−).

> Rear decel lock off-throttle entry. Higher lock resists lift-off oversteer, pushing understeer (−).

> The computed brake bias measured against 50/50. Above 50% front reads as entry understeer (−), below as oversteer (+).

> The front/rear damping split. Firmer front = toward understeer (−), firmer rear = toward oversteer (+).

> Dynamic camber off each axle's target loses grip: front off = understeer (−), rear off = oversteer (+). Part of MID. Small, uncalibrated size.

> Front toe on turn-in: toe-in = understeer (−), toe-out = oversteer (+). In ENTRY. Small, uncalibrated size, like damping.

> Rear toe: toe-in plants the rear (−), toe-out frees it (+). In ENTRY and EXIT. Small, uncalibrated size, like damping.

**Footer**, under the rows — BEG, then INT:

> Alignment is AUTO here and not counted, though it also affects balance.

> Alignment counts at a deliberately small, uncalibrated size, like damping.

### Expanded panel — PRO

**Phase tips.** One line per phase whose margin is at least ±1% (`PHASE_NEUTRAL`), or,
when none is:

> Balanced through every phase the model reads.

MID — by the dominant contributor (chassis, springs, bars), oversteer then understeer:

> Mid-corner: the chassis itself leans toward oversteer. Counter it with more front roll stiffness, or narrow a front-favouring tyre stagger.

> Mid-corner: the chassis itself leans toward understeer. Counter it with more rear roll stiffness, or narrow a rear-favouring tyre stagger.

> Mid-corner oversteer, mostly from the springs. Lower the Mech Balance Target, or use CO-SOLVE.

> Mid-corner understeer, mostly from the springs. Raise the Mech Balance Target, or use CO-SOLVE.

> Mid-corner oversteer, mostly from the bars. Lower the Mech Balance Target or move ARB Bias toward the front.

> Mid-corner understeer, mostly from the bars. Raise the Mech Balance Target or move ARB Bias toward the rear.

ENTRY — `{bias}` is the brake bias in use, `{ideal}` the entry-load split. With BRAKES' Centre
ENTRY the bias was put there on purpose, so one line replaces both:

> Entry: brake bias {bias}% is BRAKES' ENTRY solve, set by Entry vs MID; change that target to move it.

Otherwise:

> Entry: brake bias {bias}% sits behind the entry-load ideal (≈{ideal}%), so the rear brakes more than its share.

Forward of it, under Centre REC, then GRIP:

> Entry: brake bias {bias}% sits forward of the entry-load ideal (≈{ideal}%). The BRAKES card counts more weight transfer, so it usually reads this way.

> Entry: brake bias {bias}% sits forward of the entry-load ideal (≈{ideal}%). GRIP solved at a Decel above {entry g} g counts more weight transfer, and a shift toward STABLE adds to it.

EXIT — AWD, then RWD and FWD:

> Exit: the centre diff sends the rear more than its share of drive. Shift it toward the front to settle power-on oversteer.

> Exit: the centre diff sends the front more than its share of drive. Shift it toward the rear for more rotation under power.

> Exit: rear drive takes lateral grip from the rear under power. Only throttle and exit diff lock manage it.

> Exit: front drive takes lateral grip from the front under power. Only throttle and exit diff lock manage it.

**Phase rows** — MID: CAR STARTS (a tick), SPRINGS, ARB; ENTRY: BRAKES (absent on STOCK), PITCH; EXIT: DRIVE (CENTRE
on AWD), PITCH; then the direction-only rows DIFF ENTRY, TOE F and TOE R (ENTRY), CAMBER (MID), DIFF EXIT
and TOE R (EXIT), and TRANSIENT's DAMP.
`{entry g}` / `{exit g}` as above; `{ideal front %}` is BRAKES' GRIP bias at `{entry g}` g and
`{ideal rear %}` the load-proportional drive split:

> Where the car sits mid-corner before any tuning: its own lean at the weight-matched stiffness split. SPRINGS and ARB move it from here.

> How far the springs move the MID margin from where the car starts, by shifting the roll-stiffness split.

> How far the anti-roll bars move the MID margin from where the car starts, by shifting the roll-stiffness split.

> Brake bias vs the entry-load ideal at {entry g} g braking ({ideal front %}% front on this car). + = the rear brakes more than its share (toward oversteer).

> Load moving forward at {entry g} g braking adds front grip and takes rear grip. Not tunable, so it is left out of the ENTRY figure. Its bar is drawn at a quarter of the others' scale.

> The drive split vs the load-proportional one at {exit g} g of drive ({ideal rear %}% rear on this car). + = the rear carries more than its share (toward oversteer).

> Load moving rearward at {exit g} g of drive. Not tunable, so it is left out of the EXIT figure. Its bar is drawn at a quarter of the others' scale.

> Off-throttle lock resists the car rotating on entry. Direction only: nothing has calibrated how much.

> On-throttle lock: whether it pushes the car wide or rotates it depends on the layout. Direction only.

> Front vs rear damping. It acts only while load is moving, so it shows a direction only.

> Front toe on turn-in: toe-in toward understeer, toe-out toward oversteer. Direction only: the grip model does not size alignment.

> Rear toe on entry and exit: toe-in plants the rear (toward understeer), toe-out frees it. Direction only.

> Dynamic camber off each axle's target loses grip there: front off toward understeer, rear off toward oversteer. Direction only.

**Footer**, under the rows — `{grip bias}` is GRIP BIAS on its 0–1 scale:

> Grip margin: + = the rear gives up first. GRIP BIAS {grip bias} is the same model on its 0–1 scale; alignment shows a direction only.

**MECH BALANCE** strip:

> Mech balance as the game shows it: the rear share of roll stiffness. NAT = natural, CUR = your setup, TGT = the target while something solves toward one. Balance Target offsets count from NAT.

### RESPONSE

**RESPONSE** bar:

> How quickly the car reacts to steering. PLANTED (left) is settled and predictable; REACTIVE (right) turns in at once but can feel nervous. Separate from understeer / oversteer.

**Tip** — within ±15 of centre:

> Transient response is balanced.

plus, when one factor is still large (`{factor}` is its row label):

> {factor} is the primary character driver.

Otherwise the dominant factor's tip below; with no dominant factor, "Setup is near
balanced.", and for a factor without a tip, "Adjust the dominant factor.":

> Setup is near balanced.

> Adjust the dominant factor.

Factor tips, each as a toward-PLANTED / toward-REACTIVE pair. The first of each pair
shows when the car reads REACTIVE. BEG points at its own sliders — Hz F, DAMP F, Hz R,
DAMP R:

> Lower Stiffness for a more planted entry feel.

> Raise Stiffness to sharpen initial turn-in response.

> Move Damping toward FIRM to settle entry more firmly.

> Move Damping toward SOFT to free up initial roll response.

> Lower Stiffness to reduce rotation tendency.

> Raise Stiffness for quicker rear body control.

> Move Damping toward FIRM to plant the rear more firmly.

> Move Damping toward SOFT for more rotation freedom.

INT and PRO — Hz F, DAMP F, Hz R, DAMP R:

> Soften front springs (lower Hz) for a more planted entry feel.

> Stiffen front springs to sharpen initial turn-in response.

> Increase front rebound damping to settle entry more firmly.

> Reduce front rebound damping to free up initial roll response.

> Soften rear springs (lower Hz) to reduce rotation tendency.

> Stiffen rear springs to improve rear body control and rotation speed.

> Increase rear rebound damping to plant the rear more firmly.

> Reduce rear rebound damping for more rotation freedom.

TOE F and CASTER — INT and PRO (the ALIGNMENT section's Turn-in and Steering feel move them):

> Add front toe-in to improve straight-line stability.

> Reduce front toe-in to sharpen turn-in response.

> Increase caster for stronger self-centering and stability.

> Reduce caster for lighter, quicker steering response.

and in BEG, which has no alignment controls, for either:

> Alignment has no control at this tier; this factor is for reference.

**Factor rows** — Hz F, DAMP F, Hz R, DAMP R, TOE F, CASTER:

> Front ride frequency: higher = quicker turn-in. The largest response factor.

> Front rebound damping: lower = sharper turn-in, higher = more planted entry. Bump damping is left out.

> Rear ride frequency: higher = quicker rear body control and rotation feel.

> Rear rebound damping: lower = more rotation freedom, higher = more planted rear.

> Front toe-out sharpens turn-in (reactive); toe-in adds straight-line stability.

> Lower caster reduces self-centering, allowing quicker steering response.

---

## Tune Check (CHECK)

CHECK always opens it on DECODE; MEASURE NAT BAL opens it on MEASURE. ✕ or Escape closes it, never a click outside.
Escape in a box puts back the number it had, and in DECODE the group with it, before it closes anything.

**STEP 1 · TUNE INPUTS** — its opening line, with the second part added once something is typed (and a
START OVER button under it, which clears what was typed):

> The boxes start on this car's own tune. Type only what you have, as the game prints it: typing one box takes its whole group, and groups you leave alone keep your settings unless the table says otherwise.

> What you type is kept until the browser tab closes; START OVER puts every box back to this car's tune.

START OVER's title: *Clear what was typed, so every box shows this car's tune again.* The chip reads NOT SET,
or ENTERED once any group is typed. The ALIGNMENT, ANTI-ROLL BARS, SPRING RATES and DAMPING headings each end
in YOUR TUNE, or TYPED once a box in them is.

**The intro**, above step 1:

> Type in a tune that has no share code, exactly as the game shows it. Nothing changes until you load it in step 2 and press APPLY SELECTED.

**STEP 2 · DECODED TUNE** — until something is typed, the chip reads NEEDS STEP 1 and the card says only the first
of these, or the second where step 1 has no alignment (Beginner, BeamNG):

> Type your tune's springs, dampers, bars or alignment in step 1. The boxes start on this car's own tune.

> Type your tune's springs, dampers or bars in step 1. The boxes start on this car's own tune.

**The typed vs result table** has a row per output (Springs F/R, Rebound F/R, Bump F/R, Bars F/R, and at INT
and up in Forza Camber F/R, Toe F/R and Caster) under TYPED and YOU GET. A typed row ends in ✓, ~ or ✗, read
out as *matches*, *close* and *off*. A row left alone reads *not typed* and *keeps your settings*, with its old
numbers under it (*was 5.8 / 6.4*) when the import moves them.
Where the import ends CO-SOLVE, the untyped row says one of these on the line below instead of *keeps your
settings*: the bars when springs were typed, the springs when bars were.

> CO-SOLVE can't run on typed springs, so ARB Balance goes to MECH.

> Typed bars end CO-SOLVE, so the springs go back to your own settings.

**Under a typed row that lands off** (~ or ✗), every reason that applies, from `DECODE_LIMIT_COPY`. These are
Beginner's, since INT and PRO import into MANUAL, which has none of these limits:

> A spring is softer than the app can set (0.5 Hz), so it lands stiffer.

> A spring is stiffer than the app can set (6 Hz), so it lands softer.

> Beginner keeps the rear frequency within 0.5–3× the front, so the rear spring lands as close as it can.

> A damper is softer than the app can set (1% ζ), so it lands firmer.

> Rebound tops out at 200% ζ on these springs, so it lands softer.

> Beginner keeps bump at or below rebound, so bump lands softer.

> Beginner uses the same damping ratio front and rear, so a split that needs two different ones lands away from what you typed.

And these in any tier: a layout's hold changed what the row prints, a damper or bar was typed outside the
game's range, BeamNG's slider step, and none of the others. `decodeRows` fills the `{…}`:

> Held in your layout.

> Outside this game's range ({lo}–{hi}).

> SUSP.OS prints this in steps of {step}.

> This is as close as your current mode gets.

**LOAD DECODED TUNE AS SHARE CODE** sits directly under the table, off until something is typed. It opens the tune
in LOAD CODE ("A tune from DECODE", under *LOAD CODE matching*). Under it, in Beginner and then at INT and PRO:

> Opens LOAD CODE, where you choose which parts to take, then apply them or save them to your garage.

> Opens LOAD CODE, where you keep each part as typed or pick the mode closest to it, then apply it or save it to your garage.

**STEP 1 · ALIGNMENT** (INT+, Forza modes only; first after the vehicle mass, then ARB, springs and damping), above its five fields:

> As the game shows them. They import into MANUAL. Type toe exactly as Forza shows it: there, positive is toe-out and negative toe-in.

**ALIGNMENT → MANUAL, past the game's range** (the `align.reach` flag, while a stored MANUAL value is
past the game's span, `alignSpan`: Forza's menu, never in BeamNG; `{list}` is e.g. `camber F -7.0 → -5.0°`):

> Past the game's range: {list}. Switching to AUTO and share codes land there.

**SHARE → INCLUDE:** two ticks, FEEL and DRIVETRAIN; the chassis always goes, so there is no CHASSIS tick. DRIVETRAIN's sub-line is `Build type · diff · brakes · alignment`. With
DRIVETRAIN ticked and the same condition, an amber line under the boxes:

> The alignment travels as AUTO + offsets, held to the game's range: {list}.

Corner masses show in the Weight field's unit (lb or kg). The DECODE and MEASURE tabs carry titles:
*Read back a tune you already have, from its in-game numbers* and *Calibrate this car from balance
readings taken in the game*.

Its ⓘ:

> What you typed beside what this car would print, with the Hz and damping ratios behind typed springs or dampers. Anything that can't land as typed says why under its row.

**MEASURE → step 1's table.** NAT BAL and SPRING SPLITS share one table, with no ⓘ: each row's
springs are boxes in the row and a status sits under each reading. The NAT BAL row's box is Measure
Hz, one box across both axles, with its spring rates under it; a split row has a spring-rate box per
axle, in the UNITS spring unit (named in the SPRING SPLITS divider), with each rate's Hz under it. Under the table (`{unit}` is the
spring unit, corner masses in the Weight field's unit):

> Rates are {unit} on {f} front and {r} rear corners. Greyed boxes are the app's predictions; a reading far from one is worth a second look at the springs and bars. Enter moves to the next box.

then, per row kind (the SPLITS sentence in Forza modes only):

> NAT BAL — use the softest Hz the game accepts: softer pins it better, and your tune can use any Hz.

> SPLITS — find how soft this car's tyres read, which matters most on stiff springs; skip them and the app uses {hz} Hz for every car. A mirrored pair, the stiff side as stiff as the car's springs go, pins it best.

and, before NAT BAL is typed:

> They open once NAT BAL is typed, since they are fitted with it.

or, once it is:

> The range beside a split not yet taken is where a real tyre could put it, given the rest of this step.

That range is the untaken row's status (`0.61–0.72`, or `≈0.32` when both ends round alike; see
[PHYSICS.md](PHYSICS.md#per-car-tyre-stiffness-spring-splits)). The last line inside the table,
under the split rows, updates as their spring boxes move (`{sd}` is `tyreSplitSdOf`):

> At these springs the two splits pin the tyre to about ±{sd} Hz.

or, when the rows' springs can't separate the tyre from the natural:

> At these springs the splits can't tell the tyre from the natural: split them further apart.

**MEASURE → when a split reads CHECK** (outside the range NAT BAL and the other split allow), one
of, then the closing sentence:

> CHECK: that split is outside where NAT BAL and the other split say any real tyre could put it. Check its springs were set as printed and the bars stayed at 1.

> CHECK: the two splits disagree — each is outside where NAT BAL and the other say any real tyre could put it — and either could be the one that is off. Check both rows' springs were set as printed and the bars stayed at 1.

> A reading stays in the fit until you retype it.

**MEASURE → when a row's Hz has moved since its reading** (that row's status reads RETAKE). In
place of `{…}`, when it is the NAT BAL row's Hz that moved:

> RETAKE: that row's springs have moved since its reading, which stays in use {…} until you set the springs shown and type a new one.

> (NAT BAL was taken at {hz} Hz, and step 2 keeps those springs)

**MEASURE → step 2's note** lists step 1's springs at the Hz it was read at:

> Keep step 1's springs — {f} front, {r} rear {unit}, its {hz} Hz — and its ride height and tyres. Change only the bars, one row at a time.

**MEASURE → under step 2's readings**, while any is unset — before any is typed, then once some are
(each followed by *Enter moves to the next box, and readings are kept until you close the browser tab.*):

> Greyed numbers are what the scale in use ({scale}) predicts; clicking a box enters it. Type over it where the game differs, or press Escape to clear it.

> Greyed numbers are predicted from the readings so far (about {scale} a click); clicking a box enters it. Type over it where the game differs, or press Escape to clear it.

---

## GARAGE

The drawer's own guidance (cars, builds, the car you're on). Under the save buttons, where SAVE BUILD
goes — with a current car, then without:

> SAVE BUILD goes into {car}. SAVE CAR starts a new car.

> No car loaded: SAVE BUILD goes into BUILDS. SAVE CAR starts a car from this chassis.

When the browser has no room for the save, in red under the buttons (`NotSaved`). The name stays typed
and nothing changes. The same line shows under LOAD CODE's TO GARAGE and RESTORE:

> Not saved: browser storage is full. Back up and delete some entries, then try again.

On the current car's card when the live chassis no longer matches it, beside UPDATE CAR:

> EDITED — the live chassis differs from this car's.

An open car with no builds yet:

> No builds yet. LOAD CAR, then SAVE BUILD files one here.

The empty garage (NO SAVED CARS OR BUILDS):

> Name your setup above, then SAVE CAR to keep this car and its tune, or SAVE BUILD for the tune alone.

A filter with nothing in it reads NO CARS or NO BUILDS, with SHOW ALL. ↺ confirms with WITH LIVE
CHASSIS (a car) or WITH LIVE TUNE (a build). A build's MOVE list
reads IN BUILDS and IN {car} for each car.

LOAD BUILD of a build made on another chassis, or in another game, opens SHARE → LOAD CODE with this
line above the parts:

> From your garage: {build}, {where} CHASSIS starts unticked so you keep yours; each mode below is matched to this car.

`{where}` is one of:

> made on another chassis.

> made in {game}.

the second when it was made on this chassis in another game (HORIZON, MOTORSPORT or BEAMNG).

Below the presets, FACTORY BUILDS lists the four retired Vehicle DNA archetypes as builds, each with
a one-line description (`FACTORY_BUILD_DESC`):

> Firm and flat · near-neutral · carries speed

> Soft and supple · leans to grip · steady over bumps

> Very firm · flat · leans to grip

> Medium springs · leans to oversteer · rotates on the throttle

Their LOAD BUILD opens LOAD CODE (unless your car is the default car) with:

> Factory build: {name}, made on the default car. CHASSIS starts unticked so you keep yours; each mode below is matched to this car.

A pasted or linked `DNA-` code (Vehicle DNA is retired) is converted, with this line:

> A DNA code: converted into a build made on the default car, and matched to yours.

A DNA code anywhere else a tune code is read gets:

> That is a DNA code — paste it into LOAD CODE, which converts it.

## SHARE dialog

SHARE is a dialog: Tab stays inside it, and Escape or a click outside closes it. The mode picker is four tabs (COPY CODE, LOAD CODE, BACKUP, RESTORE); the primary button of COPY
CODE and LOAD CODE gets the full width, with the others in a row below. The description under the
tabs — SHARE, LOAD, BACKUP, RESTORE:

> A code for the current tune, always with its chassis. COPY LINK puts the same code in a URL that opens SUSP.OS ready to load. Garage entries are not included.

> Paste a code or link, then READ CODE. SPRINGS, ARB and DAMPERS list each mode matched to your car; pick one per row. Nothing changes until APPLY SELECTED, and only ticked parts are taken. TO GARAGE saves the result into your garage instead.

> Downloads your garage entries as a JSON file. The unsaved current tune is not included.

> Loads garage entries from a backup file. MERGE adds what you don't have and removes nothing. REPLACE swaps the ticked groups for the file's, for good, so it takes two taps. The current tune is not touched.

With a file chosen, RESTORE opens on MERGE. Each group's row gives its counts (`2 new · 1 differs · 9 already here`), and the box
under them says what MERGE will do, leaving out any line that doesn't apply:

- `Your garage goes from 31 to 38 entries. Nothing is removed.`
- `1 differs from yours: both kept, the incoming one tagged "from backup".`
- `2 of yours take the name edited last, or added tags, notes or a folder.`
- `3 entries in the file can't be read and are skipped.`
- `Entries you deleted here come back if the backup has them.`

When there is nothing to do, MERGE is greyed out and the box reads `Everything in this backup is already here.`,
`Nothing ticked. MERGE would change nothing.` or, for a file with no readable entry, `This backup has nothing to merge.`

## LOAD CODE matching

A code carries the sender's chassis, so LOAD CODE can read what its tune *did* on the sender's car —
front Hz, the rear ÷ front ratio, the bars' share of roll stiffness, the balance's offset from
grip-neutral, rebound and bump ζ and their front/rear splits — and set each mode you can run to do
the same on yours (`matchCode`, under `── Share mode matching ──`). Under the SPRINGS, ARB and
DAMPERS ticks, a line gives those targets (`sender: …`), then one row per mode selector: SPRINGS
STIFFNESS and RIDE BALANCE, ARB STIFFNESS and BALANCE, DAMPERS REBOUND, BALANCE, BUMP and BUMP
BALANCE. Each row lists the code's own option first, as `AS SENT`, then every option this tier,
game and chassis offer, each with what it sets in your units and its fit:

- **✓** — within what half a step of the printed settings moves that target (`matchTolerances`,
  the DNA tolerances' formulas); the balance offset within 0.01.
- **~** — near: within three times that, or a fixed band per target (`MATCH_NEAR`), whichever is wider.
- **✗** — out of reach. The row says what it reached on its worst target and why, one of:

  `rear Hz at its limit` · `front Hz at its limit` · `bars at the ceiling` · `bars at the floor` · `bars at their limit` · `roll target out of reach` · `no setting reaches it` · `bias at its end` · `NEUTRAL cannot hold the split` · `damper at its limit` · `outside this mode's reach` · `typed for the sender's car` · `held by your layout`

A ~ shows its reason the same way. STIFFNESS, REBOUND and BUMP also offer **MANUAL**: the springs or
dampers that do on your car what the tune did on the sender's, printed as a pair in your units
(`400 / 300 lb/in`, `6.0 / 4.0`, or whole N/m and N/m/s), on the menu's own step and inside your game's
range (`damper at its limit` where that held one). It sets both axles, so it is marked on both targets,
front and rear ÷ front, and half a step of its numbers is half a step of the menu's. A MANUAL code's
AS SENT is the sender's own numbers, marked the same way: ✓ on the same car, usually ~ or ✗ on another,
with `typed for the sender's car` as the reason (`damper at its limit` where your game's clicks capped them). If your
layout holds one of the pair, AS SENT and MANUAL both run on yours, and a miss reads `held by your layout`.
Typed springs give a rear ÷ front Hz on no slider's grid, so for a MANUAL code MULTIPLIER and INDEPENDENT are ✓
within half a step (0.0005) of their own boxes.

**A row with nothing to choose is not listed**, and comes back when the pick above it changes: RIDE
BALANCE under MANUAL springs, dampers BALANCE under MANUAL rebound, BUMP BALANCE under MANUAL bump, ARB
BALANCE under MAN bars. Where the sender's own tune had such a row off, it has no AS SENT when it does
come back: the mode stored there did nothing on their car (a MANUAL code carries stand-ins for older
versions of the app, [CODEC.md](CODEC.md)), so the closest option is picked. CO-SOLVE is not
offered beside MANUAL springs, as in the sidebar.

ARB BALANCE lists every split under each mode
(`WEIGHT · SAME`, `NEUTRAL · EQUAL ROLL`, `MECH · GRIP`, …); STIFFNESS's MAN bars are in your units (`24.0 / 9.5`, or the menu's `24000 / 10000 N/m` in BeamNG).
Each row is solved with the picks above it in force, so a pick re-solves only the rows below it;
the picked option of each row above is then re-scored and printed from the tune APPLY takes, since a
balance pick moves the bar share, a CO-SOLVE pick the rear Hz, a damping split the rebound anchor. Fields HOLD keeps are scored as kept, and no
option writes one.

The pick starts on AS SENT. Where you can't run the code's option, AS SENT is greyed with the reason
and the closest option you have is picked instead (the best fit, then the smallest miss, then your
own mode; never MANUAL springs or dampers, which don't follow the car), tagged

> picked for you

until you pick yourself. The reasons and tags:

> needs {tier}

> needs ride heights

> not in your game

> not offered with your other picks

> closest you have: {option}

> hidden in your layout

`{tier}` is INT or PRO. A mode your layout hides (`HIDE_OPTS`) is still listed, with the last tag.
A section HOLD keeps (`heldFields`) is not matched; its row reads

> held — not loaded

The same words grey a MANUAL code's AS SENT when your layout holds one of its two values and yours is
blank: MANUAL can't run on one number, so it isn't offered either.

On a phone each row shows AS SENT, the closest option, your own mode and the pick, with

> SHOW ALL

for the rest. The code's own options are labelled `AS SENT` + the option:

> AS SENT

A code without the chassis bit (a garage COPY CODE of a build-only entry, or a SHARE code from
before December 2026 whose CHASSIS was unticked) loads as before, with this line under THIS CODE
CARRIES and no rows:

> Old code — no chassis attached, so modes can't be matched to your car.

**A tune from DECODE** is staged here by LOAD DECODED TUNE AS SHARE CODE. The description under the tabs
opens with the first line below, or in Beginner, which has no modes, the second; then the third, where `{where}` is the
car you're on, or BUILDS:

> Keep each part as typed, or pick the mode that comes closest; the table shows what this car would print.

> The table shows what this car would print.

> Nothing changes until APPLY SELECTED, and only ticked parts are taken. TO GARAGE saves the result as a build in {where} instead.

and above the parts:

> From DECODE: typed for this car.

Only the parts typed are listed, each with its numbers and a tick that starts on. These ticks are the import's own: the
ones you keep for codes are neither read nor changed. An unticked part is left as if it had not been typed. The
code's own option is labelled

> AS TYPED

and picked on every row, and the targets line starts `typed:`. The matched MANUAL and MAN are not listed beside it, since
AS TYPED is the MANUAL or MAN that gives back the typed numbers. Alignment has a tick and no modes; its numbers end in:

> Goes into ALIGNMENT's MANUAL exactly as typed.

There is no paste box and no tier line. DECODE's typed vs result table follows the picks, above APPLY SELECTED, then
BACK (title: *Back to the numbers you typed*) and TO GARAGE. TO GARAGE names the build `Decoded {date}`. When the
active layout holds a setting the tune would write, above the buttons:

> Your layout holds some of these settings: APPLY SELECTED keeps your values there, TO GARAGE takes the typed ones.

Beginner keeps the plain picker. You keep your own game unless CHASSIS and SPRINGS are both ticked
(then you take the sender's car as sent); a code's hand-set MAN bars and MANUAL dampers
arrive converted to your units.
Nothing about the match is stored: the picks reset whenever a code is staged.

## Layouts (INT / PRO)

LAYOUT…, under SECTIONS in the header's ⋯ (or ✎ at the end of the sidebar's jump bar), opens the
layout panel; while the on-page edit view is on, the same item reads ✓ DONE EDITING. Its note in
the regular view, with the hidden count added when anything is hidden:

> Using {layout}. Choose what shows and what loads leave alone; save layouts per game. {n} hidden.

and, while the layout holds any controls, after it:

> {n} held.

### Layout panel

Over the tune pane on a wide screen, a full view on a phone. Its header names which layout this
tier and game use (`{tier} · {game} USES`, a picker), EDIT ON PAGE, DONE, and a HOLD row
(`HOLD · {n} HELD`, HOLD ALL HIDDEN, RELEASE ALL), whose tooltip is:

> HOLD keeps a section's or control's value through presets, garage loads, LOAD CODE and RESET, shown or hidden.

 The SIDEBAR, TUNE and VISUALS tabs list every part this tier and game
can show, other modes' included, as ticks; a section's row says how many parts it has and how
many are hidden, and a hidden part whose setting still applies is marked `● still applies`. Their
line above the list:

> Untick to hide in {layout}. Hiding never changes the tune.

The SIDEBAR tab adds, beside RESET ORDER:

> Drag ⠿ or use ↑ ↓ to reorder the sidebar.

and under it the layout's MODE NOTES switch (ON / OFF, on by default), for the
[mode guide](#mode-guide-beg--int--pro)'s lines and COMPARE toggles:

> **MODE NOTES** · A line under each mode selector saying what the picked mode is for, and its COMPARE ▸ section.

and under each section ↑ ↓ and two ticks, START OPEN (opened on every load) and JUMP CHIP (a chip
on the jump bar). Every input section's and setting control's row has HOLD (lit when held; a control in a held section reads HELD, faint, and can't be released on its own), every sidebar control's row ends in ☆ (★ when pinned to MY CONTROLS), and a selector's row is
followed by its choices as chips (lit = shown, struck through = hidden; a tooltip says which a
click does). On the page, a hidden choice that is selected stays, dashed, titled:

> Hidden in this layout; shown while it is selected
 MY
CONTROLS' own row opens a list of its pins (label · home section, ↑ ↓, ★), or, with none:

> Nothing pinned yet. ☆ a control in any section below, or on the page with EDIT ON PAGE. Pinned controls gather here, wherever their own section is.

### MY CONTROLS

A section whose pinned controls are on show in MY CONTROLS starts, when open, with
`★ {n} in MY CONTROLS` and GO, which jumps there. In the on-page edit view MY CONTROLS holds
only:

> While you edit, pinned controls show in their own sections, marked ★. ☆ on a control pins it here.

The TUNE tab starts with CARD ORDER · FORZA, or ROW ORDER · BEAMNG with this under it:

> BeamNG's cards sit in front | rear pairs, so whole rows move.

After FIGURES, **CHANGE MARKS** (with DEFAULT) sets how the output's [changed-value
marks](#results-panel--forza-cards) work in this layout. Its line:

> A blue edge marks each output value changed in the current round of edits, so you know what to enter in the game.

ROUND ENDS picks TIMER + WINDOW (the default), TIMER, WINDOW, LAST EDIT or OFF, with a line for each:

> A round of edits ends after the IN WINDOW time with no edit here, or the AWAY time in another window (the game). Every switch between windows restarts the clock.

> A round of edits ends the set time after its last edit. Switching windows changes nothing.

> A round of edits ends as soon as you switch to another window (the game).

> Marks show only what the latest edit moved, until the next edit.

> Output values are never marked.

Under it, in seconds (5–3600), only the times the method uses: IN WINDOW and AWAY (TIMER +
WINDOW), AFTER LAST EDIT (TIMER), and HOLD (all three timed methods), whose UNTIL NEXT EDIT
button keeps the marks until the next edit instead. Then "WAS" READOUT: AUTO, INLINE or
TOOLTIP, each with its line:

> The old value in the row on a touch screen, in a tooltip with a mouse.

The LAYOUTS tab: USED FOR (a picker per tier and game), SAVED LAYOUTS (rename in place,
DUPLICATE, DELETE, which asks SURE?), + NEW, ↓ EXPORT ALL and ↑ IMPORT…. NEW and DUPLICATE
switch this tier and game to the new layout and say so; import reports how many it added, or why
it added none. Its foot:

> Layouts stay on this device and never travel in share codes or garage backups. EXPORT ALL saves them to a file; IMPORT adds a file's layouts beside yours. Up to {max}.

### On-page edit view

EDIT ON PAGE opens the sidebar (the INPUTS view on a phone) and shows a banner under a bar pinned
to the top of the sidebar (✎ EDITING LAYOUT, the layout's name in quotes, the tier and game, the
hidden count, SHOW ALL, DONE). The banner's explanation:

> Click anything to hide it from this layout; click again to bring it back. Hiding never changes the tune: hidden settings that differ from their defaults are listed on their section. To hide a control that only appears in another mode, use LAYOUT… under ⋯.

Each control that stores a setting carries HOLD beside its ☆, and each input section's header HOLD
beside HIDE; titles say `Hold: loads keep this value`, `Held: click to release` or `Held with its
section`. Under the explanation, a HOLD row (`HOLD · {n} HELD`, HOLD ALL HIDDEN, RELEASE ALL) and:

> HOLD beside a control or section keeps its value through presets, garage loads, LOAD CODE and RESET, shown or hidden.

The strip at the top of the output panel, which carries a second DONE (on a phone the sidebar's
banner is off screen):

> EDITING LAYOUT · click a card header, a row or a balance bar part to hide it

### Hidden settings

The line a whole hidden section leaves in the sidebar while it differs from its defaults, after
its title:

> hidden · changed settings still apply

The line under a shown section's header when controls hidden inside it still differ from their
defaults. SHOW brings back those controls only:

> {n} hidden setting{s} changed · still {apply / applies}

### Held settings

When the section or any control in it is held, both lines end ` · held`. In the regular view a
held section's header carries `HELD`, and a section with held controls `{n} HELD`, titled:

> Held: loads, codes and RESET keep this section's values

> Held controls (marked with a bar): loads, codes and RESET keep their values

A control held on its own has a thin bar beside its left edge.

After a load, LOAD CODE, CHECK's import or RESET that HOLD kept something from, a line
until ✕, the next such action or a tier change; `{label}` is the undo
label (`load STREET`, `reset`, `load share code`, …), `{n}` counts
settings, not controls, and `{layout}` is the layout that held them:

> HOLD kept {n} setting{s} through {label} · layout {layout}

Beside it LOAD ALL, titled `Apply the load's values to the held settings too, this once (one ↩
undoes it)`, applies them as a step of its own (`{label} · held settings too`). Under it, one
amber line per held control the load would have changed whose mode the same load changed
(`HOLD_DEPS`), with the mode's old and new value:

> ⚠ {control} held · {mode} changed {from} → {to}, so it now means something else

The note at the foot of the output panel while any card, row or balance-bar part is hidden, with
LAYOUT, which opens the panel's TUNE tab:

> {n} output part{s} hidden in {layout}

