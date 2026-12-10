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

The selectors `MODE_GUIDE` covers carry, instead of a mode intent line, the picked option's line
(same place and style), and a `COMPARE ▸` toggle under it that opens inline and stays open until
closed. It holds WHAT THIS DECIDES, PICK THIS FIRST (why the mode comes before the slider under
it), a side-by-side table, and one block per option: Pick this if, Feels like, Typical use, Don't
use when, and Watch out where there is one. It lists only the options the selector offers in this
tier and game; the selected one reads `· selected`, the default `(default)`, a PRO-only one
`(PRO)`. In INT, Balance Mode's ends with the line naming what PRO adds. The layout's MODE NOTES
switch hides line and toggle alike. Written a section at a time: so far Build Type and the
ANTI-ROLL BARS selectors; the others keep their [intent line](#mode-intent-lines-int--pro).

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

> What the car is for. The build sets the starting points the app recommends for alignment, the differential's locks and the brake balance, and in PRO the Balance Guide's RANGE band. It does not touch springs, dampers or bars: those come from the ★ preset for the build, under FACTORY in the garage.

Under PICK THIS FIRST:

> Pick the build first. It puts camber, toe, caster, diff and brakes near where the car wants them, and keeps them there when you change the car. The ALIGNMENT sliders, EXIT, ENTRY and Brake Bias are for the last few clicks. If you find yourself pushing one of them to its end, the build is probably wrong for how you drive the car.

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

> Camber is the base before roll is added; locks are before EXIT and ENTRY move them.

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

> TRACK and RACE tunes where bars and springs rise together; DNA builds, which compile to it.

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

> the bars move less than under MECH, but the rear spring rate moves too, so the ride changes with it. A stiffer rear is busier over bumps, squats less on throttle, and the inside rear can lift in tight corners (the SPRINGS card warns past ×1.20 rear/front). Spring Share sets how much each side carries.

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

> This is the bigger of the two moves under WEIGHT and CHASSIS. On a 60%-front car SAME and OPPOSITE are 20 points of bar split apart, as far as ARB Bias reaches either way, and the gap grows the further the car is from 50/50. Pick the direction first; ARB Bias trims from it.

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

## Mode intent lines (INT / PRO)

Under each of these selectors, one muted line for the choice picked says what that mode is *for*;
the ⓘ beside the label keeps how it works. `OptionSeg` draws it from `MODE_INTENT`, keyed by the
control's layout id, and a layout's MODE NOTES switch turns them all off (see the Layout panel
below). A choice offered only in PRO, or only in Forza, has its line only where it is offered.

**CHASSIS → CG Height Source** — RIDE HEIGHT, MANUAL:

> The default: CG height estimated from your ride heights and tyre size.

> For a measured CG height (the BeamNG helper's, or your own): type it in. Ride heights still count.

**ALIGNMENT → Alignment Mode** — AUTO, MANUAL:

> The usual choice: an alignment recommended for your build, then the sliders below shift it by feel.

> For an alignment you already have, such as one in the game: type the exact values.

**BRAKES → Brakes** — RACE, STOCK (the toggle shows in every game, so the STOCK line is game-neutral):

> The usual choice: brake balance is adjustable, so it's set here and counts in the handling balance.

> When the car has no brake balance to set (in Forza, no race brakes): the brakes are left out.

**BRAKES → Centre** (PRO) — REC, GRIP, ENTRY:

> The safe default: the recommended bias for your build, then Brake Bias shifts it by feel.

> The most stopping power in a straight line: both axles reach their limit together at your Decel.

> Tuned for turn-in balance: set how loose trail braking should feel against mid-corner, and the bias is solved.

**ANTI-ROLL BARS → Stiffness Mode, Balance Mode, Split Direction, Neutral Method**: covered by the
[mode guide](#mode-guide-beg--int--pro) above, whose line replaces the intent line.

**ANTI-ROLL BARS → Spring Share** (PRO, CO-SOLVE) — AUTO on, AUTO off. Not an `OptionSeg` (an AUTO
button over a slider), so the line is drawn by hand under the slider, from `SPRING_SHARE_INTENT`; it
stays at full strength while AUTO dims the slider, and follows the same MODE NOTES switch:

> The usual choice: the share is picked so springs and bars end equally close to their limits.

> To lean on one side: more of the correction from the springs (right) or the bars (left).

**RIDE → Stiffness** — HZ, BOTTOM G's:

> The usual choice: set how stiff the springs are, as ride frequency.

> For cars that hit the ground: set how hard a landing the springs take before bottoming.

**RIDE → Ride Balance** — MULTIPLIER, MECH (PRO), FLAT RIDE, INDEPENDENT, SHARED:

> The default: the other axle keeps a fixed ratio to this one.

> To hit the Mech Balance Target with the springs: the other axle's Hz is solved for it.

> For bumpy roads at speed: the rear runs a little stiffer so the car stays level instead of rocking.

> For a pair of frequencies you already know: set the other axle by hand.

> For rough ground: both axles solved to bottom out at the same g.

**DAMPERS → Rebound Mode** — CHARACTER, SETTLE TIME:

> The usual choice: set the damping feel directly.

> When timing matters: say how fast the car should settle after a bump, and the ζ is solved.

**DAMPERS → Damping Balance Mode** — STANDARD, TIME SYNC, HYBRID, EQUAL FORCE (`DAMP_BAL_INTENT`,
which Bump Balance shares for the same four):

> The simple choice: the other axle swings a set percentage off the anchor with Damping Bias.

> For an even settle: both axles finish settling at the same time, from their own Hz.

> A middle ground between equal settle time and equal damping force.

> When one end feels harsher: both axles push the same damping force, counting corner mass.

**DAMPERS → Bump Mode** — BUMP RATIO, INDEPENDENT, LANDING:

> The everyday choice: bump stays a set share of rebound, so retuning rebound carries bump along.

> For a bump the ratio cannot give, such as soft bump under firm rebound: set bump ζ yourself.

> For cars that leave the ground: bump sized to catch a fall you set. The ζ it needs is also a check on your springs.

**DAMPERS → Bump Balance** — SAME, then the four above, then EQUAL CATCH (LANDING only):

> The usual choice: bump splits the same way as rebound, with the same bias.

> For jumps: each axle's bump is solved so both catch the same drop.

**BALANCE → Balance Target** (PRO) — NATURAL, RANGE, GRIP, PHASE, MANUAL:

> The simplest: a set offset from where this car naturally sits.

> The recommended start: the middle of the band for your layout and build.

> For a car neutral at the limit mid-corner: cancels the chassis's own lean.

> For balance through the whole corner: entry, mid and exit spread evenly about neutral.

> For a value you already have, such as from another tune: a raw Mech Balance figure.

**DRIVETRAIN → Differential Mode** (PRO) — AUTO, MANUAL:

> The usual choice: every lock is worked out from your car and the sliders below.

> For locks you already know: set each one by hand.

**DRIVETRAIN → Split Mode** (PRO, AWD) — SET, SOLVE EXIT:

> The usual choice: set the split yourself with POWER SPLIT.

> To place corner exit: say how loose exit should be against mid-corner, and the split is solved.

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
hides the intent lines. The mode buttons themselves are unchanged.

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

> The car's intended use. It shifts the alignment, differential and brake recommendations.

Under it, beside **USE ALL**, which loads the build's preset (its title says so: *Load the
{preset} factory preset: every FEEL slider to its ★ mark, and its diff. One ↩ undoes it.*):

> The ★ marks below are the {preset} preset. Picking a build moves nothing by itself.

**Weight:**

> Total vehicle weight. Find this on the car's stat page.

**Front Weight Bias:**

> Share of weight on the front axle, from the car selection screen. 50% = an even split.

**Stiffness:**

> How stiff the springs are. Softer soaks up bumps and leans more; stiffer leans less and reacts quicker, and wants a smooth surface. ★ is the {build} preset's; TYPICAL is where {build} builds usually sit.

**Balance** (readout MORE UNDERSTEER / AS THE CAR / MORE OVERSTEER; centre point YOUR CAR):

> Moves the handling from where your car sits on its own (centre, YOUR CAR). Right turns in and rotates more; left is steadier. It moves the bar split and the rear spring ratio together. ★ is the {build} preset's.

Its Balance Mode (KEEP MY CAR / COUNTER MY CAR) has a line under it, one of:

> The bars follow the weight split, so the car keeps its own character.

> The bars lean against the heavy end, so the car turns more like a balanced one.

> Bars at minimum: springs carry Balance.

The last shows, with the choice greyed, when automatic bars carry under 2.5% of the roll
stiffness: stiff springs leave them at their minimum, and moving the split changes nothing.

**Damping** (the box shows rebound ζ; centre point FASTEST SETTLE):

> Rebound damping, as rebound ζ in the box. SOFT is lighter and livelier (agile); FIRM settles bumps and weight shifts quicker and is more planted (stable). Bump damping follows it. ★ is the {build} preset's.

**Throttle** (readout MORE TRACTION / AS BUILT / MORE ROTATION, or MAX LOCK):

> How the car behaves on power out of a corner, through the diff's lock. GRIP puts the power down more cleanly; LOOSE lets the car rotate more.{note} ★ is the {build} preset's.

`{note}` is empty except on a RWD DRIFT build, where it is:

> On RWD DRIFT the rear is already fully locked: the right half does nothing.

Notes under Throttle: with a MANUAL diff (only reachable if one survived from Pro; the tier
switch clears it) the slider is locked, reading SET IN PRO, over *Diff set by hand in Pro.*; and
when the diff's entry lock is not 0 on a diff that has one:

> Entry lock {±n} {STABLE|LOOSE}, set in Intermediate or by a preset.

**Switching into Beginner**, when its simple modes (`BEG_LOCK`) changed anything, a dismissable
note at the top names what (`BEG_LOCK_LABEL`):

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

> Front accel lock. Toward PUSH = more front pull and exit understeer; useful on AWD cars with strong rear rotation.

**EXIT** — FWD, RWD, then AWD (the rear axle's EXIT):

> Front accel lock. Left (GRIP) = more stable, less wheelspin: more lock for exit traction, but more push. Right (LOOSE) = less lock, less understeer.

> Rear accel lock. Left (GRIP) = more stable, less wheelspin: less lock, cleaner exit traction. Right (LOOSE) = more lock, more power oversteer on exit.

> Rear accel lock. Left (GRIP) = more stable, less wheelspin: less lock, more traction. Right (LOOSE) = more lock, more exit oversteer.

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

**POWER SPLIT** (AWD):

> Share of drive sent to the rear. Toward REAR = more oversteer tendency; 60–70% rear is typical for track.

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

> Share of drive sent to the rear. Higher = more oversteer; 60–70% is typical for track.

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

**ENTRY BRK** (PRO, under the Centre toggle) — the ENTRY phase's BRK term, signed, coloured
neutral / oversteer / understeer as in the expanded panel; `{entry g}` is `ENTRY_G`, `{ideal}` the
rounded `idealBias`:

> What this brake bias adds to the ENTRY (trail-braking) phase, as in the expanded Handling Balance panel. 0 at GRIP with a {entry g} g Decel ({ideal}% front on this car); each point of bias moves it about half a percent.

**Centre** (PRO):

> REC = the recommendation, with build offsets. GRIP = where both axles reach their braking limit together at the Decel below. Brake Bias shifts either. ENTRY = solved for trail braking: how turn-in on the brakes sits against mid-corner.

**Entry vs MID** (PRO, Centre ENTRY):

> How much looser (+) or tighter (−) the car should be trail braking into the corner than mid-corner, in the expanded panel's grip-margin percent; the bias is solved for it. 0 = like mid-corner. The off-throttle diff and damping are not included.

With Centre ENTRY the Brake Bias slider is replaced by a plain `{bias}% F` readout. When the target
is out of reach, an amber note under Entry vs MID, `{end}` 40 or 68:

> Out of reach: brake bias stops at {end}%. Move Entry vs MID toward {toward}, or use the off-throttle diff for the rest.

`{toward}` is `0 or below` at 40, `0 or above` at 68.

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

**BALANCE GUIDE**, and its rows NATURAL, GRIP BIAS, FOOTPRINT, GRIP TARGET, PHASE TARGET
(every mode), RANGE and the target row:

> Compares your suspension's mech balance to the chassis's natural, uncorrected balance. Tap each row's ⓘ for details.

> The chassis's own mech balance before any spring or ARB correction: predicted from geometry, or your MEASURE NAT BAL reading.

> At-limit grip balance at the natural point, on its own scale where 0.50 is neutral grip. It is not a mech balance, so it is not on the strip. Below 0.50 the front lets go first (understeer-prone); above, the rear does (oversteer-prone).

> Average track and tyre width against a 1.6 m, 265 mm reference, which reads 1.00. Wider feels more planted, narrower more agile. A character, not a balance: it leans the car neither way, and ignores mass, CG and wheelbase.

> The mech balance at which the grip model reads neutral for this chassis: what GRIP mode targets at a 0 offset.

> The mech balance that spreads ENTRY, MID and EXIT evenly about neutral, given your brake bias, drive split and EXIT Load: what PHASE mode targets at a 0 offset.

> Recommended target band for your layout and build: a set amount of at-limit understeer or oversteer either side of GRIP TARGET, given below as grip margin. RANGE mode aims at its middle. It moves slightly with spring stiffness, as GRIP TARGET does.

> TARGET when MECH or CO-SOLVE ARB Balance Mode, or RIDE BALANCE MECH, solves toward it; otherwise CURRENT, your car's achieved balance. Δ is its distance from natural. If the springs and bars can't reach a TARGET, an orange line gives what they reach.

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
any Balance Target growth) and the chassis's natural roll, plus `· held by Balance Target` in the
warning colour while a target holds the bars above it (`tune.arbAutoHeld`).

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
printed. In Horizon and Motorsport a third line, in the warning colour, says `FLOOR: 1 click is F N.N%`
when an axle's 1-click bar is already past the cap (`tune.arbWheel.floor`).

**ARB F / ARB R** (MAN) — `{side}` is Front or Rear; BeamNG, then Forza:

> {side} Anti-Roll Spring Rate in N/m, as BeamNG's slider shows it. No ceiling; track width, ARB Motion Ratio and JBEAM ADJUST move this number.

> {side} ARB clicks, entered directly. This game mode's limit is {limit} clicks per axle.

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

> Moves the ARB split off the springs' own proportion; centre leaves their balance untouched. FRONT HEAVY = stiffer front bar (more understeer). REAR HEAVY = stiffer rear bar (more oversteer).

> Moves the ARB split off the point that cancels the springs; centre cancels their bias. FRONT HEAVY = stiffer front bar (more understeer). REAR HEAVY = stiffer rear bar (more oversteer).

> Moves the ARB split off the car's calibrated natural balance, which centre matches. FRONT HEAVY = stiffer front bar (more understeer). REAR HEAVY = stiffer rear bar (more oversteer).

> Moves the ARB split off the car's weight balance, which centre matches. FRONT HEAVY = stiffer front bar (more understeer). REAR HEAVY = stiffer rear bar (more oversteer).

---

## RIDE

**RIDE REF.:**

> Which axle the stiffness slider sets. FRONT or REAR: that axle, the other is derived. SHARED: the average, with the mode below setting the ratio. Switching never changes the actual Hz.

**STIFFNESS**:

> What the stiffness slider below sets. HZ: spring frequency. BOTTOM G's: the vertical load at which the RIDE REF. axle bottoms out. BOTTOM G's needs ride heights (CHASSIS).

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

**REBOUND MODE** (INT/PRO) — SETTLE TIME, then CHARACTER:

> SETTLE TIME: set a target settle time and the app back-solves the rebound ζ that hits it on the ride-reference axle. DAMPING BALANCE MODE below sets how the other axle follows.

> CHARACTER: type rebound ζ directly on the slider below; nothing is back-solved.

**Settle Target** (SETTLE TIME):

> Target settle time after a bump; the app back-solves the rebound ζ that hits it. Right = shorter, tighter and more controlled. Left = longer, softer and more comfortable. Damping Bias skews the F/R timing.

**Rebound ζ** (CHARACTER):

> Damping ratio for the rebound (extension) stroke. The TYPICAL bracket is where this build usually sits; 70% (default) is Butterworth. Above 70% feels planted but stiff; above 100% (overdamped) sluggish.

**DAMPING BALANCE MODE:**

> How the anchor ζ becomes a front/rear split. STANDARD: bias by percentage. TIME SYNC: equal settle time. EQUAL FORCE: equal damping force. HYBRID: halfway between those two.{tail}

`{tail}` depends on BUMP BALANCE. On SAME:

> Bump follows it unless BUMP BALANCE below says otherwise.

On any other choice (the heading then reads DAMPING BALANCE MODE · REBOUND):

> BUMP BALANCE is set below, so this splits rebound only.

**Damping Bias** — TIME SYNC, HYBRID, EQUAL FORCE, then STANDARD. `{anchor}` is "the
Settle Target" under SETTLE TIME and "Rebound ζ" under CHARACTER:

> TIME SYNC: skews settle time front/rear; centre = equal settle time (anchored to {anchor}). Left (FRONT) makes the front settle faster, right (REAR) the rear.

> HYBRID: centre sits halfway between TIME SYNC and EQUAL FORCE (anchored to {anchor}). Left (FRONT) firms the front, right (REAR) the rear.

> EQUAL FORCE: skews actual damping force front/rear; centre = equal force (anchored to {anchor}). Left (FRONT) shifts force to the front, right (REAR) to the rear.

> Your Ride Reference axle holds the base ζ (anchored to {anchor}); the other swings up to 50% at ±50 (SHARED: both share it). Firmer front leans understeer, firmer rear oversteer.

**BUMP MODE** — INDEPENDENT, LANDING, then BUMP RATIO:

> INDEPENDENT: set bump ζ directly, decoupled from rebound, e.g. soft bump with firm rebound.

> LANDING: set a drop height as a % of ride height and the app solves the softest bump ζ that absorbs it without bottoming, from the RIDE REF. axle's Hz and ride height. For rally, baja and trophy-truck builds.

> BUMP RATIO: set bump damping as a percentage of rebound ζ, so the two strokes stay linked.

BUMP MODE's intent line is under [Mode intent lines](#mode-intent-lines-int--pro).

**Bump Ratio:**

> Bump damping as a percentage of rebound. Lower = softer over sharp hits, more compliant on rough roads; higher = more consistent between strokes. The TYPICAL bracket is where this build usually sits.

**Drop** (LANDING) — `{axle}` is front, rear or average by RIDE REF.; `{len}` is that % as a length in the CHASSIS unit:

> Drop height the {axle} axle should absorb before the bump stops (the top {zone}% of travel), as a % of its ride height (now {len}). Bump ζ solves to the softest that catches it, so it depends only on BOTTOM G's and this %. FLOOR means even 10% catches it.

**Bump ζ:**

> Bump damping ratio set directly, independent of rebound. Keep it below rebound for normal handling; BUMP BALANCE (or, on SAME, Damping Balance Mode) splits it front/rear.

**BUMP BALANCE:**

> How the bump anchor becomes a front/rear split. SAME: as rebound, with the same Damping Bias. Any other choice gives bump its own mode and Bump Bias. EQUAL CATCH (LANDING only): each axle absorbs the same drop.

**Bump Bias** (BUMP BALANCE not SAME) — EQUAL CATCH, TIME SYNC, HYBRID, EQUAL FORCE, then STANDARD.
`{anchor}` is "Bump Ratio", "Bump ζ" or "the LANDING drop" by BUMP MODE:

> EQUAL CATCH: each axle solves its own bump ζ to absorb the drop; centre = equal drop. Left (FRONT) makes the front catch a bigger drop (firmer), right (REAR) the rear.

> TIME SYNC: skews bump settle time front/rear; centre = equal (anchored to {anchor}). Left (FRONT) firms the front bump, right (REAR) the rear.

> HYBRID: centre sits halfway between TIME SYNC and EQUAL FORCE for bump (anchored to {anchor}). Left (FRONT) firms the front bump, right (REAR) the rear.

> EQUAL FORCE: skews bump damping force front/rear; centre = equal force (anchored to {anchor}). Left (FRONT) shifts it to the front, right (REAR) to the rear.

> Your Ride Reference axle holds the bump anchor ({anchor}); the other swings up to 50% at ±50 (SHARED: both share it).

---

## ALIGNMENT (INT+)

**ALIGNMENT MODE:**

> AUTO: camber, toe and caster recommended from build type, layout, weight bias, ride Hz and roll, then moved by the sliders below. MANUAL: type exact values, e.g. an alignment already in the game. Switching carries the numbers across both ways.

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

> Which axle runs out of grip first in the phase picked, and what the other has spare; EVEN within 2%. Amber = an inner wheel lifts.

> The slower axle's settle time after one bump, from DYNAMICS. Amber = an axle's bump ζ is above its rebound.

> The worse of the load that bottoms each axle from rest (MED below 2 g, HIGH below 1.5 g) and a landing into the bump stops.

> The outside tyre's camber at this tune's roll against the build's target: ON TARGET within 0.25°. Amber = an alignment value at its limit.

**ROLL SPLIT:**

> The car's front/rear share of roll stiffness: solid = springs, light = ARBs, grey tick = natural balance. Divide right of grey = more front stiffness (toward understeer), left = toward oversteer.

**RIDE Hz** — `{min}`–`{max}` is the Hz band (`HZ_MIN`–`HZ_MAX`):

> Front and rear ride frequency on one SOFT→RACE scale ({min}–{max} Hz). Amber = an axle's Hz hit a limit. Rings: where the derived axle would carry natural balance (grey) or the target (green), from WHICH WAY WILL IT LEAN?

**ARB** — BeamNG, then Forza:

> Front and rear bar stiffness in N/m on one shared scale. BeamNG has no ceiling, so there are no warning bands.

> Front and rear ARB clicks from 0 to the game's ceiling. Bands mark 50 / 75 / 90% of it; a dot turns amber past 88%.

**REBOUND ζ** and **BUMP ζ** (one part, two tracks on a shared 10–200% scale):

> Rebound damping ratio per axle, 10–200%: BOUNCY below 40, SOFT to 70, FIRM to 100, OVERDAMPED beyond.

> Bump damping ratio per axle on the same scale, graded on bump's own bands. The ring is that axle's rebound; the dot turns amber if bump crosses above it.

**DYNAMICS** — the ⓘ follows the view. RIDE, which adds the CYCLE 2 readout:

> Each axle settling back to ride height after one bump. Strip = ±10% of the initial displacement; dashed line = settle time (last exit); ring = first ride-height crossing. CYCLE 2 = height left after one cycle, computed exactly; the drawn curve reads it low.

ROLL, which has no CYCLE 2:

> Each axle settling back to ride height after one bump. Strip = ±10% of the initial displacement; dashed line = settle time (last exit from the strip); ring = first ride-height crossing.

LANDING, now its own chart under WILL IT BOTTOM OUT? (`{zone}` is `BUMP_STOP_ZONE` as a %, `{unit}` the CHASSIS length unit, cm or in):

> A landing per axle, from BUMP MODE → LANDING's drop, or outside LANDING the drop your bump catches: the first stroke is bump. Height = compression from rest in {unit}. Dashed lines = each axle's bump stops: ride height less the top {zone}%; ring = peak.

WILL IT BOTTOM OUT? with ride heights not set shows one line in place of both its charts:

> CHECKING TRAVEL NEEDS RIDE HEIGHTS: ENTER RIDE HEIGHT F AND R IN CHASSIS.

Under the LANDING chart's readouts, one of two lines (inside BUMP MODE → LANDING, and outside it):

> The ride-reference axle peaks on the line by design: bump ζ is the softest that catches this drop.

> The drop is the one your bump catches on the {ref}: what BUMP MODE → LANDING would open on.

`{ref}` is `front axle`, `rear axle` or `average of both axles`, after RIDE REF.

**SAG vs LOAD** (with both ride heights entered):

> Solid line = compression from rest vs vertical load, from 1 g; dashed = ride height, and where they meet is the g that bottoms that axle. Short-dashed = outside wheel when cornering, from 0 g. Real springs stiffen near the top.

**ALIGNMENT → CAMBER vs ROLL** (Forza modes):

> The outside tyre's camber as the body rolls: it starts at the static camber and rises by each axle's roll gain. Dashed = your build's dynamic target; dot = at this tune's roll. A dot on its dashed line is AUTO on target.

**ALIGNMENT → RANGES:**

> Each value on its range: camber −5 to +5° and caster 1 to 7°, the game's full range, and toe ±1°. Shaded = where AUTO keeps its recommendation; ring = AUTO; dot = the value in use, amber at LIMIT.

---

## Results panel — Forza cards

These six cards only render in Forza game modes (the `!physMode` block); BeamNG gets
the cards in the next section.

**ALIGNMENT** — the first sentence depends on the alignment mode (MANUAL, then any
other), the rest on layout (FWD, then RWD and AWD). `{camber}` is the build type's
camber target and `{roll}` the tune's roll angle:

> Manual values.

> Recommended starting point.

> Camber targets {camber} dynamic. FWD front camber reduced for traction. Leans to toe-in for stability. dyn = camber at the car's roll.

> Camber targets {camber} dynamic at {roll}° roll. Front leans toe-out on TRACK/DRIFT; rear toe-in except on DRAG. dyn = camber at that roll.

Then, after either layout's sentence, `{steer}` being `CASTER_REF_STEER`:

> steer = camber caster adds to the outside wheel at {steer}° of steering. LIMIT = held at the recommended range or the game's limit.

and, under AUTO only, the terms behind each value (`computeAlignment`'s `why`, then `adjust`, the
intent offset; terms under 0.005° left out except the build base), e.g. `Camber F: TRACK -1.50, roll -1.38, adjust -0.30.`:

> Built from: {terms}

**ANTI-ROLL BARS:**

> Values for the game's ARB menu. Amber: above 88% of the limit; FLOOR or CEILING: pinned at its range. The header names the stiffness and balance modes, then the roll reached. Rows: each bar's share of its axle and of both bars, less what the balance mode sets.

**SPRINGS:**

> Spring rates in the UNITS spring unit, for the tuning menu. Badge: stiffness band, or CLAMPED / LIFT RISK. The header names the Ride Balance mode and ride reference; rows give what those leave to the solver (Hz under BOTTOM G's, rear ÷ front under FLAT RIDE).

**DAMPERS:**

> Rebound and bump click values for the game's damping menu. Amber means above 88% of the game's limit. The header names the balance mode and where bump comes from; each row gives the figures those leave to the solver, not the ones they set.

**BRAKES** (the same text on the Forza and BeamNG cards):

> Brake balance starting point. Higher front bias adds entry understeer; lower adds rotation. Fine-tune in 1% steps by feel. The header names the Centre; the row gives the centre bias it works out.

It lives in one const, `HINT_BRAKES_OUT`, that both layouts read. With BRAKES on STOCK (INT+) the Balance row reads `STOCK`.

**DIFFERENTIAL** — FWD, RWD, then AWD (`{rear %}` is the centre split; a Sport diff has no
centre lock, so its AWD text stops before "Centre"):

> Starting point; fine-tune in 1% steps. More accel lock adds exit traction and understeer. Decel near zero frees entry rotation.

> Starting point; fine-tune in 1% steps. More accel lock adds exit rotation. Low decel helps entry rotation; raise it for lift-off stability.

> Starting point; fine-tune in 1% steps. Front decel at 0 minimises entry understeer; keep rear decel low for rotation.{not on Sport:} Centre {rear %}% rear.

**Card headers** — the Forza cards write their header out (each view's `head`); BeamNG keeps the
short `header`, on its alignment, diff, CENTRE SPLIT and BRAKES cards and, for ARB, SPRINGS and
DAMPERS, on the suspension mode line above the suspension cards (INT+). By card:

- ALIGNMENT: `AUTO for a {BUILD} build` (plus ` · adjusted` while an intent offset is set), or `MANUAL values`.
- ANTI-ROLL BARS: the stiffness (`AUTO stiffness`, `BASIC {n}% stiffness`, `ROLL target {deg}°`,
  `bars {n}% of roll stiffness`, `MANUAL bars`) · the balance (`split by WEIGHT` / `CHASSIS`,
  `, reversed` with Split Direction, `NEUTRAL: equal roll` / `NEUTRAL: cancels the chassis`,
  `MECH balance → {t}`, `CO-SOLVE balance → {t}`) · `{deg}° roll`.
- SPRINGS: how the rear is set (`rear = front × {m}`, `FLAT RIDE at {speed}`, `rear set to {hz} Hz`,
  `rear solved for MECH {t}`, `both bottom out at {g} g`, `CO-SOLVED with the bars`) ·
  `{FRONT | REAR | AVERAGE} axle reference`.
- DAMPERS: `{mode} front/rear balance · bump {n}% of rebound` (or `bump catches a {n}% LANDING`,
  `bump set to {n}% ζ`), plus `bump balanced by {mode}` under an own BUMP BALANCE.
- BRAKES: `centred on the recommended bias`, `centred on GRIP at {g} g`,
  `solved for ENTRY {t}% vs mid-corner`, or `STOCK — leave the game value`.
- DIFFERENTIAL: `{AUTO | MANUAL} locks · {TYPE} diff`, plus `SOLVE EXIT {target}%` while it sets the split (or `SOLVE EXIT idle (PHASE)`).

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

**RECOMMENDED / CENTRE SPLIT** (INT+) — RECOMMENDED shows in Horizon only, the one game with a
diff type to pick. While the diff type or centre split differs from the
recommendation, a box with the recommended value, the reason and → USE; once it matches, one line after a green ✓.
There is no CENTRE SPLIT box on a Sport diff, which has no centre lock:

> {TYPE} is the recommended diff for a {BUILD} build.

> CENTRE SPLIT {n}% rear is the recommended split for a {BUILD} build.

**Warning summary** — above the cards, whenever any card carries a warning: a count, then one
line per warning naming its card, clicking through to it. Titles by warning: Roll target not
reached, Mech balance target not reached, Hz clamped to the band, Inside rear wheel can lift,
Short of the landing drop, Dampers scaled to fit the clicks.

> ⚠ {n} WARNING{S} — details at the foot of each card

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

Under it (INT+) sit the RECOMMENDED diff-type box (Horizon only) and the RECOMMENDED split box. On a Sport
diff Base Torque Split reads N/A and the split box is left out, as on the Forza card.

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

**FIT?** badge (PRO, only while a figure is outside the fitted set). Its hint takes one
of three forms. Only extrapolated (soft) flags — with one flag its detail, with more
their tags:

> Extrapolated, not wrong: {detail or tags}.

Only the hard flag (CG), with its detail:

> Outside the balance model's valid range: {details}.

The hard flag plus soft ones — the hard detail, capitalised, then the soft tags:

> {details}. Also extrapolated: {tags}.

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

> the ride-height CG estimate ({mm} mm) is outside the {lo}-{hi} mm CG Height range, so it is clamped and ride-height edits no longer move CG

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

> Rear springs are stiff for their load. Lower the rear Hz relative to the front (RIDE multiplier), or move ARB Bias toward FRONT HEAVY.

> Front springs are stiff for their load. Raise the rear Hz relative to the front (RIDE multiplier), or move ARB Bias toward REAR HEAVY.

ARB — BEG, then INT:

> The rear bar carries more than its share. {BEG balance}

> The front bar carries more than its share. {BEG balance}

> Move ARB Bias toward FRONT HEAVY (in MAN, raise ARB F relative to ARB R).

> Move ARB Bias toward REAR HEAVY (in MAN, raise ARB R relative to ARB F).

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

> Move the FRONT AXLE EXIT toward NEUTRAL to free the front on throttle.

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

**STEP 1 · TUNE INPUTS** — its opening line before anything is typed, then once something has
been (with a START OVER button under it, which puts every field back to its stock figure):

> Enter the tune's numbers as the game prints them; the fields open on stock figures, so overwrite them.

> Enter the tune's numbers as the game prints them. What you type is kept until the browser tab closes; START OVER puts every field back to its stock figure.

**DECODE — the destination line** under the import buttons, with IMPORT AS DNA
available (PRO), then without it:

> Two destinations. IMPORT TUNE keeps the numbers; IMPORT AS DNA keeps the handling.

> IMPORT TUNE writes these numbers onto this car. IMPORT AS DNA needs PRO.

**STEP 2 · DECODED TUNE** — until a step 1 value is typed, the chip reads NEEDS STEP 1 and the card says
(with a DECODE THE EXAMPLE NUMBERS button under it):

> The numbers in step 1 are stock examples, not a tune, so nothing is decoded yet. Overwrite the springs, dampers or bars with your tune's values and the decode appears here.

**STEP 1 · ALIGNMENT — OPTIONAL** (INT+, Forza modes only; first after the vehicle mass, then ARB, springs and damping), above its five fields:

> As the game shows them. Fill these in to bring the alignment across too; they import into MANUAL. Type toe exactly as Forza shows it: there, positive is toe-out and negative toe-in.

**ALIGNMENT → MANUAL, beyond reach** (amber, under the fields, while a MANUAL value is further from
AUTO than its slider reaches; `{list}` is e.g. `camber F -4.8 → -4.4°`):

> Beyond the sliders' reach: {list}. Switching to AUTO and share codes land there.

**SHARE → INCLUDE:** DRIVETRAIN's sub-line is `Build type · diff · brakes · alignment`. With
DRIVETRAIN ticked and the same condition, an amber line under the boxes:

> The alignment travels as AUTO + sliders, which can't reach every MANUAL value: {list}.

**IMPORT TUNE's line** names what it replaces: the suspension sentence when step 1's suspension was
entered, the alignment one when the alignment was, or both:

> Keeps the numbers: replaces this car's springs, dampers and anti-roll bars, close rather than exact — review them afterward.

> The alignment goes into ALIGNMENT's MANUAL exactly as typed; switch to AUTO and the sliders take the closest setting.

**IMPORT AS DNA's line** (PRO) when the suspension was entered, then when only the alignment was
(the button is disabled then):

> Keeps the handling: loads it into the DNA editor (DNA) as targets and leaves this car alone — APPLY it to this car or another. DNA leaves alignment out.

> Needs the springs, dampers or bars from step 1: a DNA is the suspension's handling, not its alignment.

Corner masses show in the Weight field's unit (lb or kg). The DECODE and MEASURE tabs carry titles:
*Read back a tune you already have, from its in-game numbers* and *Calibrate this car from balance
readings taken in the game*.

Its ⓘ:

> The tune read back as Hz and damping ratios. Rebound and bump each get their own front/rear split; a split wider than ±50 bias lands close rather than exact.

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

## SHARE dialog

The mode picker is four tabs (COPY CODE, LOAD CODE, BACKUP, RESTORE); the primary button of COPY
CODE and LOAD CODE gets the full width, with the others in a row below. The description under the
tabs — SHARE, LOAD, BACKUP, RESTORE:

> A code for the current tune. COPY LINK puts the same code in a URL that opens SUSP.OS ready to load. Garage entries are not included.

> Paste a code or link, then READ CODE. Nothing changes until APPLY SELECTED, and only ticked parts are taken. TO GARAGE saves the result as a new entry instead.

> Downloads your garage entries as a JSON file. The unsaved current tune is not included.

> Loads garage entries from a backup file. Ticked kinds replace yours for good, so RESTORE takes two taps. The current tune is not touched.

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

> HOLD keeps a section's or control's value through presets, garage loads, LOAD CODE, DNA and RESET, shown or hidden.

 The SIDEBAR, TUNE and VISUALS tabs list every part this tier and game
can show, other modes' included, as ticks; a section's row says how many parts it has and how
many are hidden, and a hidden part whose setting still applies is marked `● still applies`. Their
line above the list:

> Untick to hide in {layout}. Hiding never changes the tune.

The SIDEBAR tab adds, beside RESET ORDER:

> Drag ⠿ or use ↑ ↓ to reorder the sidebar.

and under it the layout's MODE NOTES switch (ON / OFF, on by default), for the
[mode intent lines](#mode-intent-lines-int--pro) and the [mode guide](#mode-guide-beg--int--pro)'s
lines and COMPARE toggles:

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

> HOLD beside a control or section keeps its value through presets, garage loads, LOAD CODE, DNA and RESET, shown or hidden.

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

> Held: loads, codes, DNA and RESET keep this section's values

> Held controls (marked with a bar): loads, codes, DNA and RESET keep their values

A control held on its own has a thin bar beside its left edge.

After a load, DNA, LOAD CODE, CHECK's import or RESET that HOLD kept something from, a line
above the DNA link line until ✕, the next such action or a tier change; `{label}` is the undo
label (`load STREET`, `apply DNA MOMENTUM`, `reset`, `load share code`, …), `{n}` counts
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

---

## Vehicle DNA window

Opening paragraph, every tier:

> A DNA is a handling character as targets — ride frequency, pitch, roll share, balance, damping and diff — that APPLY turns into a full tune for this car. Save it and apply it to another car to get the same feel there.

Below PRO, in place of the editor, over a SWITCH TO PRO button (it runs the same tier gate as the
header):

> Building and applying a DNA is a PRO tool. Your tune is kept when you switch.

Above the sliders (PRO):

> ACCEPT ± is how far an axis may land from its target and still count as met; 0 means exactly. DAMP BIAS and the DIFF axes are written as set, so they always land and need none.

Each slider's ends read the axis value there with its unit, and the direction on a signed axis
(BALANCE US / OS, DAMP BIAS FRONT / REAR, DIFF EXIT GRIP / LOOSE, DIFF ENTRY STABLE / LOOSE).
BALANCE is shown in points (the stored fraction × 100). The setting axes show `ACCEPT ± — always lands`.
Mode changes APPLY would make are listed one per line under `APPLY ALSO SWITCHES {n} MODES`.
The pinned footer under APPLY reads `Overwrites the tune once · undo with ↩`, adding
`· {n} axis targets missed` when the preview misses any.
